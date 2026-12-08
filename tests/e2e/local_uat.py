"""Initialize and serve the persistent, synthetic TrustBook database on loopback."""
import argparse
import base64
import json
import os
from pathlib import Path
import runpy
import shutil
import subprocess
import sys
import time

import psycopg
import yaml

HERE = Path(__file__).resolve().parent
runner = runpy.run_path(str(HERE / 'run-portal.py'))
FE, BE = runner['FE'], runner['BE']
ROOT = Path(os.environ.get('LOCALAPPDATA', Path.home())) / 'TrustBook' / 'uat-5433'
SEED = BE / 'target/trustbook-local/seed'
STATE = ROOT / 'settings.json'
LOGIN = ROOT / 'tai-khoan-uat.txt'
DB, ROLE = 'qn_acc', 'trustbook_uat_local_app'
WEB = 'http://127.0.0.1:9538'
API = 'http://127.0.0.1:8093'
MOCK = 'https://127.0.0.1:9541'


def settings():
    return json.loads(STATE.read_text(encoding='utf-8'))


def connect(cfg):
    conn = psycopg.connect(host='127.0.0.1', port=5433, dbname=DB, user=ROLE, password=cfg['db_password'])
    if conn.execute('select current_database(),inet_server_port(),current_user').fetchone() != (DB, 5433, ROLE):
        conn.close()
        raise RuntimeError('Unexpected local database identity')
    return conn


def application():
    app = yaml.safe_load((BE/'src/main/resources/application.yaml').read_text(encoding='utf-8-sig'))
    db = next(c for c in app['database']['connections'] if c['name'] == 'businessdb')
    return app, db


def init(rewrite_login=False):
    from import_qn_uat import merge
    ROOT.mkdir(parents=True, exist_ok=True)
    _, db = application()
    merge(ROOT,runner,runner['clone_connection'](db),ROLE,settings())
    with connect(settings()) as conn:
        conn.execute('select imported_at from uat_provider.qn_import')
    if not LOGIN.exists() or rewrite_login:
        write_login()


def write_login():
    password=(SEED/'login.txt').read_text(encoding='ascii').strip()
    LOGIN.write_text(f"""TrustBook UAT local · {WEB}/#/tai-khoan-dich-vu
Đăng nhập kế toán qua liên kết trên màn hình mua gói. MST 9900000001, năm 2026.
account_e2e · PO/chủ bốn gói, người lập phiếu, người vận hành ghi nhận chuyển khoản
commerce_reviewer · duyệt phiếu Basic, kế toán đại lý phụ trách khách A, người duyệt thanh toán
Đăng nhập theo email ở màn hình tài khoản mua dịch vụ:
client-a@example.test · đại diện khách A (9900001014)
client-b@example.test · đại diện khách B (9900001015)
pro-a@example.test · người duyệt cho công ty con A (9900001013)
billing@example.test · quản lý thanh toán Basic
viewer@example.test · xem hóa đơn Basic
new-buyer@example.test · chủ hộ thứ hai, gói đã hết hạn
Mật khẩu thử chung: {password}
""", encoding='utf-8-sig')


GMAIL = ROOT / 'gmail.env'
GMAIL_KEYS = ('SPRING_MAIL_HOST', 'SPRING_MAIL_PORT', 'SPRING_MAIL_USERNAME', 'SPRING_MAIL_PASSWORD', 'TRUSTBOOK_MAIL_FROM',
              'TRUSTBOOK_MAIL_FROM_NAME', 'TRUSTBOOK_MAIL_REPLY_TO', 'TRUSTBOOK_MAIL_ALLOW', 'TRUSTBOOK_MAIL_DAILY_LIMIT', 'TRUSTBOOK_OPS_MAIL')


def gmail():
    """Real SMTP settings from %LOCALAPPDATA%/TrustBook/uat-5433/gmail.env (spec 9.4, M8). Never printed, never in the repo."""
    if not GMAIL.exists():
        return {}
    values = {}
    for line in GMAIL.read_text(encoding='utf-8-sig').splitlines():
        if '=' in line and not line.lstrip().startswith('#'):
            key, value = line.split('=', 1)
            if key.strip() in GMAIL_KEYS and value.strip():
                values[key.strip()] = value.strip()
    if not values.get('SPRING_MAIL_USERNAME') or not values.get('SPRING_MAIL_PASSWORD'):
        return {}
    # Synthetic addresses of the test scenarios must never reach a real mail server.
    if not values.get('TRUSTBOOK_MAIL_ALLOW'):
        raise SystemExit('gmail.env needs TRUSTBOOK_MAIL_ALLOW: the real addresses that may receive test mail.')
    values.setdefault('SPRING_MAIL_HOST', 'smtp.gmail.com')
    values.setdefault('SPRING_MAIL_PORT', '587')
    values.setdefault('TRUSTBOOK_MAIL_FROM', values['SPRING_MAIL_USERNAME'])
    values['SPRING_MAIL_PASSWORD'] = values['SPRING_MAIL_PASSWORD'].replace(' ', '')
    values.update(TRUSTBOOK_SMTP_AUTH='true', TRUSTBOOK_SMTP_STARTTLS='true')
    return values


