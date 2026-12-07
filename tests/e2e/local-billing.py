"""BA spec wave 2 (G03, G05-G11) on a fresh synthetic buyer in qn_acc: pending orders, contract by version,
usage, unit status, marketing opt-in, reconcile, paid/ready mail merge and invoice notices."""
import runpy
import subprocess
import sys
import time
import uuid
from pathlib import Path
from urllib.request import urlopen
import json
from local_uat import LOGIN, WEB, connect, settings

lib = runpy.run_path(str(Path(__file__).with_name('local-books.py')))
http, login = lib['http'], lib['login']


def uid():
    return str(uuid.uuid4())


def transfer(amount, memo):
    ref = 'BILL-' + uid()
    subprocess.run([sys.executable, str(Path(__file__).with_name('local_uat.py')), 'transfer', ref, str(amount), memo],
                   capture_output=True, check=True)
    return ref


def wait(check, seconds=40):
    for _ in range(seconds * 2):
        value = check()
        if value:
            return value
        time.sleep(0.5)
    raise AssertionError('timed out waiting for ' + check.__name__)


def main():
    address = 'billing-' + uid()[:8] + '@example.test'
    pwd = LOGIN.read_text('utf-8-sig').split('Mật khẩu thử chung: ')[1].strip()
    http('POST', '/commerce/registration/code', data={'email': address})
    with connect(settings()) as db:
        body = db.execute('select body from uat_provider.mail where recipient=%s order by id desc limit 1', (address,)).fetchone()[0]
    http('POST', '/commerce/registration/confirm', data=dict(email=address, code=body.strip().splitlines()[-1],
                                                             name='UAT billing', password=pwd, marketing=True))
    with connect(settings()) as db:
        assert db.execute('select marketing from commerce.identity where email=%s', (address,)).fetchone()[0] is True
    owner = login(address)

    # G07: contract text is public by version.
    with urlopen(WEB + '/api/commerce/terms/uat-v1', timeout=10) as res:
        terms = json.loads(res.read())
    assert terms['terms_version'] == 'uat-v1' and len(terms['terms']) > 20
    http('GET', '/commerce/terms/khong-co', expect=(404,))

    space = http('POST', '/commerce/workspaces', owner, data={'name': 'UAT · Billing đợt 2'})['id']
    root = '/commerce/workspaces/' + space
    order = http('POST', root + '/orders', owner, data=dict(requestId=uid(), plan='Basic', months=1, version='uat-1', termsVersion='uat-v1',
                 consent=True, buyer='Bên mua billing', taxCode='0000000001', address='Phố UAT', email=address, total=499000))

    # G06: the open order is listed for the buyer.
    assert any(o['id'] == order['id'] for o in http('GET', '/commerce/pending', owner))

    # G10 and G11: an over-payment is held for reconciliation and the buyer gets one notice for it.
    over = transfer(509000, order['transfer_code'])
    with connect(settings()) as db:
        assert db.execute("select count(*) from commerce.notice where workspace=%s and event_key=%s",
                          (space, 'reconcile-uat-bank-manual-' + over)).fetchone()[0] == 1
    details = http('GET', root, owner)
    row = next(p for p in details['payments'] if p['reference'] == over)
    assert row['memo'] == order['transfer_code'] and row['received_at'] and row['transfer_code'] == order['transfer_code']

    # G10: exact payment, activation, then the held "paid" mail is folded into the "ready" mail.
    transfer(499000, order['transfer_code'])

    def merged():
        with connect(settings()) as db:
            row = db.execute("select sent_at is not null from commerce.notice_mail where workspace=%s and event_key=%s",
                             (space, 'paid-' + order['id'])).fetchone()
            ready = db.execute("select count(*) from uat_provider.mail where recipient=%s and position(%s in body)>0",
                               (address, 'Đã xác nhận đủ tiền cho đơn này.')).fetchone()[0]
        return row and row[0] and ready >= 1
    wait(merged)
    with connect(settings()) as db:
        sent_paid = db.execute("select count(*) from uat_provider.mail where recipient=%s and position('Đã xác nhận đủ tiền' in body)>0 and position('Dịch vụ sẵn sàng' in body)=0",
                               (address,)).fetchone()[0]
    assert sent_paid == 0, 'paid mail must not be sent separately'

    # G06: a paid order leaves the pending list.
    assert not any(o['id'] == order['id'] for o in http('GET', '/commerce/pending', owner))

    # G03: usage counts units and seats against the plan limits.
    usage = http('GET', root, owner)['usage']
    assert (usage['units'], usage['unitLimit'], usage['seats'], usage['seatLimit']) == (0, 1, 1, 5), usage

    # G10: invoice issued by the simulated provider raises one notice.
    def invoiced():
        with connect(settings()) as db:
            return db.execute("select count(*) from commerce.notice where workspace=%s and event_key=%s",
                              (space, 'invoice-' + order['id'])).fetchone()[0] == 1
    wait(invoiced, 60)

    # G09: unit status for the accounting app banner.
    staff = login('account_e2e')
    status = http('GET', '/commerce/unit-status?mst=9900000001', staff)
    assert status['managed'] is True and status['ends'] and status['exportDays'] == 30, status
    assert http('GET', '/commerce/unit-status?mst=0000000000', staff) == {'managed': False}
    print('PASS terms by version, pending list, reconcile notice, payment columns, paid+ready merged mail, usage, invoice notice, unit status, marketing opt-in', order['transfer_code'])


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    main()
