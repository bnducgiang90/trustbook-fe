# PLAN — FEAT-VOUCHER-UX-01: Kế hoạch Triển khai & Kiểm chứng

| Thuộc tính | Giá trị |
|---|---|
| **Feature ID** | `FEAT-VOUCHER-UX-01` |
| **Target Repo chính** | `klkt-accouting-web-v2` (Base branch: `feature/trustbook-commerce`, base commit: `a63d80b`) |
| **Repo tham chiếu** | `klktaccouting-v2` (`docs/v2-spec-ke-hoach-chung-tu-va-hoa-don.md`) |
| **Trạng thái** | `COMPLETED` - trustbook-fe PR #1 đã merge tại `598821dcdbe2fd2495eb8247c3d747dfad557032`. TASK-04 hoàn tất theo PO. (Gate 1 phê duyệt 2026-12-13 16:33 +07:00 — 1 Codex worker / 1 PR thống nhất, commit tài liệu APPROVED làm nền `spec_commit`) |
| **Ngày cập nhật** | 2026-12-13 |
| **Spec Artifact** | `SPEC.md` (cùng thư mục artifact phiên `qn-3`, sẽ được commit chốt `spec_commit` sau Gate 1) |

---

## 1. Chiến lược Triển khai & Bảng Phân rã Task

Theo quy tắc quản trị trong `AGENTS.md` và `.agents/roles/orchestrator.md`:
- **TUYỆT ĐỐI KHÔNG** spawn Codex worker sửa code trước khi Human phê duyệt Gate 1 và chốt `spec_commit`.
- **Cô lập với tiến độ `BE-04`**: Vì `v2-spec-ke-hoach-chung-tu-va-hoa-don.md` đang ghi FE dùng nguyên bản trên `feature/trustbook-commerce` để đối chiếu `BE-04`, toàn bộ công việc Phần A chạy trên **Git worktree & nhánh feature riêng** (`feat/FEAT-VOUCHER-UX-01-voucher-reports`), không đụng vào `feature/trustbook-commerce` hay bản FE đang chạy đối chiếu local cho đến khi Human phê duyệt Gate 2 và quyết định thời điểm merge.
- **Đề xuất thực thi Phần A**: Dùng **1 Codex Worker trên 1 nhánh feature riêng** của `klkt-accouting-web-v2` hoàn thành tuần tự 2 gói (`TASK-01` Reports L01/L02 → `TASK-02` Voucher UX A1–A5 + cập nhật E2E) và gom vào **1 PR thống nhất**. *(Tùy chọn cho PO tại Gate 1: vì `Owned Paths` của `TASK-01` và `TASK-02` hoàn toàn tách biệt, có thể tách thành 2 Codex worker song song — vẫn nằm trong giới hạn Concurrency Cap ≤ 2 — nếu PO muốn 2 PR độc lập).*

### Bảng Task & Phụ thuộc

