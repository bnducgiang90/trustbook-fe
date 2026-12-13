# SPEC — FEAT-VOUCHER-UX-01: Cải tiến UX Nhập Chứng từ & Sửa Lỗi Thuần FE (L01, L02)

| Thuộc tính | Giá trị |
|---|---|
| **Feature ID** | `FEAT-VOUCHER-UX-01` |
| **Trạng thái đặc tả** | `APPROVED` (Đã qua Independent Design Review R2 `approved` & Human Gate 1 phê duyệt lúc 2026-12-13 16:33 +07:00) |
| **Trạng thái triển khai** | Sẵn sàng triển khai (1 Codex worker / 1 PR thống nhất cho `TASK-01` & `TASK-02` trên nhánh feature cô lập) |
| **Trạng thái nghiệm thu** | Chưa nghiệm thu |
| **Risk Tier** | **High** (Nghiệp vụ chứng từ, hóa đơn, thuế GTGT, báo cáo tài chính & hợp đồng FE/BE) |
| **Target Repo chính** | `klkt-accouting-web-v2` (Base branch: `feature/trustbook-commerce`, base commit: `a63d80b`) |
| **Repo tham chiếu BE** | `klktaccouting-v2` (Base commit: `63ff61a`, tiến độ hiện tại `BE-04b/c/d`, chưa mở `BE-NV1..5`) |
| **Ngày cập nhật** | 2026-12-13 |
| **Người thực hiện** | Orchestrator / BA / SA / Tech Lead |
| **Spec Commit SHA** | *Chờ chốt sau khi Human phê duyệt Gate 1* |

---

## Required Context (Single Source of Truth)

1. `AGENTS.md` (workspace root `D:\Personal\Projects\2025\qn\AGENTS.md`) — 12 nguyên tắc SSOT & bảo mật.
2. `klkt-accouting-web-v2/AGENTS.md` — Quy tắc bàn giao FE và tiêu chí khách hàng.
3. `klktaccouting-v2/docs/v2-spec-ke-hoach-chung-tu-va-hoa-don.md` (Mục 1–7 và Bảng tiến độ chung).
4. `klktaccouting-v2/docs/v2-ux-nhap-lieu.md` — Đặc tả bàn phím, nhập số/ngày, lưu nháp và độ trễ (p95 chuyển ô < 100ms).
5. `2026.12.11-Chung-Sua nhap chung tu.docx` (cùng 8 ảnh minh họa `image1.png`–`image8.png`) — Góp ý trực tiếp của khách hàng ngày 11/12/2026.

---

## 1. Mục tiêu Nghiệp vụ & Tiêu chí Cốt lõi của Khách hàng

**Tiêu chí xuyên suốt:** **“Đơn giản, dễ nhìn, trực quan, dễ hiểu”**.

Khi kế toán mở màn nhập chứng từ hoặc bản làm việc báo cáo, hệ thống phải đảm bảo:
1. **Nhận diện tức thì ngữ cảnh & bước tiếp theo**: nhìn thấy ngay tên đơn vị, MST, năm tài chính, trạng thái lưu (Nháp mới / Có thay đổi / Đang lưu / Đã lưu lúc …), trạng thái cấp số (chưa cấp khi đang là nháp) và các hành động tiếp theo rõ ràng.
2. **Chỉ hiện trường phù hợp nghiệp vụ**: phiếu mua/chi hiện Nhà cung cấp (không lẫn Khách hàng), phiếu bán/thu hiện Khách hàng (không lẫn Nhà cung cấp), phiếu tiền mặt mặc định và khóa `Tiền mặt`, các cột ít dùng (hạn thanh toán/chiết khấu) gập gọn để màn hình thoáng.
3. **Tốc độ nhập bàn phím tương đương WinForms (p95 chuyển ô < 100ms)**: `F2` tra cứu, `Space` mở danh mục ở ô tài khoản, `Enter`/`Shift+Enter` tiến/lùi thông minh (không bắt bấm `Enter` qua 8 ô đã tự điền ở Thông tin giao dịch; tự bỏ qua ô chi tiết nếu tài khoản không yêu cầu chi tiết), `Esc` đóng tra cứu và trả focus về đúng ô gốc, `Ctrl+S` lưu nháp, `Ctrl+Enter` lưu và nhập phiếu tiếp, `Ctrl+D` chép ô trên, tôn trọng bộ gõ tiếng Việt (IME).
4. **Độ chính xác & trực quan kế toán**: mọi số tiền/số lượng/thuế suất (dạng số) căn phải với `tabular-nums`, nhãn trường luôn đọc được sau khi điền, lỗi kiểm tra chỉ rõ dòng + tên trường và bấm/tự động đưa con trỏ về đúng ô.
5. **An toàn dữ liệu & cô lập tenant tuyệt đối**: không tự ghi đè giá trị kế toán đã gõ tay mà không báo chênh lệch; không làm mất phần sửa chưa lưu khi đổi bộ lọc/rời màn hình; không làm lệch công thức báo cáo; tuyệt đối không lộ hay ghi nhầm dữ liệu giữa các MST/năm/tài khoản.

---

## 2. Phân tách Phạm vi: Phần A (Thuần FE — Làm ngay) vs Phần B (Cần Hợp đồng BE-NV2..5)

Căn cứ đối chiếu trực tiếp mã nguồn `klkt-accouting-web-v2` (`a63d80b`) với các stored procedure hiện hành của `klktaccouting-v2` (`portal-read-v1.sql`, `portal-lookup-v1.sql`, `portal-work-v1.sql`, `portal-review-v1.sql`, `uat-workflow.sql`):

| Hạng mục | Thuộc | Lý do phân loại (đã đối chiếu BE thực tế) |
|---|---|---|
| **A1.** Tái bố cục Đầu phiếu & Khối Thông tin giao dịch (chuyển đối tác xuống giao dịch, lọc KH/NCC theo loại phiếu, thêm `email`, mặc định/khóa `hinhThucTT`, nhãn trạng thái Số CT/STT chưa cấp, giữ tốc độ `Enter` xuống lưới) | **Phần A (FE ngay)** | Lưu trong JSONB `work_item.details` & `voucher_review.payload`. `post_voucher` đọc `header.khachHang`/`nhaCungCap`, `maSoThue`, `tenDonVi` (fallback `partner`), `hinhThucTT`… giữ nguyên 100% tương thích. |
| **A2.** Lưới Hạch toán: đưa `Chi tiết Nợ` / `Chi tiết Có` ngay cạnh `TK Nợ` / `TK Có`, tự điền mã `customer_id`/`supplier_id` cho `131`/`331`, tra cứu chi tiết TK qua `/dm/accounts/details?code=...` (có sẵn trên BE, prefetch + cache), nhảy focus thông minh | **Phần A (FE ngay)** | Endpoint `GET /dm/accounts/details?code=...` (`AccountLookupController.java`) **đã tồn tại sẵn**. `post_voucher` đọc `chiTietNo` → `doituong_no`, `chiTietCo` → `doituong_co`. |
| **A3.** Tab Nhập/Xuất Vật tư: bổ sung cột `Nhóm vật tư` (`maNhom`), lọc theo năm làm việc & khử trùng lặp `/portal/items`, luồng `TK → Kho → Nhóm → Vật tư` và tra cứu trực tiếp `Mã vật tư` | **Phần A (FE ngay)** | `/portal/items` (`portal-read-v1.sql`) **đã trả sẵn** `warehouse`, `category`, `account`, `unit`, `year`. Thêm `maNhom` vào JSONB không ảnh hưởng `post_voucher`. |
| **A4.** Tab Hóa đơn Mua/Bán: đặt `Mẫu số`, `Ký hiệu` trước `Số hóa đơn`, tính thuế `HALF_UP`, sửa tay `Tiền thuế` vẫn cập nhật `Tổng tiền` & cảnh báo chênh lệch (chỉ khi `thueSuat` có giá trị), chuẩn hóa `thueSuat` thành chuỗi số thuần/`''` khi gửi duyệt, gợi ý tiền hàng `stockIn → invoiceIn` (vẫn cho nhập trực tiếp; KHÔNG tự điền `stockOut → invoiceOut` để giữ tách giá vốn/giá bán), sửa `purchaseGap` cho mua dịch vụ, đồng bộ thuế `1331`/`33311`, chọn `Hàng hóa chịu thuế` tự điền thuế suất | **Phần A (FE ngay)** | Xử lý thuần FE và chuẩn hóa payload tương thích 100% với `uat-workflow.sql:155` (`nullif(l->>'thueSuat','')::numeric`). |
| **A5.** Chuẩn hóa bàn phím, tách `isRightAligned` khỏi `isNumeric`, `validateForSubmit()` bất đồng bộ kiểm tra đủ các điều kiện chặn của `review_submit_v1`/`post_voucher` và chỉ lỗi trỏ đúng ô, cập nhật prop `VoucherLookup.vue` và bộ test E2E liên quan | **Phần A (FE ngay)** | Thuần FE trên `Drafts.vue`, `VoucherLookup.vue` và bộ test FE. |
| **A6.** Sửa 2 lỗi thuần FE đã tái hiện: **L01** (tính lại công thức BCTC `B02`, `B03` trực tiếp & gián tiếp, `B01` và `01/GTGT`; gọi tính lại trong `prepare()`; phát hiện sai lệch khi mở bản lưu cũ) & **L02** (bảo vệ dữ liệu chưa lưu trên `Reports.vue` với `:value` + `@change`, hộp thoại 3 nút, giữ `dirty` qua `sourceReturn` và kiểm tra `voucherContext()`) | **Phần A (FE ngay)** | Thuần FE trong `Reports.vue` & `report-values.js`; payload lưu `/portal/work/reports` giữ nguyên cấu trúc. |
| **B0.** Lỗi **L03** (tìm NCC theo tên hoặc MST) & **L04** (đơn vị hết hạn quyền sổ) | **Phần B (Cần BE)** | L03 cần đối chiếu lọc `OR` + đếm trang ở BE; L04 cần BE tách trạng thái truy cập sổ trong `/portal/access/units` và trả lý do khi `setUnit`. |
| **B1.** Cấp số chứng từ (`PC26-2`) khi duyệt & `STT_GS` khi ghi sổ, khóa đồng thời, chống đánh lại số đã ghi sổ/khóa kỳ (`BE-NV2`) | **Phần B (Cần BE)** | Phải thực thi trong transaction DB ở `review_decide_v1` và `post_voucher`, có kiểm kê dãy số cũ. |
| **B2.** Lưu nhiều cặp `(Số TK – Ngân hàng)` theo MST đối tác, trả `email` trong `/portal/partners`, cờ `requires_detail` trong `/dm/accounts`, kiểm tra bắt buộc chi tiết TK & tổ hợp `(kho, nhóm, vật tư)` & khóa `TM` phía server (`BE-NV3`) | **Phần B (Cần BE)** | Cần bổ sung bảng/cột và cập nhật `portal-read-v1.sql`, `portal-lookup-v1.sql`, `portal-review-v1.sql`, `uat-workflow.sql`. |
| **B3.** Tách `Đơn giá bán / Thành tiền bán` khỏi giá vốn xuất kho (từ đó mới nối tự điền tiền hàng bán ra), danh mục DB `Hàng hóa chịu thuế`, cột/nghiệp vụ `Hình thức phân bổ` & phân bổ N:N nhiều phiếu – nhiều hóa đơn có khóa đồng thời & làm tròn nhóm phần dư lớn nhất phía BE (`BE-NV4`) | **Phần B (Cần BE)** | Cần schema liên kết dòng N:N, cột giá bán riêng trên bảng xuất/bán và procedure kiểm soát phần còn lại. |
| **B4.** Bán hàng chờ phát hành hóa đơn (ghi sổ không cần số HĐ khi đủ căn cứ), màn theo dõi cảnh báo hạn, bổ sung số HĐ sau khóa kỳ kèm audit log (`BE-NV5`) | **Phần B (Cần BE + KT trưởng)** | `post_voucher` hiện chặn ghi sổ khi thiếu `soHoaDon`/`ngayHoaDon`, đồng thời đang chờ Kế toán trưởng chốt 2 đầu vào (bộ căn cứ tối thiểu & quy tắc hạn lập hóa đơn). |

