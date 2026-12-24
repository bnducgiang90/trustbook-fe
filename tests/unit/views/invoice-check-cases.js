// CT03 cases, the same vouchers and expectations as the server test Ba1712Ct03DatabaseTests (made-up data):
// the 18 rows of the approved table and the test list of the proposal, section 11.
// Payloads are written the way they are sent: plain numbers.

export const entry = (debit, credit, amount, extra = {}) => ({ debit, credit, amount: String(amount), ...extra })
export const invoice = (goods, tax, extra = {}) => ({
  soHoaDon: '1', tienHang: String(goods), tienThue: String(tax), tongTien: String(Number(goods) + Number(tax)), ...extra
})
const usd = (goods, tax, total) => ({ soHoaDon: '1', tienHang: goods, tienThue: tax, tongTien: total })

const PN = 'phieunhapvattucongcu'
const PC = 'phieuchitienmat'
const NH = 'chungtunganhang'
const TT = 'tangtaisan'
const GS = 'chungtughiso'

const bill = invoice(1000000, 100000)
const error = (code, tab, row, field, expected, actual, message) => ({ severity: 'error', code, tab, row, field, expected, actual, message })
const warning = (code, tab, row, field, expected, actual, message) => ({ severity: 'warning', code, tab, row, field, expected, actual, message })
const TAX = 'invoice_tax_mismatch'
const GOODS = 'invoice_goods_mismatch'
const MISSING = 'invoice_goods_missing'
const noTaxLine = figure => 'Hóa đơn có thuế ' + figure + ' nhưng chưa có dòng Nợ 133. Thêm dòng thuế hoặc đánh dấu Không khấu trừ.'
const noGoodsLine = figure => 'Tiền hàng trên hóa đơn là ' + figure + ', hạch toán chưa có dòng tiền hàng.'
// Posting adds non-deductible tax to the cost by itself: booking it as well must not be advised as "its own line".
const blockedBill = invoice(1000000, 100000, { khongKhauTru: true })
const blockedTwice = 'Thuế không khấu trừ 100.000 được tự cộng khi ghi sổ. Hạch toán chỉ nhập tiền hàng 1.000.000, bỏ phần thuế.'
// The goods amount of an import invoice or declaration may already include the import duty (Có 3333).
const imported = duty => [entry('156', '331', 1000000), entry('156', duty, 200000), entry('1331', '33312', 120000)]
const short = figure => 'Tiền hàng trên hóa đơn là ' + figure + ', hạch toán mới có 1.000.000.'

