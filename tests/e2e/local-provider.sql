-- Run once, in the same transaction as the synthetic dump restore.
DO $$ BEGIN
    IF current_database() <> 'trustbook_uat_local' OR inet_server_port() <> 5433 THEN
        RAISE EXCEPTION 'Requires the dedicated local UAT database';
    END IF;
END $$;
CREATE SCHEMA uat_provider;
CREATE TABLE uat_provider.tax (
    code text PRIMARY KEY, name text NOT NULL, address text NOT NULL, status text NOT NULL);
INSERT INTO uat_provider.tax VALUES
    ('8000000001','Hộ kinh doanh Minh An','12 Phố Chợ, Quảng Ninh','active'),
    ('0000000001','Công ty Minh An UAT','20 Đường Hạ Long, Quảng Ninh','active'),
    ('0000000002','Công ty UAT đã ngừng hoạt động','24 Đường Hạ Long, Quảng Ninh','ceased'),
    ('0000000001-001','Chi nhánh Minh An UAT','8 Phố Cảng, Hải Phòng','active');
CREATE TABLE uat_provider.mail (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, recipient text NOT NULL,
    body text NOT NULL, received_at timestamptz NOT NULL DEFAULT now(),
    html text, inline integer NOT NULL DEFAULT 0, subject text);
CREATE TABLE uat_provider.gateway (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), order_id uuid NOT NULL REFERENCES commerce.orders,
    amount bigint NOT NULL CHECK(amount>0), reference text NOT NULL, expires timestamptz NOT NULL,
    state text NOT NULL DEFAULT 'pending', submitted_at timestamptz, UNIQUE(order_id,amount));

-- Restore the one-month household's contractual end after the disposable expiry checks.
UPDATE commerce.workspace w SET ends=o.period_end, name='Hộ Minh An · Mini'
FROM commerce.orders o WHERE o.workspace=w.id AND w.name='UAT Mini';
UPDATE commerce.workspace SET name=CASE name WHEN 'SME UAT' THEN 'Doanh nghiệp Minh An · Basic'
    WHEN 'UAT Pro' THEN 'Tập đoàn Minh An · Pro' ELSE 'Đại lý Minh An · Partner' END
WHERE name IN ('SME UAT','UAT Pro','UAT Partner');

-- The second household is a historical 12-month contract beyond the export window.
UPDATE commerce.workspace SET name='Hộ đăng ký lần đầu · Mini đã hết hạn',
    begins=begins-interval '14 months', ends=ends-interval '14 months'
WHERE name='Không gian người mua mới';
UPDATE commerce.orders o SET accepted_at=accepted_at-interval '14 months',
    expires=expires-interval '14 months', paid_at=paid_at-interval '14 months',
    period_start=period_start-interval '14 months', period_end=period_end-interval '14 months'
FROM commerce.workspace w WHERE o.workspace=w.id AND w.name='Hộ đăng ký lần đầu · Mini đã hết hạn';
UPDATE commerce.receipt r SET source_at=o.paid_at,received_at=o.paid_at
FROM commerce.orders o WHERE o.id=r.order_id AND r.reference='registration-new';
UPDATE commerce.invoice_request i SET created_at=o.paid_at FROM commerce.orders o WHERE i.order_id=o.id;
UPDATE commerce.unit_request SET reviewed_at=reviewed_at-interval '14 months'
WHERE mst='9900002011';
UPDATE commerce.notice n SET created_at=o.paid_at, expected_end=o.period_end
FROM commerce.orders o WHERE n.order_id=o.id AND o.email='new-buyer@example.test';

INSERT INTO k_orgs(tax_code,k_name,email) VALUES
    ('TBUSR-UAT-BILL','Thanh toán thử','billing@example.test'),
    ('TBUSR-UAT-VIEW','Người xem thử','viewer@example.test');
INSERT INTO k_users(username,email,hash_password,password,fullname,org_id,org_u_id)
SELECT d.email,d.email,u.hash_password,'',d.name,g.id,g.u_id
FROM (VALUES ('client-a@example.test','Đại diện khách A','9900001014'),
             ('client-b@example.test','Đại diện khách B','9900001015'),
             ('billing@example.test','Quản lý thanh toán','TBUSR-UAT-BILL'),
             ('viewer@example.test','Người xem hóa đơn','TBUSR-UAT-VIEW')) d(email,name,mst)
JOIN k_orgs g ON g.tax_code=d.mst CROSS JOIN k_users u WHERE u.username='account_e2e';
INSERT INTO commerce.membership
SELECT w.id,u.u_id,d.role FROM (VALUES ('client-a@example.test','Partner','member'),
    ('client-b@example.test','Partner','member'),('billing@example.test','Basic','billing'),
    ('viewer@example.test','Basic','viewer')) d(email,plan,role)
JOIN k_users u ON u.username=d.email JOIN commerce.workspace w ON w.plan=d.plan;
INSERT INTO portal_v2.unit_access(mst,user_id,role,may_create_unit)
SELECT g.tax_code,u.u_id,'accountant',false FROM k_users u JOIN k_orgs g ON g.id=u.org_id
WHERE u.username IN ('client-a@example.test','client-b@example.test');
UPDATE portal_v2.report_share SET valid_until=current_date+30 WHERE mst='9900001014';
INSERT INTO portal_v2.report_share(id,mst,owner_id,report_id,title,details,valid_until,recipient_id)
SELECT uuid_generate_v4(),s.mst,s.owner_id,s.report_id,s.title,s.details,s.valid_until,u.u_id
FROM portal_v2.report_share s CROSS JOIN k_users u WHERE s.mst='9900001014' AND u.username='client-a@example.test';
