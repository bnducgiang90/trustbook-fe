export const labels = {
  detail: 'Tổng tài khoản con', code: 'Mã / số hiệu', name: 'Tên', address: 'Địa chỉ', phone: 'Điện thoại', email: 'Email',
  check_result: 'Kiểm tra đầu vào', kind: 'Loại', debit: 'Nợ', credit: 'Có', warehouse: 'Kho', category: 'Nhóm', seller: 'MST người bán', buyer: 'MST người mua', form: 'Mẫu số', imported: 'Ngày nhận',
  account: 'Tài khoản', cost: 'Nguyên giá', accumulated: 'Lũy kế', residual: 'Giá trị còn lại',
  unit: 'ĐVT', year: 'Năm', quantity: 'Số lượng', amount: 'Số tiền', date: 'Ngày',
  book_number: 'STT ghi sổ', description: 'Diễn giải', partner: 'Đối tác', line: 'Dòng',
  debit_account: 'TK Nợ', credit_account: 'TK Có', debit_object: 'Đối tượng Nợ', credit_object: 'Đối tượng Có',
  currency: 'Ngoại tệ', series: 'Ký hiệu', net: 'Tiền hàng', tax: 'Thuế GTGT', gross: 'Tổng tiền',
  tax_code: 'MST đối tác', opposite: 'TK đối ứng', object: 'Đối tượng', difference: 'Nợ trừ Có',
  object_name: 'Tên đối tượng', debit_object_name: 'Tên đối tượng Nợ', credit_object_name: 'Tên đối tượng Có', partner_name: 'Tên đối tác', partner_tax_code: 'MST đối tác',
  invoices: 'Số hóa đơn', deductible: 'Khấu trừ', rate: 'Tỷ giá', entry_debit: 'Nợ theo chứng từ', entry_credit: 'Có theo chứng từ',
  status: 'Kết quả', warehouse_debit: 'Kho bên Nợ', warehouse_credit: 'Kho bên Có', opening: 'Đầu kỳ · Nợ − Có', closing: 'Cuối kỳ · Nợ − Có',
  available: 'Tồn', opening_qty: 'Tồn đầu', incoming: 'Nhập', outgoing: 'Xuất', closing_qty: 'Tồn cuối', supplier_name: 'Tên hồ sơ NCC',
  opening_amount: 'Giá trị tồn đầu', incoming_amount: 'Giá trị nhập', outgoing_amount: 'Giá trị xuất', closing_amount: 'Giá trị tồn cuối',
  unit_cost: 'Đơn giá vốn', cost_status: 'Trạng thái giá vốn', source_version: 'Phiên bản nguồn',
  customer_debit: 'Nợ theo KH', customer_credit: 'Có theo KH', supplier_debit: 'Nợ theo NCC', supplier_credit: 'Có theo NCC'
}

export const vouchers = [
  ['Phiếu thu tiền mặt', '/nhap/phieuthutienmat'], ['Phiếu chi tiền mặt', '/nhap/phieuchitienmat'],
  ['Nhập vật tư - công cụ', '/nhap/phieunhapvattucongcu'], ['Bán hàng thu tiền sau', '/nhap/banhangthutiensau'],
  ['Chứng từ ngân hàng', '/nhap/chungtunganhang'], ['Chứng từ ghi sổ', '/nhap/chungtughiso'],
  ['Lưu chuyển nội bộ', '/nhap/chungtuluuchuyennoibo'],
  ['Tăng tài sản', '/nhap/tangtaisan'], ['Giảm tài sản', '/nhap/giamtaisan'], ['Khấu hao tài sản', '/nhap/khauhaotaisan'],
  ['Phiếu xuất kho', '/nhap/phieuxuatvattucongcu']
]