---

## 3. Đặc tả Chi tiết Phần A (Phạm vi Triển khai `FEAT-VOUCHER-UX-01`)

### A1. Đầu phiếu & Khối Thông tin giao dịch (`Drafts.vue`, `voucher-fields.js`, `voucher-draft.js`)

#### A1.1. Đầu phiếu (Header)
1. **Bỏ trường `Đối tác / Người nhận` khỏi khối đầu phiếu** (khớp góp ý #1.3 và `image1.png` vs `image2.png`). Mọi thao tác chọn đối tác tập trung tại khối **Thông tin giao dịch** ngay bên dưới để không bị trùng lặp 2 nơi.
   - **Tương thích ngược**: Bất cứ khi nào `data.header.tenDonVi` thay đổi (do chọn đối tác hoặc gõ tay), tự động đồng bộ `data.partner = data.header.tenDonVi` (và khi mở nháp cũ có `data.partner` nhưng `data.header.tenDonVi` rỗng, khởi tạo hiển thị từ `data.partner`). Nhờ đó `post_voucher` và danh sách nháp cũ vẫn hoạt động không lỗi.
2. **Các trường giữ trên đầu phiếu** (bố cục gọn 1 hàng trên 1366px, nhãn luôn hiện rõ phía trên ô):
   - **Loại chứng từ** (`data.kind`), khóa khi vào từ route riêng của loại phiếu hoặc đã có dòng ở tab khác.
   - **Ngày chứng từ** (`draft.date`, hỗ trợ `dd/MM/yyyy` và 8 số `ddMMyyyy`).
   - **Nội dung** (`draft.title`, maxlength 180).
   - **Tiền tệ** (`data.currency`, mặc định `VND`, F2 tra cứu) và **Tỷ giá** (chỉ hiện khi ngoại tệ).
3. **Chỉ báo định danh & trạng thái trên đầu phiếu** (khớp Quyết định nghiệp vụ ngày 11/12 ở Mục 2):
   - Hiển thị 2 nhãn chỉ đọc (read-only badge, **tuyệt đối không có input sửa tay và không gửi lên BE như trường ghi đè**) ngay trên thanh thông tin đầu phiếu:
     - **Số chứng từ**: `Chưa cấp (cấp khi duyệt)`.
     - **STT ghi sổ**: `Chưa cấp (cấp khi ghi sổ)`.
   - Checkbox **Hiện số chứng từ** (`data.header.hienSoChungTu`, mặc định `true`) chỉ điều khiển tùy chọn hiển thị khi xem/in, kèm chú thích ngắn gọn.

#### A1.2. Khối Thông tin giao dịch (`<details class="transaction-info">`)
1. **Trạng thái hiển thị & Tốc độ bàn phím (`Enter`)**:
   - Mặc định **mở sẵn (`open`)** khi lập phiếu mới hoặc mở nháp (vì đối tác đã được chuyển xuống đây; vẫn cho phép thu gọn, và khi thu gọn summary hiển thị tóm tắt: `Đối tác · MST · Hình thức TT`).
   - **Bảo vệ tốc độ `Enter` (khớp mục tiêu p95 < 100ms & `v2-ux-nhap-lieu.md`)**:
     - Khi nhấn `Enter` từ ô cuối cùng của đầu phiếu (`Tiền tệ`, hoặc `Tỷ giá` nếu ngoại tệ): nếu chưa chọn đối tác, chuyển focus tới ô chọn đối tác chính (`nhaCungCap` / `khachHang` / `maSoThue`); nếu đã có đối tác (hoặc người dùng nhấn `Enter` ngay trên ô đối tác khi ô đang trống để bỏ qua phần giao dịch) thì **nhảy thẳng xuống ô đầu tiên của lưới (`TK Nợ` dòng 1)**, KHÔNG buộc nhấn `Enter` qua 8 ô địa chỉ/điện thoại/email/ngân hàng đã tự điền!
     - Sau khi chọn đối tác từ bảng tra cứu `F2` ở Thông tin giao dịch, tự động điền thông tin và nhảy focus thẳng tới ô `TK Nợ` dòng 1 (hoặc ô kế nếu người dùng đang sửa tay 1 ô phụ bên trong khối). Phím `Tab` / `Shift+Tab` vẫn đi theo thứ tự DOM tự nhiên qua tất cả các trường trong khối Thông tin giao dịch để kế toán dễ bổ sung Email/STK/Người giao dịch khi cần.
2. **Lọc trường theo nghiệp vụ loại phiếu** (`partnerRole(kind)`):
   - `supplier` (**Mua / Chi**): `Phiếu chi tiền mặt`, `Nhập vật tư - công cụ`. Chỉ hiển thị ô tra cứu **Nhà cung cấp** (`nhaCungCap`), **ẩn** ô `Khách hàng` (trừ khi mở nháp cũ đã có `data.header.khachHang` khác rỗng thì vẫn hiển thị để không mất dữ liệu).
   - `customer` (**Bán / Thu**): `Phiếu thu tiền mặt`, `Bán hàng thu tiền sau`. Chỉ hiển thị ô tra cứu **Khách hàng** (`khachHang`), **ẩn** ô `Nhà cung cấp` (trừ khi mở nháp cũ đã có `data.header.nhaCungCap` khác rỗng).
   - `both` (**Tổng hợp / Ngân hàng / Tài sản**): `Chứng từ ngân hàng`, `Chứng từ ghi sổ`, `Lưu chuyển nội bộ`, `Tăng/Giảm/Khấu hao tài sản`. Hiển thị cả `Khách hàng` và `Nhà cung cấp`.
3. **Danh sách trường trong Thông tin giao dịch** (sắp xếp trực quan theo `image3.png`):
   - Hàng 1: `[Nhà cung cấp và/hoặc Khách hàng (F2)]` · `MST đối tác (F2)` · `Tên đối tác (F2)` · `Địa chỉ`
   - Hàng 2: `Điện thoại` · **`Email`** (`data.header.email`, `maxlength="254"`, `inputmode="email"`, tùy chọn, trim khi blur, phục vụ nhận HĐĐT) · `Số tài khoản` · `Ngân hàng (F2)`
   - Hàng 3: `Hình thức thanh toán` · `Người giao dịch (F2)` *(tùy chọn — gộp gọn hiển thị `tenNguoiGiaoDich` kèm gợi ý/badge `maNguoiGiaoDich` khi chọn từ F2; **khi người dùng gõ sửa tay `tenNguoiGiaoDich` thì tự động xóa `maNguoiGiaoDich`** để tránh lệch mã/tên)* · `Hiện số chứng từ` (checkbox).
4. **Quy tắc Phương thức thanh toán (`hinhThucTT`)**:
   - **Chuẩn hóa nhãn & mã không phân biệt hoa/thường**:
     - Bổ sung `TM: 'Tiền mặt'`, `CK: 'Chuyển khoản'` vào bảng nhãn dự phòng (`legacyPayments` / fallback labels) của `paymentChoices`, đảm bảo không bao giờ hiện mã thô `'TM'`/`'CK'` ngay cả khi `/portal/payment_methods` chưa có 2 mã này hoặc trả chữ thường (`tm`/`ck`).
     - Hàm `resolvePaymentCode(target, catalogList)` đối chiếu không phân biệt hoa/thường theo mã hoặc tên trong `/portal/payment_methods` (ưu tiên mã khớp trong danh mục đơn vị, fallback `'TM'`/`'CK'`).
   - **Mặc định & khóa theo loại phiếu**:
     - `Phiếu thu tiền mặt`, `Phiếu chi tiền mặt`: đặt mã tiền mặt (`TM`) và **khóa trường (`disabled`)** kèm chú thích ngắn `Khóa theo phiếu tiền mặt`.
       - **Xử lý nháp cũ tiền mặt**: nếu mở nháp cũ có `hinhThucTT` rỗng hoặc khác `TM`, **giữ `dirty = false` ngay lúc mới mở** (không làm bật cảnh báo rời trang giả khi chỉ mở xem), hiển thị ghi chú nhẹ `Phiếu tiền mặt áp dụng hình thức Tiền mặt khi lưu`, và tự động ghi mã `'TM'` vào payload khi người dùng bấm `Lưu nháp` hoặc `Gửi duyệt`.
     - `Chứng từ ngân hàng`, `Nhập vật tư - công cụ`, `Bán hàng thu tiền sau`: mặc định mã chuyển khoản (`CK`) khi tạo mới (hoặc khi đổi loại phiếu mà người dùng chưa tự chọn tay), **cho phép đổi**; giữ nguyên giá trị đã lưu của nháp cũ.
     - Các loại phiếu còn lại: tùy chọn, cho phép đổi.
   - **Không** tự tạo bút toán tất toán công nợ hay đổi trạng thái thanh toán khi chọn `CK`.
5. **Điền tự động khi chọn đối tác (`fillPartner`)**:
   - Điền `maSoThue`, `tenDonVi`, `diaChi`, `dienThoai`, `email` (nếu hồ sơ có), `soTaiKhoan`, `nganHang` và đồng bộ `data.partner = item.name || item.code`.
   - Quy tắc điền `khachHang`/`nhaCungCap`:
     - Nếu chọn từ ô `customers` → điền `khachHang = item.customer_id`, xóa `nhaCungCap` (nếu vai trò phiếu là `customer`).
     - Nếu chọn từ ô `suppliers` → điền `nhaCungCap = item.supplier_id`, xóa `khachHang` (nếu vai trò phiếu là `supplier`).
     - **Với phiếu `both`** (`Chứng từ ghi sổ`, `Chứng từ ngân hàng`, v.v.) khi chọn đối tác qua `MST đối tác` hoặc `Tên đối tác`: nếu đối tác vừa là KH vừa là NCC (có cả `customer_id` và `supplier_id`), **điền đồng thời cả `khachHang = item.customer_id` và `nhaCungCap = item.supplier_id`** để dòng `131` và `331` đều tự điền được!
   - Sau khi đối tác thay đổi, rà lại các ô `chiTietNo`/`chiTietCo` trên dòng `131*`/`331*` và `nguoiMuaBan`/`maSoThue` trên tab hóa đơn (cập nhật ô auto; hiện thanh báo chênh lệch nếu kế toán đã sửa tay).

---

### A2. Lưới Hạch toán & Chi tiết Nợ/Có (`Drafts.vue`, `voucher-fields.js`, `voucher-assist.js`)

1. **Thứ tự cột mặc định trên tab Hạch toán (`entries`)** (khớp góp ý #3 & `image5.png`):
   - Mặc định hiển thị 6 cột: `TK Nợ` (`debit`) → `Chi tiết Nợ` (`chiTietNo`) → `TK Có` (`credit`) → `Chi tiết Có` (`chiTietCo`) → `Số tiền` (`amount`) → `Diễn giải` (`memo`).
   - Checkbox **`Cột mở rộng`** bật/tắt 3 cột tùy chọn ở cuối: `Hạn thanh toán` (`thoiHanThanhToan`, `date`), `Hạn chiết khấu` (`thoiHanChietKhau`, `date`), `Ký hiệu hóa đơn` (`kyHieuSoHoaDon`). Nếu mở nháp cũ có dữ liệu ở 1 trong 3 cột này, tự bật `expanded = true`.
2. **Nạp danh mục tài khoản & Nhận diện tài khoản yêu cầu chi tiết**:
   - Khi tải `/dm/accounts`, lưu thêm trạng thái hoạt động **`active: a.trang_thai === 1`** (ngoài `code`, `name`) để phát hiện sớm tài khoản ngừng dùng trước khi `review_submit_v1` từ chối.
   - Gọi endpoint sẵn có **`GET /dm/accounts/details?code=<sohieutk>`** (`localErrors: true, preserveEditor: true`), sử dụng cache keyed theo `(owner, mst, code)` và deduplicate các lời gọi đang bay (`inFlightPromises`) để không bao giờ bắn lặp request cho cùng `(mst, code)`.
   - Quy tắc xác định `detailSpec(accountCode)` và **mapping mã giá trị chính xác (không bao giờ ghi tên công ty vào mã chi tiết)**:
     - `accountCode` bắt đầu bằng `131`: quyết định **đồng bộ 0ms** (`required = true`, `source = 'debitCustomer'` / `customerDetails`). Trong `VoucherLookup`, mỗi dòng hiển thị **`code: item.customer_id || item.code`**, **`name: item.name`**, **`hint: 'MST ' + item.code`**; khi chọn ghi **`item.customer_id || item.code`** vào `chiTietNo`/`chiTietCo` (khớp 100% với tự điền `header.khachHang` và cột `doituong_no`/`doituong_co` của `post_voucher`).
     - `accountCode` bắt đầu bằng `331`: quyết định **đồng bộ 0ms** (`required = true`, `source = 'supplierDetails'`). Trong `VoucherLookup`, hiển thị **`code: item.supplier_id || item.code`**, **`name: item.name`**, **`hint: 'MST ' + item.code`**; khi chọn ghi **`item.supplier_id || item.code`**.
     - Các tài khoản khác: tra cache `/dm/accounts/details?code=<sohieutk>`:
       - Trả về mảng `items.length > 0` → `required = true`, `source = 'accountDetails'`, mỗi dòng `{ code: ma_chitiet, name: ten_chitiet }`, chọn ghi **`item.code` (`ma_chitiet`)**.
       - Trả về rỗng `[]` → `required = false`.
       - Nếu đang tải hoặc lỗi mạng → đánh dấu trạng thái `pending` / `error` (không chặn gõ, cho phép thử lại và sẽ kiểm tra chắc chắn trong `async validateForSubmit()`).
3. **Prefetch & Điều hướng bàn phím (`Enter` / `F2`) không phá ngưỡng p95 < 100ms**:
   - **Prefetch chủ động**:
     - Khi `install(draft)`: prefetch `/dm/accounts/details` cho các mã TK duy nhất đã có trên `entries` (không phải `131*`/`331*`).
     - Khi người dùng nhập/chọn TK (trên `@blur` hoặc ngay khi chọn từ `VoucherLookup`): lập tức kích hoạt prefetch vào cache (nếu chưa có).
   - **Hành vi `Enter` / sau khi chọn TK từ `F2`**:
     - `131*` / `331*`: tự điền `header.khachHang` / `header.nhaCungCap` (nếu ô trống hoặc là `auto`). Nếu sau tự điền ô chi tiết vẫn trống → chuyển focus ngay vào `Chi tiết Nợ`/`Chi tiết Có`; nếu đã tự điền xong mã đối tác hợp lệ → chuyển tới `TK Có` / `Số tiền` (kế toán vẫn có thể `Shift+Enter` hoặc click để đổi).
     - TK đã có kết quả trong cache `/dm/accounts/details`:
       - `required === true` và ô chi tiết trống → chuyển focus vào `Chi tiết Nợ`/`Chi tiết Có`.
       - `required === false` → **tự nhảy qua ô chi tiết** sang thẳng `TK Có` (hoặc `Số tiền`) ở 0ms (giữ p95 < 100ms).
     - Trường hợp hiếm **cache miss đang tải** đúng lúc bấm `Enter`: không treo giao diện vô hạn — chờ tối đa **80ms** hoặc di chuyển bình thường sang cột kế tiếp, rồi ngay khi Promise hoàn tất mà phát hiện `required === true` và ô chi tiết đang trống thì hiện nhắc inline rõ ràng trên ô chi tiết đó (và bắt buộc chặn ở `async validateForSubmit()`).
4. **Đổi TK hoặc Đổi Đối tác không ghi đè dữ liệu sửa tay**:
   - Đổi TK: nếu ô chi tiết trước đó là `auto` → tự cập nhật theo TK mới (hoặc xóa trống nếu TK mới không cần chi tiết); nếu kế toán tự gõ tay → giữ nguyên và hiện nhắc tại dòng (`[Cập nhật] / [Xóa]`).
   - Đổi Đối tác: cập nhật các ô `131`/`331` đang trống hoặc `auto`; nếu có ô `131`/`331` hoặc dòng hóa đơn kế toán đã sửa tay khác đối tác mới → hiện thanh báo chênh lệch với 2 nút `Cập nhật theo đối tác mới` / `Giữ nguyên`.
5. **Lưu nháp vs Gửi duyệt**:
   - **Lưu nháp**: luôn cho lưu kể cả khi thiếu chi tiết (hiển thị nhắc nhẹ trên ô).
   - **Gửi duyệt**: `async validateForSubmit()` bắt buộc `await` nạp xong `/dm/accounts/details` cho mọi TK duy nhất trong `entries`. Nếu lỗi mạng khi tải chi tiết → báo rõ không xác minh được chi tiết cho TK đó (kèm nút thử lại), **không âm thầm cho qua**. Nếu TK yêu cầu chi tiết mà ô trống → chặn gửi và trỏ đúng ô.

---

### A3. Tab Nhập / Xuất Vật tư (`Drafts.vue`, `voucher-fields.js`, `VoucherLookup.vue`)

1. **Cấu trúc cột `stockIn` / `stockOut`**:
   - Bổ sung cột **`Nhóm vật tư` (`maNhom`, lookup `itemGroups`)** ngay sau `Kho nhập`/`Kho xuất`:
     `TK nhập/xuất` → `Kho nhập/xuất` → `Nhóm vật tư` → `Mã vật tư` → `Tên vật tư` → `ĐVT` → `Số lượng` → `Số lượng theo chứng từ` → `Đơn giá` → `Thành tiền` → `Khuyến mại` → `Chiết khấu` → `Thanh toán` → `Ghi chú` → `Dòng hạch toán`.
2. **Lọc năm làm việc & Khử trùng lặp danh mục `/portal/items`** *(khắc phục trùng mã giả khi đơn vị có ≥ 2 năm)*:
   - Vì `/portal/items` (`portal-read-v1.sql:61`) trả vật tư của tất cả các năm (`nam as year`) thuộc `mst`:
     - Sau khi tải `/portal/items`, lọc các bản ghi có `!item.year || String(item.year) === String(context.year)`. Chỉ fallback sang toàn bộ danh sách nếu tập đã lọc theo năm hiện hành rỗng (để hỗ trợ đơn vị chưa chuyển số dư năm mới).
     - Khử trùng lặp theo khóa `(warehouse || '', category || '', code || '', account || '')`.
   - Dựng **`hint`** hiển thị trong `VoucherLookup` theo đúng mẫu: `[warehouse, category, account, unit].filter(Boolean).join(' · ')` và đưa cả `warehouse`, `category`, `account`, `unit` vào chuỗi tìm kiếm `match`.
3. **Tra cứu phân cấp `TK → Kho → Nhóm → Vật tư` & Tra cứu trực tiếp `Mã vật tư`**:
   - `Nhóm vật tư` (`itemGroups`): tổng hợp danh sách nhóm duy nhất từ `catalogs.items` đã lọc năm, lọc theo `Kho` đã chọn trên dòng (nếu có).
   - `Mã vật tư` (`items`): lọc theo `TK`, `Kho`, `Nhóm` đang có trên dòng (nếu có). Nếu đang có bộ lọc dòng làm kết quả hẹp hoặc về 0, truyền `filterNote` + `canShowAll` vào `VoucherLookup` để kế toán bấm 1 nút **`Xem tất cả vật tư trong đơn vị`** (`@show-all`).
   - **Tra cứu trực tiếp theo `Mã vật tư`** (khi rời ô `@blur` sau khi gõ mã vật tư mà `tenVatTu` chưa khớp):
     - Đảm bảo `catalogs.items` đã tải; lọc các bản ghi khớp chính xác `code` (có xét `Kho`/`Nhóm` nếu người dùng đã điền sẵn trên dòng):
       - **Đúng 1 bản ghi khớp**: tự điền `tkNhap`/`tkXuat` (nếu trống), `maKhoNhap`/`maKhoXuat`, `maNhom`, `tenVatTu`, `dvt`.
       - **≥ 2 bản ghi cùng mã** (khác kho hoặc khác nhóm): mở `VoucherLookup` với `initialTerm = row.maVatTu` để kế toán nhìn rõ `Kho · Nhóm · TK · ĐVT` và chọn đúng dòng.
   - Khi chọn 1 vật tư từ `VoucherLookup`: điền đủ `maVatTu`, `tenVatTu`, `dvt`, `maKhoNhap`/`maKhoXuat`, `maNhom`, và `tkNhap`/`tkXuat` (nếu trống hoặc auto).

---

### A4. Tab Hóa đơn Mua vào & Bán ra (`Drafts.vue`, `voucher-fields.js`, `voucher-assist.js`)

1. **Thứ tự cột Hóa đơn mua vào (`invoiceIn`) & bán ra (`invoiceOut`)**:
   - **Đặt `Mẫu số` (`mauHoaDon`) và `Ký hiệu` (`kyHieu`) TRƯỚC `Số hóa đơn` (`soHoaDon`)**.
   - Thứ tự cột `invoiceIn`: `TK thuế đầu vào` → `Hóa đơn điện tử` → `Mẫu số` → `Ký hiệu` → `Số hóa đơn` → `Ngày hóa đơn` → `Người bán` (`nguoiMuaBan`) → `MST người bán` (`maSoThue`) → `Hàng hóa chịu thuế` → `Tiền hàng` → `Thuế suất` → `Tiền thuế` → `Tổng tiền` → `Ghi chú`. *(Không thêm `hinhThucPhanBo` ở Phần A — chuyển sang Phần B `BE-NV4` cùng nghiệp vụ phân bổ N:N).*
   - Thứ tự cột `invoiceOut`: `TK thuế đầu ra` → `Hóa đơn điện tử` → `Mẫu số` → `Ký hiệu` → `Số hóa đơn` → `Ngày hóa đơn` → `Người mua` (`nguoiMuaBan`) → `MST người mua` (`maSoThue`) → `Hàng hóa chịu thuế` → `Tiền hàng` → `Thuế suất` → `Tiền thuế` → `Tổng tiền` → `Ghi chú`.
2. **Đồng bộ thông tin đối tác & Tiền hàng**:
   - Người bán/mua (`nguoiMuaBan`, `maSoThue`): mặc định đồng bộ từ Thông tin giao dịch; khi đổi đối tác, cập nhật ô auto hoặc hiện thanh báo chênh lệch nếu kế toán đã sửa tay.
   - **Hóa đơn mua vào (`invoiceIn.tienHang`)**: nếu phiếu có dòng ở tab `Nhập vật tư`, tự gợi ý/điền tổng `thanhToan` (hoặc `thanhTien`) của `Nhập vật tư` vào dòng hóa đơn mua đầu tiên khi ô đang trống/auto; đồng thời **luôn cho nhập trực tiếp** `tienHang` cho giao dịch mua dịch vụ/không qua kho.
   - **Hóa đơn bán ra (`invoiceOut.tienHang`) — Giữ nguyên tắc tách Giá vốn / Giá bán**: Ở Phần A (trước `BE-NV4`), `stockOut` chưa có trường tách riêng đơn giá bán khỏi giá vốn xuất kho. Do đó **KHÔNG tự động điền `stockOut.thanhTien` sang `invoiceOut.tienHang`** (tránh lấy nhầm giá vốn làm doanh thu bán hàng; việc nối tự động từ chi tiết bán hàng được thực hiện ở Phần B `BE-NV4`).
3. **Hàng hóa chịu thuế (`hangHoaChiuThue`) & Chuẩn hóa `thueSuat` tương thích `post_voucher`**:
   - Cung cấp lookup tĩnh chuẩn (`taxableGoods`: 0%, 5%, 8%, 10%, KCT, KKKNT) cho `hangHoaChiuThue` để khi chọn sẽ tự điền `thueSuat` hiển thị (`0%`, `5%`, `8%`, `10%`, `KCT`, `KKKNT`) và kích hoạt tính thuế.
   - **Chuẩn hóa bắt buộc khi gửi duyệt (`submitReview`) để không vỡ `uat-workflow.sql:155` (`nullif(l->>'thueSuat','')::numeric`)**:
     - Trước khi gửi `payload` tới `POST /portal/voucher-reviews`, chuẩn hóa `thueSuat` trên mọi dòng `invoiceIn` / `invoiceOut` bằng helper thuần `serializeTaxRate(raw)`:
       - Rỗng hoặc `KCT` / `KKKNT` → gửi **`''`** (để `nullif('', '')::numeric` thành `NULL` hợp lệ trong PostgreSQL).
       - Thuế suất số hợp lệ (`'10%'`, `'8 %'`, `'0,5'`, `'0'`) → gửi chuỗi số thập phân chuẩn không ký hiệu `%`, dấu `.` làm dấu thập phân (ví dụ `'10'`, `'8'`, `'0.5'`, `'0'`).
       - Giá trị không hợp lệ (`taxRate(raw) === null`) → bị `validateForSubmit()` chặn trước khi gửi và chỉ đúng ô `Thuế suất`.
4. **Tính thuế `HALF_UP`, Tổng tiền, `taxDiff` & `purchaseGap`**:
   - Trong `voucher-assist.js`:
     - Khi `tienHang` hợp lệ và `thueSuat` hợp lệ (`rate !== null`): tính `computedTax = roundHalfUp(tienHang * rate / 100, scale)`. Nếu `tienThue` trống hoặc là `auto` → cập nhật `tienThue = computedTax`.
     - **Tổng tiền (`tongTien`)**: luôn tính `tongTien = tienHang + tienThue` **độc lập với `rate`** miễn là cả `tienHang` và `tienThue` là số hợp lệ (kể cả khi người dùng sửa tay `tienThue` hoặc `thueSuat` để trống từ XML), miễn `tongTien` đang trống hoặc là `auto`.
     - **Cảnh báo chênh lệch thuế (`taxDiff`)**: **chỉ** tính và hiển thị chênh lệch giữa `tienThue` sửa tay với phép tính nội bộ khi **`thueSuat` không rỗng và hợp lệ** (`String(row.thueSuat || '').trim() !== '' && rate !== null`) để không báo lệch giả trên nháp nhập từ XML (nơi `thueSuat` rỗng).
     - **Đối chiếu `purchaseGap` cho mua dịch vụ không qua kho**: khi `stockIn` có dữ liệu, giữ công thức `expected = sum(stockIn.thanhToan || thanhTien) + sum(invoiceIn.tienThue)`; khi **`stockIn` trống và `invoiceIn` có dữ liệu** (mua dịch vụ nhập trực tiếp tiền hàng), tính `expected = sum(invoiceIn.tongTien || (tienHang + tienThue))` để không báo lệch giả `Hạch toán thừa <tienHang>`.
     - Phép thử bắt buộc: `925.926 × 8%` → `74.074`, Tổng `1.000.000`; `105 × 10%` → `11`, Tổng `116`.
5. **Đồng bộ tiền thuế sang Tab Hạch toán (`Nợ 1331` / `Có 33311`)**:
   - Tạo helper thuần `syncTaxEntry(data, invoiceTab, scale, auto)` trong `voucher-assist.js`:
     - Nhóm tổng `tienThue` theo `tkThueDauVao` (mặc định `1331` cho `invoiceIn`, khớp cột `debit`) hoặc `tkThueDauRa` (mặc định `33311` cho `invoiceOut`, khớp cột `credit`).
     - Tìm các dòng trong `data.entries` khớp TK thuế đó:
       - **Đúng 1 dòng khớp** và ô `amount` đang trống hoặc `auto` → tự cập nhật `amount = sumTax`.
       - **Đúng 1 dòng khớp** nhưng kế toán đã sửa tay số khác → hiện banner 1-chạm `[Cập nhật dòng thuế <TK> = <sumTax>]`.
       - **≥ 2 dòng khớp cùng TK thuế** → so sánh tổng `amount` các dòng thuế đó với `sumTax`; nếu lệch chỉ hiện cảnh báo chênh lệch tổng, **không tự ghi đè từng dòng**.
       - **Chưa có dòng thuế nào** (và `sumTax > 0`) → hiện banner 1-chạm `[Thêm dòng thuế <TK> = <sumTax>]`. Khi bấm tạo dòng mới, suy TK đối ứng từ dòng hạch toán đầu tiên và **tự điền `chiTietCo`/`chiTietNo` từ đối tác nếu TK đối ứng là `331*`/`131*`**.
6. **Ghi chú Bán hàng chờ phát hành trên Phần A**:
   - Cho phép **Lưu nháp** dòng `invoiceOut` khi chưa có Mẫu/Ký hiệu/Số/Ngày hóa đơn (gắn nhãn nhẹ `Chưa có số HĐĐT — nháp chờ phát hành`).
   - Khi **Gửi duyệt** ở Phần A (trước `BE-NV5`), `validateForSubmit()` kiểm tra và chỉ rõ nếu thiếu `soHoaDon`, `ngayHoaDon`, `maSoThue` (giải thích BE hiện hành yêu cầu đủ thông tin hóa đơn khi ghi sổ; luồng ghi sổ chờ phát hành sẽ mở ở Phần B `BE-NV5`).

---

### A5. Bàn phím, Căn lề, `VoucherLookup.vue` & `validateForSubmit()` Trỏ đúng Ô

1. **Tách `isRightAligned(f)` khỏi `isNumeric(f)`**:
   - `isNumeric(f)` giữ nguyên chỉ cho `['money', 'quantity']` (dùng cho `inputmode="decimal"`, `parseAmount`, `expandAmount`).
   - `isRightAligned(f)` thêm mới cho `['money', 'quantity']` và ô `thueSuat` (khi giá trị là số/%) để căn phải đẹp với `tabular-nums` mà không làm lỗi `'10%'` hay `'KCT'`.
   - Kiểm tra hợp lệ `thueSuat` dùng hàm riêng `taxRate(val)` (báo lỗi tại ô nếu không rỗng và `taxRate(val) === null`).
2. **Mở rộng `VoucherLookup.vue` (tương thích ngược 100%)**:
   - Bổ sung props tùy chọn: `initialTerm` (`String`, default `''` — gán cho `term` khi mở để hỗ trợ tra trực tiếp mã vật tư trùng mã), `filterNote` (`String`, default `''`), `canShowAll` (`Boolean`, default `false`).
   - Khi `canShowAll` bật, hiển thị nút `Xem tất cả` phát sự kiện `@show-all` để component cha gỡ bộ lọc dòng tạm thời.
3. **`async validateForSubmit()` đầy đủ & trỏ đúng ô**:
   - Chạy theo thứ tự và trả về danh sách có cấu trúc `[{ tab, rowIndex, fieldKey, fieldLabel, message, elementRef }]`:
     1. Đầu phiếu: `Ngày chứng từ` hợp lệ & đúng năm làm việc `context.year`; nếu ngoại tệ thì `Tỷ giá > 0`; `header.email` (nếu có) đúng định dạng email cơ bản & ≤ 254 ký tự.
     2. Hạch toán (`entries`): có ít nhất 1 dòng; mọi dòng có dữ liệu phải có `TK Nợ`, `TK Có` thuộc danh mục và **`active === true`** (`trang_thai = 1`); **`amount > 0`** (chặn `<= 0` như `post_voucher:94`); `await` nạp chi tiết TK cho mọi TK duy nhất trong `entries` — nếu lỗi mạng thì báo rõ không xác minh được chi tiết TK, nếu TK yêu cầu chi tiết mà trống thì chặn và trỏ đúng ô `Chi tiết Nợ`/`Chi tiết Có`; ngày `thoiHanThanhToan`/`thoiHanChietKhau` (nếu nhập) phải hợp lệ.
     3. Vật tư (`stockIn`/`stockOut`): mỗi dòng có dữ liệu phải có `maKhoNhap`/`maKhoXuat`, `maVatTu`, `soLuong > 0`, `thanhTien >= 0` (hoặc tính được từ `soLuong × donGia`), tổ hợp `(maKho, maNhom, maVatTu)` khớp danh mục khi đã tải; định dạng số hợp lệ.
     4. Hóa đơn (`invoiceIn`/`invoiceOut`): mỗi dòng có dữ liệu phải có `soHoaDon`, `ngayHoaDon` (hợp lệ), `maSoThue` (theo yêu cầu `post_voucher:144` hiện tại), `thueSuat` hợp lệ (`taxRate !== null`), các ô tiền hợp lệ.
   - Hiển thị hộp lỗi `role="alert"` liệt kê từng lỗi dạng nút bấm (`[Tab] · Dòng X · [Trường]: [Lý do]`), tự động chuyển sang tab của lỗi đầu tiên và focus đúng ô lỗi; bấm bất kỳ lỗi nào sẽ chuyển đúng tab & focus đúng ô.

---

### A6. Sửa 2 Lỗi Thuần FE: L01 và L02 (`Reports.vue`, `report-values.js`)

#### A6.1. L01 — Engine Công thức Báo cáo & Phát hiện Bản lưu cũ Lệch công thức
1. **Phạm vi công thức Phần A**:
   - Phủ đầy đủ nhóm **BCTC** (`dnn-b02`, `dn-b02`, `hn-b02`, `dn-b03`, `hn-b03`, `dnn-b03` cho cả `direct` & `indirect`, `dn-b01`, `hn-b01`, `dnn-b01a`, `dnn-b01b`) và tờ khai **`01/GTGT` (`tax-vat`)**.
   - **Ngoài phạm vi Phần A (backlog sau)**: 4 tờ khai thuế ít dùng hơn (`02/GTGT`, `05/KK-TNCN`, `05/QTT-TNCN`, `03/TNDN`).
2. **API trong `report-values.js` nhận cặp `(formKey, lines, method)`**:
   - `parseReportNumber(value)`: xác định (deterministic) trả `Big | null` (nếu rỗng trả `null`, không phải số hợp lệ trả `NaN`/error):
     - Trim chuỗi; nếu rỗng trả `null`.
     - Nếu có dấu `,` hoặc khớp mẫu phân tách hàng nghìn Việt Nam `/^-?\d{1,3}(?:\.\d{3})+$/`: bỏ dấu `.`, đổi `,` thành `.`, parse bằng `Big`.
     - Ngược lại nếu khớp số thập phân máy `/^-?\d+(?:\.\d+)?$/`: parse bằng `Big`.
     - Ngoài ra: không hợp lệ (`invalid`).
   - Kết quả tính công thức ghi ra `line.value` ở định dạng **`Big.toFixed()`** nhất quán với `report-values.js` hiện tại.
   - `detectReportMismatches(formKey, lines, method)` so sánh bằng **`Big.eq()`** (và phân biệt rỗng vs có số), **tuyệt đối không dùng so sánh chuỗi `!==`** để tránh báo lệch giả giữa `'1000'` và `'1.000'` hoặc `'0'` và `'0.00'`.
3. **Bảng Công thức Tường minh (đã đối chiếu 100% với `report-forms.json`)**:
   - **`dnn-b02` (B02-DNN)**:
     `10 = 01 - 02`; `20 = 10 - 11`; `30 = 20 + 21 - 22 - 24` *(không trừ lặp `23`)*; `40 = 31 - 32`; `50 = 30 + 40`; `60 = 50 - 51`.
   - **`dn-b02` (B02-DN)**:
     `10 = 01 - 02`; `20 = 10 - 11`; `30 = 20 + 21 + 22 - (23 + 25 + 26)` *(không trừ lặp `24`)*; `40 = 31 - 32`; `50 = 30 + 40`; `60 = 50 - 51 - 52`.
   - **`hn-b02` (B02-DN/HN)**:
     `10 = 01 - 02`; `20 = 10 - 11`; `30 = 20 + 21 + 22 + 27 - (23 + 25 + 26)` *(chốt cộng `27` — Phần lãi/lỗ trong công ty liên doanh, liên kết theo chuẩn BCTC hợp nhất; khi `27` trống được coi là `0`)*; `40 = 31 - 32`; `50 = 30 + 40`; `60 = 50 - 51 - 52`.
   - **`dn-b03`, `hn-b03` (`method === 'direct'` hoặc rỗng)**:
     `20 = sum(01..07)`; `30 = sum(21..27)`; `40 = sum(31..35)`; `50 = 20 + 30 + 40`; `70 = 50 + 60 + 61`.
   - **`dnn-b03` (`method === 'direct'` hoặc rỗng)**:
     `20 = sum(01..07)`; `30 = sum(21..25)`; `40 = sum(31..35)`; `50 = 20 + 30 + 40`; `70 = 50 + 60 + 61`.
   - **`dn-b03`, `hn-b03`, `dnn-b03` (`method === 'indirect'`)**:
     `08 = sum(01..07)`; `20 = sum(08..17)`; `30 = sum(21..27)`; `40 = sum(31..35)`; `50 = 20 + 30 + 40`; `70 = 50 + 60 + 61`.
   - **`dnn-b01a` (B01a-DNN)** *(mọi dòng `(*)` cộng theo giá trị có dấu)*:
     `120 = sum(121..124)`; `130 = sum(131..136)`; `140 = sum(141, 142)`; `150 = sum(151, 152)`; `160 = sum(161, 162)`; `180 = sum(181, 182)`; `200 = sum(110, 120, 130, 140, 150, 160, 170, 180)`; `300 = sum(311..320)`; `400 = sum(411..417)`; `500 = 300 + 400`.
   - **`dnn-b01b` (B01b-DNN)**:
     `120 = sum(121..123)`; `130 = sum(131..135)`; `140 = sum(141, 142)`; `150 = sum(151, 152)`; `100 = sum(110, 120, 130, 140, 150)`; `210 = sum(211..215)`; `220 = sum(221, 222)`; `230 = sum(231, 232)`; `250 = sum(251..253)`; `200 = sum(210, 220, 230, 240, 250, 260)`; `300 = 100 + 200`; `410 = sum(411..418)`; `420 = sum(421..427)`; `400 = 410 + 420`; `500 = sum(511..517)`; `600 = 400 + 500`.
   - **`dn-b01` (B01-DN)** *(mọi dòng `(*)` cộng theo giá trị có dấu)*:
     `110 = sum(111, 112)`; `120 = sum(121..126)`; `130 = sum(131..137)`; `140 = sum(141, 142)`; `150 = sum(151..153)`; `160 = sum(161..165)`; `100 = sum(110, 120, 130, 140, 150, 160)`; `210 = sum(211..216)`; `221 = sum(222, 223)`; `224 = sum(225, 226)`; `227 = sum(228, 229)`; `220 = sum(221, 224, 227)`; `233 = sum(234, 235)`; `231 = sum(232, 233)`; `230 = sum(231, 236, 237, 238)`; `240 = sum(241, 242)`; `250 = sum(251, 252)`; `260 = sum(261..266)`; `270 = sum(271..274)`; `200 = sum(210, 220, 230, 240, 250, 260, 270)`; `280 = 100 + 200`; `310 = sum(311..325)`; `330 = sum(331..344)`; `300 = 310 + 330`; `411 = sum(411a, 411b)` *(chỉ tự tính khi `411a` hoặc `411b` có giá trị, ngược lại cho giữ/nhập trực tiếp `411`)*; `420 = sum(420a, 420b)` *(tương tự cho `420a`/`420b`)*; `400 = sum(411..420)`; `440 = 300 + 400`.
   - **`hn-b01` (B01-DN/HN)**:
     Giống `dn-b01`, ngoại trừ: `260 = sum(262..266)` (không có `261`); `270 = sum(271..274, 279)`; `400 = sum(411..420, 429)`.
   - **`tax-vat` (01/GTGT)** *(quy ước dấu dương thống nhất cho `[41]`/`[43]`)*:
     - `27 = 29 + 30 + 32 + 32a - 32b`; `28 = 31 + 33`.
     - `34 = 26 + 27 + 34a`; `35 = 28` — **Ngoại lệ bảo toàn `Bảng kê hóa đơn`**: khi `34` (hoặc `35`) có `source === 'Bảng kê hóa đơn'` do `prepare()` nạp và **toàn bộ thành phần chi tiết tương ứng** (`26, 27, 29, 30, 32, 32a, 32b, 34a` cho `34`; `28, 31, 33` cho `35`) đều trống → giữ nguyên giá trị `Bảng kê hóa đơn` và **không báo mismatch giả**; ngay khi kế toán nhập bất kỳ thành phần nào thì tự tính lại theo công thức.
     - `36 = 35 - 25`.
     - `net40 = 36 - 22 + 37 - 38 - 39a`.
     - `40a = max(net40, 0)`; `40 = 40a - 40b`.
     - `41 = max(-net40, 0)` *(số không âm ≥ 0)*; `43 = 41 - 42`.
     - Hiển thị cảnh báo inline nếu `40b > 40a` hoặc `42 > 41`.
4. **Quy tắc tính lại & đồng bộ trong `Reports.vue`**:
   - **Gọi `recalculateReportLines()` cuối `prepare()` trước khi chụp `baseline`** (giữ nguyên hành vi hàm `incomeStatement(rows, 'dn')` để không làm vỡ `Portal.spec.js:11`).
   - Gọi `recalculateReportLines()` ngay sau mỗi thay đổi `@input` và ngay sau `mapLine()` (Lấy từ sổ).
   - Các chỉ tiêu công thức bắt buộc hiển thị nguồn `Công thức`, ở trạng thái `readonly` (trừ trường hợp dòng tổng tùy chọn như `411`/`420` khi dòng con rỗng hoặc `34`/`35` từ `Bảng kê hóa đơn` chưa có dòng chi tiết).
   - **Khi mở bản lưu cũ bị lệch (`open(item)`)**: chạy `detectReportMismatches(form, lines, method)` (không tự ghi đè dữ liệu gốc, giữ `dirty = false`). Nếu có lệch, hiển thị bảng cảnh báo rõ `Mã | Chỉ tiêu | Giá trị đã lưu | Kết quả tính lại` kèm nút **`Áp dụng kết quả tính lại`** (bấm mới cập nhật & đánh dấu `dirty = true` để kế toán kiểm tra trước khi lưu phiên bản mới).

#### A6.2. L02 — Bảo vệ Phần sửa chưa lưu trên `Reports.vue`
1. **Loại bỏ `v-model` gây biến dạng DOM trên 4 bộ lọc**:
   - Thay `v-model` trên `selected`, `start`, `end`, `cashMethod` bằng **`:value` + `@change="onFilterChange(field, $event)"`**.
   - Tách `sheetTemplate` (tính từ `sheet.details.form`) khỏi `template` (tính từ `selected`) để tiêu đề và loại input bảng không bị nhảy sai trong khi hộp thoại đang mở.
   - Khi người dùng đổi bộ lọc lúc `dirty = true`: mở hộp thoại 3 lựa chọn. Nếu chọn **Ở lại** hoặc **Lưu rồi chuyển** nhưng lưu lỗi → giữ nguyên `selected`/`start`/`end`/`cashMethod` và đặt lại `$event.target.value` về giá trị cũ; bảng đang sửa **không biến mất**.
2. **Hộp thoại 3 lựa chọn (đồng nhất UX với `Drafts.vue`)**:
   - **`Ở lại`**: giữ nguyên 100% số liệu đang nhập và bộ lọc cũ.
   - **`Bỏ thay đổi`**: bỏ phần sửa chưa lưu và thực hiện thao tác mới.
   - **`Lưu rồi chuyển`**: gọi `await this.save()` (trả về `boolean`); chỉ chuyển/đổi lọc/lập mới khi `save()` trả về `true`. Nếu lưu lỗi, giữ nguyên toàn bộ số liệu đang sửa (vd `987654`) và bộ lọc cũ.
3. **Phủ toàn bộ điểm rời màn hình & `sourceReturn`**:
   - Bảo vệ: đổi 4 bộ lọc, bấm `Lập bản làm việc` (`prepare`), mở bản đã lưu khác (`open`), `beforeRouteLeave`, **`beforeRouteUpdate`**, `registerWorkGuard(this.confirmLeave)`, và `beforeunload`.
   - **Bảo toàn `dirty` qua `sourceReturn`**: khi đi sang `Đối chiếu nguồn` (`sourceLink.path` hoặc `/portal/trial`), lưu kèm `baseline` trong `sourceReturn = { route, context, sheet, baseline }`; khi quay lại, gọi `open(sourceReturn.sheet, { baseline: sourceReturn.baseline })` để không làm mất trạng thái `dirty`. Mọi đường chuyển route khác trong `beforeRouteLeave` và `beforeRouteUpdate` bắt buộc gọi `confirmLeave()`.
4. **Củng cố `save()` an toàn**:
   - Kiểm tra `if (this.busy || !this.sheet) return false`.
   - Xác minh `voucherContext()` khớp ngữ cảnh lúc mở/lập báo cáo (như `Drafts.vue:697`).
   - Ngay sau `saveWork('reports', this.sheet)` thành công: cập nhật `this.sheet`, `this.baseline`, và cập nhật trực tiếp `this.records` tại bộ nhớ; bọc `await this.reload()` trong `try/catch` riêng để lỗi mạng khi tải lại danh sách không làm `save()` trả về `false` sai.

---

## 4. Bảo mật & Cô lập Ngữ cảnh (MST / Năm / Quyền)

Tuân thủ `.agents/roles/reviewer.md` §3 và 12 nguyên tắc SSOT:
1. **Cô lập bộ nhớ đệm theo `(owner, mst, year)`**:
   - Mọi cache danh mục (`catalogs`, cache `/dm/accounts/details` trong `Drafts.vue`) và biến trạng thái `sourceReturn` trong `Reports.vue` phải gắn với `voucherContext()` (`owner`, `mst`, `year`). Khi đổi ngữ cảnh hoặc đăng xuất, xóa sạch cache và không khôi phục `sourceReturn` của ngữ cảnh khác.
2. **Xác minh ngữ cảnh trước mọi thao tác ghi**:
   - Cả `Drafts.vue` (`save`, `submitReview`) và `Reports.vue` (`save`) bắt buộc so khớp `signature(this.context) === signature(voucherContext())` trước khi gọi API ghi; nếu lệch thì chặn ghi và báo rõ người dùng.
3. **Không cho client tự giả mạo hoặc ghi đè định danh phía server**:
   - FE tuyệt đối không gửi trường ghi đè `mst`, `owner`, `voucherNumber`, `bookNumber`, `stt_gs` trong payload gửi BE; `mst`/`uid`/`year` luôn do server lấy từ session.
4. **Ràng buộc dữ liệu trường mới**:
   - `header.email`: `maxlength="254"`, tự trim, chỉ chấp nhận định dạng email hợp lệ cơ bản nếu không rỗng; không in dữ liệu nhạy cảm hay token ra `console`.

---

## 5. Đặc tả Phần B — Hợp đồng Đề xuất cho BE-NV1..5 (Out of Scope Phần A)

Phần B **không được triển khai trong đợt FE thuần này**. Ghi nhận rõ để đồng bộ với Agent BE sau khi `BE-04` hoàn tất:
1. **L03 & L04 (`BE-NV1`)**: BE lọc `OR` theo tên/MST và đếm trang đồng nhất cho NCC; `/portal/access/units` tách `access_status`/`access_reason` khỏi `role` và trả lỗi có lý do khi `setUnit` trên đơn vị hết hạn.
2. **Cấp số chứng từ & STT ghi sổ (`BE-NV2`)**: `review_decide_v1(op='approve')` cấp `voucher_number` (`PC26-2`) theo `(mst, year, kind)`; `post_voucher` cấp `stt_gs` theo `(mst, year)` trong transaction có khóa đồng thời & idempotency; chặn đánh lại số đã ghi sổ/khóa kỳ kể cả Admin.
3. **Đối tác nhiều TK ngân hàng, Email, Chi tiết TK & Kiểm tra Kho/Nhóm/Vật tư (`BE-NV3`)**: bổ sung `email` và nhiều cặp `(so_tknh, ngan_hang)` theo MST đối tác; bổ sung cờ `requires_detail` trên `/dm/accounts`; BE kiểm tra bắt buộc chi tiết TK, khóa `TM` cho phiếu tiền mặt và kiểm tra tổ hợp `(mst, ma_kho, ma_nhom, ma_vattu)`.
4. **Giá bán, Danh mục Hàng hóa chịu thuế & Phân bổ N:N (`BE-NV4`)**: tách `don_gia_ban`/`thanh_tien_ban` khỏi giá vốn xuất kho (từ đó mới tự điền `invoiceOut.tienHang`); endpoint danh mục `Hàng hóa chịu thuế`; cột/nghiệp vụ `Hình thức phân bổ` & liên kết phân bổ N:N cấp dòng nguồn ↔ dòng hóa đơn có khóa đồng thời và làm tròn nhóm phần dư lớn nhất.
5. **Bán hàng chờ phát hành & Kỳ đã khóa (`BE-NV5`)** *(chờ 2 đầu vào từ Kế toán trưởng: bộ căn cứ tối thiểu & quy tắc hạn lập hóa đơn + ngưỡng cảnh báo)*: tách trạng thái ghi sổ và trạng thái phát hành HĐĐT, màn theo dõi quá hạn, bổ sung số HĐ sau khóa kỳ có phân quyền và audit log.

---

## 6. Ma trận Tương thích Ngược Hợp đồng FE/BE (Cho Phần A)

| Endpoint BE hiện tại | Payload/Response đang dùng | Thay đổi ở Phần A | Cam kết không phá vỡ (Non-Breaking) |
|---|---|---|---|
| `PUT /portal/work/vouchers/:id` | `{ date, title, version, details: { schemaVersion, kind, year, currency, partner, header, entries, stockIn, stockOut, invoiceIn, invoiceOut, assets } }` | Thêm khóa tùy chọn trong JSONB: `header.email`, `stockIn/Out[].maNhom`. Giữ đồng bộ `details.partner = header.tenDonVi`. | **100% tương thích**: `work_item.details` là JSONB mở; nháp cũ v1/v2 mở và lưu lại không mất dữ liệu. |
| `POST /portal/voucher-reviews` | `{ id, kind, day, title, payload }` → `review_submit_v1` & `post_voucher` | Giữ nguyên mọi tên khóa `post_voucher` đang đọc. **Chuẩn hóa `thueSuat` thành chuỗi số thuần không `%` hoặc `''`** trước khi gửi duyệt (khớp `uat-workflow.sql:155 ::numeric`). Mapping `chiTietNo`/`chiTietCo` là `customer_id`/`supplier_id`/`ma_chitiet`. | **100% tương thích**: không gây `V0400`/`22P02` khi duyệt và ghi sổ. |
| `GET /dm/accounts` & `GET /dm/accounts/details?code=...` | Đã tồn tại (`AccountLookupController.java`) | Đọc thêm `trang_thai` (`active: a.trang_thai === 1`) và gọi `/dm/accounts/details?code=...` có cache theo `(owner, mst, code)`. | **100% tương thích**: chỉ đọc endpoint sẵn có, fallback an toàn khi lỗi mạng. |
| `GET /portal/items` | Đã trả `{ code, name, warehouse, category, unit, account, year, ... }` | Lọc theo `context.year` (fallback nếu trống), khử trùng lặp và đọc thêm trường `category` có sẵn để điền/lọc `maNhom`. | **100% tương thích**: không đổi tham số gọi hay schema trả về. |
| `PUT /portal/work/reports/:id` | `{ date, title, version, details: { filingState, form, from, to, method, lines: [{ code, label, value, source }] } }` | Không đổi schema JSON; `line.value` ghi bằng `Big.toFixed()` nhất quán; phát hiện lệch công thức trên bản cũ bằng `Big.eq()`. | **100% tương thích**: bản lưu cũ mở đọc bình thường, không tự ghi đè âm thầm. |

---

## 7. Tiêu chí Nghiệm thu (Acceptance Criteria — AC-01..AC-12)

- **AC-01 (Đầu phiếu & Đối tác)**: Đầu phiếu không còn ô Đối tác trùng lặp; hiển thị rõ Đơn vị, MST, Năm, Loại phiếu, Ngày, Nội dung, Tiền tệ và 2 nhãn chỉ đọc `Chưa cấp` cho Số CT / STT ghi sổ. Khối Thông tin giao dịch mở sẵn nhưng `Enter` nhảy nhanh xuống lưới không qua 8 ô tự điền; phiếu mua/chi chỉ hiện Nhà cung cấp, phiếu bán/thu chỉ hiện Khách hàng (vẫn giữ dữ liệu nháp cũ nếu có), phiếu `both` điền cả 2 ID nếu đối tác 2 vai trò; có `Email` (`maxlength=254`), gõ tay `Người giao dịch` tự xóa mã cũ.
- **AC-02 (Phương thức thanh toán)**: Phiếu thu/chi tiền mặt mặc định `Tiền mặt` (`TM`) và khóa (`disabled`); nháp cũ tiền mặt khác `TM` giữ `dirty = false` khi mở xem và chuẩn hóa về `TM` khi lưu/gửi duyệt; nhãn luôn hiển thị tiếng Việt (không hiện mã thô `TM`/`CK`); phiếu ngân hàng/mua/bán mặc định `Chuyển khoản` (`CK`) cho phép đổi; không tự tất toán công nợ.
- **AC-03 (Chi tiết Nợ/Có)**: Thứ tự cột mặc định `TK Nợ → Chi tiết Nợ → TK Có → Chi tiết Có → Số tiền → Diễn giải`. `131*` tự điền `customer_id`, `331*` tự điền `supplier_id`, F2 chọn chi tiết ghi đúng mã ID/`ma_chitiet` (không ghi tên). TK cần chi tiết theo `/dm/accounts/details` chuyển focus sang ô chi tiết; TK không cần chi tiết nhảy qua ô chi tiết (giữ p95 < 100ms). Đổi đối tác/TK không tự ghi đè giá trị sửa tay. Lưu nháp cho thiếu chi tiết; Gửi duyệt (`async`) chờ đủ chi tiết và chặn đúng ô nếu thiếu hoặc lỗi mạng.
- **AC-04 (Vật tư Kho → Nhóm → Vật tư)**: Có cột `Nhóm vật tư` sau `Kho`; danh mục `/portal/items` lọc đúng năm làm việc & khử trùng lặp; chọn theo `TK → Kho → Nhóm → Vật tư` (có `Xem tất cả` khi lọc quá hẹp) hoặc gõ thẳng `Mã vật tư` (1 kết quả tự điền Kho/Nhóm/Tên/ĐVT; nhiều kết quả mở `VoucherLookup` điền sẵn `initialTerm` hiện `Kho · Nhóm · TK · ĐVT`).
- **AC-05 (Hóa đơn, Thuế & Hợp đồng `post_voucher`)**: `Mẫu số` và `Ký hiệu` đứng trước `Số hóa đơn`. `925.926 × 8%` → `74.074`, Tổng `1.000.000`; `105 × 10%` → `11`, Tổng `116`. Sửa tay `Tiền thuế` vẫn cập nhật `Tổng tiền` và chỉ báo `taxDiff` khi `thueSuat` không rỗng; `purchaseGap` không báo lệch giả cho mua dịch vụ không qua kho; KHÔNG tự điền `stockOut → invoiceOut.tienHang`; `syncTaxEntry` hỗ trợ 0/1/nhiều dòng `1331`/`33311`; payload gửi `POST /portal/voucher-reviews` luôn chuẩn hóa `thueSuat` thành số thập phân thuần không `%` hoặc `''`.
- **AC-06 (Bàn phím, Căn phải & Báo lỗi Trỏ đúng Ô)**: `isRightAligned` tách khỏi `isNumeric` (không làm lỗi `10%`/`KCT`); nhập trọn phiếu mua & phiếu bán bằng bàn phím (`F2`, `Space`, `Enter`, `Shift+Enter`, `Esc`, `Ctrl+S`, `Ctrl+Enter`, `Ctrl+D`, IME tiếng Việt); `validateForSubmit()` kiểm tra đủ các điều kiện chặn của BE (`amount > 0`, đúng năm, TK `active`, chi tiết TK, số lượng > 0, hóa đơn, email) và bấm lỗi nhảy đúng tab/ô.
- **AC-07 (L01 — Tính lại Công thức Đầy đủ)**: Trên `B02-DNN`, đổi `01` từ `1.000` về `0` qua `Lấy từ sổ → TK 111 → Phát sinh Có` → `10` lập tức về `0` (cùng `20, 30, 50, 60`), khớp màn hình/lưu/in. Phủ chính xác `dn-b02`, `hn-b02` (có `+ 27`), `dn-b03`/`hn-b03`/`dnn-b03` (cả `direct` lẫn `indirect`), `dn-b01`, `hn-b01`, `dnn-b01a`, `dnn-b01b`, và `01/GTGT` (đủ `27, 28, 34, 35, 36, 40a, 40, 41 ≥ 0, 43 = 41 - 42`, bảo toàn `[34]`/`[35]` từ `Bảng kê hóa đơn` khi thành phần rỗng). `prepare()` gọi tính lại trước khi chụp `baseline`.
- **AC-08 (L01 — Phát hiện Bản lưu cũ Lệch công thức)**: Mở bản lưu cũ `B02-DNN` có `01=0, 02=0, 10=1000`: không tự ghi đè âm thầm (so sánh bằng `Big.eq()`, không báo lệch giả khác định dạng chuỗi), hiện bảng chỉ rõ mã `10`, đã lưu `1.000`, tính lại `0`, kèm nút `Áp dụng kết quả tính lại`.
- **AC-09 (L02 — Bảo vệ Phần sửa chưa lưu)**: Nhập `987654` vào chi phí lãi vay trên `B02-DNN`, thử đổi `Từ ngày`/`Đến ngày`/`Biểu mẫu`/`Phương pháp`, bấm `Lập bản làm việc`, mở bản khác, `beforeRouteLeave`/`beforeRouteUpdate`, `beforeunload`, và quay lại từ `Đối chiếu nguồn` (`sourceReturn` giữ `dirty`):
  - **Ở lại**: DOM bảng không biến dạng, giữ nguyên `987654` và bộ lọc cũ.
  - **Lưu rồi chuyển** khi lưu lỗi: ở lại, giữ nguyên `987654` và bộ lọc cũ.
  - **Lưu rồi chuyển** khi lưu thành công: lưu xong mới chuyển, mở lại thấy `987654`.
  - **Bỏ thay đổi**: bỏ sửa và chuyển.
- **AC-10 (Build, Unit Tests & E2E Sync)**: `npm.cmd run lint`, `npm.cmd run test:unit`, `npm.cmd run build:prod` PASS 100%; có unit test phủ đủ A1–A6, L01, L02, chuẩn hóa `thueSuat` và `VoucherLookup`; các test E2E liên quan (`voucher-ux.cjs`, `voucher-benchmark.cjs`) được cập nhật khớp thiết kế mới.
- **AC-11 (Bảo mật, Cô lập Tenant & Hồi quy)**: Toàn bộ unit test hiện có (`Portal.spec.js`, `VoucherLookup.spec.js`, `voucher-draft.spec.js`, `voucher-assist.spec.js`...) tiếp tục PASS; cache & `sourceReturn` cô lập theo `(owner, mst, year)`; cả `Drafts.vue` và `Reports.vue` xác minh `voucherContext()` trước khi ghi; không lỗi console hay lộ dữ liệu.
- **AC-12 (Independent Review)**: Antigravity (`agy`) xác nhận `approved` đúng trên commit SHA cuối cùng của PR trước khi trình Human Gate 2.
