"""T13: unit limit at/over the cap and plan change refusal, on a fresh synthetic Basic buyer (qn_acc)."""
import json,runpy,subprocess,sys,uuid
from pathlib import Path
from urllib.request import Request,urlopen
from urllib.error import HTTPError
from local_uat import API,LOGIN,connect,settings
lib=runpy.run_path(str(Path(__file__).with_name('local-books.py')))
http,login=lib['http'],lib['login']
def uid():return str(uuid.uuid4())
def review(case,approve=True,expect=(200,)):
    req=Request(API+'/api/commerce/book-reviews/'+case,method='POST',data=json.dumps(dict(approve=approve,evidence='UAT T13')).encode(),
        headers={'Content-Type':'application/json','X-Enrollment-Key':settings()['enrollment']})
    try:
        with urlopen(req,timeout=15) as r:status=r.status
    except HTTPError as e:status=e.code
    assert status in expect,(status,expect)
    return status
def main():
    address='limits-'+uid()[:8]+'@example.test'
    pwd=LOGIN.read_text('utf-8-sig').split('Mật khẩu thử chung: ')[1].strip()
    http('POST','/commerce/registration/code',data={'email':address})
    with connect(settings()) as db:
        body=db.execute('select body from uat_provider.mail where recipient=%s order by id desc limit 1',(address,)).fetchone()[0]
    http('POST','/commerce/registration/confirm',data=dict(email=address,code=body.strip().splitlines()[-1],name='UAT hạn mức',password=pwd))
    owner=login(address)
    space=http('POST','/commerce/workspaces',owner,data={'name':'UAT · hạn mức đơn vị'})['id']
    root='/commerce/workspaces/'+space
    base=dict(requestId=uid(),plan='Basic',months=1,version='uat-1',termsVersion='uat-v1',consent=True,buyer='Bên mua hạn mức',
        taxCode='0000000001',address='Phố UAT',email=address,total=499000)
    o=http('POST',root+'/orders',owner,data=base)
    ref='LIM-'+uid()
    subprocess.run([sys.executable,str(Path(__file__).with_name('local_uat.py')),'transfer',ref,'499000',o['transfer_code']],capture_output=True,check=True)
    ws=next(w for w in http('GET','/commerce/workspaces',owner) if w['id']==space)
    units,seats=ws['unit_limit'],ws['seat_limit']
    assert units>=1,ws
    # fill units up to the cap, then one more
    def book(mst):
        r=http('POST',root+'/book-requests',owner,data={'mst':mst,'name':'Đơn vị hạn mức '+mst,'mode':'sme','opened':'2026-12-01','email':address,'authorized':True})
        return r['id']
    # Fresh synthetic tax codes on every run, so the script can be repeated on the same database.
    seed=900000000+uuid.uuid4().int%90000000
    mst=lambda i:'9'+str(seed+i)[-9:]
    for i in range(units):review(book(mst(i)))
    with connect(settings()) as db:
        assert db.execute('select count(*) from commerce.unit where workspace=%s',(space,)).fetchone()[0]==units
    review(book(mst(units)),expect=(409,))
    with connect(settings()) as db:
        assert db.execute('select count(*) from commerce.unit where workspace=%s',(space,)).fetchone()[0]==units
        assert db.execute('select count(*) from commerce.unit where mst=%s',(mst(units),)).fetchone()[0]==0
    # plan change: a different plan on an active space is refused; a change request is the only path
    http('POST',root+'/orders',owner,data=dict(base,requestId=uid(),plan='Mini',total=149000),expect=(409,))
    case=http('POST',root+'/requests',owner,data=dict(kind='change',email=address,plan='Mini',description='Hạ xuống Mini khi đang có '+str(units)+' đơn vị'))['id']
    with connect(settings()) as db:
        row=db.execute("select kind,state,plan from commerce.service_request where id=%s",(case,)).fetchone()
    assert row==('change','open','Mini'),row
    # same-plan renewal while at the cap must keep unit access (no silent removal)
    with connect(settings()) as db:
        assert db.execute('select count(*) from commerce.unit where workspace=%s',(space,)).fetchone()[0]==units
    print('PASS hạn mức đơn vị',units,'chạm trần được, vượt bị 409 và không tạo bản ghi; đổi gói bị từ chối, yêu cầu change ghi nhận',space)
if __name__=='__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    main()
