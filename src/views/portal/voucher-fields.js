import Big from 'big.js'
import { displayValue, vouchers } from './catalog'

const ledger = [
  ['debit', 'TK Nợ', 'accounts'],
  ['chiTietNo', 'Chi tiết Nợ', 'details'],
  ['credit', 'TK Có', 'accounts'],
  ['chiTietCo', 'Chi tiết Có', 'details'],
  ['amount', 'Số tiền', 'money'],
  ['memo', 'Diễn giải']
]
export const ledgerDetails = [
  ['thoiHanThanhToan', 'Hạn thanh toán', 'date'],
  ['thoiHanChietKhau', 'Hạn chiết khấu', 'date'],
  ['kyHieuSoHoaDon', 'Ký hiệu hóa đơn']
]
const stock = [
  ['maNhom', 'Nhóm vật tư', 'itemGroups'],
  ['maVatTu', 'Mã vật tư', 'items'],
  ['tenVatTu', 'Tên vật tư'],
  ['dvt', 'ĐVT'],
  ['soLuong', 'Số lượng', 'quantity'],
  ['soLuongTheoChungTu', 'Số lượng theo chứng từ', 'quantity']
]
const stockTotals = [
  ['khuyenMai', 'Khuyến mại', 'flag'],
  ['chietKhau', 'Chiết khấu', 'quantity'],
  ['thanhToan', 'Thanh toán', 'money'],
  ['ghiChu', 'Ghi chú'],
  ['dongHachToan', 'Dòng hạch toán']
]
const invoice = role => [
  ['hoaDonDt', 'Hóa đơn điện tử', 'flag'],
  ['mauHoaDon', 'Mẫu số'],
  ['kyHieu', 'Ký hiệu'],
  ['soHoaDon', 'Số hóa đơn'],
  ['ngayHoaDon', 'Ngày hóa đơn', 'date'],
  ['nguoiMuaBan', 'Người ' + role, 'partners'],
  ['maSoThue', 'MST người ' + role],
  ['hangHoaChiuThue', 'Hàng hóa chịu thuế', 'taxableGoods'],
  ['tienHang', 'Tiền hàng', 'money'],
  ['thueSuat', 'Thuế suất'],
  ['tienThue', 'Tiền thuế', 'money'],
  ['tongTien', 'Tổng tiền', 'money'],
  ['ghiChu', 'Ghi chú']
]
export const sections = {
  assets: ['Thẻ tài sản', [['code', 'Mã tài sản'], ['account', 'TK tài sản', 'accounts'], ['warehouse', 'Kho', 'warehouses'],
    ['group', 'Nhóm tài sản'], ['quantity', 'Số lượng', 'quantity'], ['value', 'Giá trị biến động', 'money'], ['entry', 'Dòng hạch toán']]],
  entries: ['Hạch toán', ledger],
  stockIn: [
    'Nhập vật tư',
    [['tkNhap', 'TK nhập', 'accounts'], ['maKhoNhap', 'Kho nhập', 'warehouses'], ...stock,
      ['donGiaBan', 'Đơn giá', 'quantity'], ['thanhTien', 'Thành tiền', 'money'], ...stockTotals]
  ],
  stockOut: [
    'Xuất vật tư',
    [['tkXuat', 'TK xuất', 'accounts'], ['maKhoXuat', 'Kho xuất', 'warehouses'], ...stock,
      ['donGiaVon', 'Đơn giá vốn', 'quantity'], ['thanhTien', 'Thành tiền vốn', 'money'],
      ['donGiaBan', 'Đơn giá bán', 'quantity'], ['thanhTienBan', 'Thành tiền bán', 'money'], ...stockTotals]
  ],
  invoiceIn: ['Hóa đơn mua vào', [['tkThueDauVao', 'TK thuế đầu vào', 'accounts'], ...invoice('bán')]],
  invoiceOut: ['Hóa đơn bán ra', [['tkThueDauRa', 'TK thuế đầu ra', 'accounts'], ...invoice('mua')]]
}
// The voucher kinds of SPEC section B, the same rows as GET /portal/voucher_kinds. Used until that
// catalog has loaded and when it cannot be loaded, so the menu and the entry screens keep working.
const declare = ([kind, code, name, menuName, tabs, partnerRole, payment, entryPath], index) => Object.freeze({
  kind, code, name, menu_name: menuName, tabs, partner_role: partnerRole, default_payment: payment,
  menu_order: index + 1, entry_path: entryPath
})
export const KINDS = Object.freeze([
  ['phieuthutienmat', 'PT', 'Phiếu thu tiền mặt', 'Phiếu thu tiền mặt', ['stockOut', 'invoiceOut'], 'customer', 'TM', '/nhap/phieuthutienmat'],
  ['phieuchitienmat', 'PC', 'Phiếu chi tiền mặt', 'Phiếu chi tiền mặt', ['stockIn', 'invoiceIn'], 'supplier', 'TM', '/nhap/phieuchitienmat'],
  ['chungtunganhang', 'NH', 'Chứng từ ngân hàng', 'Chứng từ ngân hàng', ['invoiceIn'], 'both', 'CK', '/nhap/chungtunganhang'],
  ['purchase.receipt', 'PN', 'Mua hàng chưa thanh toán', 'Mua hàng chưa thanh toán', [], 'supplier', null, '/mua-hang/nhap-kho'],
  ['banhangthutiensau', 'BH', 'Bán hàng thu tiền sau', 'Bán hàng thu tiền sau', ['stockOut', 'invoiceOut'], 'customer', 'CK', '/nhap/banhangthutiensau'],
  ['phieunhapvattucongcu', 'PN', 'Nhập vật tư - công cụ', 'Phiếu nhập vật tư - công cụ', ['stockIn', 'invoiceIn'], 'supplier', 'CK', '/nhap/phieunhapvattucongcu'],
  ['chungtuluuchuyennoibo', 'LC', 'Lưu chuyển nội bộ', 'Chứng từ lưu chuyển nội bộ', ['stockIn', 'stockOut'], 'none', null, '/nhap/chungtuluuchuyennoibo'],
  ['tangtaisan', 'TT', 'Tăng tài sản', 'Tăng tài sản - CP trả trước', ['assets', 'invoiceIn'], 'both', 'CK', '/nhap/tangtaisan'],
  ['giamtaisan', 'GT', 'Giảm tài sản', 'Giảm tài sản - CP trả trước', ['assets', 'invoiceOut'], 'both', 'CK', '/nhap/giamtaisan'],
  ['chungtughiso', 'GS', 'Chứng từ ghi sổ', 'Chứng từ ghi sổ', ['invoiceIn'], 'both', 'CK', '/nhap/chungtughiso'],
  ['phieuxuatvattucongcu', 'PX', 'Phiếu xuất kho', 'Phiếu xuất kho', ['stockOut', 'invoiceOut'], 'both', null, '/nhap/phieuxuatvattucongcu'],
  ['khauhaotaisan', 'KH', 'Khấu hao tài sản', 'Khấu hao & phân bổ tháng', ['assets'], 'none', null, '/nhap/khauhaotaisan']
].map(declare))

