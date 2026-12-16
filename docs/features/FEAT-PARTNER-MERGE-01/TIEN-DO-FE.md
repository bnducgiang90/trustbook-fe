# Tiến độ FE · `FEAT-PARTNER-MERGE-01` / `TASK-C1-FE`

| Thuộc tính | Giá trị |
|---|---|
| Trạng thái | **Đã triển khai, chưa nghiệm thu**. Chờ kiểm trên trình duyệt |
| Ngày | 16/12/2026 |
| Người thực hiện | Worker `[DEV-FE]` |
| `spec_commit` | `32484c5ab2b3eefd800df40ca8dc0d3a72f7338c` (repo `klktaccouting-v2`, SPEC Rev 1.1, APPROVED) |
| PLAN đã đọc | Nhánh `feat/FEAT-PARTNER-MERGE-01-be` tại `def55d515a290abd143a8d242be63130c8482ee8` |
| BE đã ghép để kiểm | PR #12 của `trustbook-api`, cùng commit `def55d5` |
| Mã nền FE | `01c89569bb012afc3f3a13504f0436ea8e9e0ad1` |
| Nhánh | `feat/FEAT-PARTNER-MERGE-01-fe` |

`SPEC.md` và `PLAN.md` trong thư mục này là bản chép để tra cứu. Bản chính thức nằm ở repo BE.

## Đã làm

| Bước (PLAN 3.2) | Commit | Nội dung |
|---|---|---|
| 0 | `27f9b7c` | Chép SPEC, PLAN, mở bảng tiến độ |
| 1 | `c366aad` | Một màn danh mục Đối tác, hai đường dẫn cũ chuyển sang màn mới với đúng bộ lọc |
| 2 | `e960f49` | Ô chọn đối tác trên chứng từ lọc theo vai trò, có "Xem tất cả", gửi một mã đối tác |
| 3 | `f3718aa` | Màn Ghép: gợi ý, chọn tay, bắt buộc xem trước, lịch sử, hoàn tác |
| 4 | `1d8e8ba` | Tên đối tác trên sổ, công nợ, duyệt chứng từ; hướng dẫn và danh sách bắt đầu |

## Thay đổi cần người review chú ý

- `src/views/portal/VoucherLookup.vue` nằm ngoài phạm vi ban đầu. Orchestrator đã duyệt: chỉ thêm prop `showAllLabel`, mặc định giữ chữ cũ.
- Xóa `src/views/danhmucchung/dm-khachhang/` và `dm-nha-cungcap/` vì SPEC gộp hai màn.
- Viết lại `PartnerSearch.spec.js` và `PartnerFormEmailBanks.spec.js` theo màn mới, giữ các tình huống cũ.
- Biểu mẫu đối tác chỉ bắt buộc tên và ít nhất một vai trò. Địa chỉ không còn bắt buộc như biểu mẫu cũ.
- Màn duyệt chứng từ: BE không trả tên đối tác cho dòng chờ duyệt, nên FE tự tra từ `/portal/partners` theo mã, mã cũ, rồi MST. Không xác định được thì hiện "Chưa xác định".
- Lỗi MST của nhiều đối tác khi gửi duyệt (PLAN 4.4) dùng cơ chế lỗi theo dòng của Đợt 1, không cần sửa mã. Đã có test ở `VoucherEntry.spec.js`.

## Kiểm chứng

| Lệnh (Node 22) | Kết quả |
|---|---|
| `eslint --no-ignore --max-warnings 0` trên 24 file js/vue đã sửa | Đạt |
| `npm run test:unit -- --runInBand` | 46/46 bộ, 631/631 test đạt |
| `npm run build:prod` | Thoát mã 0, 7 cảnh báo về thứ tự CSS và kích thước gói, không nhắc file nào của việc này |
| Kiểm hợp đồng bằng script gọi API, BE `def55d5` trên `localhost:5433/trustbook_agent_test` | 39/39 đạt, dữ liệu giả |

Script gọi API không chạy mã FE trong trình duyệt. Nó chỉ chứng minh BE trả đúng hình dạng mà FE đang đọc.

## Bảng AC (ghép hai bên)

| AC | Gọi API | Trình duyệt | Ghi chú |
|---|---|---|---|
| AC-05 ghép, 131 và 331 hai dòng | Đạt | Chưa kiểm | Unit test màn Ghép đạt |
| AC-07 hoàn tác | Đạt | Chưa kiểm | |
| AC-10 nháp và phiếu mang mã cũ | Đạt một phần | Chưa kiểm | Chưa thử phiếu mua hàng và thanh toán mua hàng; chưa giả lập phiếu đã duyệt từ trước khi chuyển |
| AC-11 khách hàng vào TK 331 | Đạt | Chưa kiểm | |
| AC-12 trùng MST | Đạt | Chưa kiểm | |
| AC-14 "Chưa xác định" | Đạt | Chưa kiểm | |
| AC-15 không có quyền | Đạt | Chưa kiểm | |
| AC-16 FE Đợt 1 với BE mới | Đạt một phần | Chưa kiểm | Mới gửi lại đúng nội dung FE `01c8956` gửi. Chưa thử tài khoản ứng dụng `trustbook_agent_app`, BE chạy bằng tài khoản chủ |
| AC-20 bàn phím, 390 px, chế độ tối | Không áp dụng | Chưa kiểm | |
| MST của nhiều đối tác khi gửi duyệt | Đạt | Chưa kiểm | |

Lý do chưa kiểm trên trình duyệt: thao tác bấm trên Browser panel cần người duyệt từng lần, chưa có ai duyệt.

## Phần còn lại

1. Kiểm trên trình duyệt các AC ở bảng trên.
2. `tests/e2e/portal.cjs` và `tests/e2e/local-catalogs.cjs` còn đi theo hai màn cũ, chưa cập nhật và chưa chạy.
3. Bảng tiến độ chung nằm ở repo BE, worker FE chỉ được đọc. Nội dung cần chép sang là bảng ở đầu file này.
