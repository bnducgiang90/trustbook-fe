// Input helpers of the voucher editor: amount shorthand, derived columns, column totals and a cross-check
// between the ledger lines and the stock and invoice tabs. Pure functions, so they are unit tested.
import Big from 'big.js'
import { parseAmount, moneyText, populated, lineAmount } from './voucher-fields'

const UNITS = { k: 1e3, nghin: 1e3, 'nghìn': 1e3, ng: 1e3, tr: 1e6, 'triệu': 1e6, trieu: 1e6, m: 1e6, 'tỷ': 1e9, ty: 1e9, b: 1e9 }

function round(value, scale) {
  return value.round(scale, Big.roundHalfUp)
}

// A plain number written the Vietnamese way (1.234.567,5) or with the dot as decimal mark inside shorthand.
function number(token) {
  const vn = parseAmount(token, 10)
  if (vn !== null) return Big(vn)
  if (/^\d+(?:[.,]\d+)?$/.test(token)) return Big(token.replace(',', '.'))
  return null
}

// "= 1.200 * 3 + (50 - 20) / 2": numbers and + - * / ( ) only. Returns a Big or null.
function evaluate(text) {
  const tokens = text.match(/\d[\d.,]*|[-+*/()]/g)
  if (!tokens || tokens.join('') !== text.replace(/\s+/g, '')) return null
  let i = 0
  const peek = () => tokens[i]
  function factor() {
    const t = tokens[i++]
    if (t === '-') { const v = factor(); return v && v.times(-1) }
    if (t === '(') {
      const v = sum()
      if (tokens[i++] !== ')') return null
      return v
    }
    return t === undefined ? null : number(t)
  }
  function product() {
    let v = factor()
    while (v && (peek() === '*' || peek() === '/')) {
      const op = tokens[i++]
      const r = factor()
      if (!r || (op === '/' && r.eq(0))) return null
      v = op === '*' ? v.times(r) : v.div(r)
    }
    return v
  }
  function sum() {
    let v = product()
    while (v && (peek() === '+' || peek() === '-')) {
      const op = tokens[i++]
      const r = product()
      if (!r) return null
      v = op === '+' ? v.plus(r) : v.minus(r)
    }
    return v
  }
  const result = sum()
  return result && i === tokens.length ? result : null
}

/**
 * Expands "500k", "2tr", "1,5tr", "3 tỷ" and "=1.200*3" to the formatted amount.
 * Anything else is returned unchanged, so ordinary input keeps its current validation.
 */
export function expandAmount(input, scale) {
  const s = String(input == null ? '' : input).trim()
  if (!s) return s
  let value = null
  if (s.startsWith('=')) value = evaluate(s.slice(1))
  else {
    const m = /^(\d+(?:[.,]\d+)?)\s*([a-zA-Zàáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]+)$/i.exec(s)
    const unit = m && UNITS[m[2].toLowerCase()]
    if (unit) value = Big(m[1].replace(',', '.')).times(unit)
  }
  if (value === null) return s
  return moneyText(round(value, scale).toFixed())
}

// Tax rate written as "10", "10%", "8 %", "0,5"; "KCT", "KKKNT" and empty mean no tax.
export function taxRate(input) {
  const s = String(input == null ? '' : input).trim()
  if (!s || /^(KCT|KKKNT)$/i.test(s)) return Big(0)
  return /^\d+(?:[.,]\d+)?\s*%?$/.test(s) ? Big(s.replace(/[\s%]/g, '').replace(',', '.')) : null
}

function amount(row, key, scale) {
  const v = row[key]
  if (v === '' || v == null) return null
  const p = parseAmount(v, scale)
  return p === null ? null : Big(p)
}

/**
 * Derived columns of one line: Thành tiền = Số lượng x Đơn giá, Thanh toán = Thành tiền - Chiết khấu,
 * Tiền thuế = Tiền hàng x Thuế suất, Tổng tiền = Tiền hàng + Tiền thuế.
 * `auto` remembers what was filled before; a column the user typed over is left alone.
 * Returns the list of [key, value] that changed.
 */
