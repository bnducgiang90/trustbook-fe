import { serializeTaxRate, syncTaxEntry, taxDiff, expandAmount, taxRate, derive, columnTotals, stockGap } from '@/views/portal/voucher-assist'

describe('gõ tắt số tiền', () => {
  test.each([
    ['500k', '500.000'], ['2tr', '2.000.000'], ['1,5tr', '1.500.000'], ['1.5tr', '1.500.000'], ['3 tỷ', '3.000.000.000'],
    ['2 triệu', '2.000.000'], ['=1.200*3', '3.600'], ['= (100 + 20) / 2', '60'], ['=10/3', '3'], ['=1.000-250', '750']
  ])('%s thành %s', (input, out) => expect(expandAmount(input, 0)).toBe(out))
  test('ngoại tệ giữ hai số lẻ', () => {
    expect(expandAmount('=10/3', 2)).toBe('3,33')
    expect(expandAmount('1,25k', 2)).toBe('1.250')
  })
  test('nhập thường hoặc sai cú pháp giữ nguyên để kiểm tra như cũ', () => {
    for (const s of ['1.234', '12,,3', 'abc', '5x', '=1/0', '=2*', '=alert(1)', '']) expect(expandAmount(s, 0)).toBe(s)
  })
})

describe('tự tính cột', () => {
  test('thành tiền và thanh toán của dòng vật tư', () => {
    const auto = new Map()
    const row = { key: 'a', soLuong: '3', donGiaBan: '150.000', chietKhau: '50.000' }
    expect(derive('stockIn', row, 0, auto)).toEqual([['thanhTien', '450.000'], ['thanhToan', '400.000']])
  })
  test('ô người dùng tự gõ không bị ghi đè, ô do máy điền thì được cập nhật', () => {
    const auto = new Map()
    const row = { key: 'b', soLuong: '2', donGiaBan: '10.000' }
    for (const [k, v] of derive('stockIn', row, 0, auto)) row[k] = v
    expect(row.thanhTien).toBe('20.000')
    row.soLuong = '5'
    for (const [k, v] of derive('stockIn', row, 0, auto)) row[k] = v
    expect(row.thanhTien).toBe('50.000')
    row.thanhTien = '49.000'
    row.soLuong = '6'
    for (const [k, v] of derive('stockIn', row, 0, auto)) row[k] = v
    expect(row.thanhTien).toBe('49.000')
    expect(row.thanhToan).toBe('49.000')
  })
  test('tiền thuế và tổng tiền của dòng hóa đơn', () => {
    const auto = new Map()
    expect(derive('invoiceIn', { key: 'c', tienHang: '1.000.000', thueSuat: '10%' }, 0, auto))
      .toEqual([['tienThue', '100.000'], ['tongTien', '1.100.000']])
    expect(derive('invoiceOut', { key: 'd', tienHang: '1.000.000', thueSuat: 'KCT' }, 0, new Map()))
      .toEqual([['tienThue', '0'], ['tongTien', '1.000.000']])
    expect(derive('invoiceIn', { key: 'e', tienHang: '1.000.000', thueSuat: 'mười' }, 0, new Map())).toEqual([])
  })
  test('thuế suất', () => {
    expect(taxRate('8 %').toString()).toBe('8')
    expect(taxRate('0,5').toString()).toBe('0.5')
    expect(taxRate('').toString()).toBe('0')
  })
})

test('dòng cộng chỉ tính cột tiền và báo khi có ô sai', () => {
  const fields = [['tenVatTu', 'Tên'], ['thanhTien', 'Thành tiền', 'money'], ['soLuong', 'SL', 'quantity']]
  const lines = [{ key: 1, thanhTien: '1.000' }, { key: 2, thanhTien: '2.500' }, { key: 3 }]
  expect(columnTotals(lines, fields, 0)).toEqual({ thanhTien: '3.500' })
  expect(columnTotals([...lines, { key: 4, thanhTien: '1,,2' }], fields, 0)).toEqual({ thanhTien: null })
})

