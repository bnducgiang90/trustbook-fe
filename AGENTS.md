# TrustBook Cloud · Quy tắc frontend v2

Giữ tiêu chí của khách hàng “Đơn giản, dễ nhìn, trực quan, dễ hiểu”. Stack: Vue 2.6, Vuex 3, Vue Router 3 (hash), Element UI 2.13, axios, Big.js, Jest, Node 22. Nền là vue-element-admin nên còn nhiều màn mẫu không dùng.

## Cấu trúc

| Vị trí | Nội dung |
|---|---|
| `src/views/portal/` | Màn nghiệp vụ chính. `Drafts.vue` là trình nhập chứng từ (`/nhap/*`), `Reports.vue` là báo cáo, `Units.vue` chọn đơn vị. Logic tách ở `voucher-*.js`, `report-values.js`, `work.js` để test riêng. |
| `src/views/danhmucchung/`, `src/views/purchases/` | Danh mục (`/dm-*`) và mua hàng nhập kho. |
| `src/views/commerce/` | Trang công khai, gói dịch vụ, thanh toán, khu nội bộ `ops/`. |
| `src/views/nhapchungtu/`, `src/store/modules/nhapchungtu.js` | Màn nhập cũ (`/nhap/cu/:kind`). Chỉ tham chiếu, không phát triển thêm. |
| `src/router/index.js`, `src/permission.js` | Khai báo route và chặn theo đăng nhập, đơn vị. |
| `src/store/` | Vuex: phiên người dùng (`user`), route, tab, cài đặt. |
| `src/utils/request.js`, `src/utils/work-unit.js` | Axios dùng chung, ngữ cảnh MST/năm. |
| `src/api/` | Chủ yếu là `user.js` (đăng nhập, đăng xuất). Màn nghiệp vụ gọi thẳng `request`. |
| `tests/unit/`, `tests/e2e/` | Jest (`components`, `views`, `utils`) và kịch bản E2E chạy với BE, DB thử. |

## Phiên, đơn vị (MST) và năm làm việc

1. Đăng nhập qua `store/modules/user.js`. Phiên thật là cookie HttpOnly. `getToken()` chỉ báo có hồ sơ trong `localStorage`. Không lưu hoặc đọc JWT ở FE.
2. MST và năm nằm trong `sessionStorage` theo từng tab. Chỉ đọc/ghi qua `selectedUnit()`, `delegatedUnit()`, `selectedYear()`, `setUnit(mst, year)` của `work-unit.js`. Đổi ngữ cảnh xong phải tải lại trang như các màn hiện có.
3. `request.js` tự gắn `X-Portal-Unit` (khi khác đơn vị gốc) và `X-Portal-Year` cho `/portal/*` và `/dm/*`. Không tự gắn ở từng màn. Server quyết định quyền, việc ẩn nút trên FE không thay cho kiểm tra quyền.
4. Màn có dữ liệu chưa lưu phải đăng ký `registerWorkGuard` (`voucher-session.js`) để hỏi trước khi đổi đơn vị, đổi năm hoặc đăng xuất.

## Hợp đồng gọi BE

- Dùng `import request from '@/utils/request'`, đường dẫn tính từ `/api` (ví dụ `/portal/partners`). Kết quả trả về là `response.data`. Timeout mặc định 5 giây.
- `request.js` đã xử lý 401, đơn vị bị thu hồi hoặc hết hạn (`unit_access_revoked`, `book_access_archived`), `staff_code` và thông báo lỗi chung. Màn tự hiện lỗi thì truyền `{ localErrors: true }`. Tác vụ nền thì truyền `{ background: true }`.
- Giữ tên trường, kiểu và mã lỗi theo SPEC đã duyệt. Tính tiền bằng Big.js, làm tròn `HALF_UP`. Giữ MST và mã dạng chuỗi để không mất số 0 đầu.
- Khi đổi hợp đồng, tra bên BE ở [be-routes.md](../klktaccouting-v2/docs/be-routes.md) và [be-call-paths.md](../klktaccouting-v2/docs/be-call-paths.md), sửa cả bên gọi và bên trả.

## Lệnh và kiểm tra trước khi bàn giao

Chạy trong PowerShell. Cài lần đầu: `npm.cmd ci --legacy-peer-deps`. Chạy dev ở cổng 9528, BE ở cổng 8081 ([README](README.md)).

```powershell
$env:NODE_OPTIONS = '--openssl-legacy-provider'
npx.cmd eslint --no-ignore --ext .js,.vue <các file đã sửa>
npm.cmd run test:unit
npm.cmd run build:prod
```

`npm.cmd run lint` hiện báo lỗi “all files ignored” (mã thoát 2) vì `.eslintignore` có `src/*`. Không coi lệnh này là bằng chứng lint. File cũ có thể còn lỗi sẵn, chỉ cần không thêm lỗi mới.

## Tiến độ và bàn giao

- Đọc trước và cập nhật sau mỗi mốc tại [bảng tiến độ chung trong repo BE](../klktaccouting-v2/docs/v2-spec-ke-hoach-chung-tu-va-hoa-don.md#tiến-độ-và-bàn-giao): ngày, người phụ trách, mã việc, bằng chứng, phần đang chờ, bước tiếp theo. Phân biệt xong đặc tả, triển khai và nghiệm thu.
- Khi đổi hợp đồng, ghi cả mốc FE và BE. Nếu chỉ có checkout FE hoặc chỉ được đọc, ghi nội dung bàn giao theo mã việc trong phản hồi.
- SPEC/PLAN ở `docs/features/<FEATURE_ID>/`. UX nhập chứng từ theo [v2-ux-nhap-lieu.md](../klktaccouting-v2/docs/v2-ux-nhap-lieu.md).