export function derive(section, row, scale, auto) {
  const changes = []
  const memo = auto.get(row.key) || {}
  const view = { ...row }
  const put = (key, value) => {
    const text = moneyText(round(value, scale).toFixed())
    const current = view[key]
    const empty = current === '' || current == null
    // Fill an empty cell, or refresh a cell this helper filled and the user has not changed since.
    if (!empty && !(memo[key] !== undefined && current === memo[key])) return
    memo[key] = text
    if (current !== text) { changes.push([key, text]); view[key] = text }
  }
  if (section === 'stockIn' || section === 'stockOut') {
    const qty = amount(view, 'soLuong', 8)
    const outgoing = section === 'stockOut'
    const price = amount(view, outgoing ? 'donGiaVon' : 'donGiaBan', 8)
    if (qty !== null && price !== null) put('thanhTien', qty.times(price))
    const sale = outgoing ? amount(view, 'donGiaBan', 8) : null
    if (qty !== null && sale !== null) put('thanhTienBan', qty.times(sale))
    const sold = outgoing && view.thanhTienBan != null && String(view.thanhTienBan).trim()
    const total = amount(view, sold ? 'thanhTienBan' : 'thanhTien', scale)
    if (total !== null) put('thanhToan', total.minus(amount(view, 'chietKhau', 8) || 0))
  }
  if (section === 'invoiceIn' || section === 'invoiceOut') {
    const goods = amount(view, 'tienHang', scale)
    const rate = taxRate(view.thueSuat)
    if (goods !== null) {
      if (rate !== null) put('tienThue', goods.times(rate).div(100))
      const tax = amount(view, 'tienThue', scale)
      if (tax !== null) put('tongTien', goods.plus(tax))
    }
  }
  auto.set(row.key, memo)
  return changes
}

// Sum of each money column over the filled lines; null when a filled cell cannot be read.
export function columnTotals(lines, fields, scale) {
  const out = {}
  for (const [key, , type] of fields) {
    if (type !== 'money') continue
    let total = Big(0)
    let bad = false
    let any = false
    for (const row of lines) {
      if (!populated(row) || row[key] === '' || row[key] == null) continue
      const v = key === 'amount' ? lineAmount(row, scale) : parseAmount(row[key], scale)
      if (v === null) bad = true
      else { total = total.plus(v); any = true }
    }
    out[key] = bad ? null : any ? moneyText(total.toFixed()) : ''
  }
  return out
}

/**
 * For purchase vouchers (stock in and input invoice) the ledger total should equal goods paid plus input VAT.
 * Returns the difference as formatted text, '' when it matches, or null when there is nothing to compare.
 */
export function purchaseGap(data, scale) {
  const stock = (data.stockIn || []).filter(populated)
  const invoices = (data.invoiceIn || []).filter(populated)
  const entries = (data.entries || []).filter(populated)
  if (!entries.length || (!stock.length && !invoices.length)) return null
  let expected = Big(0)
  for (const row of stock) {
    const v = amount(row, 'thanhToan', scale) || amount(row, 'thanhTien', scale)
    if (v === null) return null
    expected = expected.plus(v)
  }
  for (const row of invoices) {
    // Tax that cannot be deducted is added to the cost at posting, not to the lines typed here.
    const blocked = row.khongKhauTru === true
    const v = blocked ? Big(0) : amount(row, 'tienThue', scale)
    if (!stock.length) {
      const total = blocked ? null : amount(row, 'tongTien', scale)
      const goods = amount(row, 'tienHang', scale)
      if (!total && !goods) return null
      expected = expected.plus(total || goods.plus(v || 0))
    } else if (v !== null) expected = expected.plus(v)
  }
  let booked = Big(0)
  for (const row of entries) {
    const v = lineAmount(row, scale)
    if (v === null) return null
    booked = booked.plus(v)
  }
  const gap = booked.minus(expected)
  return gap.eq(0) ? '' : moneyText(gap.toFixed())
}

export function serializeTaxRate(raw) {
  const text = String(raw == null ? '' : raw).trim()
  if (!text || /^(KCT|KKKNT)$/i.test(text)) return ''
  const rate = taxRate(text)
  if (!rate) throw new Error('Thuế suất không hợp lệ')
  return rate.toFixed()
}

export function taxDiff(row, scale) {
  const rate = taxRate(row.thueSuat)
  const goods = amount(row, 'tienHang', scale)
  const tax = amount(row, 'tienThue', scale)
  if (!String(row.thueSuat || '').trim() || !rate || !goods || !tax) return ''
  const diff = tax.minus(round(goods.times(rate).div(100), scale))
  return diff.eq(0) ? '' : moneyText(diff.toFixed())
}

