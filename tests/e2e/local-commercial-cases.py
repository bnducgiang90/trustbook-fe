"""Run commercial exceptions against a fresh synthetic buyer on qn_acc."""
import runpy,subprocess,sys,uuid
from pathlib import Path
from local_uat import LOGIN,connect,settings
from uat_mail import request_code
lib=runpy.run_path(str(Path(__file__).with_name('local-books.py')))
http,login=lib['http'],lib['login']
def main():
    def uid():return str(uuid.uuid4())
    address='exceptions-'+uid()[:8]+'@example.test'
    pwd=LOGIN.read_text('utf-8-sig').split('Mật khẩu thử chung: ')[1].strip()
    def code():
        with connect(settings()) as db:
            # Codes may be replaced once a minute; move the last send back so the scenario needs no waiting.
            db.execute("update commerce.email_challenge set sent_at=now()-interval '2 minutes' where email=%s",(address,))
        return request_code(http,address)
    def confirm(otp,expect=(200,)):
        http('POST','/commerce/registration/confirm',data=dict(email=address,code=otp,name='UAT ngoại lệ',password=pwd,terms=True),expect=expect)
    old=code()
    with connect(settings()) as db:
        db.execute("update commerce.email_challenge set expires=now()-interval '1 minute',sent_at=now()-interval '2 minutes' where email=%s",(address,))
    confirm(old,(400,))
    # T2: five wrong codes end the code; the right one is refused afterwards.
    right=code()
    wrong='000000' if right!='000000' else '111111'
    for _ in range(5):
        confirm(wrong,(400,))
    confirm(right,(400,))
    confirm(code());before=login(address)
    confirm(code())
    owner=login(address)
    with connect(settings()) as db:
        assert db.execute('select count(*) from k_users where username=%s',(address,)).fetchone()[0]==1
    space=http('POST','/commerce/workspaces',owner,data={'name':'UAT · đối soát ngoại lệ'})['id']
    root='/commerce/workspaces/'+space
    base=dict(requestId=uid(),plan='Basic',months=6,version='uat-1',termsVersion='uat-v1',consent=True,buyerKind='company',phone='0900000000',buyer='Bên mua UAT',taxCode='0000000001',address='Phố UAT',email=address,total=2844300)
    def order(data,expect=(200,),who=owner):return http('POST',root+'/orders',who,data=data,expect=expect)
    for plan in ['Pro','Partner']:
        assert http('POST','/commerce/consultation',data=dict(plan=plan,email=address,description='Tư vấn UAT'))['id']
    order(dict(base,consent=False),(400,));order(dict(base,months=3),(400,))
    order(dict(base,taxCode='123'),(400,));order(dict(base,email=''),(400,))
    first=order(base);assert order(base)['id']==first['id']
    order(dict(base,buyer='Trùng mã đã sửa'),(409,))
    http('DELETE',root+'/orders/'+first['id'],owner)
    later=order(dict(base,requestId=uid()))
    def transfer(amount,memo):
        ref='CASE-'+uid()
        subprocess.run([sys.executable,str(Path(__file__).with_name('local_uat.py')),'transfer',ref,str(amount),memo],capture_output=True,check=True)
        with connect(settings()) as db:
            return db.execute("select state,allocated,order_id from commerce.receipt where source='uat-bank-manual' and reference=%s",(ref,)).fetchone()
    assert transfer(base['total'],first['transfer_code'])[0]=='review'
    for memo in ['không có mã',later['transfer_code']+'9','A'+later['transfer_code'],later['transfer_code']+'A']:
        assert transfer(10000,memo)[2] is None
    assert transfer(base['total']+10000,later['transfer_code'])[0:2]==('review',0)
    assert transfer(base['total']-10000,later['transfer_code'].lower())[0]=='allocated'
    assert transfer(10000,'TT '+later['transfer_code'])[0]=='allocated'
    assert transfer(base['total'],later['transfer_code'])[0]=='review'
    orders=http('GET',root,owner)['orders']
    assert len(orders)==2 and sum(1 for o in orders if o['period_start'])==1
    assert next(o for o in orders if o['id']==later['id'])['replaces']==first['id']
    # All new invitations below belong to this buyer's newly paid synthetic space.
    seeds=http('GET','/commerce/workspaces',owner)
    seats=next(w['seat_limit'] for w in seeds if w['id']==space)
    for i in range(1,seats):
        inv=http('POST',root+'/invitations',owner,data=dict(email='seat-'+str(i)+'@example.test',role='viewer'))
        assert inv['id']
    http('POST',root+'/invitations',owner,data=dict(email='seat-over@example.test',role='viewer'),expect=(409,))
    second=order(dict(base,requestId=uid()))
    with connect(settings()) as db:
        db.execute("update commerce.orders set expires=now()-interval '1 minute' where id=%s and workspace=%s",(second['id'],space))
    assert transfer(base['total'],second['transfer_code'])[0]=='review'
    assert next(o for o in http('GET',root,owner)['orders'] if o['id']==second['id'])['state']=='expired'
    print('PASS OTP hết hạn, cấp lại, khôi phục cùng tài khoản, tư vấn, lưu giá, đơn thay thế, mã sai, thiếu/thừa/lặp/đến muộn, chạm và vượt số ghế',later['transfer_code'])
if __name__=='__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    main()
