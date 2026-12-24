// The sent voucher of the review screen in words: labels of the entry screen, no technical keys, and every value
// that was sent. A value without a label of its own is listed as "Thông tin khác", never dropped.
import Big from 'big.js'
import { sections, ledgerDetails, headerFields, kindByKey, kindByName, legacyPayments, moneyText, localDate } from './voucher-fields'
import { ALLOCATION_ROLES } from './voucher-allocations'

const PLAIN = /^-?\d+(\.\d+)?$/
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const OTHER = 'Thông tin khác'
const TABS = ['invoiceIn', 'invoiceOut', 'stockIn', 'stockOut', 'assets']
// Keys the screens use to work, not something the sender typed.
const WORKING = ['key', 'lineId', 'id', 'dongChungTu', 'inputValues', 'inputAmount', 'originalAmount', 'allocations']
const BODY_KNOWN = ['schemaVersion', 'supportsAllocations', 'kind', 'kindKey', 'year', 'currency', 'currencyScale', 'rate', 'rateInput',
  'partner', 'header', 'invoice', 'inputTitle', 'inputDate', 'savedAt', 'date', 'title', 'entries', ...TABS]
// Copies the old screen sends beside debit, credit and amount.
const COPIES = { tkNo: ['debit', 'TK Nợ'], tkCo: ['credit', 'TK Có'], soTien: ['amount', 'Số tiền'] }

const LABELS = {
  thueKhongKhauTru: 'Thuế không khấu trừ cộng khi ghi sổ', chietKhau: 'Chiết khấu', giamTru: 'Giảm trừ', maTraCuu: 'Mã tra cứu',
  tyGia: 'Tỷ giá', note: 'Ghi chú', ghiChu: 'Ghi chú', tenVatTu: 'Tên vật tư'
}
for (const [, fields] of Object.values(sections)) for (const [key, label] of fields) LABELS[key] = LABELS[key] || label
for (const [key, label] of ledgerDetails) LABELS[key] = label

const text = value => String(value == null ? '' : value).trim()
const filled = value => value !== null && value !== undefined && value !== false && text(value) !== ''
const number = value => PLAIN.test(text(value)) ? moneyText(text(value)) : text(value)
const date = value => /^\d{4}-\d{2}-\d{2}/.test(text(value)) ? localDate(text(value).slice(0, 10)) : text(value)
const same = (a, b) => PLAIN.test(text(a)) && PLAIN.test(text(b)) ? Big(text(a)).eq(text(b)) : text(a) === text(b)
// A value of any shape as words.
const words = value => value && typeof value === 'object'
  ? Object.entries(value).filter(([key, item]) => !WORKING.includes(key) && filled(item)).map(([, item]) => words(item)).filter(Boolean).join(', ')
  : value === true || value === 'true' ? 'Có' : text(value)

function cell(key, type, value) {
  if (!filled(value)) return ''
  if (type === 'money' || type === 'quantity') return number(value)
  if (type === 'date') return date(value)
  if (type === 'flag') return value === true || value === 'true' ? 'Có' : ''
  if (key === 'thueSuat') return PLAIN.test(text(value)) ? number(value) + '%' : text(value)
  if (UUID.test(text(value))) return 'đã chọn theo danh mục'
  return words(value)
}

/** Sum of the ledger lines, '' when a line cannot be read. */
export function voucherTotal(entries) {
  let total = Big(0)
  for (const line of entries || []) {
    if (!filled(line.amount)) continue
    if (!PLAIN.test(text(line.amount))) return ''
    total = total.plus(text(line.amount))
  }
  return moneyText(total.toFixed())
}