// Return actions instead of mutating ledger rows during render.
export function syncTaxEntry(data, invoiceTab, scale, auto) {
  const incoming = invoiceTab === 'invoiceIn'
  const side = incoming ? 'debit' : 'credit'
  const opposite = incoming ? 'credit' : 'debit'
  const totals = new Map()
  const blocked = new Set()
  for (const row of (data[invoiceTab] || []).filter(populated)) {
    const code = incoming ? row.tkThueDauVao || '1331' : row.tkThueDauRa || '33311'
    const tax = amount(row, 'tienThue', scale)
    if (!tax) continue
    const skip = incoming && row.khongKhauTru === true
    if (skip) blocked.add(code)
    totals.set(code, (totals.get(code) || Big(0)).plus(skip ? 0 : tax))
  }
  const actions = []
  for (const [code, total] of totals) {
    const rows = data.entries.filter(r => r[side] === code)
    const value = moneyText(total.toFixed())
    // No tax is left to deduct, so the tax account must not be debited at all (SPEC G3).
    if (rows.length && total.eq(0) && blocked.has(code)) {
      actions.push(rows.length > 1 ? { type: 'warn', code, value: '0' } : { type: 'drop', code, value: '0', rows })
      continue
    }
    if (!rows.length) {
      if (total.gt(0)) actions.push({ type: 'add', code, value, side, opposite, account: (data.entries.find(populated) || {})[opposite] || '' })
      continue
    }
    const sum = rows.reduce((acc, row) => acc.plus(lineAmount(row, scale) || 0), Big(0))
    const row = rows[0]
    if (sum.eq(total) && rows.every(r => lineAmount(r, scale) !== null)) continue
    if (rows.length > 1) actions.push({ type: 'warn', code, value })
    else {
      const automatic = !row.amount || (auto.get(row.key) || {}).amount === row.amount
      actions.push({ type: automatic ? 'auto' : 'update', code, value, row })
    }
  }
  return actions
}

// Tax of the purchase invoices marked as not deductible.
export function nonDeductibleTax(data, scale) {
  return (data.invoiceIn || []).filter(row => row.khongKhauTru === true)
    .reduce((sum, row) => sum.plus(amount(row, 'tienThue', scale) || 0), Big(0))
}
export function goodsLines(data, scale) {
  return (data.stockIn || []).filter(row => populated(row) && (amount(row, 'thanhTien', scale) || Big(0)).gt(0))
}
// Debit lines that can take the tax of goods which do not pass through stock, with their line numbers.
export function expenseLines(data) {
  return (data.entries || []).filter(populated).map((row, i) => ({ row, n: i + 1 }))
    .filter(line => line.row.debit && !String(line.row.debit).startsWith('133'))
}
/**
 * SPEC G4: the tax that cannot be deducted goes to the goods by their amount, the rounding rest to the largest
 * line, or to one chosen expense line. Always computed from the invoices, so marking twice adds nothing twice.
 * Returns the [row, value] pairs of `thueKhongKhauTru` that have to change.
 */
export function allocateTax(data, scale) {
  const total = nonDeductibleTax(data, scale)
  const wanted = new Map()
  const goods = total.gt(0) ? goodsLines(data, scale) : []
  if (goods.length) {
    const values = goods.map(row => amount(row, 'thanhTien', scale))
    const base = values.reduce((sum, v) => sum.plus(v), Big(0))
    const shares = values.map(v => round(total.times(v).div(base), scale))
    const largest = values.reduce((best, v, i) => v.gt(values[best]) ? i : best, 0)
    shares[largest] = shares[largest].plus(total.minus(shares.reduce((sum, v) => sum.plus(v), Big(0))))
    goods.forEach((row, i) => wanted.set(row, shares[i].gt(0) ? shares[i].toFixed() : ''))
  } else if (total.gt(0)) {
    const lines = expenseLines(data)
    const chosen = lines.find(line => line.row.thueKhongKhauTru) || (lines.length === 1 ? lines[0] : null)
    if (chosen) wanted.set(chosen.row, total.toFixed())
  }
  return (data.entries || []).concat(data.stockIn || [])
    .map(row => [row, wanted.get(row) || ''])
    .filter(([row, value]) => (row.thueKhongKhauTru || '') !== value)
}
