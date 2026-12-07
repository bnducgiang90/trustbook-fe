"""BA spec wave 3 (G01 price versions, G02 quotes) on qn_acc 5433 with a fresh synthetic buyer.
Operators: account_e2e prepares, commerce_reviewer approves (seeded here, idempotent)."""
import json
import runpy
import subprocess
import sys
import time
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

import psycopg
from local_uat import LOGIN, API, application, connect, settings

lib = runpy.run_path(str(Path(__file__).with_name('local-books.py')))
runner = runpy.run_path(str(Path(__file__).with_name('run-portal.py')))
http, login = lib['http'], lib['login']
from urllib.request import Request, urlopen  # noqa: E402


def uid():
    return str(uuid.uuid4())


def admin():
    env = runner['clone_connection'](application()[1])
    return psycopg.connect(host='127.0.0.1', port=5433, dbname='qn_acc', user=env['PGUSER'], password=env['PGPASSWORD'], autocommit=True)


def transfer(amount, memo):
    subprocess.run([sys.executable, str(Path(__file__).with_name('local_uat.py')), 'transfer', 'Q-' + uid(), str(amount), memo],
                   capture_output=True, check=True)


def review(case):
    req = Request(API + '/api/commerce/book-reviews/' + case, method='POST', data=json.dumps({'approve': True, 'evidence': 'UAT G02'}).encode(),
                  headers={'Content-Type': 'application/json', 'X-Enrollment-Key': settings()['enrollment']})
    with urlopen(req, timeout=15) as res:
        assert res.status == 200


def wait(check, seconds=40):
    for _ in range(seconds * 2):
        if check():
            return
        time.sleep(0.5)
    raise AssertionError('timed out: ' + check.__name__)