| Task ID | Pha | Repo | Mô tả ngắn | Owned Paths | Depends On | Owner Harness | Status | Spec SHA | Impl SHA / PR |
|---|---|---|---|---|---|---|---|---|---|
| `TASK-00` | Gate 1 | `klkt-accouting-web-v2` | Design Review độc lập `SPEC.md` + `PLAN.md` (vòng 1 → hiệu chỉnh → vòng 2 `approved`) và Human Gate 1 APPROVED | Artifacts (`SPEC.md`, `PLAN.md`) | - | `agy` (Review) → Human | `DONE (APPROVED)` | *commit nền* | - |
| `TASK-01` | Phần A (L01, L02) | `klkt-accouting-web-v2` | Sửa L01 (tính lại công thức BCTC `B02`/`B03 direct & indirect`/`B01` & `01/GTGT` + `prepare()` + phát hiện bản cũ lệch công thức bằng `Big.eq()`) & L02 (`:value`+`@change` 4 bộ lọc, hộp thoại 3 nút, giữ `dirty` qua `sourceReturn`, xác minh `voucherContext()`) + Unit tests | `src/views/portal/Reports.vue`, `src/views/portal/report-values.js`, `tests/unit/components/Portal.spec.js`, `tests/unit/components/Reports.spec.js` | `TASK-00` (Gate 1 APPROVED) | `codex` | `READY` | *commit nền* | - |
| `TASK-02` | Phần A (A1–A5) | `klkt-accouting-web-v2` | Cải tiến UX màn nhập chứng từ: đầu phiếu & giao dịch (lọc KH/NCC, Email, khóa `TM`/mặc định `CK`, nhảy nhanh `Enter`), Chi tiết Nợ/Có tự động (mã ID/`ma_chitiet`, prefetch `/dm/accounts/details`), Kho→Nhóm→Vật tư (lọc năm), Hóa đơn & chuẩn hóa `thueSuat` cho `post_voucher` + đồng bộ thuế `1331`/`33311`, `async validateForSubmit()` trỏ đúng ô, cập nhật `VoucherLookup.vue` + Unit tests + cập nhật E2E (`voucher-ux.cjs`, `voucher-benchmark.cjs`, rà `local-voucher.cjs`) | `src/views/portal/Drafts.vue`, `src/views/portal/voucher-fields.js`, `src/views/portal/voucher-draft.js`, `src/views/portal/voucher-assist.js`, `src/views/portal/VoucherLookup.vue`, `tests/unit/views/voucher-assist.spec.js`, `tests/unit/views/voucher-draft.spec.js`, `tests/unit/components/VoucherLookup.spec.js`, `tests/unit/components/VoucherDrafts.spec.js`, `tests/e2e/voucher-ux.cjs`, `tests/e2e/voucher-benchmark.cjs`, `tests/e2e/local-voucher.cjs` | `TASK-00` (Gate 1 APPROVED) | `codex` | `READY` | *commit nền* | - |
| `TASK-03` | Gate 2 | `klkt-accouting-web-v2` | Mechanical Gate (`lint`, `test:unit`, `build:prod`) + Independent Code/UX Review bởi Antigravity (tối đa 2 vòng, kèm kiểm thử trực quan bằng trình duyệt nếu môi trường sẵn sàng) + Trình Human Gate 2 | Read-only trên PR của `TASK-01` & `TASK-02` | `TASK-01`, `TASK-02` | `agy` (Review) → Human | `PENDING` | *pending* | - |
| `TASK-04` | Handoff | `klktaccouting-v2` | Cập nhật dòng `L01`, `L02` và ghi chú bàn giao Phần A vào bảng tiến độ chung `docs/v2-spec-ke-hoach-chung-tu-va-hoa-don.md` (chỉ sau khi Human chốt Gate 2 / theo chỉ đạo PO) | `docs/v2-spec-ke-hoach-chung-tu-va-hoa-don.md` | `TASK-03` | `codex` / Human | `DONE` | Theo PO | trustbook-fe #1 |

### Lộ trình Phần B (Chặn bởi `BE-04` → `BE-NV1..5`, KHÔNG chạy trong đợt này)

| Mã Phần B | Phụ thuộc BE | Phụ thuộc nghiệp vụ | Nội dung FE cần nối sau khi BE bàn giao |
|---|---|---|---|
| `PHASE-B0` | `BE-NV1` (L03, L04) | - | Nối tìm kiếm tên/MST `dm-nha-cungcap` và tách trạng thái quyền sổ trong `Units.vue`. |
| `PHASE-B1` | `BE-NV2` | Kiểm kê số cũ | Hiển thị số chứng từ chính thức (`PC26-2`) khi duyệt & `STT_GS` khi ghi sổ từ API BE. |
| `PHASE-B2` | `BE-NV3` | - | Chọn nhiều cặp `(TK ngân hàng – Ngân hàng)` theo MST đối tác, đọc `email` từ `/portal/partners` và cờ `requires_detail` từ `/dm/accounts`. |
| `PHASE-B3` | `BE-NV4` | - | Nối danh mục DB `Hàng hóa chịu thuế`, tách đơn giá bán/giá vốn (mở tự điền tiền hàng hóa đơn bán ra), cột/nghiệp vụ `Hình thức phân bổ` & giao diện phân bổ N:N nhiều phiếu – nhiều hóa đơn + làm tròn nhóm phần dư lớn nhất. |
| `PHASE-B4` | `BE-NV5` | **2 đầu vào từ Kế toán trưởng** (căn cứ tối thiểu & quy tắc hạn lập HĐ) | Luồng ghi sổ bán hàng chờ phát hành, màn theo dõi cảnh báo quá hạn, bổ sung số HĐ sau khóa kỳ kèm nhật ký. |

---

## 2. Chi tiết Các Bước Thực hiện Sau Khi Gate 1 Được Duyệt

