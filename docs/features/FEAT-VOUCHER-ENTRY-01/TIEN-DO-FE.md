# Tiến độ FE · `FEAT-VOUCHER-ENTRY-01` / `TASK-B4-FE`

| Thuộc tính | Giá trị |
|---|---|
| Trạng thái | **Đã triển khai.** Đã ghép với BE trên DB test. Chưa review, chưa nghiệm thu, chưa triển khai lên môi trường nào |
| Ngày | 16/12/2026 |
| Người thực hiện | Worker `[DEV-FE]` |
| `spec_commit` | `4e4d46761a3d5db812cfd08caafbb397a2e168fa` (repo `klktaccouting-v2`) |
| Mã nền FE | `805ce395f7cbea802d7e08ed16aa795e057180cf` |
| BE đối chiếu | Đã ghép với `9437a422b61caa79b566e4d19440dade6f312f6e` (nhánh `feat/FEAT-VOUCHER-ENTRY-01-be`); lúc viết mã đọc ở `31631fa` |
| Nhánh | `feat/FEAT-VOUCHER-ENTRY-01-fe` |

## Bằng chứng

Node 22, `NODE_OPTIONS=--openssl-legacy-provider`:

- `eslint --no-ignore --max-warnings 0` trên các tệp `.js`, `.vue` đã đổi: đạt.
- `npm.cmd run test:unit -- --runInBand`: 43 bộ, 584 test đều qua (mã nền: 38 bộ, 526 test).
- `npm.cmd run build:prod`: đạt, còn cảnh báo về thứ tự CSS và dung lượng gói.
- Xem trên trình duyệt với máy chủ giả lập: menu 12 mục, Sổ chứng từ, phiếu thu, Duyệt chứng từ, Thiết lập chứng từ, Nhân viên ở bề rộng 390 px; một phần ở chế độ tối.

## Ghép với BE (16/12/2026)

BE `9437a422` trên DB test `localhost:5433/trustbook_agent_test`, người dùng giả `quanly@seed.test` và `ketoan@seed.test`, đơn vị `9800000001`. FE mới là bản build ở `cce7ebb`. `api-smoke.py` của BE: 26 bước, 0 lỗi.

| AC | Kết quả | Ghi chú |
|---|---|---|
| AC-13 | Đạt | Tắt: FE chặn khi gửi duyệt; gọi API thì gửi và duyệt qua, BE chặn lúc ghi sổ (`validation_failed`), như mã nền. Bật: gửi, duyệt, ghi sổ được (BH26-4, STT 11), dòng hóa đơn chờ. Điền hóa đơn sau ghi sổ trên trình duyệt: ngày chứng từ 16/12/2026, số tiền và STT 11 không đổi; hóa đơn chuyển "Đã phát hành", lịch sử thêm đúng một sự kiện. Cắt phản hồi lần đầu, FE tự gửi lại cùng giá trị và nhận kết quả cũ (`version` chỉ tăng 1) |
| AC-15 | Đạt | 12 mục đúng thứ tự; số từng loại bằng `total` của `voucher_list`; tổng bằng "Tất cả" (kế toán 13, quản lý 11) |
| AC-17 | Đạt | Bấm menu, tải lại, quay lại giữ đúng loại; 390 px. "Quay lại" gọi bằng `history.back()` vì trình duyệt tự động không có nút. Chỉ dùng bàn phím: mở menu Sổ chứng từ; lập phiếu chi hai dòng bằng Enter, Shift+Enter, Ctrl+D, gõ tắt "2k", mở tra cứu bằng F2 và đóng bằng Esc, Ctrl+S lưu, Tab tới "Gửi duyệt" rồi Enter. Thiếu tên đối tác thì báo lỗi và đưa focus về đúng ô. Viền focus nhìn rõ |
| AC-20 | Đạt | Mất phản hồi lúc gửi duyệt, trả lại, ghi sổ: FE tự gửi lại, mỗi hành động ghi một lần. Gửi lại sau trả lại kèm `version`; bản cũ đến muộn nhận `409 version_conflict` |
| AC-21 | Đạt | FE `805ce395` với BE mới: phiếu chi (PC26-6, STT 12) và bán hàng (BH26-5, STT 13) lập, lưu, gửi duyệt, duyệt, ghi sổ được |

## Chưa kiểm chứng

- Sửa hóa đơn kèm lý do (quản lý) chưa thử trên trình duyệt, mới có unit test.
- Chọn một dòng trong hộp tra cứu bằng mũi tên và Enter chưa thử trên trình duyệt: đơn vị thử không có nhà cung cấp nào để chọn.
- Các AC khác của đợt này mới có unit test ở FE hoặc test DB ở BE, chưa thử trên trình duyệt.

## Giới hạn đã biết

- `views/purchases/index.vue` nằm ngoài phạm vi: số đếm trên menu chỉ cập nhật khi chuyển màn sau thao tác mua hàng; màn mua hàng chỉ mở theo `?mst`; vẫn ghi "cấp khi duyệt" với đơn vị cấp số khi lập.
- `PortalTable.vue` sửa một dòng để CSV hóa đơn có cột Khấu trừ, kèm một commit chỉ định dạng lại tệp.
- Nút Xóa nháp chỉ có ở bản nháp đã lưu và chưa từng gửi duyệt.
- Tên route của hai màn tài sản đổi theo mã loại để người được ủy quyền mở đúng màn.
- Phần tài khoản ngân hàng lặp ở `CustomerForm` và `SupplierForm`, không thêm tệp dùng chung.
- Chế độ tối: dòng số chứng từ ở màn nhập có nền riêng do quy tắc `.identity` có sẵn trong `portal.scss`.

## Việc tiếp theo

1. Review (`TASK-B4-REV`) nếu PO yêu cầu, rồi Human Gate 2.
2. Triển khai theo thứ tự: migration, BE, FE.
