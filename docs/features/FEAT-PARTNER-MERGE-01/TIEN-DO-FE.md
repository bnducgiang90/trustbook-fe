# Tiến độ FE · `FEAT-PARTNER-MERGE-01` / `TASK-C1-FE`

| Thuộc tính | Giá trị |
|---|---|
| Trạng thái | **Đã triển khai, đã kiểm trên trình duyệt với BE thật, chưa nghiệm thu**. Còn phần role ứng dụng của AC-16 chờ kiểm trên UAT |
| Ngày | 17/12/2026 |
| Người thực hiện | Worker `[DEV-FE]` |
| `spec_commit` | `32484c5ab2b3eefd800df40ca8dc0d3a72f7338c` (repo `klktaccouting-v2`, SPEC Rev 1.1, APPROVED) |
| PLAN đã đọc | Nhánh `feat/FEAT-PARTNER-MERGE-01-be` tại `9a6155418199ddd6e5354a011f503c156adb3a5d` |
| BE đã ghép để kiểm | PR #12 của `trustbook-api`, cùng commit `9a61554` (so với `def55d5` chỉ thêm `tools/app_role_check.sql`, test và tài liệu) |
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
| Kiểm thử | `fb041cb` | Kịch bản trình duyệt (`partner-merge.cjs`, `partner-merge-phase1.cjs`), fixture, runner; `portal.cjs`, `local-catalogs.cjs` theo màn mới |
| Sửa theo kết quả chạy | `51fd2c9` | Bảng so sánh giữ nguyên khi tải lại, nút chọn bên giữ lại thấy rõ (xem dưới) |

## Thay đổi cần người review chú ý

- `src/views/portal/VoucherLookup.vue` nằm ngoài phạm vi ban đầu. Orchestrator đã duyệt: chỉ thêm prop `showAllLabel`, mặc định giữ chữ cũ.
- Xóa `src/views/danhmucchung/dm-khachhang/` và `dm-nha-cungcap/` vì SPEC gộp hai màn.
- Viết lại `PartnerSearch.spec.js` và `PartnerFormEmailBanks.spec.js` theo màn mới, giữ các tình huống cũ.
- Biểu mẫu đối tác chỉ bắt buộc tên và ít nhất một vai trò. Địa chỉ không còn bắt buộc như biểu mẫu cũ.
- Màn duyệt chứng từ: BE không trả tên đối tác cho dòng chờ duyệt, nên FE tự tra từ `/portal/partners` theo mã, mã cũ, rồi MST. Không xác định được thì hiện "Chưa xác định".
- Lỗi MST của nhiều đối tác khi gửi duyệt (PLAN 4.4) dùng cơ chế lỗi theo dòng của Đợt 1: thông báo nêu dòng và ô, con trỏ vào đúng ô. Không thêm cách hiện mới.

### Hai lỗi giao diện tìm ra khi chạy trên trình duyệt (đã sửa ở `51fd2c9`)

1. Đổi bên giữ lại bằng bàn phím làm mất con trỏ, vì bảng so sánh bị thay bằng dòng "Đang tải" trong lúc xem trước lại. Nay bảng ở nguyên chỗ, hiện "Đang cập nhật bảng so sánh", và nút Ghép chờ bản xem trước mới. Có test `PartnerMerge.spec.js`.
2. Nút chọn bên giữ lại dùng màu nhấn mặc định (xanh mực) trên đầu bảng cũng xanh mực, nên bên **được chọn** trông như vòng rỗng, bên không chọn là chấm trắng. Nay dùng màu son, cả ở nút chọn giá trị cột "Sau khi ghép".

## Kiểm chứng

| Lệnh (Node 22) | Kết quả |
|---|---|
| `eslint --no-ignore --max-warnings 0` trên 24 file js/vue đã sửa | Đạt |
| `npm run test:unit -- --runInBand` | 46/46 bộ, 632/632 test đạt |
| `npm run build:prod` | Thoát mã 0, không có lỗi |
| `python tests/e2e/run-partner-merge.py` (BE `9a61554`, Chrome chạy ngầm, hồ sơ trống, `localhost:5433/trustbook_agent_test`, dữ liệu giả) | 15/15 mục đạt |
| `python tests/e2e/run-partner-merge.py --phase1` (FE Đợt 1 `01c8956` với BE mới) | 2/2 mục đạt |

Kịch bản nhập liệu trên màn hình như người dùng. Chỉ trạng thái cũ (nháp và phiếu đã duyệt còn mã cũ, phiếu mua hàng chờ duyệt mã cũ) được dựng bằng BE và SQL, vì màn hình không còn tạo được mã cũ. Chạy: bật BE và FE, đặt `KLKT_V2_DB_URL` về DB test cô lập, chạy runner. Runner dừng nếu đích DB sai và luôn xóa đơn vị thử.

### Bộ kiểm thử chạy qua `run-portal.py` (cụm PostgreSQL tạm, BE `9a61554`)

