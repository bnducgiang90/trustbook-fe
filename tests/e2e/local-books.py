"""Run production business APIs with synthetic, scoped records on local qn_acc."""
import concurrent.futures
import json
import sys
import uuid
from datetime import date
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request,urlopen
from local_uat import WEB,LOGIN,connect,settings

basic,agency,mini='9900000001','9900001014','9900001011'
def http(method,path,token=None,mst=None,data=None,expect=(200,)):
    headers={'Content-Type':'application/json','X-Portal-Year':'2026'}
    if token: headers['Authorization']='Bearer '+token
    if mst: headers['X-Portal-Unit']=mst
    req=Request(WEB+'/api'+path,method=method,headers=headers,data=json.dumps(data).encode() if data is not None else None)
    try:
        with urlopen(req,timeout=15) as res: status,body=res.status,res.read()
    except HTTPError as e: status,body=e.code,e.read()
    if status not in expect: raise AssertionError((method,path,status,body[:400]))
    return json.loads(body) if body else {}
def login(user):
    password=LOGIN.read_text('utf-8-sig').split('Mật khẩu thử chung: ')[1].strip()
    return http('POST','/auth/login',data={'username':user,'password':password,'financialYear':2026})['accessToken']
def view(token,mst,name,month=11,query=''):
    return http('GET',f'/portal/{name}?from=2026-{month}-01&to=2026-{month}-28&size=500'+query,token,mst)['rows']