def serve():
    cfg = settings()
    with connect(cfg) as conn:
        conn.execute('select 1 from uat_provider.gateway limit 1')
    app, db = application()
    db.update(url=f'jdbc:postgresql://127.0.0.1:5433/{DB}', username=ROLE,password=cfg['db_password'])
    app['database']['connections']=[db]
    app['spring'].pop('config',None)
    app['server'].update(address='127.0.0.1',port=8093)
    # Every local scenario calls from 127.0.0.1, so the per-IP code limit is raised; the per-email limit stays.
    app.setdefault('trustbook',{}).update({'service-mail':True,'mail-poll-ms':3000,'mail-code-poll-ms':1000,'code-ip-limit':500,'code-global-limit':100000})
    app.setdefault('logging',{})['level']={'root':'WARN'}
    app['app']['jwt']['secret']=base64.b64encode(cfg['jwt'].encode()).decode()
    config = ROOT/'local.yaml'
    config.write_text(yaml.safe_dump(app),encoding='utf-8')
    env = dict(os.environ, KLKT_V2_WEB_ORIGIN=WEB, TRUSTBOOK_SETTLEMENT_KEY=cfg['settlement'],
               TRUSTBOOK_ENROLLMENT_KEY=cfg['enrollment'], TRUSTBOOK_INVOICE_KEY=cfg['invoice'],
               TRUSTBOOK_ADAPTER_URL='http://127.0.0.1:9539', TRUSTBOOK_ADAPTER_TOKEN=cfg['adapter'],
               TRUSTBOOK_GATEWAY_HOST='127.0.0.1', SPRING_MAIL_HOST='127.0.0.1', SPRING_MAIL_PORT='9540',
               TRUSTBOOK_MAIL_FROM='trustbook@example.test', TRUSTBOOK_SERVICE_MAIL='true',
               TRUSTBOOK_COMPANY_NAME='Công ty TNHH TrustBook (UAT)', TRUSTBOOK_COMPANY_TAX='0000000000',
               TRUSTBOOK_COMPANY_ADDRESS='Địa chỉ thử nghiệm', TRUSTBOOK_COMPANY_HOTLINE='0900 000 000',
               TRUSTBOOK_COMPANY_SUPPORT='hotro@example.test', TRUSTBOOK_OPS_MAIL='vanhanh@example.test',
               TRUSTBOOK_MAIL_REPLY_TO='hotro@example.test')
    real = gmail()
    env.update(real)
    print('Mail: ' + ('Gmail ' + real['SPRING_MAIL_USERNAME'] + ', only to ' + real['TRUSTBOOK_MAIL_ALLOW'] if real
                      else 'local test mailbox ' + MOCK + '/uat'), flush=True)
    java = str(Path(env['JAVA_HOME'])/'bin/java') if env.get('JAVA_HOME') else 'java'
    children=[]
    def start(args, cwd, log):
        with (ROOT/log).open('ab') as out:
            proc=subprocess.Popen(args,cwd=cwd,env=env,stdout=out,stderr=out,
                                  creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
        children.append(proc)
        return proc
    # Acquire all listener addresses before touching the jar or other live session files.
    import socket
    for port in (8093,9538,9539,9540,9541):
        with socket.socket() as s:
            s.bind(('127.0.0.1',port))
    stop=ROOT/'stop'
    stop.unlink(missing_ok=True)
    try:
        mock=start([sys.executable,str(HERE/'local_provider.py')],ROOT,'provider.log')
        runner['wait_ready']('http://127.0.0.1:9539/ready',200,mock)
        jar=ROOT/'service.jar'
        shutil.copy2(BE/'target/klktaccouting-v2-2.0.0-SNAPSHOT.jar',jar)
        api=start([java,'-jar',str(jar),'--spring.config.location='+config.as_uri()],ROOT,'spring.log')
        runner['wait_ready'](API+'/api/portal/dashboard',401,api)
        web=start(['node',str(HERE/'serve-portal.cjs'),'8093','9538'],FE,'web.log')
        runner['wait_ready'](WEB,200,web)
        print(WEB,flush=True)
        while not stop.exists():
            if any(child.poll() is not None for child in children):
                raise RuntimeError('Local service exited. See logs in '+str(ROOT))
            time.sleep(1)
    finally:
        for child in reversed(children):
            if child.poll() is None:
                child.terminate()
            child.wait(timeout=20)
        stop.unlink(missing_ok=True)


if __name__=='__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('action',choices=['init','serve','stop','inbox','mail','transfer','approve-book','handover','replace-invoice','confirm-recovery'])
    p.add_argument('values',nargs='*',help='inbox EMAIL | transfer REFERENCE AMOUNT MEMO | approve-book UUID EVIDENCE')
    p.add_argument('--after',type=int,default=0,help='mail: only mail with a larger id')
    p.add_argument('--template',help='mail: template code such as E05 (matched on the subject)')
    p.add_argument('--rewrite-login',action='store_true',help='init: write the login file again (it is kept by default)')
    args=p.parse_args()
    if args.action=='init':
        init(args.rewrite_login)
        print(DB,'5433', LOGIN)
    elif args.action=='serve':
        serve()
    elif args.action=='stop':
        (ROOT/'stop').touch()
    elif args.action in ('inbox','mail'):
        if len(args.values)!=1:
            p.error(args.action+' requires a test email address')
        from uat_mail import wait_mail
        found=wait_mail(args.values[0],args.template,args.after or None)
        if args.action=='mail':
            print(json.dumps({k:found[k] for k in ('id','subject','body','inline')},ensure_ascii=False))
        else:
            print(found['at'],found['body'])
    else:
        from datetime import datetime,timezone
        from urllib.request import Request,urlopen
        from uuid import UUID
        cfg=settings()
        with connect(cfg) as conn:
            conn.execute('select 1 from uat_provider.tax')
        if args.action=='transfer' and len(args.values)==3:
            ref,amount,memo=args.values
            path,header,key='settlements','X-Settlement-Key','settlement'
            with connect(cfg) as conn:
                prior=conn.execute("select source_at from commerce.receipt where source='uat-bank-manual' and reference=%s",(ref,)).fetchone()
            at=prior[0] if prior else datetime.now(timezone.utc)
            data=dict(source='uat-bank-manual',reference=ref,amount=int(amount),memo=memo,
                      sourceAt=at.isoformat())
        elif args.action=='replace-invoice' and len(args.values)==3:
            from local_provider import simulated_order
            case,buyer,address=args.values
            case=str(UUID(case))
            with connect(cfg) as conn:
                record=conn.execute("select r.order_id,a.issued_at from commerce.service_request r left join commerce.invoice_amendment a on r.id=a.case_id where r.id=%s and r.kind='invoice'",(case,)).fetchone()
                if not record or not simulated_order(conn,record[0]):p.error('Requires a simulated invoice request')
                at=record[1] or datetime.now(timezone.utc)
            path,header,key='invoice-feed/'+str(record[0])+'?action=replace','X-Invoice-Key','invoice'
            data=dict(caseId=case,buyer=buyer,address=address,issuedAt=at.isoformat(),reference='DC-UAT-'+case,lookupUrl=MOCK+'/replacement/'+case)
        elif args.action=='handover' and len(args.values)==4:
            import getpass
            origin,receiving,mst,proof=args.values
            path,header,key='book-reviews/'+str(UUID(origin))+'?action=handover','X-Enrollment-Key','enrollment'
            data=dict(receivingCase=str(UUID(receiving)),mst=mst,evidence=proof,operator=getpass.getuser())
        elif args.action in ('approve-book','confirm-recovery') and len(args.values)==2:
            path,header,key='book-reviews/'+str(UUID(args.values[0])),'X-Enrollment-Key','enrollment'
            if args.action=='confirm-recovery':path+='?action=confirm-recovery'
            data=dict(approve=True,evidence=args.values[1])
        else:
            p.error('Unexpected arguments for '+args.action)
        req=Request(API+'/api/commerce/'+path,method="PUT" if args.action=="replace-invoice" else "POST",data=json.dumps(data).encode(),
                    headers={header:cfg[key],'Content-Type':'application/json'})
        with urlopen(req,timeout=10) as res:
            print(res.status,res.read().decode())
