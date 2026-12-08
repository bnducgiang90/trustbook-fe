"""Bank transfers confirmed by operations, end to end through the API (spec R2 to R4, acceptance T4 to T14).
Uses fresh synthetic buyers; account_e2e records transfers, commerce_reviewer approves them."""
import json
import os
import runpy
import subprocess
import tempfile
import time
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from local_uat import LOGIN, WEB, connect, settings
from uat_mail import last_id, mails, register, wait_mail

HERE = Path(__file__).resolve().parent
books = runpy.run_path(str(HERE / 'local-books.py'))
http, login = books['http'], books['login']
PNG = bytes.fromhex('89504e470d0a1a0a0000000d4948445200000001000000010806000000') + b'\x1f\x15\xc4\x89' + \
    bytes.fromhex('0000000a49444154789c6360000000020001e221bc330000000049454e44ae426082')
def png():
    # A new file each time: the same bytes on two transfers are refused as a duplicate (R4.5).
    return PNG + uuid.uuid4().bytes


SVG = b'<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'


def multipart(path, token, fields, files=(), expect=(200,)):
    boundary = '----tb' + uuid.uuid4().hex
    body = bytearray()
    for k, v in fields.items():
        if v is None:
            continue
        body += f'--{boundary}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode()
    for name, filename, data, mime in files:
        body += f'--{boundary}\r\nContent-Disposition: form-data; name="{name}"; filename="{filename}"\r\nContent-Type: {mime}\r\n\r\n'.encode()
        body += data + b'\r\n'
    body += f'--{boundary}--\r\n'.encode()
    req = Request(WEB + '/api' + path, method='POST', data=bytes(body),
                  headers={'Authorization': 'Bearer ' + token, 'Content-Type': 'multipart/form-data; boundary=' + boundary})
    try:
        with urlopen(req, timeout=20) as res:
            status, raw = res.status, res.read()
    except HTTPError as e:
        status, raw = e.code, e.read()
    if status not in expect:
        raise AssertionError((path, status, raw[:400]))
    return json.loads(raw) if raw else {}


def get_bytes(path, token, expect=200):
    req = Request(WEB + '/api' + path, headers={'Authorization': 'Bearer ' + token})
    try:
        with urlopen(req, timeout=20) as res:
            return res.status, res.read(), {k.lower(): v for k, v in res.headers.items()}
    except HTTPError as e:
        assert e.code == expect, (path, e.code)
        return e.code, e.read(), {k.lower(): v for k, v in e.headers.items()}


def crc(data):
    value = 0xFFFF
    for b in data.encode():
        value ^= b << 8
        for _ in range(8):
            value = ((value << 1) ^ 0x1021) if value & 0x8000 else value << 1
            value &= 0xFFFF
    return f'{value:04X}'


def vietqr(bin_code, account, amount, memo):
    f = lambda i, v: i + f'{len(v):02d}' + v
    body = f('00', '01') + f('01', '12') + f('38', f('00', 'A000000727') + f('01', f('00', bin_code) + f('01', account)) + f('02', 'QRIBFTTA')) \
        + f('53', '704') + f('54', str(amount)) + f('58', 'VN') + f('62', f('08', memo)) + '6304'
    return body + crc(body)


def decode_qr(png):
    jar = Path.home() / '.m2/repository/com/google/zxing/core/3.5.3/core-3.5.3.jar'
    java = str(Path(os.environ['JAVA_HOME']) / 'bin/java') if os.environ.get('JAVA_HOME') else 'java'
    with tempfile.TemporaryDirectory() as tmp:
        image = Path(tmp) / 'qr.png'
        image.write_bytes(png)
        return subprocess.check_output([java, '-cp', str(jar), str(HERE / 'DecodeQr.java'), str(image)], text=True)


def now(minutes=0):
    return (datetime.now(timezone.utc) + timedelta(minutes=minutes)).isoformat()


