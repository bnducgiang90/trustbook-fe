import Big from 'big.js'
import templates from './report-forms.json'

// The tax returns mix amounts with headcounts, flags, descriptions and rates.
export function reportLineUnit(formKey, line) {
  if (formKey === 'tax-household') return 'VND'
  const form = templates.forms[formKey]
  if (!form || form.kind === 'notes' || line.source === 'Tiêu đề') return ''
  const code = String(line.code)
  let unit = 'VND'
  switch (form.kind) {
    case 'vat':
      if (code === '21') return ''
      break
    case 'pit':
    case 'pitfinal':
      if (Number(code) <= (form.kind === 'pit' ? 19 : 21) || (form.kind === 'pitfinal' && code === '37')) unit = 'người'
      break
    case 'resource':
    case 'resourcefinal':
      if (code !== '4' && code !== '6') return ''
      if (code === '4') unit = 'VND/đơn vị'
      break
    case 'income':
      if (code === '70' || code === '71') unit = 'VND/cổ phiếu'
      break
    case 'cit':
      if (code === 'A' || code === 'B') return ''
      break
  }
  return unit
}

export function reportLineLabel(formKey, line) {
  const unit = reportLineUnit(formKey, line)
  return unit ? line.label + ' (' + unit + ')' : line.label
}

// Rows of the income statement use period movements excluding closing transfers to 911.
export function incomeStatement(rows, family) {
  const movement = new Map(rows.map(row => [row.account, Big(row.credit || 0).minus(row.debit || 0)]))
  const net = code => movement.get(code) || Big(0)
  const cost = code => net(code).times(-1)
  const sales = net('511')
  const revenue = sales.minus(cost('521'))
  const gross = revenue.minus(cost('632'))
  const operating = gross.plus(net('515')).minus(cost('635')).minus(cost('641')).minus(cost('642'))
  const other = net('711').minus(cost('811'))
  const profit = operating.plus(other)
  const figures = { '01': sales, '02': cost('521'), '10': revenue, '11': cost('632'), '20': gross,
    '31': net('711'), '32': cost('811'), '40': other }
  if (family === 'dnn') Object.assign(figures, { '21': net('515'), '22': cost('635'), '24': cost('641').plus(cost('642')), '30': operating, '50': profit, '51': cost('821'), '60': profit.minus(cost('821')) })
  else Object.assign(figures, { '22': net('515'), '23': cost('635'), '25': cost('641'), '26': cost('642') })
  return Object.fromEntries(Object.entries(figures).map(([code, value]) => [code, value.toFixed()]))
}

// Use leaves so a catalog carrying opening values at both parent and child is counted once.
// A missing opening-date anchor or missing balance keeps its indicator blank.
export function financialPosition(rows, form) {
  const parents = new Set(rows.map(r => r.parent).filter(Boolean))
  const leaves = rows.filter(r => !parents.has(r.account))
  const result = {}
  const amount = (indicator, prefixes, sign = 1) => {
    const matches = leaves.filter(r => prefixes.some(prefix => r.account && r.account.startsWith(prefix)))
    if (matches.length && matches.every(r => r.closing != null)) {
      result[indicator] = matches.reduce((sum, r) => sum.plus(r.closing), Big(0)).times(sign).toFixed()
    }
  }
  if (form === 'dnn-b01a') {
    amount('151', ['211']); amount('152', ['214']); amount('181', ['133']); amount('411', ['411'], -1)
  } else if (form === 'dnn-b01b') {
    amount('221', ['211']); amount('222', ['214']); amount('151', ['133']); amount('511', ['411'], -1)
  } else if (form === 'dn-b01') {
    amount('111', ['111', '112', '113']); amount('162', ['133']); amount('222', ['211']); amount('223', ['2141'])
  }
  return result
}

export function directCashFlow(rows) {
  const values = {}
  // Only counterparties with an identifiable purpose are mapped automatically.
  // Other cash movements remain visible in the source table for allocation.
  function add(code, amount) { values[code] = (values[code] || Big(0)).plus(amount) }
  for (const row of rows) {
    if (['131', '511'].includes(row.opposite)) add('01', row.debit)
    if (row.opposite === '331') add('02', Big(row.credit).times(-1))
    if (row.opposite === '334') add('03', Big(row.credit).times(-1))
    if (row.opposite === '411') add('31', row.debit)
  }
  return Object.fromEntries(Object.entries(values).map(([code, amount]) => [code, amount.toFixed()]))
}

export function parseReportNumber(value) {
  const text = String(value == null ? '' : value).trim()
  if (!text) return null
  if (text.includes(',') || /^-?\d{1,3}(?:\.\d{3})+$/.test(text)) {
    if (!/^-?(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d+)?$/.test(text)) return NaN
    return Big(text.replace(/\./g, '').replace(',', '.'))
  }
  return /^-?\d+(?:\.\d+)?$/.test(text) ? Big(text) : NaN
}

function range(first, last) {
  return Array.from({ length: last - first + 1 }, (_, i) => String(first + i).padStart(2, '0'))
}

