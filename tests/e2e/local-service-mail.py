"""Exercise local mail recovery and order links using only synthetic qn_acc records."""
import runpy
import time
import uuid
from pathlib import Path
from local_uat import WEB, connect, settings

books=runpy.run_path(str(Path(__file__).with_name('local-books.py')))
http,login=books['http'],books['login']
with connect(settings()) as db:
    email=db.execute("""select u.username from commerce.orders o join public.k_users u on u.u_id=o.created_by
        where o.offer_version='uat-1' and u.username like 'po-%@example.test' and exists
        (select from commerce.setup_draft d where d.workspace=o.workspace and d.applicant=u.u_id)
        order by o.accepted_at desc limit 1""").fetchone()[0]
token=login(email)
with connect(settings()) as db:
    wid,saved=db.execute("""select d.workspace,d.name from commerce.setup_draft d join public.k_users u on d.applicant=u.u_id
        where u.username=%s order by d.version desc limit 1""",(email,)).fetchone()
draft=http('GET',f'/commerce/workspaces/{wid}/setup-draft',token)
assert draft['name']==saved and draft['version']>0
http('PUT',f'/commerce/workspaces/{wid}/setup-draft',token,data=dict(draft,version=0),expect=(409,))
ws=http('POST','/commerce/workspaces',token,data={'name':'UAT · thử gửi lại email dịch vụ'})['id']
with connect(settings()) as db:
    db.execute('insert into uat_provider.smtp_fail_once values(%s) on conflict do nothing',(email,))
root='/commerce/workspaces/'+ws
order=http('POST',root+'/orders',token,data=dict(requestId=str(uuid.uuid4()),plan='Basic',months=1,version='uat-1',termsVersion='uat-v1',consent=True,
    buyerKind='company',phone='0900000000',buyer='Công ty SMTP UAT',taxCode='0000000001',address='Địa chỉ thử',email=email,total=499000))
key='order-'+order['id']+':'+email.lower()
def status():
    with connect(settings()) as db:
        return db.execute('select attempts,sent_at from commerce.mail_outbox where event_key=%s',(key,)).fetchone()
for _ in range(25):
    attempts,sent=status()
    if attempts:break
    time.sleep(1)
assert attempts==1 and sent is None
read=http('GET',root,token)
assert len(read['orders'])==1 and read['orders'][0]['state']=='pending'
assert any(n['order_id']==order['id'] for n in read['notices'])
for _ in range(100):
    attempts,sent=status()
    if sent:break
    time.sleep(1)
assert sent and attempts==2
link=WEB+'/#/portal/service?workspace='+ws+'&order='+order['id']
with connect(settings()) as db:
    assert db.execute('select count(*) from uat_provider.mail where recipient=%s and position(%s in body)>0',(email,link)).fetchone()[0]==1
assert len(http('GET',root,token)['orders'])==1
print('PASS draft across login, stale save rejected, temporary SMTP failure, one delivered link after retry, one order',order['transfer_code'])
