# TrustBook Cloud v2 · Frontend

Ứng dụng kế toán cho đại lý thuế dùng Vue 2, Vuex và Element UI. Màn thử nghiệm mua hàng nhập kho nằm ở `/#/mua-hang/nhap-kho`.

Bắt đầu tại [Tổng quan](http://localhost:9528/#/dashboard). [Plan và nghiệm thu portal](../klktaccouting-v2/docs/v2-portal.md) mô tả dữ liệu, phạm vi và cách chạy E2E với PostgreSQL riêng.

## Chạy trên máy phát triển

FE dùng `http://localhost:9528`, gọi BE v2 tại `http://localhost:8081/api`. Với Node 22, chạy trong PowerShell:

```powershell
$env:NODE_OPTIONS = '--openssl-legacy-provider'
npm.cmd ci --legacy-peer-deps
npm.cmd run dev
```

Cấu hình địa chỉ API khác qua `VUE_APP_BASE_API` và `VUE_APP_KLKT_APP_BASE_API` trong `.env.development.local`. Đặt cả hai cùng URL của BE v2 trước khi khởi chạy.

## Build

Chạy `npm.cmd run build:prod` để tạo `dist/`. Bản build mặc định dùng `/api` cùng origin, nên web server cần chuyển tiếp đường dẫn này đến BE v2. Với BE ở host khác, đặt cả hai biến API trong `.env.production.local` trước khi build và cấu hình `KLKT_V2_WEB_ORIGIN` trên BE.

## Kiểm thử E2E danh mục tài khoản

Chạy `npm.cmd run test:e2e:accounts` từ thư mục FE. Kịch bản mở Chrome với phiên mới, đăng nhập qua form và so sánh dữ liệu hiển thị với truy vấn PostgreSQL chỉ đọc. [Kịch bản kiểm thử](tests/e2e/account-lookup.cjs)

| Biến môi trường | Mục đích |
|---|---|
| `E2E_BASE_URL` | URL local của FE. Mặc định `http://localhost:9528`. |
| `E2E_MST`, `E2E_USERNAME`, `E2E_PASSWORD` | Đơn vị và tài khoản ứng dụng dùng cho lần kiểm thử. |
| `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER` | Kết nối SQL độc lập tới đúng database của BE. Với bản local, dùng `localhost`, `5433`, `qn_acc` và tài khoản có quyền đọc. Cung cấp mật khẩu cho libpq qua pgpass hoặc `PGPASSWORD` trong phiên chạy. |
| `PSQL`, `E2E_BROWSER` | Tùy chọn đường dẫn đến psql và kênh trình duyệt Playwright. Mặc định dùng `psql` trong PATH và Chrome đã cài. |
| `E2E_OTHER_MST` | Tùy chọn một MST khác có năm tài chính để kiểm tra từ chối đăng nhập sai đơn vị. |

Đơn vị thử cần có năm tài chính và ít nhất một tài khoản con có cả tài khoản cha lẫn chi tiết đối tượng. Kịch bản tự chọn dòng đối chiếu, kiểm tra phân trang khi có hơn 20 tài khoản và mở màn quản lý ở chế độ xem.