export const cases = [
  ['1: no tax line', PN, [entry('156', '331', 1000000)], [bill],
    [error(TAX, 'invoiceIn', 1, 'tienThue', '100000', '0', noTaxLine('100.000'))]],
  ['2: tax one dong off', PN, [entry('156', '331', 1000000), entry('1331', '331', 99999)], [bill],
    [error(TAX, 'entries', 2, 'amount', '100000', '99999', 'Thuế trên hóa đơn là 100.000, hạch toán Nợ 133 là 99.999, lệch 1.')]],
  ['3: goods short', PC, [entry('156', '1111', 999999), entry('1331', '1111', 100000)], [bill],
    [error(GOODS, 'entries', 1, 'amount', '1000000', '999999', 'Tiền hàng trên hóa đơn là 1.000.000, hạch toán mới có 999.999.')]],
  ['4: one goods line too large', NH, [entry('156', '1121', 10000000), entry('1331', '1121', 100000)], [bill],
    [error(GOODS, 'entries', 1, 'amount', '1000000', '10000000',
      'Tiền hàng trên hóa đơn là 1.000.000, hạch toán là 10.000.000. Nếu có khoản không có hóa đơn, tách thành dòng riêng.')]],
  ['5: several cost lines above the invoice', PN, [entry('156', '331', 1000000), entry('1331', '331', 100000), entry('156', '1111', 50000)], [bill],
    [warning(GOODS, 'entries', 1, 'amount', '1000000', '1050000', 'Tiền hàng trên hóa đơn là 1.000.000, hạch toán là 1.050.000.')]],
  ['6: bought and partly paid', PN, [entry('156', '331', 1000000), entry('1331', '331', 100000), entry('331', '1111', 300000)], [bill], []],
  ['7: paying an old debt, no invoice', PC, [entry('331', '1111', 300000)], [], []],
  ['8: a payment of a debt that carries its invoice', NH, [entry('331', '1121', 1100000)], [bill],
    [warning(TAX, 'invoiceIn', 1, 'tienThue', '100000', '0', noTaxLine('100.000')),
      warning(GOODS, 'invoiceIn', 1, 'tienHang', '1000000', '0', noGoodsLine('1.000.000'))]],
  ['9: two invoices compared by their totals', PN, [entry('156', '331', 3000000), entry('1331', '331', 300000)], [bill, invoice(2000000, 200000)], []],
  ['10: tax that cannot be deducted', PC, [entry('6422', '1111', 1000000, { thueKhongKhauTru: '100000' })],
    [invoice(1000000, 100000, { khongKhauTru: true })], []],
  ['11: import duty and import VAT', PN,
    [entry('156', '331', 1000000), entry('156', '3333', 200000), entry('1331', '33312', 120000), entry('1331', '331', 100000)], [bill], []],
  ['12: journal voucher with the wrong tax', GS, [entry('1331', '331', 10000)], [bill],
    [error(TAX, 'entries', 1, 'amount', '100000', '10000', 'Thuế trên hóa đơn là 100.000, hạch toán Nợ 133 là 10.000, lệch 90.000.'),
      warning(GOODS, 'invoiceIn', 1, 'tienHang', '1000000', '0', noGoodsLine('1.000.000'))]],
  ['13: journal voucher, goods came before the invoice', GS, [entry('1331', '331', 100000)], [bill],
    [warning(GOODS, 'invoiceIn', 1, 'tienHang', '1000000', '0', noGoodsLine('1.000.000'))]],
  ['14: negative adjustment invoice', PC, [entry('6422', '1111', 1000)], [invoice(-200000, -20000)],
    [warning(TAX, 'invoiceIn', 1, 'tienThue', '-20000', '0', noTaxLine('-20.000'))]],
  ['15: asset increase short of the invoice', TT, [entry('211', '331', 40000000), entry('1331', '331', 5000000)], [invoice(50000000, 5000000)],
    [error(GOODS, 'entries', 1, 'amount', '50000000', '40000000', 'Tiền hàng trên hóa đơn là 50.000.000, hạch toán mới có 40.000.000.')]],
  ['18: sales invoices are not checked', 'banhangthutiensau', [entry('131', '511', 100)], [bill], []],
  ['a purchase of the Mua hàng screen is not judged', 'purchase.receipt', [entry('156', '331', 100)], [bill], []],
  ['discount, payment discount, internal transfer and month-end offset', PC,
    [entry('6422', '1111', 900000), entry('1331', '1111', 90000), entry('331', '515', 9000), entry('211', '241', 5000000), entry('3331', '1331', 40000)],
    [invoice(1000000, 90000, { giamTru: '100000', tongTien: '990000' })], []],
  ['foreign currency to the cent, matching', PN, [entry('156', '331', '99.99'), entry('1331', '331', '10.00')], [usd('99.99', '10.00', '109.99')], [],
    { currency: 'USD' }],
  ['foreign currency to the cent, one cent short', PN, [entry('156', '331', '99.98'), entry('1331', '331', '10.00')], [usd('99.99', '10.00', '109.99')],
    [error(GOODS, 'entries', 1, 'amount', '99.99', '99.98', 'Tiền hàng trên hóa đơn là 99,99, hạch toán mới có 99,98.')], { currency: 'USD' }],
  ['allocated goods, tax booked nowhere', PN, [entry('156', '331', 1000000, { lineId: 'a' })],
    [invoice(1000000, 100000, { allocations: [{ role: 'goods', entryId: 'a', amount: '1000000' }] })],
    [error(TAX, 'invoiceIn', 1, 'tienThue', '100000', '0', noTaxLine('100.000'))]],
  ['one invoice allocated, a second one with nothing', PN, [entry('156', '331', 1000000), entry('1331', '331', 100000)],
    [bill, invoice(5000000, 500000)],
    [error(TAX, 'entries', 2, 'amount', '600000', '100000', 'Thuế trên hóa đơn là 600.000, hạch toán Nợ 133 là 100.000, lệch 500.000.'),
      error(GOODS, 'entries', 1, 'amount', '6000000', '1000000', 'Tiền hàng trên hóa đơn là 6.000.000, hạch toán mới có 1.000.000.')]],
  ['khongKhauTru false', PN, [entry('156', '331', 1000000), entry('1331', '331', 100000)], [invoice(1000000, 100000, { khongKhauTru: false })], []],
  ['khongKhauTru true but 133 booked', PN, [entry('156', '331', 1000000), entry('1331', '331', 100000)],
    [invoice(1000000, 100000, { khongKhauTru: true })],
    [error(TAX, 'entries', 2, 'amount', '0', '100000', 'Thuế trên hóa đơn là 0, hạch toán Nợ 133 là 100.000, lệch 100.000.')]],
  ['goods amount left blank', PN, [entry('156', '331', 1000000), entry('1331', '331', 100000)], [invoice(1000000, 100000, { tienHang: '' })],
    [error(MISSING, 'invoiceIn', 1, 'tienHang', null, null, 'Nhập tiền hàng trên hóa đơn')]],
  ['only the total typed', PN, [entry('156', '331', 1000000), entry('1331', '331', 100000)], [{ soHoaDon: '3', tongTien: '1100000' }],
    [error(MISSING, 'invoiceIn', 1, 'tienHang', null, null, 'Nhập tiền hàng trên hóa đơn'),
      error(TAX, 'entries', 2, 'amount', '0', '100000', 'Thuế trên hóa đơn là 0, hạch toán Nợ 133 là 100.000, lệch 100.000.')]],
  ['an explicit zero goods amount is a value', PC, [entry('1331', '1111', 100000)], [invoice(0, 100000)], []],
  ['a line without any money is not checked', PC, [entry('6422', '1111', 5)], [{ soHoaDon: '4' }], []],
  // A number the server cannot read is refused there as invalid_number; the screen reports the cell itself.
  ['non-deductible tax booked in one line', PC, [entry('6422', '1111', 1100000, { thueKhongKhauTru: '100000' })], [blockedBill],
    [error(GOODS, 'entries', 1, 'amount', '1000000', '1100000', blockedTwice)]],
  ['non-deductible tax booked in its own line', PC,
    [entry('6422', '1111', 1000000, { thueKhongKhauTru: '100000' }), entry('6422', '1111', 100000)], [blockedBill],
    [warning(GOODS, 'entries', 1, 'amount', '1000000', '1100000', blockedTwice)]],
  ['non-deductible tax, any other excess keeps the usual sentence', PC, [entry('6422', '1111', 1150000)], [blockedBill],
    [error(GOODS, 'entries', 1, 'amount', '1000000', '1150000',
      'Tiền hàng trên hóa đơn là 1.000.000, hạch toán là 1.150.000. Nếu có khoản không có hóa đơn, tách thành dòng riêng.')]],
  ['import goods amount including the duty', PN, imported('3333'), [invoice(1200000, 120000)], []],
  ['import goods amount without the duty', PN, imported('3333'), [invoice(1000000, 120000)], []],
  ['import goods amount matching neither', PN, imported('3333'), [invoice(1100000, 120000)],
    [error(GOODS, 'entries', 1, 'amount', '1100000', '1000000', short('1.100.000'))]],
  ['another tax credited is not import duty', PN, imported('3332'), [invoice(1200000, 120000)],
    [error(GOODS, 'entries', 1, 'amount', '1200000', '1000000', short('1.200.000'))]],
  ['unreadable tax', PC, [entry('6422', '1111', 100)], [invoice(100, 10, { tienThue: 'abc' })], []],
  ['unreadable reduction', PC, [entry('6422', '1111', 100)], [invoice(100, 10, { giamTru: '1.100.000' })], []],
  ['unreadable entry amount', PC, [entry('6422', '1111', '1.100.000')], [invoice(100, 10)], []],
  ['typed text the save could not read', PC, [entry('6422', '1111', 100)], [invoice(100, 10, { tienThue: '', inputValues: { tienThue: '12,,3' }})], []]
]
