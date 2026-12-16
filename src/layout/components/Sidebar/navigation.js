import Vue from 'vue'
import { views } from '@/views/portal/catalog'

export const preferences = Vue.observable({
  english: false,
  dark: localStorage.getItem('tb-theme') === 'dark'
})
document.documentElement.classList.toggle('tb-dark', preferences.dark)

const english = {
  'Tổng quan': 'Overview', 'Đơn vị kế toán': 'Accounting units', 'Sổ chứng từ': 'Document ledger', 'Hóa đơn': 'Invoices',
  'Báo cáo tài chính': 'Financial reports', 'Báo cáo thuế': 'Tax reports', 'Bảng cân đối tài khoản': 'Trial balance',
  'Xuất báo cáo & chia sẻ': 'Export & sharing', 'Quản lý danh mục': 'Catalogs', 'Danh mục tài khoản': 'Chart of accounts',
  'Đối tác': 'Counterparties', 'Tài sản & chi phí trả trước': 'Assets & prepaid expenses', 'Vật tư hàng hóa': 'Items',
  'Danh mục kho': 'Warehouses', 'Tỷ giá theo giao dịch': 'Exchange rates', 'Tài khoản ngân hàng': 'Bank accounts',
  'Danh mục khác': 'Other catalogs', 'Sổ và đối chiếu': 'Books & reconciliation', 'Sổ tài khoản': 'General ledger',
  'Bảng tổng hợp phát sinh': 'Account movements', 'Tổng hợp thuế GTGT': 'VAT summary', 'Phát sinh công nợ đối tác': 'Counterparty movements',
  'Số liệu kết quả kinh doanh': 'Income statement data', 'Lưu chuyển tiền theo TK đối ứng': 'Cash movements',
  'Sổ giao dịch vật tư': 'Inventory movements', 'Nhập - xuất - tồn': 'Stock summary', 'Tăng giảm tài sản': 'Asset movements',
  'Khấu hao & phân bổ': 'Depreciation & allocations', 'Đối chiếu sổ và chứng từ': 'Reconciliation', 'Lịch sử đối chiếu': 'Reconciliation history',
  'Lịch báo cáo': 'Report schedule', 'Kết nối & quản trị': 'Integrations & administration', 'Hộp thư hóa đơn': 'Invoice inbox',
  'Nhận hóa đơn XML': 'Import invoice XML', 'Lịch sử nhận hóa đơn': 'Import history', 'Hồ sơ kết nối': 'Connections',
  'Nguyên tắc hạch toán': 'Accounting policies', 'Người dùng & quyền truy cập': 'Users & access', 'Chứng từ nháp': 'Draft vouchers', 'Thông tin kết nối': 'Connections', 'Gói dịch vụ': 'Plans & billing', 'Thiết lập chứng từ': 'Voucher settings', 'Danh mục nhân viên': 'Employees'
}
export function navTitle(title) { return preferences.english ? english[title] || title : title }

function link(path, title, icon) {
  return { path, meta: { title: navTitle(title), icon: icon || 'el-icon-document' }}
}
function table(key, icon) { return link('/portal/' + key, views[key].title, icon) }
function group(path, title, icon, children) { return { ...link(path, title, icon), alwaysShow: true, children } }
export function navigation(delegated, unassigned = false) {
  if (unassigned) return [link('/portal/service', 'Gói dịch vụ', 'el-icon-shopping-cart-2'), table('units', 'el-icon-office-building')]
  return [
    link('/dashboard', 'Tổng quan', 'el-icon-s-grid'), table('units', 'el-icon-office-building'),
    { ...table('documents', 'el-icon-document-copy'), voucherGroup: true }, table('invoices', 'el-icon-tickets'),
    link('/portal/reports', 'Báo cáo tài chính', 'el-icon-data-analysis'), link('/portal/tax-reports', 'Báo cáo thuế', 'el-icon-notebook-2'),
    table('trial', 'el-icon-data-board'), link('/portal/share', 'Xuất báo cáo & chia sẻ', 'el-icon-share'), link('/portal/connections', 'Thông tin kết nối', 'el-icon-connection'),
    link('/portal/service', 'Gói dịch vụ', 'el-icon-shopping-cart-2'),
    group('/dm', 'Quản lý danh mục', 'el-icon-collection', [
      link('/dm-tai-khoan', 'Danh mục tài khoản'), link('/dm-nhan-vien', 'Danh mục nhân viên'), link('/dm-doi-tac', views.partners.title), ...['assets', 'items', 'warehouses', 'rates', 'banks'].map(key => table(key)),
      ...(delegated ? [] : [link('/dm-others', 'Danh mục khác')])
    ]),
    group('/sach', 'Sổ và đối chiếu', 'el-icon-reading', [
      ...['ledger', 'balance', 'income', 'cashflow', 'vat', 'debts', 'stock', 'inventory', 'assetmoves', 'allocations', 'reconciliation'].map(key => table(key)),
      link('/portal/reconciliations', 'Lịch sử đối chiếu'), link('/portal/drafts', 'Chứng từ nháp'), link('/portal/schedules', 'Lịch báo cáo')
    ]),
    group('/quantri', 'Kết nối & quản trị', 'el-icon-setting', [
      table('inbox'), link('/portal/receive', 'Nhận hóa đơn XML'), link('/portal/imports', 'Lịch sử nhận hóa đơn'),
      link('/portal/connection-notes', 'Hồ sơ kết nối'), link('/portal/policies', 'Nguyên tắc hạch toán'), link('/portal/voucher-settings', 'Thiết lập chứng từ'), link('/portal/people', 'Người dùng & quyền truy cập')
    ])
  ]
}