def main():
    now = datetime.now(timezone.utc)
    with admin() as db:
        for name, approve in (('account_e2e', False), ('commerce_reviewer', True)):
            db.execute("""insert into commerce.operator(user_id,name,can_approve) select u_id,%s,%s from k_users where username=%s
                          on conflict(user_id) do update set can_approve=excluded.can_approve""", (name, approve, name))
        # G01: a future version of Mini does not change today's catalog; an overlapping one is refused.
        db.execute("delete from commerce.offer where plan='Mini' and version like 'g01-%%'")
        cut = db.execute("select now()+interval '1 day'").fetchone()[0]
        db.execute("update commerce.offer set effective_to=%s where plan='Mini' and version='uat-1'", (cut,))
        db.execute("""insert into commerce.offer(plan,version,monthly,tax_label,tax_bps,units,seats,terms_version,terms,bank_name,bank_account,beneficiary,enabled,effective_from)
                      select plan,'g01-future',monthly+1000,tax_label,tax_bps,units,seats,terms_version,terms,bank_name,bank_account,beneficiary,true,%s
                      from commerce.offer where plan='Mini' and version='uat-1'""", (cut,))
        try:
            db.execute("""insert into commerce.offer(plan,version,monthly,tax_label,tax_bps,units,seats,terms_version,terms,bank_name,bank_account,beneficiary,enabled,effective_from)
                          select plan,'g01-overlap',monthly,tax_label,tax_bps,units,seats,terms_version,terms,bank_name,bank_account,beneficiary,true,now()
                          from commerce.offer where plan='Mini' and version='uat-1'""")
            raise AssertionError('overlapping price version must be refused')
        except psycopg.errors.ExclusionViolation:
            pass
    mini = next(o for o in http('GET', '/commerce/catalog') if o['plan'] == 'Mini')
    assert mini['version'] == 'uat-1' and mini['monthly'] == 149000, mini
    with admin() as db:
        db.execute("delete from commerce.offer where plan='Mini' and version='g01-future'")
        db.execute("update commerce.offer set effective_to=null where plan='Mini' and version='uat-1'")

    # Fresh buyer on Basic with one unit.
    address = 'quote-' + uid()[:8] + '@example.test'
    pwd = LOGIN.read_text('utf-8-sig').split('Mật khẩu thử chung: ')[1].strip()
    http('POST', '/commerce/registration/code', data={'email': address})
    with connect(settings()) as db:
        body = db.execute('select body from uat_provider.mail where recipient=%s order by id desc limit 1', (address,)).fetchone()[0]
    http('POST', '/commerce/registration/confirm', data=dict(email=address, code=body.strip().splitlines()[-1], name='UAT báo giá', password=pwd))
    buyer = login(address)
    space = http('POST', '/commerce/workspaces', buyer, data={'name': 'UAT · báo giá đổi gói'})['id']
    root = '/commerce/workspaces/' + space
    order = http('POST', root + '/orders', buyer, data=dict(requestId=uid(), plan='Basic', months=1, version='uat-1', termsVersion='uat-v1',
                 consent=True, buyer='Bên mua báo giá', taxCode='0000000001', address='Phố UAT', email=address, total=499000))
    assert order['kind'] == 'new'
    transfer(499000, order['transfer_code'])
    wait(lambda: http('GET', root, buyer)['orders'][0]['period_end'])
    seed = 900000000 + uuid.uuid4().int % 90000000
    msts = ['9' + str(seed + i)[-9:] for i in range(2)]

    def book(mst, mode='sme'):
        return http('POST', root + '/book-requests', buyer, data={'mst': mst, 'name': 'Đơn vị ' + mst, 'mode': mode, 'opened': '2026-12-01',
                                                                     'email': address, 'authorized': True})['id']
    review(book(msts[0]))
    ends_before = http('GET', '/commerce/workspaces', buyer)
    ends_before = next(w for w in ends_before if w['id'] == space)['ends']

    reviewer, operator = login('commerce_reviewer'), login('account_e2e')
    draft = dict(workspace=space, kind='change', toPlan='Pro', months=0, effectiveAt=now.isoformat(), validDays=7,
                 lines=[{'label': 'Chênh lệch gói Pro cho phần còn lại của kỳ', 'amount': 1500000, 'taxBps': 0}])
    http('POST', '/commerce/ops/quotes', buyer, data=draft, expect=(403,))
    quote = http('POST', '/commerce/ops/quotes', operator, data=draft)
    assert quote['total'] == 1500000
    http('POST', '/commerce/ops/quotes/' + quote['id'] + '/approve', operator, expect=(403,))
    own = http('POST', '/commerce/ops/quotes', reviewer, data=draft)
    http('POST', '/commerce/ops/quotes/' + own['id'] + '/approve', reviewer, expect=(409,))
    http('POST', '/commerce/ops/quotes/' + own['id'] + '/withdraw', reviewer)
    http('POST', '/commerce/ops/quotes/' + quote['id'] + '/approve', reviewer)
    shown = http('GET', root, buyer)['quotes']
    assert [q['state'] for q in shown if q['id'] == quote['id']] == ['sent']
    http('POST', root + '/quotes/' + quote['id'] + '/accept', buyer, data={'consent': False}, expect=(400,))
    change = http('POST', root + '/quotes/' + quote['id'] + '/accept', buyer, data={'consent': True})
    assert change['kind'] == 'change' and change['total'] == 1500000 and change['months'] == 0
    transfer(1500000, change['transfer_code'])

    def upgraded():
        w = next(w for w in http('GET', '/commerce/workspaces', buyer) if w['id'] == space)
        return w['plan'] == 'Pro' and w['unit_limit'] == 5
    wait(upgraded)
    after = next(w for w in http('GET', '/commerce/workspaces', buyer) if w['id'] == space)
    assert after['ends'] == ends_before, (after['ends'], ends_before)

    # Downgrade to Basic while two units are active: the buyer must choose which one stays writable.
    review(book(msts[1], 'enterprise'))
    down = http('POST', '/commerce/ops/quotes', operator, data=dict(draft, toPlan='Basic', months=1,
                lines=[{'label': 'Gói Basic 1 tháng kỳ tiếp theo', 'amount': 499000, 'taxBps': 0}]))
    http('POST', '/commerce/ops/quotes/' + down['id'] + '/approve', reviewer)
    http('POST', root + '/quotes/' + down['id'] + '/accept', buyer, data={'consent': True}, expect=(400,))
    http('POST', root + '/quotes/' + down['id'] + '/accept', buyer, data={'consent': True, 'keepUnits': msts}, expect=(400,))
    downgrade = http('POST', root + '/quotes/' + down['id'] + '/accept', buyer, data={'consent': True, 'keepUnits': [msts[0]]})
    transfer(499000, downgrade['transfer_code'])

    def downgraded():
        units = {u['mst']: u['read_only'] for u in http('GET', root, buyer)['units']}
        return units.get(msts[0]) is False and units.get(msts[1]) is True
    wait(downgraded)
    w = next(w for w in http('GET', '/commerce/workspaces', buyer) if w['id'] == space)
    assert w['plan'] == 'Basic' and w['unit_limit'] == 1

    # An expired quote cannot be accepted.
    late = http('POST', '/commerce/ops/quotes', operator, data=dict(draft, lines=[{'label': 'Thử hết hạn', 'amount': 10000, 'taxBps': 0}]))
    http('POST', '/commerce/ops/quotes/' + late['id'] + '/approve', reviewer)
    with admin() as db:
        db.execute("update commerce.quote set valid_until=now()-interval '1 minute' where id=%s", (late['id'],))
    http('POST', root + '/quotes/' + late['id'] + '/accept', buyer, data={'consent': True}, expect=(409,))
    assert [q['state'] for q in http('GET', root, buyer)['quotes'] if q['id'] == late['id']] == ['expired']
    with connect(settings()) as db:
        logged = db.execute("select count(*) from commerce.ops_log where ref in (%s,%s)", (quote['id'], down['id'])).fetchone()[0]
    assert logged >= 4
    print('PASS price version overlap refused and future version hidden, operator-only quotes, two-person approval, upgrade keeps end date, '
          'downgrade keeps chosen unit and makes the other read-only, expired quote refused', space)


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    main()
