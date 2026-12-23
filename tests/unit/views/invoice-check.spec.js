import { invoiceCheck } from '@/views/portal/voucher-assist'
import { cases } from './invoice-check-cases'

test.each(cases)('CT03 %s', (_, kindKey, entries, invoiceIn, expected, extra = {}) => {
  const found = invoiceCheck({ currency: 'VND', ...extra, kindKey, entries, invoiceIn })
  expect(found.map(({ severity, code, tab, row, field, expected, actual, message }) =>
    ({ severity, code, tab, row, field, expected, actual, message }))).toEqual(expected)
})

test('a finding carries the line id, currency and difference like the server one', () => {
  const [finding] = invoiceCheck({
    kindKey: 'phieuchitienmat',
    entries: [{ lineId: 'e1', debit: '156', credit: '1111', amount: '90' }],
    invoiceIn: [{ lineId: 'i1', tienHang: '100', tienThue: '0', tongTien: '100' }]
  })
  expect(finding).toMatchObject({ entryId: 'e1', currency: 'VND', delta: '-10' })
})
