# Tiến độ FE · `FEAT-VOUCHER-ENTRY-01` / `TASK-B4-FE`

| Thuộc tính | Giá trị |
|---|---|
| Trạng thái | **Đã triển khai.** Chưa ghép với BE, chưa review, chưa nghiệm thu, chưa triển khai lên môi trường nào |
| Ngày | 16/12/2026 |
| Người thực hiện | Worker `[DEV-FE]` |
| `spec_commit` | `4e4d46761a3d5db812cfd08caafbb397a2e168fa` (repo `klktaccouting-v2`) |
| Mã nền FE | `805ce395f7cbea802d7e08ed16aa795e057180cf` |
| BE đối chiếu | `31631fa`, nhánh `feat/FEAT-VOUCHER-ENTRY-01-be` |
| Nhánh | `feat/FEAT-VOUCHER-ENTRY-01-fe` |

## Bằng chứng

Node 22, `NODE_OPTIONS=--openssl-legacy-provider`:

- `eslint --no-ignore --max-warnings 0` trên các tệp `.js`, `.vue` đã đổi: đạt.
- `npm.cmd run test:unit -- --runInBand`: 43 bộ, 584 test đều qua (mã nền: 38 bộ, 526 test).
- `npm.cmd run build:prod`: đạt, còn cảnh báo về thứ tự CSS và dung lượng gói.
- Xem trên trình duyệt với máy chủ giả lập: menu 12 mục, Sổ chứng từ, phiếu thu, Duyệt chứng từ, Thiết lập chứng từ, Nhân viên ở bề rộng 390 px; một phần ở chế độ tối.

## Chưa kiểm chứng

- Ghép với BE thật trên DB test: AC-13, AC-15, AC-17, AC-20 và AC-21 (FE cũ `805ce395`). Chờ DB test rảnh.
- Biểu mẫu điền hóa đơn chưa được xem trên trình duyệt (chỉ có unit test).
- Chưa thử thao tác chỉ bằng bàn phím trên trình duyệt.

## Giới hạn đã biết

- `views/purchases/index.vue` nằm ngoài phạm vi: số đếm trên menu chỉ cập nhật khi chuyển màn sau thao tác mua hàng; màn mua hàng chỉ mở theo `?mst`; vẫn ghi "cấp khi duyệt" với đơn vị cấp số khi lập.
- `PortalTable.vue` sửa một dòng để CSV hóa đơn có cột Khấu trừ, kèm một commit chỉ định dạng lại tệp.
- Nút Xóa nháp chỉ có ở bản nháp đã lưu và chưa từng gửi duyệt.
- Tên route của hai màn tài sản đổi theo mã loại để người được ủy quyền mở đúng màn.
- Phần tài khoản ngân hàng lặp ở `CustomerForm` và `SupplierForm`, không thêm tệp dùng chung.
- Chế độ tối: dòng số chứng từ ở màn nhập có nền riêng do quy tắc `.identity` có sẵn trong `portal.scss`.

## Việc tiếp theo

1. Ghép với BE trên DB test, ghi kết quả từng AC vào đây.
2. Review (`TASK-B4-REV`) nếu PO yêu cầu, rồi Human Gate 2.
3. Triển khai theo thứ tự: migration, BE, FE.