// Evaluate in dependency order. Keep exact intermediate values separate from formatted inputs.
export function recalculateReportLines(formKey, lines, method) {
  const rows = new Map(lines.map(line => [String(line.code), line]))
  const values = new Map(lines.map(line => [String(line.code), parseReportNumber(line.value)]))
  const has = code => values.get(String(code)) != null
  const number = code => values.get(String(code)) || Big(0)
  const sum = codes => codes.reduce((total, c) => total.plus(number(c)), Big(0))
  const computed = new Map()
  function set(code, value) {
    code = String(code)
    values.set(code, value)
    computed.set(code, value)
    const row = rows.get(code)
    if (row) {
      row.value = value.toFixed()
      row.source = 'Công thức'
    }
  }
  const add = (code, ...inputs) => set(code, sum(inputs))
  const group = (code, start, end) => set(code, sum(range(start, end)))
  const hn = formKey.startsWith('hn-')
  const dnn = formKey.startsWith('dnn-')
  if (/^(dn|hn|dnn)-b02$/.test(formKey)) {
    set(10, number('01').minus(number('02')))
    set(20, number(10).minus(number(11)))
    set(30, dnn ? sum([20, 21]).minus(sum([22, 24])) : sum(hn ? [20, 21, 22, 27] : [20, 21, 22]).minus(sum([23, 25, 26])))
    set(40, number(31).minus(number(32)))
    add(50, 30, 40)
    set(60, number(50).minus(sum(dnn ? [51] : [51, 52])))
  } else if (/^(dn|hn|dnn)-b03$/.test(formKey)) {
    if (method === 'indirect') {
      group('08', 1, 7)
      group(20, 8, 17)
    } else group(20, 1, 7)
    group(30, 21, dnn && method !== 'indirect' ? 25 : 27)
    group(40, 31, 35)
    add(50, 20, 30, 40)
    add(70, 50, 60, 61)
  } else if (formKey === 'dnn-b01a') {
    group(120, 121, 124)
    group(130, 131, 136)
    add(140, 141, 142)
    add(150, 151, 152)
    add(160, 161, 162)
    add(180, 181, 182)
    add(200, 110, 120, 130, 140, 150, 160, 170, 180)
    group(300, 311, 320)
    group(400, 411, 417)
    add(500, 300, 400)
  } else if (formKey === 'dnn-b01b') {
    group(120, 121, 123)
    group(130, 131, 135)
    add(140, 141, 142)
    add(150, 151, 152)
    add(100, 110, 120, 130, 140, 150)
    group(210, 211, 215)
    add(220, 221, 222)
    add(230, 231, 232)
    group(250, 251, 253)
    add(200, 210, 220, 230, 240, 250, 260)
    add(300, 100, 200)
    group(410, 411, 418)
    group(420, 421, 427)
    add(400, 410, 420)
    group(500, 511, 517)
    add(600, 400, 500)
  } else if (['dn-b01', 'hn-b01'].includes(formKey)) {
    add(110, 111, 112)
    group(120, 121, 126)
    group(130, 131, 137)
    add(140, 141, 142)
    group(150, 151, 153)
    group(160, 161, 165)
    add(100, 110, 120, 130, 140, 150, 160)
    group(210, 211, 216)
    add(221, 222, 223)
    add(224, 225, 226)
    add(227, 228, 229)
    add(220, 221, 224, 227)
    add(233, 234, 235)
    add(231, 232, 233)
    add(230, 231, 236, 237, 238)
    add(240, 241, 242)
    add(250, 251, 252)
    group(260, hn ? 262 : 261, 266)
    add(270, 271, 272, 273, 274, ...(hn ? [279] : []))
    add(200, 210, 220, 230, 240, 250, 260, 270)
    add(280, 100, 200)
    group(310, 311, 325)
    group(330, 331, 344)
    add(300, 310, 330)
    for (const parent of ['411', '420']) {
      if ([parent + 'a', parent + 'b'].some(has)) add(parent, parent + 'a', parent + 'b')
      else if (rows.has(parent) && rows.get(parent).source === 'Công thức') rows.get(parent).source = 'Nhập tay'
    }
    const parents = ['411', '412', '413', '414', '415', '416', '417', '418', '419', '420']
    if (hn) parents.push('429')
    set(400, sum(parents))
    add(440, 300, 400)
  } else if (formKey === 'tax-vat') {
    // Empty subtotals must stay blank while the invoice register supplies the totals.
    const preserve = (code, parts) => rows.has(code) && rows.get(code).source === 'Bảng kê hóa đơn' && !parts.some(has)
    if (!preserve('34', [26, 27, 29, 30, 32, '32a', '32b', '34a'])) {
      set(27, sum([29, 30, 32, '32a']).minus(number('32b')))
      add(34, 26, 27, '34a')
    }
    if (!preserve('35', [28, 31, 33])) {
      add(28, 31, 33)
      add(35, 28)
    }
    set(36, number(35).minus(number(25)))
    const net = sum([36, 37]).minus(sum([22, 38, '39a']))
    set('40a', net.gt(0) ? net : Big(0))
    set(40, number('40a').minus(number('40b')))
    set(41, net.lt(0) ? net.times(-1) : Big(0))
    set(43, number(41).minus(number(42)))
  }
  return computed
}

export function detectReportMismatches(formKey, lines, method) {
  const computed = recalculateReportLines(formKey, lines.map(row => ({ ...row })), method)
  return lines.filter(row => {
    const expected = computed.get(String(row.code))
    if (!expected) return false
    const actual = parseReportNumber(row.value)
    return !actual || !actual.eq(expected)
  }).map(row => ({ ...row, expected: computed.get(String(row.code)).toFixed() }))
}
