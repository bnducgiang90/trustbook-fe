"""Exercise two-party handover on a dedicated local UAT book and a paid, empty UAT checkout."""
import runpy
import sys
from uuid import UUID
from local_uat import LOGIN,settings,connect
from urllib.request import Request,urlopen
import json
books=runpy.run_path(str(__import__('pathlib').Path(__file__).with_name('local-books.py')))
http,login=books['http'],books['login']
mst='9900007171'
def ops(path,data):
    from local_uat import API
    req=Request(API+'/api/commerce/'+path,data=json.dumps(data).encode(),headers={'Content-Type':'application/json','X-Enrollment-Key':settings()['enrollment']})
    with urlopen(req,timeout=12) as res: assert res.status==200
def main():
    with connect(settings()) as db:
        source=str(db.execute("select id from commerce.workspace where plan='Partner' and name='Đại lý Minh An · Partner'").fetchone()[0])
        dest,user=db.execute("""select w.id,u.username from commerce.workspace w join commerce.membership m on m.workspace=w.id and m.role='owner'
              join k_users u on u.u_id=m.user_id where w.plan='Basic' and w.ends>now() and w.name='UAT · thanh toán qua cổng'
              and u.username like 'po-%%@example.test' and not exists(select from commerce.unit c where c.workspace=w.id and c.mst<>%s)
              order by exists(select from commerce.unit c where c.workspace=w.id and c.mst=%s) desc,w.id limit 1""",(mst,mst)).fetchone()
        dest=str(dest)
        current=db.execute("select workspace::text from commerce.unit where mst=%s",(mst,)).fetchone()
    staff=login('account_e2e')
    buyer=login(user)
    if current is None:
        req=http('POST','/commerce/workspaces/'+source+'/book-requests',staff,data={'mst':mst,'name':'Sổ bàn giao UAT 7171','mode':'sme','opened':'2026-12-01','email':'handover@example.test','authorized':True})
        ops('book-reviews/'+req['id'],{'approve':True,'evidence':'Ủy quyền thử 7171'})
    if current is None or current[0]==source:
        inv={'seller':'9900007111','buyer':mst,'form':'1','series':'GIAO','number':'7171','date':'2026-12-01','partner':'UAT','currency':'VND','net':9000,'tax':900,'gross':9900}
        http('POST','/portal/inbox/import',staff,mst,inv)
        def case(workspace,actor):
            return http('POST','/commerce/workspaces/'+workspace+'/requests',actor,data={'kind':'handover','email':'handover@example.test','description':'Bàn giao sổ UAT '+mst})['id']
        outgoing,incoming=case(source,staff),case(dest,buyer)
        for _ in range(2):ops('book-reviews/'+outgoing+'?action=handover',{'receivingCase':incoming,'mst':mst,'evidence':'Biên bản hai bên UAT 7171','operator':'UAT-local'})
    assert any(r['code']=='7171' for r in books['view'](buyer,mst,'inbox',12))
    http('GET','/portal/inbox',staff,mst,expect=(403,))
    assert not any(r['mst']==mst for r in http('GET','/portal/access/units',staff))
    with connect(settings()) as db:
        assert db.execute("select count(*) from commerce.handover where mst=%s",(mst,)).fetchone()==(1,)
    print('PASS bàn giao',mst,'người nhận',user,'giữ hóa đơn 7171, quyền của đại lý cũ bị thu hồi, chạy lại không lặp')
if __name__=='__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    main()
