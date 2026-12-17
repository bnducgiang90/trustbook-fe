-- FEAT-PARTNER-MERGE-01: synthetic unit with data in the shape it had before the move to one partner catalog.
-- Run only on the isolated test database (see run-partner-merge.py). Variables: mst, workspace, password_hash.
\set ON_ERROR_STOP on
\encoding UTF8
do $$ begin
  if current_database() <> 'trustbook_agent_test' then raise exception 'wrong database %', current_database(); end if;
end $$;
begin;

insert into public.k_orgs(tax_code, k_name, email) values (:'mst', 'Công ty Thử Giao Diện Ghép', 'pm@example.invalid');
insert into public.k_users(username, email, hash_password, password, fullname, org_id, org_u_id)
select u.username, u.email, :'password_hash', '', u.fullname, o.id, o.u_id
from public.k_orgs o
cross join (values ('e2e_pm_manager', 'pm-manager@example.invalid', 'Quản trị thử'),
                   ('e2e_pm_accountant', 'pm-accountant@example.invalid', 'Kế toán thử')) u(username, email, fullname)
where o.tax_code = :'mst';
insert into portal_v2.unit_access(mst, user_id, role, may_create_unit)
select :'mst', u_id, case username when 'e2e_pm_manager' then 'manager' else 'accountant' end, username = 'e2e_pm_manager'
from public.k_users where username in ('e2e_pm_manager', 'e2e_pm_accountant');
insert into public.tbldmnamtaichinh(mst, namtc, ten_namtc, trang_thai) values (:'mst', 2026, 'Năm 2026', 1);
insert into portal_v2.unit_profile(mst, mode) values (:'mst', 'sme');
insert into purchase.unit(mst, name) values (:'mst', 'Công ty Thử Giao Diện Ghép');
insert into purchase.member(uid, mst, reviewer)
select u_id::text, :'mst', username = 'e2e_pm_manager' from public.k_users where username in ('e2e_pm_manager', 'e2e_pm_accountant');
insert into purchase.period(mst, month, is_open)
select :'mst', month::date, true from generate_series(date '2026-01-01', date '2026-12-01', interval '1 month') month;
insert into commerce.unit(mst, workspace, opened, mode, name)
values (:'mst', :'workspace'::uuid, '2026-01-01', 'sme', 'Công ty Thử Giao Diện Ghép');
select public.sp_seed_unit_catalog(:'mst', 'TT99-2026', 'e2e-partner-merge');

-- Old customer table. Code 5 is also a supplier here: the purchase screen reads suppliers from this table (SPEC H3).
insert into public.tbldmkhachhang(mst, id, mst_kh_ncc, ten_congty, dia_chi, khach_hang, nha_cungcap, du_no, du_co, trang_thai)
select :'mst', s.id, s.tax, s.name, s.address, true, s.supplier, s.debit, 0, 1
from (values ('KH-CU', '9829000001', 'Công ty Khách Cũ', '1 Lê Lợi', false, 0),
             ('5', '9829000002', 'Công ty Năm Mua', '5 Hai Bà Trưng', true, 0),
             ('A1', '9829000006', 'Công ty Ghép Một', '10 Nguyễn Huệ, Đà Nẵng', false, 1000000),
             ('C1', '9829000009', 'Công ty Trùng Thuế Một', '1 Pasteur', false, 0),
             ('E1', '9829000010', 'Công ty Lưu Mã Thuế', '2 Pasteur', false, 0),
             ('F1', '9829000011', 'Công ty Lưu Mã Thuế Hai', '3 Pasteur', false, 0)) s(id, tax, name, address, supplier, debit);
-- Old supplier table. Code 5 here is another company than the customer 5.
insert into public.tbldmnhacungcap(mst, id, mst_kh_ncc, ten_congty, dia_chi, khach_hang, nha_cungcap, du_no, du_co, trang_thai)
select :'mst', s.id, s.tax, s.name, s.address, false, true, 0, s.credit, 1
from (values ('NCC-CU', '9829000003', 'Nhà Bán Cũ', '3 Trần Phú', 0),
             ('5', '9829000004', 'Công ty Năm Bán', '9 Điện Biên Phủ', 0),
             ('B1', '9829000006', 'Công ty Ghép Một', '22 Lê Duẩn, Đà Nẵng', 500000),
             ('D1', '9829000009', 'Công ty Trùng Thuế Hai', '4 Pasteur', 0)) s(id, tax, name, address, credit);