def main():
    pwd = LOGIN.read_text('utf-8-sig').split('Mật khẩu thử chung: ')[1].strip()
    address = 'pay-' + str(uuid.uuid4())[:8] + '@example.test'
    register(http, address, name='Người mua chuyển khoản', password=pwd)
    buyer = login(address)
    recorder, reviewer = login('account_e2e'), login('commerce_reviewer')
    stranger = login('client-a@example.test')
    queue = http('GET', '/commerce/ops/payments', recorder)
    account = next(a for a in queue['accounts'] if a['state'] == 'active')
    with connect(settings()) as db:
        bin_code = db.execute("select bin from commerce.bank_account where state='active'").fetchone()[0]
    offer = next(o for o in http('GET', '/commerce/catalog') if o['plan'] == 'Basic')

    def place(months=6, kind='company', tax='0000000001'):
        space = http('POST', '/commerce/workspaces', buyer, data={'name': 'UAT chuyển khoản ' + str(uuid.uuid4())[:4]})['id']
        root = '/commerce/workspaces/' + space
        total = {1: 499000, 6: 2844300, 12: 5389200}[months]
        base = dict(requestId=str(uuid.uuid4()), plan='Basic', months=months, version=offer['version'], termsVersion=offer['terms_version'],
                    consent=True, buyer='Công ty chuyển khoản UAT', taxCode=tax, address='Phố UAT', email=address, total=total,
                    buyerKind=kind, phone='0900000000')
        return root, base

    # R2.2: buyer kind and phone are required; companies need an MST.
    root, base = place()
    http('POST', root + '/orders', buyer, data=dict(base, buyerKind=None), expect=(400,))
    http('POST', root + '/orders', buyer, data=dict(base, phone=''), expect=(400,))
    http('POST', root + '/orders', buyer, data=dict(base, taxCode=''), expect=(400,))
    before = last_id()
    order = http('POST', root + '/orders', buyer, data=base)
    code = order['transfer_code']
    assert order['bank_bin'] == bin_code and order['state'] == 'pending' and order['buyer_kind'] == 'company'
    hours = (datetime.fromisoformat(order['expires'].replace('Z', '+00:00')) - datetime.now(timezone.utc)).total_seconds() / 3600
    assert 71 < hours <= 72, hours
    assert http('GET', root, buyer)['profile']['phone'] == '0900000000'

    # T4: E05 carries the QR; the QR image decodes to the VietQR payload of the amount and the order code.
    e05 = wait_mail(address, 'E05', before)
    assert e05['inline'] == 2 and code in e05['body'] and '2.844.300 đ' in e05['body'], e05['body']
    status, image, headers = get_bytes(root + '/orders/' + order['id'] + '/qr.png', buyer)
    assert status == 200 and headers.get('content-type') == 'image/png' and 'private' in headers.get('cache-control', '')
    assert decode_qr(image) == vietqr(bin_code, order['bank_account'].replace(' ', ''), 2844300, code)
    get_bytes(root + '/orders/' + order['id'] + '/qr.png', stranger, expect=404)
    printed = http('GET', root + '/orders/' + order['id'] + '/print?kind=confirm', buyer)
    assert printed['order']['transfer_code'] == code and printed['company']['name']
    http('GET', root + '/orders/' + order['id'] + '/print?kind=receipt', buyer, expect=(409,))

    # T14: an SVG named .png is refused by its content.
    claims = root + '/orders/' + order['id'] + '/claims'
    multipart(claims, buyer, {'amount': 2844300, 'paidAt': now(-10)}, [('file', 'bien-lai.png', SVG, 'image/png')], expect=(400,))
    multipart(claims, buyer, {'amount': 2844300, 'paidAt': now(60)}, expect=(400,))
    # T5: the buyer reports the transfer with a receipt image; the order is being confirmed and E08 is sent.
    before = last_id()
    claim = multipart(claims, buyer, {'amount': 2844300, 'paidAt': now(-10), 'bank': 'Vietcombank'}, [('file', 'bien-lai.png', PNG, 'image/png')])
    assert claim['state'] == 'confirming'
    wait_mail(address, 'E08', before)
    details = http('GET', root, buyer)
    assert details['orders'][0]['state'] == 'confirming' and details['claims'][0]['file_id']
    http('DELETE', root + '/orders/' + order['id'], buyer, expect=(409,))  # R2.7
    file_id = details['claims'][0]['file_id']
    assert get_bytes('/commerce/files/' + file_id, buyer)[1] == PNG
    get_bytes('/commerce/files/' + file_id, stranger, expect=404)
    queue = http('GET', '/commerce/ops/payments', recorder)
    assert any(c['id'] == claim['id'] for c in queue['claims'])
    assert any(q['key'] == 'payments' and q['count'] >= 1 for q in http('GET', '/commerce/ops/overview', recorder))

    # T6: recording needs a statement file.
    ref = 'FT' + uuid.uuid4().hex[:10].upper()
    entry = dict(orderCode=code, bankAccountId=account['id'], reference=ref, amount=2844300, paidAt=now(-8), memo='CT DEN ' + code + ' NOP TIEN', claimId=claim['id'])
    multipart('/commerce/ops/payments', recorder, entry, expect=(400,))
    lookup = http('GET', '/commerce/ops/payments/orders?code=' + code.lower(), recorder)
    assert lookup['left_amount'] == 2844300 and lookup['state'] == 'confirming'
    statement = PNG + uuid.uuid4().bytes
    recorded = multipart('/commerce/ops/payments', recorder, entry, [('files', 'sao-ke.png', statement, 'image/png')])
    # T9: the same bank reference again is refused and names who recorded it.
    dup = multipart('/commerce/ops/payments', recorder, entry, [('files', 'sao-ke-2.png', png(), 'image/png')], expect=(409,))
    assert 'đã được ghi nhận lúc' in dup['message'], dup
    # T7: the recorder cannot approve; a reviewer cannot approve an entry of their own.
    http('POST', '/commerce/ops/payments/' + recorded['id'] + '/decide', recorder, data={'approve': True}, expect=(403, 409))
    # T8: the second person approves; the order is paid, the plan becomes active, exactly one E10 is sent.
    before = last_id()
    result = http('POST', '/commerce/ops/payments/' + recorded['id'] + '/decide', reviewer, data={'approve': True})
    assert result['paid'] is True
    for _ in range(40):
        o = http('GET', root, buyer)['orders'][0]
        if o['period_start']:
            break
        time.sleep(1)
    assert o['state'] == 'paid' and o['period_start'], o
    wait_mail(address, 'E10', before, timeout=40)
    time.sleep(6)
    assert len(mails(address, 'E10', before)) == 1
    with connect(settings()) as db:
        actions = [r[0] for r in db.execute("select action from commerce.ops_log where ref=%s order by id", (recorded['id'],))]
        assert actions == ['payment.record', 'payment.approve'], actions
        assert db.execute('select state from commerce.payment_claim where id=%s', (claim['id'],)).fetchone()[0] == 'used'
    assert http('GET', root + '/orders/' + order['id'] + '/print?kind=receipt', buyer)['receipts'][0]['reference'] == ref
    multipart('/commerce/ops/payments', recorder, entry, [('files', 'sao-ke-3.png', png(), 'image/png')], expect=(409,))
    # Duplicate file: the same statement on another transfer needs confirmation.
    root2, base2 = place(1)
    order2 = http('POST', root2 + '/orders', buyer, data=base2)
    short = dict(orderCode=order2['transfer_code'], bankAccountId=account['id'], reference='FT' + uuid.uuid4().hex[:10].upper(),
                 amount=199000, paidAt=now(-5), memo=order2['transfer_code'])
    again = multipart('/commerce/ops/payments', recorder, short, [('files', 'sao-ke.png', statement, 'image/png')], expect=(409,))
    assert again.get('code') == 'duplicate_file', again

    # T10: 300.000 đ short. Approved: the order waits, E09 shows what is left with a QR.
    partial = multipart('/commerce/ops/payments', recorder, dict(short, confirmDuplicateFile='true'), [('files', 'sao-ke.png', statement, 'image/png')])
    before = last_id()
    http('POST', '/commerce/ops/payments/' + partial['id'] + '/decide', reviewer, data={'approve': True})
    e09 = wait_mail(address, 'E09', before)
    assert '300.000 đ' in e09['body'] and e09['inline'] == 2, e09['body']
    o2 = http('GET', root2, buyer)['orders'][0]
    assert o2['state'] == 'pending' and o2['allocated'] == 199000
    status, image, _ = get_bytes(root2 + '/orders/' + order2['id'] + '/qr.png', buyer)
    assert decode_qr(image) == vietqr(bin_code, order2['bank_account'].replace(' ', ''), 300000, order2['transfer_code'])
    # An order that received part of the money does not expire on its own: the money would be held without a refund case.
    with connect(settings()) as db:
        db.execute("update commerce.orders set expires=now()-interval '1 minute' where id=%s", (order2['id'],))
    assert http('GET', root2, buyer)['orders'][0]['state'] == 'pending'

    # T11: more than what is left needs the split choice; after approval there is one refund case.
    over = dict(short, reference='FT' + uuid.uuid4().hex[:10].upper(), amount=500000, memo='TT ' + order2['transfer_code'])
    multipart('/commerce/ops/payments', recorder, over, [('files', 'a.png', png(), 'image/png')], expect=(409,))
    split = multipart('/commerce/ops/payments', recorder, dict(over, action='split'), [('files', 'a.png', png(), 'image/png')])
    done = http('POST', '/commerce/ops/payments/' + split['id'] + '/decide', reviewer, data={'approve': True})
    assert done['paid'] and done['applied'] == 300000 and done['refund'] == 200000, done
    refund = next(r for r in http('GET', '/commerce/ops/payments', recorder)['refunds'] if r['transfer_code'] == order2['transfer_code'])
    assert refund['amount'] == 200000
    http('POST', '/commerce/ops/payments/refunds/' + refund['id'] + '/done', recorder, data={'reference': 'HT001'}, expect=(403,))
    http('POST', '/commerce/ops/payments/refunds/' + refund['id'] + '/done', reviewer, data={'reference': 'HT001'})

    # T12: a report without money is rejected; the order waits again with a new deadline, E11 shows the reason only.
    root3, base3 = place(1, 'person', '')
    order3 = http('POST', root3 + '/orders', buyer, data=base3)
    claim3 = multipart(root3 + '/orders/' + order3['id'] + '/claims', buyer, {'amount': 499000, 'paidAt': now(-3)})
    returned = multipart('/commerce/ops/payments', recorder, dict(orderCode=order3['transfer_code'], bankAccountId=account['id'],
                         reference='FT' + uuid.uuid4().hex[:10].upper(), amount=499000, paidAt=now(-2), memo='KHONG MA', memoOverride='Đã gọi khách xác nhận',
                         claimId=claim3['id']), [('files', 'b.png', png(), 'image/png')])
    http('POST', '/commerce/ops/payments/' + returned['id'] + '/decide', reviewer, data={'approve': False, 'note': 'abc'}, expect=(400,))
    http('POST', '/commerce/ops/payments/' + returned['id'] + '/decide', reviewer, data={'approve': False, 'note': 'Ghi chú nội bộ XK-77: sai tài khoản'})
    before = last_id()
    http('POST', '/commerce/ops/payments/claims/' + claim3['id'] + '/reject', recorder, data={'code': 'not_received', 'message': 'Bạn gửi giúp ảnh biên lai.'})
    e11 = wait_mail(address, 'E11', before)
    assert 'Chúng tôi chưa thấy khoản tiền này trên sao kê.' in e11['body'] and 'Bạn gửi giúp ảnh biên lai.' in e11['body']
    assert 'XK-77' not in e11['body'] and not any('XK-77' in m['body'] for m in mails(address))
    o3 = http('GET', root3, buyer)['orders'][0]
    assert o3['state'] == 'pending' and datetime.fromisoformat(o3['expires'].replace('Z', '+00:00')) > datetime.now(timezone.utc) + timedelta(hours=23)

    # T13: money after expiry: reopen at the old price, approved by a second person.
    with connect(settings()) as db:
        db.execute("update commerce.orders set expires=now()-interval '1 minute' where id=%s", (order3['id'],))
    before = last_id()
    assert http('GET', root3, buyer)['orders'][0]['state'] == 'expired'
    wait_mail(address, 'E07', before)
    late = dict(orderCode=order3['transfer_code'], bankAccountId=account['id'], reference='FT' + uuid.uuid4().hex[:10].upper(),
                amount=499000, paidAt=now(-1), memo=order3['transfer_code'])
    multipart('/commerce/ops/payments', recorder, late, [('files', 'c.png', png(), 'image/png')], expect=(409,))
    reopen = multipart('/commerce/ops/payments', recorder, dict(late, action='reopen'), [('files', 'c.png', png(), 'image/png')])
    assert http('POST', '/commerce/ops/payments/' + reopen['id'] + '/decide', reviewer, data={'approve': True})['paid']

    # R4.14: CSV export of handled entries.
    status, csv, headers = get_bytes('/commerce/ops/payments/export?from=' + (datetime.now() - timedelta(days=1)).date().isoformat()
                                     + '&to=' + datetime.now().date().isoformat(), recorder)
    text = csv.decode('utf-8-sig')
    assert ref in text and 'Đã trả lại' in text and text.startswith('Thời điểm tiền về'), text[:200]
    get_bytes('/commerce/ops/payments/export?from=2026-01-01&to=2026-12-31', buyer, expect=403)
    print('PASS T4-T14: QR payload, E05/E08/E09/E10/E11/E07, claim confirming, file checks, two-person approval, duplicate reference and file,',
          'partial, split with refund, rejected claim, reopen after expiry, CSV', code)


if __name__ == '__main__':
    main()
