"""Read, trace and hand off reports as the four synthetic business roles."""
import json,runpy,sys,uuid
from datetime import date,timedelta
from pathlib import Path
from local_uat import LOGIN,connect,settings
b=runpy.run_path(str(Path(__file__).with_name('local-books.py')))
http,login,view=b['http'],b['login'],b['view']
basic,agency,mini=b['basic'],b['agency'],b['mini']
def main():
    owner=login('account_e2e')
    name='basic-director-uat@example.test'
    with connect(settings()) as db:
        exists=db.execute("select exists(select from k_users where username=%s)",(name,)).fetchone()[0]
    if not exists:
        pwd=LOGIN.read_text('utf-8-sig').split('Mật khẩu thử chung: ')[1].strip()
        http('POST','/portal/access/users',owner,basic,{'username':name,'email':name,'password':pwd,'name':'Đại diện SME UAT'})
    for mst,recipient,form in [(basic,name,'dnn-b02'),(agency,'client-a@example.test','tax-vat'),(mini,'','tax-household')]:
        who=login(recipient) if recipient else owner
        if mst!=mini:
            metrics=view(who,mst,'dashboard')[0]
            assert metrics['linked_documents']>=2
            balance=next(r for r in view(who,mst,'balance') if r['account']=='331')
            assert int(float(balance['credit']))-int(float(balance['debit']))==17000000
            movements=view(who,mst,'ledger',query='&ref=331')
            for row in movements:
                ref=row['document_id']
                assert view(who,mst,'documents',query='&ref='+ref) and view(who,mst,'entries',query='&ref='+ref)
            recon=view(owner,mst,'reconciliation')
            history=str(uuid.uuid4())
            http('PUT','/portal/work/reconciliations/'+history,owner,mst,{'version':0,'date':'2026-11-30','title':'Đối chiếu UAT tháng 11','details':{'lines':recon,'note':'So sánh sổ với chứng từ'}})
            assert any(r['id']==history for r in http('GET','/portal/work/reconciliations',owner,mst))
        records=http('GET','/portal/work/reports',owner,mst)
        record=next(r for r in records if json.loads(r['payload']).get('form')==form)
        detail=json.loads(record['payload'])
        if mst==basic:
            line=next(l for l in detail['lines'] if l['code']=='24')
            assert int(line['value'])==100000 and line['source']!='Nhập tay'
        else: assert detail['filingState']=='ready'
        expiry=str(date.today()+timedelta(days=7))
        shared=http('POST','/portal/shares',owner,mst,{'reportId':record['id'],'validUntil':expiry,'recipientEmail':recipient})
        snapshot=http('GET','/portal/shares/'+shared['id'],who,mst)
        assert json.loads(snapshot['payload'])['lines']==detail['lines']
        if mst==agency: http('GET','/portal/shares/'+shared['id'],login('client-b@example.test'),mst,expect=(403,404))
        print(mst,form,'hồ sơ',record['id'],'liên kết',shared['id'])
    print('PASS tổng quan, tổng hợp, nguồn, lịch sử đối chiếu, bộ báo cáo cho đại diện DN, khách đại lý và hộ')
if __name__=='__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    main()
