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
  if (family === 'dnn') Object.assign(figures, { '21': net('515'), '22': cost('635'), '24': cost('641').plus(cost('642')), '30':operating, '50':profit,'51': cost('821'), '60': profit.minus(cost('821')) })
  else Object.assign(figures, { '22': net('515'), '23': cost('635'), '25': cost('641'), '26': cost('642') })
  return Object.fromEntries(Object.entries(figures).map(([code,value]) => [code,value.toFixed()]))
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
      result[indicator] = matches.reduce((sum,r) => sum.plus(r.closing),Big(0)).times(sign).toFixed()
    }
  }
  if (form === 'dnn-b01a') {
    amount('151',['211']); amount('152',['214']); amount('181',['133']); amount('411',['411'],-1)
  } else if (form === 'dnn-b01b') {
    amount('221',['211']); amount('222',['214']); amount('151',['133']); amount('511',['411'],-1)
  } else if (form === 'dn-b01') {
    amount('111',['111','112','113']); amount('151',['133']); amount('222',['211']); amount('223',['2141'])
  }
  return result
}

export function directCashFlow(rows) {
  const values = {}
  // Only counterparties with an identifiable purpose are mapped automatically.
  // Other cash movements remain visible in the source table for allocation.
  function add(code, amount) { values[code] = (values[code] || Big(0)).plus(amount) }
  for (const row of rows) {
    if (['131','511'].includes(row.opposite)) add('01',row.debit)
    if (row.opposite === '331') add('02',Big(row.credit).times(-1))
    if (row.opposite === '334') add('03',Big(row.credit).times(-1))
    if (row.opposite === '411') add('31',row.debit)
  }
  return Object.fromEntries(Object.entries(values).map(([code,amount]) => [code,amount.toFixed()]))
}