### Bước 1: Chốt `spec_commit` trong Git (SSOT)
- Ngay khi Human xác nhận duyệt Gate 1 (và chọn vị trí commit `SPEC.md` / `PLAN.md` — khuyến nghị `klkt-accouting-web-v2/docs/features/FEAT-VOUCHER-UX-01/` trên nhánh cơ sở/feature), chốt đúng `spec_commit` SHA làm căn cứ duy nhất cho Codex và Antigravity.

### Bước 2: Spawn Codex Worker triển khai trên Worktree riêng
- Spawn 1 Codex worker (`--harness codex`) trên nhánh mới từ `feature/trustbook-commerce` của repo `klkt-accouting-web-v2`.
- Truyền đầy đủ Structured Handoff Block (`handoff: 1.0-lite`, `feature_id: FEAT-VOUCHER-UX-01`, `spec_commit`, `base_branch: feature/trustbook-commerce`, `Owned Paths`, ràng buộc không sửa BE / không phá contract / không tự merge).
- Thứ tự thực hiện bắt buộc của Codex:
  1. **`TASK-01` (L01 & L02)**: Viết regression tests tái hiện L01 (`B02-DNN` mã `01→0` thì `10→0`, `dn-b02`, `hn-b02` có `+27`, `dn-b03`/`dnn-b03` direct & indirect, `dn-b01`/`hn-b01`/`dnn-b01a`/`dnn-b01b`, `01/GTGT` dấu dương `[41]`/`[43]` và bảo toàn `[34]`/`[35]` từ bảng kê, phát hiện bản lưu cũ lệch công thức bằng `Big.eq()`) và L02 (`987654` + đổi 4 bộ lọc không biến dạng DOM + 3 nút + ca lưu lỗi + `sourceReturn` giữ `dirty` + `voucherContext()`) trước → triển khai sửa cho xanh.
  2. **`TASK-02` (A1–A5 & E2E sync)**: Triển khai tuần tự A1 → A2 → A3 → A4 → A5, bổ sung unit test đầy đủ (gồm serialize `thueSuat` không `%`/`KCT`, mapping `customer_id`/`supplier_id` cho `Chi tiết Nợ/Có`, lọc năm `/portal/items`, `purchaseGap` mua dịch vụ, `syncTaxEntry` 0/1/nhiều dòng, `VoucherLookup` `initialTerm`/`@show-all`, `async validateForSubmit()`), đồng thời cập nhật các assertion đã thay đổi trong `tests/e2e/voucher-ux.cjs`, `tests/e2e/voucher-benchmark.cjs` (và rà `tests/e2e/local-voucher.cjs`).

### Bước 3: Mechanical Quality Gate (Bắt buộc xanh trước khi Review)
Chạy trong worktree `klkt-accouting-web-v2` với Node 22:
```powershell
$env:NODE_OPTIONS = '--openssl-legacy-provider'
npm.cmd run lint
npm.cmd run test:unit
npm.cmd run build:prod
```
- Nếu môi trường BE/PostgreSQL test sẵn sàng, chạy thêm `python tests/e2e/run-portal.py --suite entry` để xác minh trực tiếp `voucher-ux.cjs` và `voucher-benchmark.cjs`; nếu chưa có môi trường E2E thì ghi rõ phần chưa kiểm chứng E2E trong báo cáo bàn giao (không che giấu).
- Hard cap self-fix của Codex: tối đa **2 lần sửa** cho cùng 1 lỗi gốc; nếu vượt ngưỡng thì dừng và báo Orchestrator.
- Mở PR (`feat/FEAT-VOUCHER-UX-01-...` → `feature/trustbook-commerce`) kèm Handoff Block `REQUEST_REVIEW` đầy đủ `spec_commit`, `impl_commit` và bằng chứng lệnh đã chạy.

### Bước 4: Independent Review bởi Antigravity (`agy`) — Tối đa 2 vòng
- Chạy review độc lập bằng `agy` trên đúng `impl_commit` của PR:
  - Đối chiếu 100% **AC-01..AC-12** trong `SPEC.md` tại `spec_commit`.
  - Xác minh không phá hợp đồng BE (`post_voucher` ::numeric, `review_submit_v1`, `work_item`), bảo mật/cô lập tenant `(owner, mst, year)`, giữ tiêu chí “Đơn giản, dễ nhìn, trực quan, dễ hiểu”.
  - Kiểm thử trực quan & bàn phím bằng trình duyệt nếu môi trường FE dev/BE test sẵn sàng (1366×768, zoom 200%, 390px, phím F2/Enter/Esc/Ctrl+S, L01 B02-DNN, L02 987654).