// Codes of the shared payment method list (tbldmhinhthuctt), used until that list has loaded.
export const paymentMethods = [['TM', 'Tiền mặt'], ['CK', 'Chuyển khoản']]
// Values an older version of the entry screens saved.
export const legacyPayments = { TM: 'Tiền mặt', CK: 'Chuyển khoản', tm: 'Tiền mặt', tienmat: 'Tiền mặt', ck: 'Chuyển khoản' }
export const headerFields = [
  // Customer and supplier hold the partner's catalog id, as the older screens and the purchase workflow do.
  ['khachHang', 'Khách hàng', 'customers'],
  ['nhaCungCap', 'Nhà cung cấp', 'suppliers'],
  ['maSoThue', 'MST đối tác', 'partners'],
  ['tenDonVi', 'Tên đối tác', 'partners'],
  ['diaChi', 'Địa chỉ'],
  ['dienThoai', 'Điện thoại'],
  ['email', 'Email'],
  ['soTaiKhoan', 'Số tài khoản', 'partnerBanks'],
  ['nganHang', 'Ngân hàng', 'bankNames'],
  ['hinhThucTT', 'Hình thức thanh toán', 'payment'],
  ['tenNguoiGiaoDich', 'Người giao dịch', 'contacts'],
  ['hienSoChungTu', 'Hiện số chứng từ', 'flag']
]
const layouts = {
  tangtaisan: ['assets'], giamtaisan: ['assets'], khauhaotaisan: ['assets'],
  phieuthutienmat: ['stockOut', 'invoiceOut'],
  phieuchitienmat: ['stockIn', 'invoiceIn'],
  phieunhapvattucongcu: ['stockIn', 'invoiceIn'],
  banhangthutiensau: ['stockOut', 'invoiceOut'],
  chungtunganhang: ['invoiceIn'],
  chungtughiso: ['invoiceIn'],
  chungtuluuchuyennoibo: ['stockIn', 'stockOut']
}
export function voucherSections(kind) {
  const pair = vouchers.find((v) => v[0] === kind)
  return ['entries', ...(pair ? layouts[pair[1].split('/').pop()] : [])]
}
export function blankLine() {
  return { key: crypto.randomUUID() }
}
export function populated(row) {
  return Object.keys(row).some(
    (k) =>
      k !== 'key' &&
      k !== 'inputAmount' &&
      k !== 'originalAmount' &&
      row[k] !== '' &&
      row[k] != null &&
      row[k] !== false
  )
}
export function parseAmount(input, scale) {
  const s = String(input == null ? '' : input).trim()
  if (!s || !/^-?(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d+)?$/.test(s)) return null
  if ((s.split(',')[1] || '').length > scale) return null
  return Big(s.replace(/\./g, '').replace(',', '.')).toFixed()
}
export function moneyText(value) {
  return value === '' || value == null ? '' : displayValue('amount', value)
}
export function isoDate(input) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(input) || /^(\d{2})(\d{2})(\d{4})$/.exec(input)
  if (!m) return null
  const iso = [m[3], m[2], m[1]].join('-')
  const date = new Date(iso + 'T12:00:00Z')
  return !isNaN(date.getTime()) && date.toISOString().startsWith(iso) ? iso : null
}
export function localDate(iso) {
  return iso ? iso.split('-').reverse().join('/') : ''
}
export function lineAmount(row, scale) {
  if (scale === 0 && row.originalAmount && moneyText(row.originalAmount) === row.amount) { return row.originalAmount }
  return parseAmount(row.amount, scale)
}
export function summarize(entries, scale) {
  let total = Big(0)
  let invalid = 0
  for (const row of entries) {
    if (!populated(row)) continue
    const value = lineAmount(row, scale)
    if (value === null) invalid++
    else total = total.plus(value)
  }
  return { total: moneyText(total.toFixed()), invalid }
}
export function fold(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .trim()
}

export function partnerRole(kind) {
  if (['Phiếu chi tiền mặt', 'Nhập vật tư - công cụ'].includes(kind)) return 'supplier'
  if (['Phiếu thu tiền mặt', 'Bán hàng thu tiền sau'].includes(kind)) return 'customer'
  return 'both'
}
export function defaultPayment(kind) {
  if (['Phiếu chi tiền mặt', 'Phiếu thu tiền mặt'].includes(kind)) return 'TM'
  return ['Chứng từ ngân hàng', 'Nhập vật tư - công cụ', 'Bán hàng thu tiền sau'].includes(kind) ? 'CK' : ''
}
export function resolvePaymentCode(target, list = []) {
  const label = legacyPayments[target] || target
  const match = list.find(m => fold(m.code) === fold(target)) || list.find(m => fold(m.name) === fold(label))
  return match ? match.code : target
}
export function yearItems(items, year) {
  const current = items.filter(i => !i.year || String(i.year) === String(year))
  const unique = new Map()
  for (const i of current.length ? current : items) {
    const key = JSON.stringify([i.warehouse, i.category, i.code, i.account].map(v => v || ''))
    if (!unique.has(key) || String(i.year) === String(year)) unique.set(key, i)
  }
  return [...unique.values()]
}