export const views = {
  units: { title: 'Đơn vị kế toán', columns: 'code name address phone email' },
  // The menu title; the screen itself is the partner catalog (/dm-doi-tac).
  partners: { title: 'Đối tác' },
  assets: { title: 'Tài sản & chi phí trả trước', columns: 'code name kind account warehouse cost accumulated residual',
    // The figures on the cards are those at the start of bookkeeping, not today's.
    labels: { cost: 'Nguyên giá đầu kỳ', accumulated: 'Hao mòn đầu kỳ', residual: 'Giá trị còn lại đầu kỳ' }, actions: [['Quản lý tài sản', '/dm-tai-san'], ['Quản lý chi phí trả trước', '/dm-chiphi-tratruoc']] },
  warehouses: { title: 'Danh mục kho', columns: 'code name account', actions: [['Quản lý kho', '/dm-kho-hang']] },
  items: { title: 'Vật tư hàng hóa', columns: 'code name category account unit available', actions: [['Quản lý vật tư', '/dm-vatu-hanghoa']] },
  stock: { title: 'Sổ giao dịch vật tư', period: true, columns: 'date code name warehouse_debit warehouse_credit unit quantity amount' },
  inventory: { title: 'Nhập - xuất - tồn', period: true, columns: 'code name warehouse opening_qty incoming outgoing closing_qty', actions: [['Tính giá vốn', '/portal/stock-cost']] },
  assetmoves: { title: 'Tăng giảm tài sản', period: true, columns: 'date kind code name quantity amount' },
  allocations: { title: 'Khấu hao & phân bổ', period: true, columns: 'date code name account opposite cost accumulated residual amount' },
  documents: { title: 'Sổ chứng từ', period: true, columns: 'date code book_number description kind partner', actions: [...vouchers, ['Mua hàng chưa thanh toán', '/mua-hang/nhap-kho']] },
  entries: { title: 'Chi tiết hạch toán', period: true, columns: 'date code book_number line debit_account debit_object debit_object_name credit_account credit_object credit_object_name amount currency' },
  invoices: { title: 'Hóa đơn', period: true, columns: 'date kind series code partner tax_code net tax deductible gross' },
  inbox: { title: 'Hộp thư hóa đơn', period: true, columns: 'date kind form series code partner seller buyer currency net tax gross check_result imported', actions: [['Nhận hóa đơn XML', '/portal/receive'], ['Lịch sử nhận', '/portal/imports']] },
  ledger: { title: 'Sổ tài khoản', period: true, columns: 'date account opposite object object_name description debit credit book_number' },
  balance: { title: 'Bảng tổng hợp phát sinh', period: true, columns: 'account debit credit difference' },
  vat: { title: 'Tổng hợp thuế GTGT', period: true, columns: 'kind invoices net tax gross' },
  reconciliation: { title: 'Đối chiếu sổ và chứng từ', period: true, columns: 'account debit entry_debit credit entry_credit status' },
  openingcheck: { title: 'Đối chiếu số dư đầu kỳ', columns: 'account name opening detail difference' },
  trial: { actions: [['Đối chiếu đầu kỳ', '/portal/openingcheck']], title: 'Bảng cân đối tài khoản', period: true, columns: 'account name opening debit credit closing' },
  debts: { title: 'Phát sinh công nợ đối tác', period: true, columns: 'account object partner_name partner_tax_code debit credit difference' },
  income: { title: 'Số liệu kết quả kinh doanh', period: true, columns: 'account debit credit' },
  cashflow: { title: 'Lưu chuyển tiền theo TK đối ứng', period: true, columns: 'opposite debit credit' },
  rates: { title: 'Tỷ giá theo giao dịch', period: true, columns: 'date currency rate account description' },
  banks: { title: 'Tài khoản ngân hàng', columns: 'name code' }
}

export const groups = [
  ['Không gian làm việc', 'el-icon-office-building', ['units', 'documents', 'invoices', 'inbox']],
  ['Danh mục kế toán', 'el-icon-collection', ['partners', 'assets', 'items', 'warehouses', 'rates', 'banks']],
  ['Sổ và báo cáo', 'el-icon-data-analysis', ['ledger', 'balance', 'trial', 'openingcheck', 'income', 'cashflow', 'vat', 'debts', 'stock', 'inventory', 'assetmoves', 'allocations', 'reconciliation']]
]

views.unlisted = { ...views.inbox, title: 'Hóa đơn chưa có trong bảng kê', actions: [] }

const bookAmounts = new Set([
  'customer_debit', 'customer_credit', 'supplier_debit', 'supplier_credit', 'opening', 'closing',
  'debit', 'credit', 'entry_debit', 'entry_credit', 'difference', 'cost', 'accumulated', 'residual',
  'net', 'tax', 'gross', 'amount', 'opening_amount', 'incoming_amount', 'outgoing_amount', 'closing_amount', 'unit_cost'
])

export function columnLabel(view, field, row) {
  if (field === 'rate') return row && row.currency ? 'Tỷ giá (VND/' + row.currency + ')' : 'Tỷ giá (VND/đơn vị ngoại tệ)'
  const label = ((views[view] || {}).labels || {})[field] || labels[field]
  if (!bookAmounts.has(field)) return label
  const unit = ['inbox', 'unlisted'].includes(view) ? (row ? row.currency || 'chưa rõ đơn vị' : 'nguyên tệ') : 'VND'
  return label + ' (' + unit + ')'
}

const numericColumns = new Set([...bookAmounts, 'available', 'opening_qty', 'incoming', 'outgoing', 'closing_qty', 'quantity', 'rate', 'invoices'])
export function isNumericColumn(field) {
  return numericColumns.has(field)
}

export function displayValue(field, value) {
  if (value === null || value === undefined || value === '') return '-'
  if (field === 'deductible') return String(value) === 'false' ? 'Không' : 'Có'
  if (field === 'cost_status') {
    return { provisional: 'Giá tạm', official: 'Chính thức', posted: 'Đã ghi sổ', reference: 'Giá tham khảo' }[String(value)] || String(value)
  }
  if (isNumericColumn(field)) {
    const [integer, decimal = ''] = String(value).split('.')
    const fraction = decimal.replace(/0+$/, '')
    return integer.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (fraction ? ',' + fraction : '')
  }
  return String(value)
}

// A card of GET /api/portal/items as a table row. Without a confirmed opening balance the stock is not known.
export function itemRow({ code, name, category, accounts, uom, available, openingKnown }) {
  return { code, name, category, account: (accounts || []).join(', '), unit: uom, available: openingKnown ? available : null }
}

// The name next to an object code. A code the server could not tie to anyone says so (SPEC D2), and stays in the totals.
const codeOfName = { object_name: 'object', debit_object_name: 'debit_object', credit_object_name: 'credit_object' }
export function rowValue(field, row) {
  if (field === 'partner_name' && row.resolved === false) return 'Chưa xác định'
  const code = codeOfName[field]
  if (code && row[field] === null && row[code]) return 'Chưa xác định'
  return row[field]
}

export function csvCell(value) {
  let cell = String(value == null ? '' : value)
  if (/^[\s]*[=+@-]/.test(cell) && !/^-?\d+(\.\d+)?$/.test(cell)) cell = "'" + cell
  return '"' + cell.replace(/"/g, '""') + '"'
}
