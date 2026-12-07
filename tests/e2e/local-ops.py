"""BA spec wave 5 (G12 operations console) on qn_acc 5433 with a fresh synthetic buyer.
Operators: account_e2e proposes, commerce_reviewer approves (seeded here, idempotent)."""
import runpy
import subprocess
import sys
import uuid
from pathlib import Path

from local_uat import LOGIN, connect, settings

quotes = runpy.run_path(str(Path(__file__).with_name('local-quotes.py')))
http, login, admin, wait = quotes['http'], quotes['login'], quotes['admin'], quotes['wait']


def uid():
    return str(uuid.uuid4())


def transfer(ref, amount, memo):
    subprocess.run([sys.executable, str(Path(__file__).with_name('local_uat.py')), 'transfer', ref, str(amount), memo],
                   capture_output=True, check=True)


def main():
    with admin() as db:
        for name, approve in (('account_e2e', False), ('commerce_reviewer', True)):
            db.execute("""insert into commerce.operator(user_id,name,can_approve) select u_id,%s,%s from k_users where username=%s
                          on conflict(user_id) do update set can_approve=excluded.can_approve""", (name, approve, name))
    operator, reviewer = login('account_e2e'), login('commerce_reviewer')

    # Fresh buyer with a Basic order waiting for money.
    address = 'ops-' + uid()[:8] + '@example.test'
    pwd = LOGIN.read_text('utf-8-sig').split('Mật khẩu thử chung: ')[1].strip()
    http('POST', '/commerce/registration/code', data={'email': address})
    with connect(settings()) as db:
        body = db.execute('select body from uat_provider.mail where recipient=%s order by id desc limit 1', (address,)).fetchone()[0]
    http('POST', '/commerce/registration/confirm', data=dict(email=address, code=body.strip().splitlines()[-1], name='UAT vận hành', password=pwd))
    buyer = login(address)
    http('GET', '/commerce/ops/me', buyer, expect=(403,))
    http('GET', '/commerce/ops/overview', buyer, expect=(403,))
    me = http('GET', '/commerce/ops/me', reviewer)
    assert me['canApprove'] is True and me['uid'], me
    assert http('GET', '/commerce/ops/me', operator)['canApprove'] is False

    space = http('POST', '/commerce/workspaces', buyer, data={'name': 'UAT vận hành'})['id']
    root = '/commerce/workspaces/' + space
    order = http('POST', root + '/orders', buyer, data=dict(requestId=uid(), plan='Basic', months=1, version='uat-1', termsVersion='uat-v1',
                 consent=True, buyer='Bên mua vận hành', taxCode='0000000001', address='Phố UAT', email=address, total=499000))

    # Reconciliation: the buyer forgot the transfer code, so the receipt is held.
    held, extra, own = 'OPS-' + uid(), 'OPS-' + uid(), 'OPS-' + uid()
    transfer(held, 499000, 'chuyen tien goi Basic')
    transfer(extra, 120000, 'chuyen nham')
    transfer(own, 50000, 'khong ro noi dung')
    queue = {r['reference']: r for r in http('GET', '/commerce/ops/receipts', operator)}
    assert held in queue and extra in queue and own in queue, 'held receipts must be in the queue'
    http('POST', '/commerce/ops/receipts/propose', operator, data=dict(source='uat-bank-manual', reference=held, action='allocate',
         transferCode=order['transfer_code'], evidence='abc'), expect=(400,))
    case = http('POST', '/commerce/ops/receipts/propose', operator, data=dict(source='uat-bank-manual', reference=held, action='allocate',
                transferCode=order['transfer_code'], evidence='Sao kê ngân hàng khớp tên và số tiền đơn'))['id']
    http('POST', '/commerce/ops/receipts/propose', operator, data=dict(source='uat-bank-manual', reference=held, action='refund',
         evidence='Đề xuất trùng'), expect=(409,))
    http('POST', '/commerce/ops/receipts/cases/' + case, operator, data={'approve': True}, expect=(403,))
    assert http('GET', root, buyer)['orders'][0]['state'] == 'pending'
    http('POST', '/commerce/ops/receipts/cases/' + case, reviewer, data={'approve': True})
    http('POST', '/commerce/ops/receipts/cases/' + case, reviewer, data={'approve': True}, expect=(409,))
    wait(lambda: http('GET', root, buyer)['orders'][0]['period_end'])
    paid = http('GET', root, buyer)['orders'][0]
    assert paid['state'] == 'paid' and paid['allocated'] == 499000, paid

    refund = http('POST', '/commerce/ops/receipts/propose', operator, data=dict(source='uat-bank-manual', reference=extra, action='refund',
                  evidence='Khách chuyển nhầm, hoàn về tài khoản gốc'))['id']
    http('POST', '/commerce/ops/receipts/cases/' + refund, reviewer, data={'approve': True})
    mine = http('POST', '/commerce/ops/receipts/propose', reviewer, data=dict(source='uat-bank-manual', reference=own, action='refund',
                evidence='Người duyệt tự đề xuất'))['id']
    http('POST', '/commerce/ops/receipts/cases/' + mine, reviewer, data={'approve': True}, expect=(409,))
    left = {r['reference'] for r in http('GET', '/commerce/ops/receipts', operator)}
    assert held not in left and extra not in left and own in left, left
    with admin() as db:
        assert db.execute("select state from commerce.receipt where reference=%s", (extra,)).fetchone()[0] == 'refund'
        # Close the self-proposed case so the shared UAT queue stays clean.
        db.execute("update commerce.receipt_case set state='rejected',decided_by='uat-cleanup',decided_at=now() where id=%s", (mine,))
        db.execute("update commerce.receipt set state='refund' where reference=%s", (own,))

    # Activation retry is safe: an active order does not get a second period.
    before = http('GET', root, buyer)['orders'][0]['period_end']
    assert http('POST', '/commerce/ops/activations/' + paid['id'] + '/retry', operator)['done'] is True
    assert http('GET', root, buyer)['orders'][0]['period_end'] == before
    assert paid['id'] not in {a['id'] for a in http('GET', '/commerce/ops/activations', operator)}

    # Invoice error goes back to the provider queue once.
    with admin() as db:
        db.execute("update commerce.invoice_request set state='error' where order_id=%s", (paid['id'],))
    assert paid['id'] in {i['order_id'] for i in http('GET', '/commerce/ops/invoices', operator) if i['state'] == 'error'}
    assert http('POST', '/commerce/ops/invoices/' + paid['id'] + '/requeue', operator)['state'] == 'pending'
    http('POST', '/commerce/ops/invoices/' + paid['id'] + '/requeue', operator, expect=(409,))

    # Service request: take, refuse to close without a result, close.
    ticket = http('POST', root + '/requests', buyer, data={'kind': 'reconcile', 'email': address, 'description': 'Kiểm tra giúp giao dịch ngày 7'})['id']
    assert ticket in {r['id'] for r in http('GET', '/commerce/ops/requests', operator)}
    http('POST', '/commerce/ops/requests/' + ticket, operator, data={'state': 'resolved', 'note': 'Đã xong'}, expect=(409,))
    http('POST', '/commerce/ops/requests/' + ticket, operator, data={'state': 'working'})
    http('POST', '/commerce/ops/requests/' + ticket, operator, data={'state': 'resolved', 'note': ''}, expect=(400,))
    http('POST', '/commerce/ops/requests/' + ticket, operator, data={'state': 'resolved', 'note': 'Đã ghi nhận tiền vào đơn ' + order['transfer_code']})
    assert ticket not in {r['id'] for r in http('GET', '/commerce/ops/requests', operator)}

    # Book opening review from the console.
    mst = '9' + str(900000000 + uuid.uuid4().int % 90000000)[-9:]
    book = http('POST', root + '/book-requests', buyer, data={'mst': mst, 'name': 'Đơn vị ' + mst, 'mode': 'sme', 'opened': '2026-12-01',
                                                             'email': address, 'authorized': True})['id']
    assert book in {b['id'] for b in http('GET', '/commerce/ops/book-reviews', operator)}
    http('POST', '/commerce/ops/book-reviews/' + book, operator, data={'approve': True, 'evidence': 'ok'}, expect=(400,))
    assert http('POST', '/commerce/ops/book-reviews/' + book, operator, data={'approve': True, 'evidence': 'Đã đối chiếu giấy phép kinh doanh'})['status'] == 'approved'
    http('POST', '/commerce/ops/book-reviews/' + book, operator, data={'approve': True, 'evidence': 'Đã đối chiếu lần hai'}, expect=(409,))
    assert mst in {u['mst'] for u in http('GET', root, buyer)['units']}

    overview = {q['key']: q for q in http('GET', '/commerce/ops/overview', operator)}
    assert set(overview) == {'receipts', 'activations', 'invoices', 'requests', 'books'}, overview
    actions = {(entry['action'], entry['ref']) for entry in http('GET', '/commerce/ops/log', operator)}
    for expected in [('receipt.propose', 'uat-bank-manual/' + held), ('receipt.approve', 'uat-bank-manual/' + held),
                     ('receipt.approve', 'uat-bank-manual/' + extra), ('activation.retry', paid['id']), ('invoice.requeue', paid['id']),
                     ('request.working', ticket), ('request.resolved', ticket), ('book.approve', book)]:
        assert expected in actions, expected
    print('PASS operator-only console, two-person receipt allocation and refund, safe activation retry, invoice requeue, '
          'request closing needs a result, book review, overview and ops log')


if __name__ == '__main__':
    main()
