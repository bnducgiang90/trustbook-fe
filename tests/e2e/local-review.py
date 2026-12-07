"""Read back the seeded business examples from the running local UAT deployment."""
import json
import sys
from decimal import Decimal
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from local_uat import WEB, LOGIN, connect, settings


def call(path, token=None, data=None, mst=None):
    headers={'Content-Type':'application/json'}
    if token:
        headers['Authorization']='Bearer '+token
    if mst:
        headers['X-Portal-Unit']=mst
    req=Request(WEB+'/api'+path, data=json.dumps(data).encode() if data else None, headers=headers)
    try:
        with urlopen(req,timeout=10) as res:
            return json.load(res)
    except HTTPError as exc:
        if exc.code in (403,404):
            return exc.code
        raise


def main():
    password=LOGIN.read_text(encoding='utf-8-sig').split('Mật khẩu thử chung: ')[1].strip()
    def login(user):
        return call('/auth/login',data=dict(username=user,password=password,financialYear=2026))['accessToken']
    with connect(settings()) as c:
        print(*c.execute('select current_database(),inet_server_port()').fetchone())
        old=c.execute("""select w.name,o.plan,o.months,o.transfer_code,o.total,o.allocated,i.state
            from commerce.workspace w join commerce.orders o on o.workspace=w.id
            left join commerce.invoice_request i on i.order_id=o.id order by w.name""").fetchall()
        for row in old:
            print(*row,sep=' | ')
        partner=str(c.execute("select id from commerce.workspace where name='Đại lý Minh An · Partner'").fetchone()[0])
        share=str(c.execute("""select s.id from portal_v2.report_share s join k_users u on u.u_id=s.recipient_id
            where u.username='client-a@example.test' and s.title='Hồ sơ khách A'""").fetchone()[0])
    for user,mst in [('client-a@example.test','9900001014'),('client-b@example.test','9900001015'),('commerce_reviewer','9900001014')]:
        token=login(user)
        view=call('/commerce/workspaces/'+partner,token)
        assert [u['mst'] for u in view['units']]==[mst] and not view['orders']
        report=call('/portal/shares/'+share,token,mst='9900001014')
        if user.startswith('client-a'):
            assert report['title']=='Hồ sơ khách A'
            line=json.loads(report['payload'])['lines'][0]
            assert line['value']==17000000 and 'PN' in line['source'] and 'PC' in line['source']
        else:
            assert report in (403,404)
        print(user,mst,report if isinstance(report,int) else report['title'])
    print('Liên kết báo cáo A',WEB+'/#/portal/share?id='+share)
    for user,role in [('billing@example.test','billing'),('viewer@example.test','viewer'),('new-buyer@example.test','owner')]:
        assert any(row['role']==role for row in call('/commerce/workspaces',login(user)))
    owner=login('account_e2e')
    pro=next(w for w in call('/commerce/workspaces',owner) if w['plan']=='Pro')
    detail=call('/commerce/workspaces/'+pro['id'],owner)
    assert {u['mst']:u['posted'] for u in detail['units']}=={'9900001012':0,'9900001013':1,'9900001016':0}
    pilot=call('/commerce/workspaces/'+pro['id'],login('pro-a@example.test'))
    assert [u['mst'] for u in pilot['units']]==['9900001013']
    period='?from=2026-11-01&to=2026-11-30'
    balance=call('/portal/balance'+period,owner)['rows']
    payable=next(r for r in balance if r['account']=='331')
    assert Decimal(payable['credit'])-Decimal(payable['debit'])==17000000
    stock=call('/portal/stock'+period,owner)['rows']
    assert Decimal(next(r for r in stock if r['code']=='HH01')['quantity'])==10
    cash=call('/commerce/cash/9900001011?month=2026-11',owner)
    assert sum(r['amount']*(1 if r['direction']=='receipt' else -1) for r in cash)==850000
    assert call('/commerce/cash/9900002011?month=2026-11',login('new-buyer@example.test'))==403
    print('PASS: Mini 850000, Basic 17000000 / HH01 +10, Pro 0/1/0, Partner scoped report, expired household')


if __name__=='__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    main()