def main():
    owner,reviewer=login('account_e2e'),login('commerce_reviewer')
    with connect(settings()) as db:
        assert db.execute('select current_database(),inet_server_port()').fetchone()==('qn_acc',5433)
    for kind,dr,cr,qty,amount in [('tangtaisan','211','101',2,2400000),('khauhaotaisan','642','214',2,100000),('giamtaisan','101','211',1,1200000)]:
        doc=str(uuid.uuid5(uuid.NAMESPACE_URL,'qn-unit-asset-202612-'+kind))
        data={'id':doc,'kind':kind,'day':'2026-12-06','title':'UAT thẻ máy tính · '+kind,'payload':{'currency':'VND',
            'entries':[{'debit':dr,'credit':cr,'amount':str(amount)}],
            'assets':[{'code':'UATTS01','warehouse':'UT','group':'TS','account':'211','quantity':qty,'value':amount,'entry':1}]}}
        result=http('POST','/portal/voucher-reviews',owner,basic,data)
        url='/portal/voucher-reviews/'+doc
        if result['state']=='pending':
            result=http('POST',url,reviewer,basic,{'version':result['version'],'action':'approve'})
        if result['state']=='approved':
            decision={'version':result['version'],'action':'post'}
            with concurrent.futures.ThreadPoolExecutor(max_workers=2) as users:
                for r in users.map(lambda _:http('POST',url,reviewer,basic,decision),range(2)): assert r['state']=='posted'
        r=next(r for r in http('GET','/portal/voucher-reviews',reviewer,basic) if r['id']==doc)
        assert [e['action'] for e in json.loads(r['history'])].count('post')==1
        lines=view(owner,basic,'entries',12,'&ref='+r['header_id'])
        assert len(lines)==1 and int(float(lines[0]['amount']))==amount
        print(kind,r['header_id'],amount)
    assets=view(owner,basic,'assets')
    assert any(r['code']=='UATTS01' for r in assets)
    assert len([r for r in view(owner,basic,'assetmoves',12) if r['code']=='UATTS01'])==2
    assert any(r['code']=='UATTS01' and int(float(r['amount']))==100000 for r in view(owner,basic,'allocations',12))
    inventory=next(r for r in view(owner,basic,'inventory') if r['code']=='HH01')
    assert int(float(inventory['incoming']))==10
    for mst in (agency,mini):
        target=reviewer if mst==agency else owner
        inv={'seller':'9900007111','buyer':mst,'form':'1','series':'UAT26','number':'E67'+mst[-4:],
            'date':'2026-12-05','partner':'NCC đối chiếu UAT','net':20000,'tax':2000,'gross':22000,'currency':'VND',
            'lines':[{'name':'Vật tư UAT','quantity':'2','price':'10000','net':'20000'}]}
        http('POST','/portal/inbox/import',target,mst,inv)
        assert not http('POST','/portal/inbox/import',target,mst,inv)['created']
        http('POST','/portal/inbox/import',target,mst,dict(inv,gross=23000),expect=(409,))
        http('POST','/portal/inbox/import',target,mst,dict(inv,buyer='9900007555'),expect=(400,))
        row=next(r for r in view(target,mst,'inbox',12) if r['code']==inv['number'])
        assert row['check_result']=='Khớp tổng tiền' and json.loads(row['invoice_lines'])[0]['name']=='Vật tư UAT'
        key={k:inv[k] for k in ('seller','form','series','number')}
        dr=http('POST','/portal/inbox/draft',target,mst,key)['id']
        assert dr==http('POST','/portal/inbox/draft',target,mst,key)['id']
        print('Inbox XML/JSON và nháp',mst,dr)
    for mst in (basic,agency):
        header=next(r['document_id'] for r in view(owner,mst,'documents') if r['document_id'].startswith('PN'))
        assert any(r['credit_account']=='331' for r in view(owner,mst,'entries',query='&ref='+header))
        balance=next(r for r in view(owner,mst,'balance') if r['account']=='331')
        assert int(float(balance['credit']))-int(float(balance['debit']))==17000000
        assert any(r['document_id']==header for r in view(owner,mst,'ledger',query='&ref=331'))
        assert any(r['account']=='331' and r['status']=='Khớp' for r in view(owner,mst,'reconciliation'))
    rows=http('GET','/portal/access/units',owner)
    assert {r['mst']:r['mode'] for r in rows if r['mst'] in (basic,agency,mini)}=={basic:'sme',agency:'sme',mini:'household'}
    # Sign-off for the Pro company uses an independent signer, scoped only to company A.
    pro='9900001013'
    signer_name='pro-sign-uat@example.test'
    with connect(settings()) as db:
        exists=db.execute("select exists(select from k_users where username=%s)",(signer_name,)).fetchone()[0]
    if not exists:
        password=LOGIN.read_text('utf-8-sig').split('Mật khẩu thử chung: ')[1].strip()
        http('POST','/portal/access/users',owner,pro,{'username':signer_name,'password':password,'email':signer_name,'name':'Người ký UAT công ty A'})
    http('PUT','/portal/access/people',owner,pro,{'username':signer_name,'role':'accountant'})
    http('PUT','/portal/voucher-reviews/assignment',owner,pro,{'username':signer_name,'reviewer':True,'signer':True})
    doc=str(uuid.uuid5(uuid.NAMESPACE_URL,'qn-pro-A-independent-signature-202612'))
    payload={'id':doc,'kind':'chungtughiso','day':'2026-12-06','title':'UAT Pro · ký cấp hai',
        'payload':{'entries':[{'debit':'112','credit':'411','amount':'15000'}]}}
    r=http('POST','/portal/voucher-reviews',owner,pro,payload)
    chief=login('pro-a@example.test')
    point='/portal/voucher-reviews/'+doc
    if r['state']=='pending':
        r=http('POST',point,chief,pro,{'action':'approve','version':r['version']})
        http('POST',point,chief,pro,{'action':'post','version':r['version']},expect=(400,))
        http('POST',point,chief,pro,{'action':'sign','version':r['version']},expect=(403,))
        r=http('POST',point,login(signer_name),pro,{'action':'sign','version':r['version']})
        http('POST',point,chief,pro,{'action':'post','version':r['version']})
    r=next(x for x in http('GET','/portal/voucher-reviews',chief,pro) if x['id']==doc)
    assert r['signed_by']!=r['approved_by'] and r['state']=='posted'
    print('Pro A ký cấp hai',r['header_id'])
    obligation=str(uuid.uuid5(uuid.NAMESPACE_URL,'qn-hkd-debt-202612'))
    cash=str(uuid.uuid5(uuid.NAMESPACE_URL,'qn-hkd-debt-payment-202612'))
    path='/commerce/cash/'+mini
    http('POST',path+'/dues',owner,data={'id':obligation,'day':'2026-12-02','direction':'receipt','amount':100000,'partner':'Khách thử tháng 12'})
    settle={'id':cash,'day':'2026-12-04','direction':'receipt','amount':30000,'memo':'Thu một phần hóa đơn hộ','dueId':obligation}
    for _ in range(2): http('POST',path,owner,data=settle)
    http('POST',path,owner,data=dict(settle,id=str(uuid.uuid4()),amount=80000),expect=(409,))
    dues=http('GET',path+'/dues?month=2026-12',owner)
    assert int(next(x for x in dues if x['id']==obligation)['remaining'])==70000
    print('Hộ phải thu 100000, đã thu 30000, còn 70000')
    legacy_id=str(uuid.uuid5(uuid.NAMESPACE_URL,'qn-local-legacy-cash-dec26'))
    legacy={'requestId':legacy_id,'loaiChungTu':'phieuchitienmat','nhatKyChung':{'chungTu':{'ngay':'06/12/2026','noiDung':'UAT màn nhập cũ'},'thongTinKhachHang':{}},
        'hachToanData':[{'tkNo':'811','tkCo':'1111','soTien':12500}]}
    invalid_cash=dict(legacy,requestId=str(uuid.uuid4()),hachToanData=[{'tkNo':'642','tkCo':'331','soTien':12500}])
    http('POST','/core/upsert-tax-doc',owner,data=invalid_cash,expect=(400,))
    res=http('POST','/core/upsert-tax-doc',owner,data=legacy)
    assert res['errorCode']=='000' and res['data']['hdr_id']==legacy_id
    r=next(r for r in http('GET','/portal/voucher-reviews',reviewer,basic) if r['id']==legacy_id)
    for action,state in [('approve','pending'),('post','approved')]:
        if r['state']==state: r=http('POST','/portal/voucher-reviews/'+legacy_id,reviewer,basic,{'action':action,'version':r['version']})
    assert r['state']=='posted'
    # Keep the locked period away from the pilot's active months.
    http('PUT','/portal/voucher-reviews/period',owner,basic,{'month':'2026-10-01','open':False})
    invalid={'id':str(uuid.uuid4()),'kind':'chungtughiso','day':'2026-10-09','title':'UAT kỳ khóa','payload':{'entries':[{'debit':'100','credit':'101','amount':100}]}}
    http('POST','/portal/voucher-reviews',owner,basic,invalid,expect=(400,))
    for mst in (basic,agency):
        actor=owner
        payload={'id':str(uuid.uuid5(uuid.NAMESPACE_URL,'qn-pending-three-lines-'+mst)),'kind':'chungtughiso','day':'2026-12-10','title':'UAT rà ba dòng trước ghi',
            'payload':{'entries':[{'debit':'156','credit':'331','amount':'10000000'},{'debit':'156','credit':'331','amount':'10000000'},{'debit':'1331','credit':'331','amount':'2000000'}]}}
        res=http('POST','/portal/voucher-reviews',actor,mst,payload)
        q=http('GET','/portal/voucher-reviews',reviewer,mst)
        pending=next(r for r in q if r['id']==res['id'])
        assert pending['state']=='pending' and sum(int(l['amount']) for l in json.loads(pending['body'])['entries'])==22000000
    openings=view(owner,basic,'openingcheck')
    print('Đối chiếu số dư đầu kỳ sổ Basic:',len(openings),'dòng ngoại lệ; màn nhập cũ, khóa kỳ và nháp 22 triệu đạt')
    spaces=http('GET','/commerce/workspaces',owner)
    wid=next(r['id'] for r in spaces if r['plan']=='Basic')
    base='/commerce/workspaces/'+wid+'/requests'
    case=http('POST',base,owner,data={'kind':'reconcile','email':'uat@example.test','plan':'Basic','description':'UAT đối soát hai giao dịch thử'})['id']
    for state,note in [('working','Đã đối chiếu ngân hàng thử'),('resolved','Đã xác minh hai giao dịch')]:
        http('POST',base+'/'+case,owner,data={'state':state,'note':note})
    detail=http('GET','/commerce/workspaces/'+wid,owner)
    row=next(c for c in detail['cases'] if c['id']==case)
    assert row['handler'] and len(json.loads(row['timeline']))==2
    print('PASS tài sản, phân bổ, tồn kho, hai bộ hóa đơn, phạm vi, sổ và công nợ, lịch sử hỗ trợ',case)
if __name__=='__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    main()