test('phiếu kho không hóa đơn mua vào: tổng hạch toán bằng tiền vật tư', () => {
  const data = {
    entries: [{ key: 1, debit: '156', credit: '111', amount: '1.000.000' }],
    stockIn: [{ key: 3, thanhToan: '1.000.000' }],
    invoiceIn: [{ key: 4 }]
  }
  expect(stockGap(data, 0)).toBe('')
  data.entries[0].amount = '980.000'
  expect(stockGap(data, 0)).toBe('-20.000')
  expect(stockGap({ ...data, stockIn: [{ key: 3, thanhTien: '900.000' }] }, 0)).toBe('80.000')
  expect(stockGap({ ...data, stockIn: [{ key: 3, thanhTien: '1,,2' }] }, 0)).toBeNull()
  expect(stockGap({ ...data, stockIn: [] }, 0)).toBeNull()
  expect(stockGap({ ...data, entries: [] }, 0)).toBeNull()
})

test('có tiền trên hóa đơn mua vào thì không so với vật tư nữa', () => {
  const data = { entries: [{ key: 1, amount: '980.000' }], stockIn: [{ key: 3, thanhToan: '1.000.000' }] }
  for (const money of [{ tienHang: '1.000.000' }, { tienThue: '100.000' }, { tongTien: '1.100.000' }, { tienThue: '0' }]) {
    expect(stockGap({ ...data, invoiceIn: [{ key: 4, ...money }] }, 0)).toBeNull()
  }
  // A line without any money is not an invoice to compare with yet.
  expect(stockGap({ ...data, invoiceIn: [{ key: 4, soHoaDon: '1', tienHang: '' }] }, 0)).toBe('-20.000')
})

test('thuế làm tròn, sửa tay, dịch vụ và chuẩn hóa', () => {
  expect(['10%', '8 %', '0,5', '0', 'KCT', 'KKKNT', ''].map(serializeTaxRate)).toEqual(['10', '8', '0.5', '0', '', '', ''])
  expect(() => serializeTaxRate('KXX')).toThrow()
  for (const [tienHang, thueSuat, tienThue, tongTien] of [['925.926', '8%', '74.074', '1.000.000'], ['105', '10%', '11', '116']]) {
    const row = { tienHang, thueSuat }
    expect(Object.fromEntries(derive('invoiceIn', row, 0, new Map()))).toEqual({ tienThue, tongTien })
  }
  const row = { tienHang: '105', tienThue: '10' }
  expect(taxDiff(row, 0)).toBe('')
  expect(taxDiff({ ...row, thueSuat: '10%' }, 0)).toBe('-1')
  expect(Object.fromEntries(derive('invoiceOut', { ...row, thueSuat: 'bad' }, 0, new Map()))).toEqual({ tongTien: '115' })
})
test('thuế đầu vào, đầu ra 0/1/nhiều dòng', () => {
  for (const [tab, side, code] of [['invoiceIn', 'debit', '1331'], ['invoiceOut', 'credit', '33311']]) {
    const run = (...values) => syncTaxEntry({ [tab]: [{ tienThue: '5' }, { tienThue: '7' }], entries: values.map(amount => ({ [side]: code, amount })) }, tab, 0, new Map())
    expect(run()[0]).toMatchObject({ type: 'add', code, value: '12' })
    expect(run('')[0].type).toBe('auto')
    expect(run('3')[0].type).toBe('update')
    expect(run('3', '4')[0].type).toBe('warn')
    expect(run('3', '9')).toEqual([])
  }
})

test('stockOut separates cost, sales and discounted payment', () => {
  const row = { soLuong: '3', donGiaVon: '2,5', chietKhau: '1' }
  const calc = values => Object.fromEntries(derive('stockOut', { ...row, ...values }, 0, new Map()))
  expect(calc({})).toEqual({ thanhTien: '8', thanhToan: '7' })
  expect(calc({ donGiaBan: '10' })).toEqual({ thanhTien: '8', thanhTienBan: '30', thanhToan: '29' })
  expect(calc({ donGiaBan: '10', thanhTienBan: '20' }).thanhToan).toBe('19')
  expect(calc({ donGiaVon: '', donGiaBan: '0' })).toEqual({ thanhTienBan: '0', thanhToan: '-1' })
})