| Bộ | Kết quả |
|---|---|
| `--suite portal` (`portal.cjs`, 20 màn bảng, phiếu nháp, đối chiếu, báo cáo, CSV, đổi đơn vị, di động) | Đạt |
| `--suite catalogs` (`local-catalogs.cjs`, thêm đối tác trên trang, hai đường dẫn cũ mở danh mục Đối tác) | Đạt |
| `--suite product` (`product.cjs`, gồm P6 nhập, xuất, sao chép danh mục đối tác = AC-19 với FE) | Đạt |

Runner sửa trong lượt này: lược đồ nay đọc (chỉ cấu trúc, phiên chỉ đọc) từ `trustbook_agent_test`, không còn `qn_acc`; kiểm `KLKT_V2_DB_URL` và role trước khi chạy; migration lấy theo `ORDER` của BE; thư mục BE chọn bằng `E2E_BE_DIR`; thêm bộ `catalogs`. Dữ liệu thử nằm hoàn toàn trong cụm tạm, không ghi vào DB test.

Kịch bản cũ đã lệch từ trước, không do FE Đối tác, nay sửa: `portal.cjs` gọi `/portal/voucher_list` thay `/portal/documents`, mở chứng từ bằng liên kết `Mở …`, tiêu đề `Tất cả chứng từ`, căn lề cột Hóa đơn theo đúng cột số, bỏ kiểm tra tiêu điểm `data-detail` của giao diện cũ; `local-catalogs.cjs` chọn tài khoản `11x` (fixture chỉ có 100 đến 123); `product.cjs` đọc `tblkhachhang_nhacungcap` thay `tbldmkhachhang`.

## Bảng AC (ghép hai bên)

| AC | Trình duyệt | Ghi chú |
|---|---|---|
| AC-05 ghép, 131 và 331 hai dòng | Đạt | Xem trước bắt buộc; không có nút ghép trước khi xem trước; sau ghép là một đối tác, hai dòng |
| AC-07 hoàn tác | Đạt | Lý do bắt buộc; từng bên về như trước; phiếu ghi sau ghép vẫn thuộc bên giữ lại |
| AC-10 phiếu mang mã cũ | Đạt | Nháp cũ giữ nguyên mã và gửi được; phiếu đã duyệt từ trước ghi sổ được; phiếu mua hàng mang mã 5 duyệt, ghi sổ, thanh toán về đúng đối tác; phiếu ghi sau ghép vào mã đã ghép |
| AC-11 khách hàng vào TK 331 | Đạt | Qua "Xem tất cả"; đối tác thêm vai trò Nhà cung cấp |
| AC-12 trùng MST | Đạt | Hỏi lại kèm danh sách; xác nhận thì tạo được; MST trống không bị hỏi |
| AC-14 "Chưa xác định" | Đạt | Nằm trong tổng; dòng lưu MST ra đúng đối tác, kể cả sau khi ghép tay hai thẻ |
| AC-15 không có quyền | Đạt | Thấy gợi ý và so sánh, không có nút ghép, hoàn tác; gọi thẳng API ghép và hoàn tác bị 403 |
| AC-16 FE Đợt 1 với BE mới | Đạt một phần | FE `01c8956` thêm, sửa, ngừng dùng, dùng lại khách hàng và nhà cung cấp: đạt. **Role ứng dụng bị từ chối ghi bảng cũ: chưa kiểm, chuyển sang UAT** (quyết định PO 17/12/2026) |
| AC-20 bàn phím, 390 px, chế độ tối | Đạt | Tab đến So sánh, Enter, phím mũi tên đổi bên giữ lại và con trỏ ở lại; không tràn ngang ở 390 px; tương phản chữ từ 4,5 trở lên ở chế độ tối |
| MST của nhiều đối tác khi gửi duyệt | Đạt | Lỗi hiện ở Chi tiết Nợ và Chi tiết Có đúng dòng; chọn đối tác từ danh sách thì gửi được |

AC-16 bằng giao diện FE Đợt 1 thật, không còn là giả lập nội dung gửi.

## Chưa kiểm chứng

1. Role ứng dụng bị từ chối ghi vào hai bảng cũ (AC-16): chuyển sang UAT theo `UAT-RUNBOOK.md` của BE.
2. Các bộ chạy qua `run-portal.py` đã được kiểm, xem mục "Bộ kiểm thử chạy qua run-portal.py" ở trên. Còn lại ngoài phạm vi FE: `commerce.cjs`, `voucher-ux.cjs`, `account-lookup.cjs` không chạm màn Đối tác nên chưa chạy lại.
3. Lỗi thứ tự migration phía BE (báo cho BE, FE không sửa): trên DB trắng, `portal-voucher-entry-v1.sql` có hàm SQL đọc cột `voucher_review.voucher_number` mà `portal-voucher-numbering-v1.sql` chạy sau mới thêm, nên áp đúng thứ tự `ORDER` của `apply-migrations.py` báo lỗi. Runner thử đặt `check_function_bodies=off` khi áp migration (văn bản migration giữ nguyên).
4. AC-18 (hiệu năng 5.000 đối tác) và các AC thuần BE: không thuộc việc FE.
5. Bảng tiến độ chung nằm ở repo BE, worker FE chỉ được đọc. Nội dung cần chép sang là bảng ở đầu file này.
