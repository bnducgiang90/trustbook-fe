"""Merge synthetic TrustBook UAT data into qn_acc. Keep the business tables in public."""
import os
import subprocess
from datetime import datetime

import psycopg
from psycopg import sql


def merge(root, runner, admin, role, cfg):
    source_db='trustbook_uat_local'
    target_db='qn_acc'
    env=dict(os.environ,PGHOST='127.0.0.1',PGPORT='5433',PGDATABASE=source_db,
             PGUSER=role,PGPASSWORD=cfg['db_password'],PGOPTIONS='-c default_transaction_read_only=on',PGCLIENTENCODING='UTF8')
    def migrate(dest):
        for name in ('uat-workflow.sql', 'commerce-v2.sql', 'commerce-v3.sql', 'product-v1.sql', 'catalog-template-tt99.sql', 'product-v2.sql', 'product-v3.sql', 'product-v4.sql', 'product-v5.sql'):
            script=(runner['BE']/'src/main/resources/db'/name).read_text(encoding='utf-8')
            dest.execute('\n'.join(line for line in script.splitlines() if line.strip() not in ('BEGIN;','COMMIT;')))
        dest.execute("""insert into purchase.period(mst,month,is_open)
            select p.mst,date '2026-12-01',true from purchase.unit p join commerce.unit c using(mst)
            where p.mst in ('9900000001','9900001013','9900001014') on conflict do nothing""")
        dest.execute("""insert into public.tbldmtaikhoan(mst,sohieutk,ten_tk,du_no_dau_ky,du_co_dau_ky,trang_thai)
            select c.mst,f.code,f.name,0,0,1 from commerce.unit c cross join
            (values ('1111','Tiền mặt VND'),('811','Chi phí khác'),('156','Hàng hóa'),('331','Phải trả người bán'),('1331','Thuế GTGT được khấu trừ'),('211','Tài sản cố định'),('214','Hao mòn tài sản'),('642','Chi phí quản lý')) f(code,name)
            where c.mst='9900000001' and not exists(select from public.tbldmtaikhoan a where a.mst=c.mst and a.sohieutk=f.code)""")
        dest.execute("""insert into public.tbldmtaisan(mst,sohieutk,ma_kho,ma_nhom,ma_taisan,ten_taisan,dvt,
            soluong_dauky,nguyengia,haomon_luyke,giatri_conlai,trang_thai)
            select mst,'211','UT','TS','UATTS01','Máy tính UAT','Cái',0,0,0,0,1 from commerce.unit c
            where mst='9900000001' and not exists(select from public.tbldmtaisan t where t.mst=c.mst and ma_taisan='UATTS01')""")
        app=sql.Identifier(role)
        dest.execute("create table if not exists uat_provider.smtp_fail_once(recipient text primary key)")
        dest.execute(sql.SQL('grant select,insert,delete on uat_provider.smtp_fail_once to {}').format(app))
        dest.execute(sql.SQL('grant select,insert,update,delete on commerce.setup_draft to {}').format(app))
        dest.execute(sql.SQL('grant select,insert on commerce.invoice_amendment to {}').format(app))
        dest.execute(sql.SQL('grant select,insert,update on commerce.notice_mail to {}').format(app))
        dest.execute(sql.SQL('grant select,insert,delete on portal_v2.voucher_signer to {}').format(app))
        dest.execute(sql.SQL('grant update on commerce.household_due to {}').format(app))
        dest.execute(sql.SQL('grant select,insert on commerce.household_due,commerce.handover to {}').format(app))
        dest.execute(sql.SQL('grant select,insert,update on portal_v2.voucher_review to {}').format(app))
        # commerce-v2.sql: quotes, operators and the operations log (BA spec G02, G12).
        dest.execute(sql.SQL('grant select,insert,update on commerce.quote,commerce.operator,commerce.receipt_case,commerce.plan_copy to {}').format(app))
        dest.execute(sql.SQL('grant select,insert on commerce.ops_log to {}').format(app))
        dest.execute(sql.SQL('grant usage on sequence commerce.ops_log_id_seq to {}').format(app))
        # Catalog screens write through sp_cate_upsert and sp_cate_update_status with the caller's rights.
        dest.execute(sql.SQL('grant insert,update on public.tbldmkhachhang,public.tbldmnhacungcap,public.tbldmtaisan,public.tbldmchiphi_tratruoc,public.tbldmvattu_hanghoa,public.tbldmkhohang,public.tbldmnhomhang,public.tbldmtaikhoan,public.tbldmtaikhoan_chitiet to {}').format(app))
        # commerce-v3.sql: signup limits, receiving accounts, transfer reports and entries, mail queue.
        dest.execute(sql.SQL('grant select,insert,update on commerce.bank_account,commerce.payment_claim,commerce.payment_entry,commerce.refund,commerce.mail_outbox,commerce.mail_bounce,commerce.billing_profile,commerce.notice_read to {}').format(app))
        dest.execute(sql.SQL('grant select,insert on commerce.payment_file,commerce.payment_entry_file to {}').format(app))
        dest.execute(sql.SQL('grant select,insert,delete on commerce.rate_event to {}').format(app))
        dest.execute(sql.SQL('grant usage on sequence commerce.mail_outbox_id_seq to {}').format(app))
        # product-v1.sql: manual service invoices, first-run checklist, staff notices, catalog seeding.
        dest.execute(sql.SQL('grant select,insert on commerce.invoice_file to {}').format(app))
        dest.execute(sql.SQL('grant select,insert,update,delete on portal_v2.unit_onboarding,commerce.staff_notice,commerce.staff_notice_read to {}').format(app))
        dest.execute(sql.SQL('grant usage on sequence commerce.staff_notice_id_seq to {}').format(app))
        dest.execute(sql.SQL('grant select on public.dm_template,public.dm_template_account,public.dm_template_currency,public.dm_template_warehouse to {}').format(app))
        dest.execute(sql.SQL('grant execute on function public.sp_seed_unit_catalog(text,text,text) to {}').format(app))
        # product-v2.sql: profile, session end, access history, transfer codes, failed sign-ins.
        dest.execute(sql.SQL('grant select,insert,update,delete on portal_v2.user_avatar,portal_v2.user_profile,portal_v2.user_session,portal_v2.action_code,portal_v2.login_failure to {}').format(app))
        dest.execute(sql.SQL('grant select,insert on portal_v2.access_log to {}').format(app))
        dest.execute(sql.SQL('grant usage on sequence portal_v2.access_log_id_seq,portal_v2.login_failure_id_seq to {}').format(app))
        # product-v3.sql: staff roles and passes, book request papers.
        dest.execute(sql.SQL('grant select,insert,update,delete on commerce.staff,commerce.staff_pass,commerce.unit_request_file,commerce.operator to {}').format(app))
        # product-v4.sql: period and opening locks, voucher history, bell state, trials.
        dest.execute(sql.SQL('grant select,insert,update,delete on portal_v2.period_lock,portal_v2.opening_lock,portal_v2.notice_state to {}').format(app))
        dest.execute(sql.SQL('grant select,insert on portal_v2.period_log,portal_v2.opening_log,portal_v2.voucher_history,commerce.trial to {}').format(app))
        dest.execute(sql.SQL('grant usage on sequence portal_v2.period_log_id_seq,portal_v2.opening_log_id_seq,portal_v2.voucher_history_id_seq to {}').format(app))
        # The local mailbox keeps the HTML part and the number of inline images of each mail.
        dest.execute('alter table uat_provider.mail add column if not exists html text')
        dest.execute('alter table uat_provider.mail add column if not exists inline integer not null default 0')
        dest.execute('alter table uat_provider.mail add column if not exists subject text')
        # UAT receives with a real NAPAS BIN so the QR can be scanned; the account number stays a test number.
        dest.execute("update commerce.bank_account set bin='970436' where state='active' and bin is null")
        dest.execute("update commerce.orders o set bank_bin=b.bin,bank_account_id=b.id from commerce.bank_account b where b.state='active' and o.bank_bin is null and o.state in ('pending','confirming')")
        dest.execute(sql.SQL('grant insert on public.tblchungtu_dtl_xuatvattu,public.tblchungtu_dtl_hoadon_banra,public.tblchungtu_dtl_tangtaisan,public.tblchungtu_dtl_giamtaisan,public.tblchungtu_dtl_khaohao to {}').format(app))
    def ident_list(names):
        return sql.SQL(',').join(map(sql.Identifier,names))
    with psycopg.connect(host='127.0.0.1',port=5433,dbname=target_db,
                         user=admin['PGUSER'],password=admin['PGPASSWORD']) as dest:
        if dest.execute('select current_database(),inet_server_port()').fetchone()!=(target_db,5433):
            raise RuntimeError('Unexpected destination')
        dest.execute('select pg_advisory_xact_lock(5433,9538)')
        if dest.execute("select to_regclass('uat_provider.qn_import') is not null").fetchone()[0]:
            migrate(dest)
            return
        for schema in ('commerce','purchase','uat_provider'):
            if dest.execute('select to_regnamespace(%s)',(schema,)).fetchone()[0]:
                raise RuntimeError('Existing schema requires a merge review: '+schema)
        backup=root/('qn_acc-before-uat-'+datetime.now().strftime('%Y%m%d-%H%M%S')+'.dump')
        subprocess.run([runner['tool']('pg_dump'),'-Fc','-f',str(backup)],env=dict(admin,PGDATABASE=target_db),check=True)
        with psycopg.connect(host='127.0.0.1',port=5433,dbname=source_db,user=role,
                             password=cfg['db_password'],options=env['PGOPTIONS']) as src:
            src.execute('set transaction isolation level repeatable read read only')
            snapshot=src.execute('select pg_export_snapshot()').fetchone()[0]
            dump=subprocess.check_output([runner['tool']('pg_dump'),'--no-owner','--no-acl','--inserts',
                '--snapshot',snapshot,'-n','commerce','-n','purchase','-n','uat_provider'],env=env,encoding='utf-8')
            # pg_dump 18 wraps scripts in psql-only restrict/unrestrict meta-commands.
            dest.execute('\n'.join(l for l in dump.splitlines() if not l.startswith(('\\restrict ','\\unrestrict '))))
            dest.execute("set local search_path=public")
            portal=(runner['BE']/'src/main/resources/db/portal-v2.sql').read_text(encoding='utf-8')
            dest.execute('\n'.join(l for l in portal.splitlines() if l.strip() not in ('BEGIN;','COMMIT;')))
            dest.execute('alter table portal_v2.report_share add column if not exists recipient_id text')
            tables=src.execute("""select table_schema,table_name from information_schema.tables t
                where table_type='BASE TABLE' and (table_schema='portal_v2' or (table_schema='public' and
                (table_name in ('k_orgs','k_users') or exists(select from information_schema.columns c
                  where c.table_schema=t.table_schema and c.table_name=t.table_name and c.column_name='mst'))))
                order by table_schema desc,table_name""").fetchall()
            for schema,table in tables:
                target=sql.Identifier(schema,table)
                if not src.execute(sql.SQL('select exists(select from {} limit 1)').format(target)).fetchone()[0]:
                    continue
                cols=[r[0] for r in src.execute("""select column_name from information_schema.columns
                    where table_schema=%s and table_name=%s order by ordinal_position""",(schema,table))]
                if schema=='public' and 'mst' in cols:
                    if src.execute(sql.SQL("select exists(select from {} where mst is null or mst not like '990000%')").format(target)).fetchone()[0]:
                        raise RuntimeError('Unexpected fixture scope: '+table)
                    if dest.execute(sql.SQL("select exists(select from {} where mst like '990000%')").format(target)).fetchone()[0]:
                        raise RuntimeError('Target already contains a fixture MST: '+table)
                if table in ('k_orgs','k_users'):
                    cols.remove('id')
                fields=ident_list(cols)
                dest.execute(sql.SQL('create temp table incoming on commit drop as select {} from {} with no data').format(fields,target))
                with src.cursor().copy(sql.SQL('copy {} ({}) to stdout').format(target,fields)) as reader:
                    with dest.cursor().copy('copy incoming from stdin') as writer:
                        for chunk in reader:
                            writer.write(chunk)
                if table=='k_users':
                    dest.execute('update incoming i set org_id=g.id from public.k_orgs g where g.u_id=i.org_u_id')
                    if dest.execute("""select exists(select from incoming i left join public.k_orgs g
                        on (g.id,g.u_id)=(i.org_id,i.org_u_id) where g.id is null) or exists(
                        select from incoming i join public.k_users u on lower(i.username)=lower(u.username)
                        or lower(i.email)=lower(u.email))""").fetchone()[0]:
                        raise RuntimeError('User or organization conflict')
                dest.execute(sql.SQL('insert into {} ({}) select {} from incoming').format(target,fields,fields))
                dest.execute('drop table pg_temp.incoming')
        app=sql.Identifier(role)
        for schema in ('portal_v2','purchase','commerce','uat_provider'):
            ns=sql.Identifier(schema)
            dest.execute(sql.SQL('grant usage on schema {} to {}').format(ns,app))
            dest.execute(sql.SQL('grant select, insert, update, delete on all tables in schema {} to {}').format(ns,app))
            dest.execute(sql.SQL('grant usage, select on all sequences in schema {} to {}').format(ns,app))
        dest.execute(sql.SQL('grant select on all tables in schema public to {}').format(app))
        writable=['k_orgs','k_users','tbldmnamtaichinh','tblchungtu_hdr','tblchungtu_dtl_hachtoan',
                  'tblchungtu_dtl_nhapvattu','tblchungtu_dtl_hoadon','tblgiaodich_taikhoan','tblgiaodich_vattu','tblgiaodich_ngoaite']
        dest.execute(sql.SQL('grant insert, update on {} to {}').format(ident_list(writable),app))
        dest.execute(sql.SQL('grant usage on sequence k_orgs_id_seq1,k_users_id_seq1 to {}').format(app))
        dest.execute('create table uat_provider.qn_import(imported_at timestamptz default now(),source_database text not null)')
        dest.execute('insert into uat_provider.qn_import(source_database) values (%s)',(source_db,))
        dest.execute(sql.SQL('grant select on uat_provider.qn_import to {}').format(app))
        migrate(dest)
        print('Pre-import backup:',backup)
