import { dateToday } from './work'
import { defaultPayment, kindByKey, kindByName, blankLine, populated, isoDate, localDate, moneyText, lineAmount, parseAmount, sections } from './voucher-fields'

// A stored draft of this version holds plain numbers in the detail tabs. The old screen writes 4 back when it saves,
// so whatever it stored is read as typed text again.
const PLAIN_NUMBERS = 5
const numberCells = section => section === 'entries' ? [] : sections[section][1].filter(f => f[2] === 'money' || f[2] === 'quantity')

export function isPopulatedDraftLine(row) {
  if (!row || typeof row !== 'object') return false
  if (populated(row)) return true
  if (typeof row.inputAmount === 'string' && row.inputAmount.trim() !== '') return true
  if (Array.isArray(row.allocations) && row.allocations.length > 0) return true
  return false
}

export function defaultDate(year) {
  const today = dateToday()
  return !year || today.startsWith(String(year) + '-') ? today : year + '-01-01'
}
export function newDraft(kind, year, date = localDate(defaultDate(year))) {
  const tables = {}
  for (const name of Object.keys(sections)) tables[name] = [blankLine()]
  return {
    id: crypto.randomUUID(),
    version: 0,
    title: '',
    date,
    details: {
      schemaVersion: 4,
      supportsAllocations: true,
      kind,
      year: String(year),
      currency: 'VND',
      partner: '',
      header: { hienSoChungTu: true, hinhThucTT: defaultPayment(kind) },
      ...tables
    }
  }
}
export function editDraft(row) {
  const item = JSON.parse(JSON.stringify(row))
  const data = item.details
  item.title = data.inputTitle === undefined ? item.title : data.inputTitle
  item.date = data.inputDate === undefined ? localDate(item.date) : data.inputDate
  data.currency = data.currency || (data.invoice && data.invoice.currency) || 'VND'
  data.header = { hienSoChungTu: true, ...data.header }
  data.header.tenDonVi = data.header.tenDonVi || data.partner || ''
  data.partner = data.header.tenDonVi
  // Plain numbers: saved by this version, through the API or by the server (no inputDate). Otherwise typed text.
  const plain = data.schemaVersion >= PLAIN_NUMBERS || data.inputDate === undefined
  for (const section of Object.keys(sections)) {
    data[section] = (data[section] || []).map((line) => {
      const id = line.lineId || line.key || crypto.randomUUID()
      const next = { ...line, key: line.key || id, lineId: id }
      if (Array.isArray(line.allocations)) next.allocations = line.allocations.map(a => ({ ...a }))
      if (plain) {
        for (const [field] of numberCells(section)) {
          if (/^-?\d+(\.\d+)?$/.test(String(next[field]))) next[field] = moneyText(String(next[field]))
        }
      }
      // Text that could not be read at save time goes back into its cell.
      for (const [field, text] of Object.entries(next.inputValues || {})) if (!next[field]) next[field] = text
      delete next.inputValues
      return next
    })
    if (!data[section].length) data[section].push(blankLine())
  }
  if (!data.schemaVersion || data.schemaVersion < 3) {
    for (const line of data.stockOut) {
      if (line.donGiaBan != null && line.donGiaBan !== '' && line.donGiaVon === undefined && line.thanhTienBan === undefined) {
        line.donGiaVon = line.donGiaBan
        delete line.donGiaBan
      }
    }
  }
  for (const line of data.entries) {
    if (!data.schemaVersion && data.currency === 'VND' && /[.]\d*[1-9]/.test(String(line.amount))) { line.originalAmount = String(line.amount) }
    line.amount = line.inputAmount === undefined ? moneyText(line.amount) : line.inputAmount
  }
  return item
}
// The server reads plain numbers. Text that cannot be read stays beside an empty cell and is never sent as a number.
function toPlain(line, section, scale) {
  const unread = {}
  for (const [field,, type] of numberCells(section)) {
    if (line[field] == null || line[field] === '') continue
    const number = parseAmount(line[field], type === 'quantity' ? 8 : scale)
    if (number === null) unread[field] = line[field]
    // A tab still running the old screen reads "1.234" as 1234. A fourth decimal makes it report the cell instead.
    line[field] = number === null ? '' : /^-?\d{1,3}\.\d{3}$/.test(number) ? number + '0' : number
  }
  if (Object.keys(unread).length) line.inputValues = unread
}
export function storedDraft(editor, year) {
  const item = JSON.parse(JSON.stringify(editor))
  const data = item.details
  for (const key of ['owner', 'mst', 'voucherNumber', 'bookNumber', 'stt_gs']) {
    delete data[key]
    delete data.header[key]
  }
  if (data.header.email) data.header.email = data.header.email.trim()
  // Without a yes, a typed bank account stays on the voucher only (SPEC D4).
  if (data.header.soTaiKhoan) data.header.luuTaiKhoan = data.header.luuTaiKhoan === 'true' ? 'true' : 'false'
  else delete data.header.luuTaiKhoan
  data.partner = data.header.tenDonVi || ''
  data.schemaVersion = PLAIN_NUMBERS
  data.supportsAllocations = true
  // The server numbers a draft at save time only when the client names the kind (SPEC 4.2).
  const kind = kindByKey(data.kindKey) || kindByName(data.kind)
  if (kind) data.kindKey = kind.kind
  for (const section of Object.keys(sections)) {
    // QA-UAT-79-03: strip blank placeholder lines ({ key, lineId }) so hidden/unused tabs send [],
    // while preserving 100% of any populated legacy tab data.
    data[section] = (data[section] || [])
      .filter(isPopulatedDraftLine)
      .map(line => (!line.lineId && line.key ? { ...line, lineId: line.key } : line))
    for (const line of data[section]) toPlain(line, section, data.currency === 'VND' ? 0 : 2)
  }
  data.year = String(year)
  data.inputTitle = item.title
  data.inputDate = item.date
  item.title = item.title.trim() || data.kind
  item.date = isoDate(item.date) || defaultDate(year)
  for (const line of data.entries) {
    const amount = lineAmount(line, data.currency === 'VND' ? 0 : 2)
    line.inputAmount = line.amount || ''
    line.amount = amount === null ? '' : amount
  }
  return item
}
// PostgreSQL JSONB can return properties in a different order.
export function signature(value) {
  return JSON.stringify(value, (_, v) => {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return v
    return Object.fromEntries(
      Object.keys(v)
        .sort()
        .map((k) => [k, v[k]])
    )
  })
}
export function sameWrite(a, b) {
  return (
    a &&
    a.id === b.id &&
    a.date === b.date &&
    a.title === b.title &&
    signature(a.details) === signature(b.details)
  )
}

// SPEC 4.3: after a timeout or a 5xx the same request goes out once more, which the server answers with the
// earlier result. A refusal (400, 403, 404, 409) is never sent again by itself.
export async function resendOnce(send) {
  try {
    return await send()
  } catch (e) {
    if (e.response && e.response.status < 500) throw e
    return send()
  }
}
export const noAnswer = e => !e.response || e.response.status >= 500