// What a line carries beside its columns: unread cells, allocations and fields without a column.
function lineNotes(line, tab, shown, entries) {
  const notes = []
  for (const [key, value] of Object.entries(line.inputValues || {})) {
    if (filled(value)) notes.push('Chưa đọc được, ' + (LABELS[key] || OTHER) + ': ' + text(value))
  }
  if (tab === 'entries' && !filled(line.amount) && filled(line.inputAmount)) notes.push('Chưa đọc được, Số tiền: ' + text(line.inputAmount))
  if (filled(line.originalAmount) && !same(line.originalAmount, line.amount)) notes.push('Số tiền gốc: ' + number(line.originalAmount))
  for (const part of Array.isArray(line.allocations) ? line.allocations : []) {
    const role = ALLOCATION_ROLES.find(r => r.value === part.role)
    const at = entries.findIndex(e => part.entryId && (e.lineId === part.entryId || e.key === part.entryId))
    notes.push(['Phân bổ ' + (role ? role.label : text(part.role)), number(part.amount),
      'vào dòng hạch toán ' + (at < 0 ? 'không còn trên phiếu' : at + 1)].filter(Boolean).join(' ') +
      (filled(part.account) ? ', TK ' + text(part.account) : '') + (filled(part.subjectId) ? ', chi tiết ' + text(part.subjectId) : '') +
      (filled(part.baseAmount) ? ', quy đổi ' + number(part.baseAmount) + ' VND' : ''))
  }
  for (const [key, value] of Object.entries(line)) {
    if (shown.includes(key) || WORKING.includes(key) || !filled(value)) continue
    const copy = COPIES[key]
    if (copy && same(value, line[copy[0]])) continue
    const label = copy ? copy[1] + ' (màn cũ)' : LABELS[key] || OTHER
    const type = (ledgerDetails.find(f => f[0] === key) || [])[2] || (key === 'thueKhongKhauTru' ? 'money' : '')
    const shownValue = cell(key, type, value)
    if (shownValue) notes.push(label + ': ' + shownValue)
  }
  return notes
}

function postedVnd(line, rate, taxRows) {
  const amount = text(line.amount)
  if (!rate || !PLAIN.test(amount)) return ''
  let value = Big(amount)
  for (const row of taxRows) {
    const extra = text(row.thueKhongKhauTru)
    if (!extra) continue
    if (!PLAIN.test(extra)) return ''
    value = value.plus(extra)
  }
  // post_voucher adds linked non-deductible tax before rounding each ledger line.
  return value.times(rate).round(0, Big.roundHalfUp).toFixed()
}

function ledgerLines(body, rate) {
  const lines = body.entries || []
  const hasTax = rate && (body.invoiceIn || []).some(row => row && String(row.khongKhauTru) === 'true')
  let baseTotal = rate && lines.length ? Big(0) : null
  const entries = lines.map((line, index) => {
    const memo = text(line.memo) || text(line.dienGiai)
    const shown = ['debit', 'chiTietNo', 'credit', 'chiTietCo', 'amount', 'memo']
    if (text(line.dienGiai) === memo) shown.push('dienGiai')
    const taxRows = hasTax ? [line, ...(body.stockIn || []).filter(row => row && text(row.dongHachToan) === String(index + 1))] : []
    const baseAmount = postedVnd(line, rate, taxRows)
    if (baseTotal) baseTotal = baseAmount ? baseTotal.plus(baseAmount) : null
    return {
      debit: text(line.debit), chiTietNo: text(line.chiTietNo), credit: text(line.credit), chiTietCo: text(line.chiTietCo),
      amount: number(line.amount), baseAmount: moneyText(baseAmount), memo, notes: lineNotes(line, 'entries', shown, lines)
    }
  })
  return { entries, baseTotal: baseTotal ? moneyText(baseTotal.toFixed()) : '' }
}

