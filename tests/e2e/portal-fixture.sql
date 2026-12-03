INSERT INTO k_orgs(tax_code,k_name,email) VALUES ('9900000001','E2E','qa@example.invalid');
INSERT INTO k_users(username,email,hash_password,password,fullname,org_id,org_u_id)
SELECT 'account_e2e','qa@example.invalid',:'app_hash','','QA',id,u_id FROM k_orgs WHERE tax_code='9900000001';
INSERT INTO tbldmnamtaichinh(mst,namtc,ten_namtc,trang_thai) VALUES
 ('9900000001',2025,'Năm 2025',1),('9900000001',2026,'Năm 2026',1),('9900000002',2025,'Năm 2025',1);
INSERT INTO tbldmtaikhoan(mst,sohieutk,ten_tk,sohieutk_cha,du_no_dau_ky,du_co_dau_ky,trang_thai)
SELECT '9900000001',n::text,CASE WHEN n=123 THEN 'Tiền đang chuyển' ELSE 'Tài khoản '||n END,
 CASE WHEN n=123 THEN '100' END,1234567,890,1 FROM generate_series(100,123) n;
INSERT INTO tbldmtaikhoan(mst,sohieutk,ten_tk) VALUES ('9900000002','123','Đơn vị khác');
INSERT INTO tbldmtaikhoan_chitiet(mst,sohieutk,ma_chitiet,ten_chitiet,du_no_dau_ky,du_co_dau_ky) VALUES
 ('9900000001','123','01','Đối tượng A',1234500,0),('9900000001','123','02','Đối tượng B',67,890),('9900000002','123','03','Đối tượng khác',0,50);
INSERT INTO tbldmnhacungcap(id,mst,mst_kh_ncc,ten_congty,dia_chi) VALUES
 ('NCC-UI','9900000001','9900000099','Công ty kiểm thử dịch vụ kế toán Quảng Ninh',repeat('X',120));
INSERT INTO tbldmnhacungcap(id,mst,mst_kh_ncc,ten_congty,trang_thai,du_no,du_co)
SELECT 'NCC-'||n,'9900000001','99000000'||lpad(n::text,2,'0'),'Nhà cung cấp thử '||n,1,0,1234567
FROM generate_series(1,10) n;
INSERT INTO tblchungtu_hdr(id,mst,ngay_ct,kyhieu_ct,noi_dung) VALUES
 ('DOC1','9900000001','2026-05-02','PT','Phiếu kiểm thử portal'),('DOC2','9900000002','2026-05-02','PT','Other unit'),('DOC3','9900000001','2025-01-02','PT','Other year');
INSERT INTO tblchungtu_dtl_hachtoan(id,mst,hdr_id,ngay_ct,dong_ct,tk_no,tk_co,so_tien) VALUES
 ('LINE1','9900000001','DOC1','2026-05-02',1,'111','511',1000);
INSERT INTO tblgiaodich_taikhoan(mst,hdr_id,ngay_ct,sohieutk,sohieutk_doiung,so_tien_no,so_tien_co) VALUES
 ('9900000001','DOC1','2026-05-02','111','511',1000,0),('9900000001','DOC1','2026-05-02','511','111',0,1000);
INSERT INTO portal_v2.unit_access(mst,user_id,role,may_create_unit)
 SELECT '9900000001',u_id,'manager',true FROM k_users WHERE username='account_e2e';

INSERT INTO k_metadata(table_name,table_desc,columns,column_types,column_primarys,column_searchs,column_validations,status) VALUES
 ('tbldmngoaite','Ngoại tệ','{"mst":"Mã số thuế","ma_ngoaite":"Mã ngoại tệ","ten_ngoaite":"Tên ngoại tệ","sudung":"Sử dụng"}',
  '{"mst":"string","ma_ngoaite":"string","ten_ngoaite":"string","sudung":"boolean"}','["mst","ma_ngoaite"]','["ma_ngoaite","ten_ngoaite"]','{"mst":{"required":true},"ma_ngoaite":{"required":true}}',1),
 ('tbldmthue_suat_banra','Thuế suất bán ra','{"ma_loai":"Mã loại","ten_loai":"Tên loại","thuesuat":"Thuế suất"}',
  '{"ma_loai":"string","ten_loai":"string","thuesuat":"number"}','["ma_loai"]','["ma_loai","ten_loai"]',null,1),
 ('tbldmhinhthuctt','Hình thức thanh toán','{"ma_httt":"Mã HTTT","ten_httt":"Tên HTTT","stt":"STT"}',
  '{"ma_httt":"string","ten_httt":"string","stt":"number"}','["ma_httt"]','["ma_httt","ten_httt"]',null,1);
INSERT INTO tbldmngoaite(mst,ma_ngoaite,ten_ngoaite,sudung) VALUES
 ('9900000002','EUR','Ngoại tệ đơn vị khác',true);
INSERT INTO tbldmthue_suat_banra(ma_loai,ten_loai,thuesuat) VALUES ('QA','Mức thuế thử',0);
INSERT INTO tbldmhinhthuctt(ma_httt,ten_httt,stt) VALUES ('QA','Thanh toán thử',0);