-- Posted lines of earlier months. MA-LA is a code no card has. The two last lines hold a tax code, not a card code.
create temporary table l(header text, day date, debit text, credit text, debit_code text, credit_code text, amount numeric) on commit drop;
insert into l values
  ('pm-BH1', '2026-01-14', '131', '511', 'A1', null, 2000000),
  ('pm-NH1', '2026-01-15', '642', '331', null, 'B1', 700000),
  ('pm-BH2', '2026-01-16', '131', '511', 'MA-LA', null, 50000),
  ('pm-BH3', '2026-01-17', '131', '511', '9829000010', null, 120000),
  ('pm-BH4', '2026-01-18', '131', '511', '9829000011', null, 80000);
create temporary table n on commit drop as select l.*, row_number() over (order by day)::int stt from l;
insert into public.tblchungtu_hdr(id, mst, kyhieu_ct, stt_gs, loai_chungtu, ngay_ct, noi_dung, nsd, ngay_thaydoi)
select header, :'mst', header, stt, 'BH', day, 'Dữ liệu thử ghép giao diện', 'e2e', day from n;
insert into public.tblchungtu_dtl_hachtoan(id, mst, hdr_id, ngay_ct, stt_gs, dong_ct, tk_no, tk_co, so_tien, doituong_no, doituong_co)
select header || '-1', :'mst', header, day, stt, 1, debit, credit, amount, debit_code, credit_code from n;
insert into public.tblgiaodich_taikhoan(mst, hdr_id, htoan_id, stt_gs, ngay_ct, noi_dung, sohieutk, doituong, so_tien_no, so_tien_co, sohieutk_doiung)
select :'mst', header, header || '-1', stt, day, 'Dữ liệu thử ghép giao diện', leg.account, leg.code, leg.d, leg.c, leg.other
from n cross join lateral (values (debit, debit_code, amount, 0::numeric, credit), (credit, credit_code, 0::numeric, amount, debit)) leg(account, code, d, c, other);

-- The purchase screen reads goods from here.
insert into public.tbldmvattu_hanghoa(mst, sohieutk, ma_kho, ma_nhom, ma_vattu, ten_vattu, dvt, luong_dau_ky, gia_tri_dau_ky, nam, trang_thai)
values (:'mst', '156', 'K', 'G', 'A', 'Hàng thử', 'kg', 10, 100000, 2026, 1);

-- One-time move of the two old tables into the partner catalog, as the release does.
select portal_v2.partner_migrate_v1(:'mst');

-- A goods receipt of the old purchase screen, sent for approval with the old supplier code 5 (SPEC AC-10).
select u_id::text as accountant_uid from public.k_users where username = 'e2e_pm_accountant' \gset
select purchase.change_receipt(:'accountant_uid', :'accountant_uid', :'mst', date '2026-12-01', gen_random_uuid(), 0, 'SAVE',
  '{"date":"2026-12-10","supplier":"5","series":"AA","invoice":"E2E1","invoiceDate":"2026-12-10","note":"Phiếu mua hàng mang mã cũ",
    "lines":[{"account":"156","warehouse":"K","group":"G","sku":"A","qty":1,"price":300000,"vat":0}]}'::jsonb, 'e2e');
select id::text as receipt_id from purchase.receipt where mst = :'mst' order by id limit 1 \gset
select purchase.change_receipt(:'accountant_uid', :'accountant_uid', :'mst', date '2026-12-01', :'receipt_id'::uuid, 1, 'SUBMIT', null, 'e2e');
commit;

select id, mst_kh_ncc, ten_congty, khach_hang, nha_cungcap from public.tblkhachhang_nhacungcap where mst = :'mst' order by id;
