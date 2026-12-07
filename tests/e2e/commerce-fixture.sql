-- Synthetic data for the disposable browser acceptance database only.
insert into commerce.offer(plan,version,monthly,tax_label,tax_bps,units,seats,terms_version,terms,bank_name,bank_account,beneficiary,enabled)
select plan,'uat-1',price,'Thuế minh họa',0,units,seats,'uat-v1','Điều khoản thử nghiệm cho sổ UAT.','Ngân hàng thử','000000','Bên nhận thử',true
from (values ('Mini',149000,1,2),('Basic',499000,1,5),('Pro',1999000,5,20),('Partner',1499000,10,10)) as p(plan,price,units,seats);
insert into k_users(username,email,hash_password,password,fullname,org_id,org_u_id)
select 'commerce_reviewer','review@example.test',hash_password,'','Người duyệt',org_id,org_u_id from k_users where username='account_e2e';
insert into purchase.unit values ('9900000001','Cửa hàng kiểm thử');
insert into purchase.period values('9900000001','2026-11-01',true);
insert into purchase.member select u_id,'9900000001',username='commerce_reviewer' from k_users where username in ('account_e2e','commerce_reviewer');
insert into tbldmkhachhang(id,mst,mst_kh_ncc,ten_congty,nha_cungcap,trang_thai) values('UAT-331','9900000001','9900000011','NCC UAT',true,1);
insert into tbldmvattu_hanghoa(mst,sohieutk,ma_kho,ma_nhom,ma_vattu,ten_vattu,dvt,nam,trang_thai)
values('9900000001','156','UT','UT','HH01','Hàng thử','Cái',2026,1);
