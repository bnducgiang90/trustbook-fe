"""Loopback-only provider simulator for local_uat.py. Never loaded by Spring."""
import asyncio
from datetime import datetime, timedelta, timezone
from email import policy
from email.parser import BytesParser
from html import escape
import xml.etree.ElementTree as ET
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from ipaddress import ip_address
import json
import logging
import re
import secrets
import ssl
import sys
from threading import Thread, Event
from urllib.request import Request, urlopen
from urllib.parse import parse_qs
from uuid import UUID

from local_uat import API, BE, MOCK, ROOT, WEB, connect, settings
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.x509.oid import NameOID

sys.path.insert(0,str(BE/'target/trustbook-local/lib'))
from aiosmtpd.controller import Controller

cfg = settings()


def api(path, method, header, key, body=None):
    payload=json.dumps(body).encode() if body is not None else None
    req=Request(API+'/api/commerce/'+path,method=method,data=payload,
                headers={header:cfg[key],'Content-Type':'application/json'})
    with urlopen(req,timeout=8) as res:
        raw=res.read()
        return json.loads(raw) if raw else None


def simulated_order(conn, oid):
    return conn.execute("""select exists(select from commerce.orders o join public.k_users u on u.u_id=o.created_by
        where o.id=%s and o.offer_version='uat-1' and (u.username='account_e2e' or
        exists(select from uat_provider.mail m where m.recipient=lower(u.email))))""",(oid,)).fetchone()[0]


def issue_invoices(stop):
    while not stop.wait(3):
        try:
            for order in api('invoice-feed','GET','X-Invoice-Key','invoice'):
                oid=order['id']
                with connect(cfg) as conn:
                    if not simulated_order(conn,oid):
                        continue
                api('invoice-feed/'+oid,'PUT','X-Invoice-Key','invoice',
                    {'state':'issued','reference':'HD-UAT-'+oid,'issuedAt':datetime.now(timezone.utc).isoformat(),
                     'lookupUrl':MOCK+'/invoice/'+oid})
        except OSError:
            # The API may still be starting. The feed returns pending records on retry.
            continue


def settle_gateway(oid,amount,ref,at):
    result=api('settlements','POST','X-Settlement-Key','settlement',{'source':'uat-gateway','reference':str(oid),
               'amount':amount,'memo':ref,'sourceAt':at.isoformat()})
    state=result['state']
    with connect(cfg) as conn:
        changed=conn.execute("update uat_provider.gateway set state=%s where id=%s and state not in ('allocated','review')",(state,oid))
        if changed.rowcount:
            conn.execute('insert into uat_provider.gateway_event(session_id,state) values(%s,%s)',(oid,state))
    return state


def reconcile_gateway(stop):
    while not stop.wait(3):
        with connect(cfg) as conn:
            records=conn.execute("""select id,amount,reference,submitted_at from uat_provider.gateway
                where submitted_at is not null and state not in ('allocated','review') order by submitted_at limit 100""").fetchall()
        for args in records:
            try:settle_gateway(*args)
            except OSError:continue


class Mailbox:
    async def handle_DATA(self, server, session, envelope):
        msg=BytesParser(policy=policy.default).parsebytes(envelope.original_content)
        body=msg.get_body(preferencelist=('plain',))
        if body is None:
            return '550 Expected text body'
        html=msg.get_body(preferencelist=('html',))
        inline=sum(1 for part in msg.walk() if part.get_content_maintype()=='image' and part.get('Content-ID'))
        subject=str(msg.get('Subject',''))
        def save():
            with connect(cfg) as conn:
                # Codes (E01, E02) are never failed on purpose; every other mail fails once for a listed address.
                if not subject.startswith(('Mã xác thực','Đặt lại mật khẩu')) and conn.execute(
                    'delete from uat_provider.smtp_fail_once where recipient=any(%s) returning recipient',
                    ([addr.lower() for addr in envelope.rcpt_tos],)).fetchone():
                    return False
                with conn.cursor() as cur:
                    cur.executemany('insert into uat_provider.mail(recipient,body,html,inline,subject) values(%s,%s,%s,%s,%s)',
                                    [(addr.lower(),body.get_content(),html.get_content() if html else None,inline,subject)
                                     for addr in envelope.rcpt_tos])
        if await asyncio.to_thread(save) is False:return '451 Simulated temporary service-mail failure'
        return '250 Stored locally'