function detailTable(tab, body) {
  const [title, fields] = sections[tab]
  const lines = (body[tab] || []).filter(line => line && Object.entries(line)
    .some(([key, value]) => (key === 'inputValues' || key === 'allocations' || !WORKING.includes(key)) && filled(value)))
  if (!lines.length) return null
  // The code and name of an item read as one column.
  const value = (line, [key, , type]) => key === 'maVatTu'
    ? [cell(key, type, line.maVatTu), text(line.tenVatTu)].filter(Boolean).join(' ')
    : cell(key, type, line[key])
  const columns = fields.filter(f => f[0] !== 'tenVatTu' || !lines.some(l => filled(l.maVatTu)))
    .filter(f => lines.some(line => value(line, f)))
  const shown = fields.map(f => f[0])
  return {
    tab,
    title,
    columns: columns.map(([key, label, type]) => ({
      label: key === 'maVatTu' ? 'Vật tư' : label, numeric: type === 'money' || type === 'quantity' || key === 'thueSuat'
    })),
    rows: lines.map(line => ({ cells: columns.map(f => value(line, f)), notes: lineNotes(line, tab, shown, body.entries || []) }))
  }
}

// Header of the voucher as [label, value] pairs. names(id) gives the catalog name and code of a partner id.
function headerInfo(body, names) {
  const header = body.header || {}
  const info = []
  const add = (label, value) => { if (value) info.push([label, value]) }
  const kind = kindByKey(body.kindKey) || kindByName(body.kind)
  add('Loại chứng từ', kind ? kind.menu_name : text(body.kind))

  const typed = text(header.tenDonVi) || text(body.partner)
  const idKeys = ['khachHang', 'nhaCungCap']
  const chosen = idKeys.find(key => {
    const name = filled(header[key]) && names(text(header[key]))
    return name && (!typed || name.startsWith(typed + ' ('))
  })
  add('Đối tác', chosen ? names(text(header[chosen])) : typed)
  if (filled(body.partner) && text(body.partner) !== typed) add('Tên đối tác đã nhập', text(body.partner))
  const payment = text(header.hinhThucTT)
  add('Thanh toán', legacyPayments[payment] || payment)

  for (const [key, label, type] of headerFields) {
    if (key === 'tenDonVi' || key === 'hinhThucTT' || key === chosen) continue
    const value = header[key]
    if (key === 'hienSoChungTu') {
      if (value === false) add(label, 'Không')
    } else if (key === 'tenNguoiGiaoDich') {
      const code = text(header.maNguoiGiaoDich)
      add(label, text(value) ? text(value) + (code ? ' (' + code + ')' : '') : code)
    } else if (idKeys.includes(key)) {
      if (filled(value)) add(label, names(text(value)) || text(value))
    } else add(label, cell(key, type, value))
  }
  if (header.luuTaiKhoan === 'true') add('Lưu số tài khoản vào danh mục', 'Có')
  if (header.hachToanNgoaiTe === true) add('Hạch toán ngoại tệ', 'Có')
  const known = [...headerFields.map(f => f[0]), 'maNguoiGiaoDich', 'luuTaiKhoan', 'hachToanNgoaiTe']
  for (const [key, value] of Object.entries(header)) if (!known.includes(key) && filled(value)) add(OTHER, words(value))

  const currency = text(body.currency).toUpperCase() || 'VND'
  if (currency !== 'VND') {
    add('Tiền tệ', currency)
    add('Tỷ giá (VND/' + currency + ')', number(body.rate || body.rateInput))
  }
  const file = body.invoice
  if (file && typeof file === 'object') {
    add('Hóa đơn nhập từ tệp', Object.entries(file).filter(([, value]) => filled(value))
      .map(([key, value]) => key === 'gross' ? number(value) : words(value)).join(', '))
  }
  for (const [key, value] of Object.entries(body)) {
    if (!BODY_KNOWN.includes(key) && filled(value)) add(LABELS[key] || OTHER, words(value))
  }
  return info
}

export function reviewView(body, names = () => '') {
  const data = body || {}
  const currency = text(data.currency).toUpperCase() || 'VND'
  const rate = text(data.rate)
  const ledger = ledgerLines(data, currency !== 'VND' && PLAIN.test(rate) && Big(rate).gt(0) ? rate : '')
  return {
    info: headerInfo(data, names),
    currency,
    ...ledger,
    total: voucherTotal(data.entries),
    tables: TABS.map(tab => detailTable(tab, data)).filter(Boolean)
  }
}
