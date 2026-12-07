-- Synthetic pilot. Executed once by the local launcher inside a transaction.
DO $$ BEGIN
 IF current_database()<>'trustbook_uat_local' OR inet_server_port()<>5433 THEN RAISE EXCEPTION 'Unexpected target'; END IF;
END $$;
CREATE TABLE uat_provider.pilot_receipt (
 mst text PRIMARY KEY REFERENCES commerce.unit, receipt uuid UNIQUE REFERENCES purchase.receipt);

INSERT INTO k_orgs(tax_code,k_name,email) VALUES ('9900001016','Công ty con B','pro-b@example.test');
INSERT INTO portal_v2.unit_access(mst,user_id,role)
 SELECT '9900001016',u_id,'manager' FROM k_users WHERE username='account_e2e';
INSERT INTO tbldmnamtaichinh(mst,namtc,ten_namtc,trang_thai) VALUES ('9900001016',2026,'Năm 2026',1);
INSERT INTO portal_v2.unit_profile VALUES ('9900001016','enterprise');
INSERT INTO commerce.unit(mst,workspace,opened,mode,name,structure,parent_mst)
 SELECT '9900001016',workspace,'2026-01-01',mode,'Công ty con B','subsidiary','9900001012'
 FROM commerce.unit WHERE mst='9900001013';
UPDATE commerce.unit SET name=CASE mst WHEN '9900001012' THEN 'Công ty mẹ' WHEN '9900001013' THEN 'Công ty con A'
 WHEN '9900001014' THEN 'Khách A · doanh nghiệp' ELSE 'Khách B · hộ kinh doanh' END
 WHERE mst IN ('9900001012','9900001013','9900001014','9900001015');
UPDATE k_orgs g SET k_name=u.name FROM commerce.unit u WHERE g.tax_code=u.mst AND u.mst IN ('9900001012','9900001013','9900001014','9900001015');
INSERT INTO k_users(username,email,hash_password,password,fullname,org_id,org_u_id)
 SELECT 'pro-a@example.test','pro-a@example.test',u.hash_password,'','Kế toán trưởng công ty A',g.id,g.u_id
 FROM k_orgs g CROSS JOIN k_users u WHERE g.tax_code='9900001013' AND u.username='account_e2e';
INSERT INTO portal_v2.unit_access(mst,user_id,role) SELECT '9900001013',u_id,'accountant' FROM k_users WHERE username='pro-a@example.test';
INSERT INTO commerce.membership SELECT w.id,u.u_id,'member' FROM commerce.workspace w CROSS JOIN k_users u
 WHERE w.plan='Pro' AND u.username='pro-a@example.test';

UPDATE tbldmtaikhoan SET du_no_dau_ky=30000000,du_co_dau_ky=0 WHERE mst='9900000001' AND sohieutk='112';
DO $$
DECLARE
 unit_id text; maker text; reviewer text; reviewer_name text; doc uuid; draft jsonb; supplier_id text;
BEGIN
 SELECT u_id INTO STRICT maker FROM k_users WHERE username='account_e2e';
 FOREACH unit_id IN ARRAY ARRAY['9900001013','9900001014'] LOOP
   reviewer_name:=CASE unit_id WHEN '9900001013' THEN 'pro-a@example.test' ELSE 'commerce_reviewer' END;
   SELECT u_id INTO STRICT reviewer FROM k_users WHERE username=reviewer_name;
   INSERT INTO purchase.unit SELECT mst,name FROM commerce.unit WHERE mst=unit_id ON CONFLICT DO NOTHING;
   INSERT INTO purchase.member VALUES (maker,unit_id,false),(reviewer,unit_id,true) ON CONFLICT (uid,mst) DO UPDATE SET reviewer=EXCLUDED.reviewer;
   INSERT INTO purchase.period VALUES (unit_id,'2026-11-01',true) ON CONFLICT DO NOTHING;
   INSERT INTO tbldmtaikhoan(mst,sohieutk,ten_tk,du_no_dau_ky,du_co_dau_ky,trang_thai)
     VALUES (unit_id,'112','Tiền gửi ngân hàng',30000000,0,1),(unit_id,'411','Vốn góp',0,30000000,1),
            (unit_id,'156','Hàng hóa',0,0,1),(unit_id,'331','Phải trả người bán',0,0,1),(unit_id,'1331','Thuế GTGT đầu vào',0,0,1);
   supplier_id:='NCC-'||unit_id;
   INSERT INTO tbldmkhachhang(id,mst,mst_kh_ncc,ten_congty,nha_cungcap,trang_thai)
     VALUES(supplier_id,unit_id,'9900000011','Nhà cung cấp Minh An UAT',true,1);
   INSERT INTO tbldmvattu_hanghoa(mst,sohieutk,ma_kho,ma_nhom,ma_vattu,ten_vattu,dvt,nam,trang_thai)
     VALUES(unit_id,'156','UT','UT','HH01','Hàng thử','Cái',2026,1);
   doc:=uuid_generate_v4();
   draft:=jsonb_build_object('date','2026-11-20','invoiceDate','2026-11-19','supplier',supplier_id,'series','UT',
       'invoice','UT-'||unit_id,'note','Mua chịu theo hồ sơ pilot',
       'lines','[{"sku":"HH01","warehouse":"UT","group":"UT","account":"156","qty":10,"price":2000000,"vat":10}]'::jsonb);
   PERFORM purchase.change_receipt(maker,'account_e2e',unit_id,'2026-11-01',doc,0,'SAVE',draft,NULL);
   PERFORM purchase.change_receipt(maker,'account_e2e',unit_id,'2026-11-01',doc,1,'SUBMIT',NULL,NULL);
   PERFORM purchase.change_receipt(reviewer,reviewer_name,unit_id,'2026-11-01',doc,2,'APPROVE',NULL,NULL);
   PERFORM purchase.change_receipt(reviewer,reviewer_name,unit_id,'2026-11-01',doc,3,'POST',NULL,NULL);
   PERFORM purchase.pay(reviewer,unit_id,'2026-11-01',doc,uuid_generate_v4(),'2026-11-22',5000000,'112');
   INSERT INTO uat_provider.pilot_receipt VALUES(unit_id,doc);
 END LOOP;
END $$;
-- Save a snapshot drawn from the client's posted lines and its payment.
WITH report AS (
 SELECT jsonb_build_object('from','2026-11-01','to','2026-11-30','lines',
   jsonb_build_array(jsonb_build_object('code','331','label','Phải trả nhà cung cấp','unit','VND',
     'value',sum(coalesce(g.so_tien_co,0)-coalesce(g.so_tien_no,0)),
     'source',string_agg(DISTINCT g.hdr_id,', ')))) AS details
 FROM tblgiaodich_taikhoan g WHERE mst='9900001014' AND sohieutk='331' AND ngay_ct BETWEEN '2026-11-01' AND '2026-11-30'
) UPDATE portal_v2.work_item SET details=report.details FROM report WHERE mst='9900001014' AND title='Hồ sơ khách A';
UPDATE portal_v2.report_share s SET details=w.details FROM portal_v2.work_item w
 WHERE s.mst='9900001014' AND w.mst=s.mst AND w.item_id=s.report_id;