class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args):
        pass  # Paths can contain private checkout session IDs.

    def reply(self,code,body='',mime='text/plain; charset=utf-8'):
        data=body.encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type',mime)
        self.send_header('Content-Length',str(len(data)))
        self.send_header('Cache-Control','no-store')
        self.send_header('Referrer-Policy','same-origin')
        self.send_header('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'")
        self.end_headers()
        self.wfile.write(data)

    def page(self,title,fragment):
        self.reply(200,'<!doctype html><html lang="vi"><meta charset="utf-8"><title>'+title+
                   '</title><style>body{font:18px system-ui;max-width:650px;margin:9vh auto;padding:24px;color:#192f42}'
                   'button{font:inherit;padding:8px 18px}</style><main><h1>'+title+'</h1>'+fragment+
                   '<p><a href="'+WEB+'/#/portal/service">Trở về Gói dịch vụ</a></p></main></html>','text/html; charset=utf-8')

    def dispatch(self):
        port=self.server.server_port
        if self.headers.get('Host')!='127.0.0.1:'+str(port):
            return self.reply(403)
        if port==9539:
            if self.path=='/ready' and self.command=='GET':
                return self.reply(200,'ready')
            if not secrets.compare_digest(self.headers.get('Authorization',''),'Bearer '+cfg['adapter']):
                return self.reply(403)
            return self.adapter()
        if self.path=='/uat' or self.path.startswith('/uat?') or self.path=='/uat/transfer':
            return self.tools()
        shown=re.fullmatch(r'/uat/mail/([0-9]{1,12})',self.path)
        if shown and self.command=='GET':
            return self.mail_html(int(shown[1]))
        match=re.fullmatch(r'/(pay|invoice|replacement)/([0-9a-f-]{36})(\.xml)?',self.path)
        if not match:
            return self.reply(404)
        kind,oid=match[1],UUID(match[2])
        if kind in ('invoice','replacement') and self.command=='GET':
            original=oid
            with connect(cfg) as conn:
                if kind=='replacement':
                    link=conn.execute("select order_id from commerce.invoice_amendment where case_id=%s",(oid,)).fetchone()
                    if not link:return self.reply(404)
                    original=link[0]
                if not simulated_order(conn,original):
                    return self.reply(404)
                row=conn.execute("""select i.reference,o.buyer_name,o.transfer_code,o.total,o.tax,i.issued_at,o.buyer_tax,o.address
                    from commerce.invoice_request i join commerce.orders o on o.id=i.order_id
                    where o.id=%s and i.state='issued'""",(original,)).fetchone()
                if row and kind=='replacement':
                    amendment=conn.execute("select reference,buyer_name,address,issued_at from commerce.invoice_amendment where case_id=%s",(oid,)).fetchone()
                    row=(amendment[0],amendment[1],row[2],row[3],row[4],amendment[3],row[6],amendment[2],row[0])
            if not row:
                return self.reply(404)
            labels=('Số hóa đơn','Bên mua','Mã chuyển khoản','Tổng cộng (VND)','Thuế (VND)','Thời điểm phát hành','MST bên mua','Địa chỉ','Hóa đơn gốc')
            if match[3]:
                root=ET.Element('UatInvoice',currency='VND',kind=kind)
                for tag,value in zip(('Reference','Buyer','OrderCode','Total','Tax','IssuedAt','BuyerTaxId','Address','OriginalReference'),row):
                    ET.SubElement(root,tag).text=str(value)
                return self.reply(200,ET.tostring(root,encoding='unicode'),'application/xml; charset=utf-8')
            links='<p><a href="'+self.path+'.xml">Xem XML giả lập</a></p>'
            if kind=='replacement':
                links+='<p><a href="/invoice/'+str(original)+'">Tra cứu hóa đơn gốc</a></p>'
            return self.page('Hóa đơn dịch vụ giả lập',''.join('<p>'+k+' · '+escape(str(v))+'</p>' for k,v in zip(labels,row))+links)
        if kind=='pay':
            return self.payment(oid)
        return self.reply(405)

    # The HTML part of a stored mail, sandboxed: no script, no remote content. Inline cid images do not show here.
    def mail_html(self,mid):
        with connect(cfg) as conn:
            row=conn.execute('select html from uat_provider.mail where id=%s',(mid,)).fetchone()
        if not row or not row[0]:
            return self.reply(404,'Thư không có phần HTML.')
        data=row[0].encode('utf-8')
        self.send_response(200)
        self.send_header('Content-Type','text/html; charset=utf-8')
        self.send_header('Content-Length',str(len(data)))
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Security-Policy',"sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data: cid:")
        self.end_headers()
        self.wfile.write(data)

    # Manual UAT tools: read the local mailbox and send a simulated bank transfer, so testers need no terminal.
    def tools(self):
        note=''
        if self.command=='POST':
            if self.path!='/uat/transfer' or self.headers.get('Origin')!=MOCK:
                return self.reply(403)
            size=int(self.headers.get('Content-Length',0))
            if not 0<size<2000:
                return self.reply(400)
            form={k:v[0].strip() for k,v in parse_qs(self.rfile.read(size).decode('utf-8')).items()}
            amount=int(form.get('amount','0').replace('.','').replace(',','') or 0)
            memo=form.get('memo','')
            ref=form.get('reference') or 'WEB-'+secrets.token_hex(4).upper()
            if amount<=0 or not memo:
                note='<p class="err">Nhập số tiền lớn hơn 0 và nội dung chuyển khoản.</p>'
            else:
                try:
                    state=api('settlements','POST','X-Settlement-Key','settlement',{'source':'uat-bank-manual','reference':ref,
                              'amount':amount,'memo':memo,'sourceAt':datetime.now(timezone.utc).isoformat()})['state']
                    text={'allocated':'Đã ghi vào đơn. Dịch vụ kích hoạt trong khoảng 30 giây.',
                          'review':'Giao dịch không khớp đơn, đã vào hàng chờ Đối soát của vận hành.'}.get(state,state)
                    note='<p class="ok">Tham chiếu <b>'+escape(ref)+'</b>, '+f'{amount:,}'.replace(',','.')+' VND. '+escape(text)+'</p>'
                except OSError as error:
                    note='<p class="err">Không gửi được giao dịch: '+escape(str(error))+'</p>'
        email=parse_qs(self.path.partition('?')[2]).get('email',[''])[0].strip().lower()
        with connect(cfg) as conn:
            if email:
                rows=conn.execute('select id,recipient,received_at,body,subject,html is not null,inline from uat_provider.mail where recipient=%s order by id desc limit 10',(email,)).fetchall()
            else:
                rows=conn.execute('select id,recipient,received_at,body,subject,html is not null,inline from uat_provider.mail order by id desc limit 15').fetchall()
        mails=''.join('<article><p><b>'+escape(r)+'</b> lúc '+escape(at.astimezone().strftime('%H:%M:%S %d/%m/%Y'))+
                      ('<br>Tiêu đề: '+escape(subj) if subj else '')+
                      ('<br><a href="/uat/mail/'+str(mid)+'" target="_blank" rel="noopener">Xem HTML</a>, ảnh nội tuyến: '+str(n) if has_html else '')+
                      '</p><pre>'+escape(b)+'</pre></article>'
                      for mid,r,at,b,subj,has_html,n in rows) or '<p>Chưa có thư.</p>'
        html=('<style>pre{white-space:pre-wrap;background:#f3f5fa;padding:10px;font-size:14px}article{border-top:1px solid #d5dae5;padding-top:6px}'
              'label{display:block;margin:8px 0 2px}input{font:inherit;padding:6px;width:100%;box-sizing:border-box}.ok{color:#1b5e20}.err{color:#b00020}'
              'section{margin-bottom:32px}</style>'
              '<section><h2>Chuyển khoản ngân hàng giả lập</h2>'+note+
              '<form method="post" action="/uat/transfer">'
              '<label>Số tiền (VND)</label><input name="amount" required inputmode="numeric">'
              '<label>Nội dung chuyển khoản (ghi mã đơn TB... để khớp đơn, ghi khác để vào hàng chờ đối soát)</label><input name="memo" required>'
              '<label>Mã tham chiếu ngân hàng (bỏ trống để tự tạo)</label><input name="reference">'
              '<p><button>Gửi giao dịch</button></p></form></section>'
              '<section><h2>Hộp thư thử</h2><form method="get" action="/uat"><label>Lọc theo email</label>'
              '<input name="email" value="'+escape(email)+'"><p><button>Xem thư</button> <a href="/uat">Tất cả thư mới nhất</a></p></form>'+mails+'</section>')
        return self.page('Công cụ UAT',html)

    def adapter(self):
        if self.command=='GET' and re.fullmatch(r'/tax/[0-9-]{10,14}',self.path):
            with connect(cfg) as conn:
                row=conn.execute('select code,name,address,status from uat_provider.tax where code=%s',(self.path[5:],)).fetchone()
            if row:
                return self.reply(200,json.dumps(dict(zip(('taxCode','name','address','status'),row))),'application/json')
            return self.reply(404)
        if self.command=='POST' and self.path=='/checkout':
            body=self.checkout_body()
            with connect(cfg) as conn:
                if not simulated_order(conn,UUID(body['id'])):
                    return self.reply(404)
                row=conn.execute("""insert into uat_provider.gateway(order_id,amount,reference,expires)
                    select id,total-allocated,transfer_code,expires from commerce.orders
                    where id=%s and total-allocated=%s and state='pending' and expires>now()
                    on conflict(order_id,amount) do update set reference=excluded.reference returning id""",
                    (UUID(body['id']),body['amount'])).fetchone()
            if not row:
                return self.reply(409)
            return self.reply(200,json.dumps({'url':MOCK+'/pay/'+str(row[0])}),'application/json')
        return self.reply(404)

    def checkout_body(self):
        # Spring's streaming HTTP client may send the small JSON request as chunks.
        if self.headers.get('Transfer-Encoding','').lower()=='chunked':
            data=bytearray()
            while True:
                size=int(self.rfile.readline(80).split(b';',1)[0].strip(),16)
                if size<0 or len(data)+size>4096:
                    raise ValueError('Invalid chunk size')
                if size==0:
                    break
                data.extend(self.rfile.read(size))
                if self.rfile.read(2)!=b'\r\n':
                    raise ValueError('Invalid chunk')
        else:
            size=int(self.headers.get('Content-Length',0))
            if not 1<=size<=4096:
                raise ValueError('Invalid length')
            data=self.rfile.read(size)
        return json.loads(data)

    def payment(self,oid):
        submit=self.command=='POST'
        if submit and self.headers.get('Origin')!=MOCK:
            return self.reply(403)
        choice=None
        if submit:
            size=int(self.headers.get('Content-Length',0))
            if not 0<size<80:
                return self.reply(400)
            choice=parse_qs(self.rfile.read(size).decode()).get('result',[''])[0]
            if choice not in ('pay','delayed','processing','declined'):
                return self.reply(400)
        with connect(cfg) as conn:
            row=conn.execute("""select reference,amount,state,expires,submitted_at from uat_provider.gateway
                                where id=%s for update""",(oid,)).fetchone()
            if not row:
                return self.reply(404)
            ref,amount,state,expires,at=row
            final=state in ('allocated','review')
            if not final and at is None and expires<=datetime.now(timezone.utc):
                return self.reply(410,'Phiên thanh toán đã hết hạn.')
            if not final and choice in ('processing','declined') and at is None:
                state=choice
                conn.execute('update uat_provider.gateway set state=%s where id=%s',(state,oid))
                conn.execute('insert into uat_provider.gateway_event(session_id,state) values(%s,%s)',(oid,state))
            if not final and choice in ('pay','delayed') and at is None:
                at=conn.execute('update uat_provider.gateway set submitted_at=now() where id=%s returning submitted_at',(oid,)).fetchone()[0]
        if choice=='pay' and not final:
            state=settle_gateway(oid,amount,ref,at)
        message={'allocated':'Đã ghi nhận thanh toán thử.','review':'Giao dịch thử đang chờ đối soát.',
                 'processing':'Cổng đang xử lý. Đơn vẫn chờ thanh toán.',
                 'declined':'Cổng đã từ chối. Có thể thử thanh toán lại.'}.get(state,'')
        if choice=='delayed' and not final:message='Cổng đã nhận tiền. Đang chờ đối soát bù.'
        action='<p>'+message+'</p>'
        if state not in ('allocated','review'):
            action+=('<form method="post"><button name="result" value="pay">Xác nhận thanh toán thử</button> '
                     '<button name="result" value="processing">Mô phỏng đang xử lý</button> '
                     '<button name="result" value="delayed">Mô phỏng thiếu callback</button> <button name="result" value="declined">Mô phỏng từ chối</button></form>')
        return self.page('Cổng thanh toán giả lập','<p>'+escape(ref)+' · '+f'{amount:,}'.replace(',','.')+' VND</p>'+action)

    def do_GET(self):
        try:
            self.dispatch()
        except (ValueError,KeyError):
            self.reply(400)
        except Exception:
            logging.exception('Local provider request failed')
            self.reply(503,'Dịch vụ giả lập tạm gián đoạn.')

    do_POST=do_GET


def tls():
    keyfile,certfile=ROOT/'provider.key',ROOT/'provider.crt'
    now=datetime.now(timezone.utc)
    if not (keyfile.exists() and certfile.exists()) or x509.load_pem_x509_certificate(certfile.read_bytes()).not_valid_after_utc<now+timedelta(days=1):
        key=rsa.generate_private_key(public_exponent=65537,key_size=2048)
        name=x509.Name([x509.NameAttribute(NameOID.COMMON_NAME,'TrustBook Local UAT')])
        cert=(x509.CertificateBuilder().subject_name(name).issuer_name(name).public_key(key.public_key())
              .serial_number(x509.random_serial_number()).not_valid_before(now-timedelta(minutes=5))
              .not_valid_after(now+timedelta(days=180)).add_extension(
                  x509.SubjectAlternativeName([x509.IPAddress(ip_address('127.0.0.1'))]),critical=False).sign(key,hashes.SHA256()))
        keyfile.write_bytes(key.private_bytes(serialization.Encoding.PEM,serialization.PrivateFormat.PKCS8,serialization.NoEncryption()))
        certfile.write_bytes(cert.public_bytes(serialization.Encoding.PEM))
    ctx=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    ctx.load_cert_chain(certfile,keyfile)
    return ctx


if __name__=='__main__':
    with connect(cfg) as conn:
        conn.execute('select 1 from uat_provider.tax')
    private=ThreadingHTTPServer(('127.0.0.1',9539),Handler)
    public=ThreadingHTTPServer(('127.0.0.1',9541),Handler)
    public.socket=tls().wrap_socket(public.socket,server_side=True)
    smtp=Controller(Mailbox(),hostname='127.0.0.1',port=9540,data_size_limit=2*1024*1024)
    smtp.start()
    stop=Event()
    Thread(target=reconcile_gateway,args=(stop,),daemon=True).start()
    Thread(target=issue_invoices,args=(stop,),daemon=True).start()
    Thread(target=public.serve_forever,daemon=True).start()
    try:
        private.serve_forever()
    finally:
        stop.set()
        public.shutdown()
        smtp.stop()
