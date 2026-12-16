# Tiến độ FE · `FEAT-PARTNER-MERGE-01` / `TASK-C1-FE`

| Thuộc tính | Giá trị |
|---|---|
| Trạng thái | **Đang triển khai** |
| Ngày | 16/12/2026 |
| Người thực hiện | Worker `[DEV-FE]` |
| `spec_commit` | `32484c5ab2b3eefd800df40ca8dc0d3a72f7338c` (repo `klktaccouting-v2`, SPEC Rev 1.1, APPROVED) |
| PLAN đã đọc | Nhánh `feat/FEAT-PARTNER-MERGE-01-be` tại `df233d2eb496ef6e5869d1f64f2bcab04962c292` |
| Mã nền FE | `01c89569bb012afc3f3a13504f0436ea8e9e0ad1` |
| Nhánh | `feat/FEAT-PARTNER-MERGE-01-fe` |

`SPEC.md` và `PLAN.md` trong thư mục này là bản chép để tra cứu. Bản chính thức nằm ở repo BE.

## Chỗ PLAN khác SPEC

| Điểm | SPEC Rev 1.1 | PLAN 4.4 | FE làm theo |
|---|---|---|---|
| Vai trò trên thẻ đối tác của 4 route ghép | `is_customer`, `is_supplier` | `roles[]` | SPEC. BE đang sửa cho khớp |

Danh sách `partners` trong câu trả lời `partner_exists` vẫn là `roles[]`, đúng SPEC 5.1.