- **Loop Hard Cap**: Tối đa **2 vòng**. Nếu vòng 2 vẫn `changes_requested`, **DỪNG NGAY** và trình tóm tắt tranh chấp 2 chiều lên Human quyết định.

### Bước 5: Trình Human Gate 2 (UAT & Merge Approval)
- Chỉ trình sau khi có đủ: `lint` + `test:unit` + `build:prod` PASS và Antigravity trả `approved` đúng trên commit SHA cuối cùng của PR.
- **KHÔNG tự merge PR** vào `feature/trustbook-commerce` hay `main`.

---

## 3. Rủi ro Kỹ thuật & Biện pháp Giảm thiểu

| Rủi ro | Mức độ | Biện pháp kiểm soát |
|---|---|---|
| **Hiệu năng khi tra cứu `/dm/accounts/details` theo từng dòng** | Trung bình | Cache theo `(owner, mst, code)` trong phiên, deduplicate in-flight Promise, prefetch khi `install(draft)` và chọn/blur TK; `131*`/`331*` đồng bộ 0ms; giữ p95 chuyển ô < 100ms. |
| **Ghi đè nhầm số liệu kế toán đã sửa tay** | Cao | Mở rộng cơ chế `auto` Map: chỉ tự cập nhật ô trống hoặc do máy tự điền trước đó; nếu kế toán đã sửa tay thì hiện thanh cảnh báo chênh lệch kèm nút xác nhận. |
| **Lỗi hợp đồng `post_voucher` trên `thueSuat`** | Cao | Chuẩn hóa bắt buộc trong `submitReview()` (`'10%'` → `'10'`, `'KCT'` → `''`) + chặn `taxRate === null` trong `validateForSubmit()` + unit test bảo vệ. |
| **Biến dạng DOM hoặc mất `dirty` trên `Reports.vue` (L02)** | Cao | Thay `v-model` 4 bộ lọc bằng `:value` + `@change`, tách `sheetTemplate` khỏi `template`, lưu `baseline` trong `sourceReturn`, kiểm tra `voucherContext()` khi `save()`. |
| **Sai công thức hoặc báo lệch giả trên `Reports.vue` (L01)** | Cao | Dùng bộ công thức tường minh nhận `(formKey, lines, method)` (hỗ trợ cả `B03` direct/indirect, `dnn-b03`, `01/GTGT` dấu dương `[41]`/`[43]` & bảo toàn `[34]`/`[35]` từ bảng kê), gọi tính lại cuối `prepare()`, so sánh bản cũ bằng `Big.eq()`. |
| **Vỡ test E2E hiện có (`voucher-ux.cjs`, `voucher-benchmark.cjs`)** | Cao | Đưa trực tiếp các file E2E vào `Owned Paths` của `TASK-02`, cập nhật 6 assertion tương ứng quy tắc mới và giữ đường nhảy `Enter` nhanh xuống lưới. |

---

## 4. Cổng Phê duyệt (Human Gates)

### Gate 1 — Design Approval (ĐÃ PHÊ DUYỆT — 2026-12-13 16:33 +07:00)
- [x] Antigravity (`agy`) hoàn tất Independent Design Review (vòng 2) đạt `approved` (0 `blocker`, 0 `major`, 0 `minor`).
- [x] PO / Chief Architect xác nhận ngoại lệ **triển khai Phần A trên nhánh feature cô lập của `klkt-accouting-web-v2`** (chỉ mở PR, không merge trước Gate 2).
- [x] PO / Chief Architect xác nhận ranh giới **Phần A (thuần FE)** vs **Phần B (chờ `BE-NV1..5`)**.
- [x] PO / Chief Architect chốt: giao Codex worker commit tài liệu `APPROVED` làm commit nền (`spec_commit`) và triển khai **1 Codex worker / 1 PR thống nhất** cho `TASK-01` & `TASK-02`.

### Gate 2 — UAT Acceptance & Merge Approval (BẮT BUỘC DỪNG CHỜ HUMAN)
- [ ] `npm.cmd run lint`, `npm.cmd run test:unit`, `npm.cmd run build:prod` PASS trên commit SHA cuối cùng (và ghi rõ trạng thái E2E).
- [ ] Independent Review từ Antigravity đạt `approved` đúng trên commit SHA cuối cùng.
- [ ] Bằng chứng đối chiếu **AC-01..AC-12** và bảng cập nhật bàn giao đầy đủ để PO nghiệm thu UAT & tự merge.
