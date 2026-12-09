// Spec P16: one month of made-up books of a small trading company, for a look before entering real data.
// Every figure on the sample page is computed from these openings and entries, so the sample always balances.
export const SAMPLE = {
  name: 'Công ty mẫu An Phát (dữ liệu giả)',
  month: '01/2026',
  accounts: {
    1111: 'Tiền mặt VND', 1121: 'Tiền gửi ngân hàng VND', 131: 'Phải thu của khách hàng', 1331: 'Thuế GTGT được khấu trừ',
    156: 'Hàng hóa', 211: 'Tài sản cố định hữu hình', 2141: 'Hao mòn TSCĐ hữu hình', 331: 'Phải trả cho người bán',
    33311: 'Thuế GTGT đầu ra phải nộp', 334: 'Phải trả người lao động', 4111: 'Vốn góp của chủ sở hữu',
    5111: 'Doanh thu bán hàng hóa', 632: 'Giá vốn hàng bán', 6421: 'Chi phí bán hàng', 6422: 'Chi phí quản lý doanh nghiệp'
  },
  opening: { 1111: 50000000, 1121: 200000000, 156: 80000000, 211: 120000000, 2141: -30000000, 331: -40000000, 4111: -380000000 },
  vouchers: [
    { no: 'PN26-1', day: '02/01/2026', text: 'Nhập hàng của Công ty Bình Minh', lines: [[156, 331, 60000000], [1331, 331, 6000000]] },
    { no: 'BH26-1', day: '05/01/2026', text: 'Bán hàng cho Cửa hàng Minh Châu', lines: [[131, 5111, 120000000], [131, 33311, 12000000], [632, 156, 85000000]] },
    { no: 'PC26-1', day: '10/01/2026', text: 'Trả nợ Công ty Bình Minh', lines: [[331, 1121, 40000000]] },
    { no: 'PT26-1', day: '15/01/2026', text: 'Cửa hàng Minh Châu thanh toán', lines: [[1121, 131, 50000000]] },
    { no: 'PC26-2', day: '20/01/2026', text: 'Chi văn phòng phẩm và điện nước', lines: [[6422, 1111, 5000000], [1331, 1111, 500000]] },
    { no: 'KT26-1', day: '25/01/2026', text: 'Tính lương tháng 01', lines: [[6421, 334, 20000000]] },
    { no: 'PC26-3', day: '25/01/2026', text: 'Trả lương tháng 01', lines: [[334, 1111, 20000000]] },
    { no: 'KH26-1', day: '31/01/2026', text: 'Khấu hao tài sản cố định tháng 01', lines: [[6422, 2141, 2000000]] }
  ]
}

/** Trial balance: opening, movements and closing per account, each split into debit and credit. */
export function trialBalance(sample = SAMPLE) {
  const rows = {}
  const row = code => (rows[code] = rows[code] || { account: String(code), name: sample.accounts[code] || '', open: 0, debit: 0, credit: 0 })
  for (const [code, value] of Object.entries(sample.opening)) row(code).open = value
  for (const v of sample.vouchers) for (const [d, c, amount] of v.lines) { row(d).debit += amount; row(c).credit += amount }
  return Object.values(rows).sort((a, b) => a.account.localeCompare(b.account)).map(r => {
    const close = r.open + r.debit - r.credit
    return { ...r, openDebit: Math.max(r.open, 0), openCredit: Math.max(-r.open, 0), closeDebit: Math.max(close, 0), closeCredit: Math.max(-close, 0) }
  })
}

/** Income statement of the month from revenue and expense accounts. */
export function income(sample = SAMPLE) {
  const tb = trialBalance(sample)
  const sum = (prefix, side) => tb.filter(r => r.account.startsWith(prefix)).reduce((s, r) => s + r[side], 0)
  const revenue = sum('511', 'credit'); const cost = sum('632', 'debit'); const selling = sum('6421', 'debit'); const admin = sum('6422', 'debit')
  return [
    { label: 'Doanh thu bán hàng', value: revenue },
    { label: 'Giá vốn hàng bán', value: cost },
    { label: 'Lợi nhuận gộp', value: revenue - cost, total: true },
    { label: 'Chi phí bán hàng', value: selling },
    { label: 'Chi phí quản lý doanh nghiệp', value: admin },
    { label: 'Lợi nhuận trước thuế', value: revenue - cost - selling - admin, total: true }
  ]
}
