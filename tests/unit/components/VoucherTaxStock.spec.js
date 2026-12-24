import { shallowMount } from '@vue/test-utils'
import Drafts from '@/views/portal/Drafts'
import { vouchers, displayValue, views } from '@/views/portal/catalog'
import { KINDS } from '@/views/portal/voucher-fields'
import { allocateTax } from '@/views/portal/voucher-assist'
import { voucherContext } from '@/views/portal/voucher-session'
import request from '@/utils/request'
import { saveWork } from '@/views/portal/work'
import { voucherStore } from '../voucher-store'

jest.mock('@/utils/request', () => ({ get: jest.fn(), post: jest.fn() }))
jest.mock('@/views/portal/work', () => ({ dateToday: () => '2026-03-05', readWork: async() => [], saveWork: jest.fn(), removeWork: jest.fn() }))
jest.mock('@/views/portal/voucher-session', () => ({ voucherContext: jest.fn(), registerWorkGuard: jest.fn(), releaseWorkGuard: jest.fn() }))

const flush = () => new Promise(resolve => setTimeout(resolve, 0))
const goods = [{ code: '29', name: 'Hàng thuế suất 0%', rate: '0' }, { code: '32.8', name: 'Thuế suất 8%', rate: '8' }, { code: '26', name: 'Không chịu thuế', rate: null }]
const inventory = [{ code: 'VT1', warehouse: 'K', on_hand: '12.00000000', opening_qty: '10' }, { code: 'VT2', warehouse: 'K', on_hand: '3', opening_qty: null }]
let id = 0
let wrapper

beforeEach(() => {
  jest.clearAllMocks()
  global.crypto = { randomUUID: () => 'tax-' + ++id }
  voucherContext.mockReturnValue({ owner: 'u', mst: 'm', year: '2026' })
  request.get.mockImplementation(async path => {
    if (path === '/portal/voucher_kinds') return { rows: KINDS }
    if (path === '/portal/taxable_goods') return { rows: goods, total: goods.length }
    if (path === '/portal/inventory') return { rows: inventory, total: inventory.length }
    if (path === '/dm/accounts') return { items: [] }
    if (path === '/portal/payment_methods') return { rows: [] }
    return []
  })
  saveWork.mockImplementation(async(_, item) => ({ ...item, version: 1 }))
})
afterEach(() => wrapper.destroy())

async function drafts(path) {
  wrapper = shallowMount(Drafts, {
    store: voucherStore(), sync: false, attachTo: document.body, stubs: ['router-link', 'el-dialog'],
    mocks: { $route: { query: {}, path }, $message: { success: jest.fn() }, $router: { push: jest.fn(), replace: jest.fn() }}
  })
  await flush()
  return wrapper.vm
}
function put(vm, row, values) {
  for (const [key, value] of Object.entries(values)) vm.$set(row, key, value)
  return row
}
const ledger = vm => vm.data.entries.filter(vm.populated).map(r => [r.debit, r.amount, r.thueKhongKhauTru || ''])

// Purchase of goods worth 1.000.000 with 10% VAT through stock (AC-11).
async function purchase() {
  const vm = await drafts(vouchers[2][1])
  put(vm, vm.data.entries[0], { debit: '1561', credit: '331', amount: '1.000.000' })
  put(vm, vm.data.stockIn[0], { maKhoNhap: 'K', maVatTu: 'VT1', soLuong: '10', thanhTien: '1.000.000' })
  put(vm, vm.data.invoiceIn[0], { tienHang: '1.000.000', thueSuat: '10%', tienThue: '100.000', soHoaDon: '1' })
  vm.switchTab('invoiceIn')
  vm.refreshAmounts()
  vm.applyTax(vm.taxActions.find(a => a.type === 'add'))
  await vm.$nextTick()
  return vm
}
const mark = (vm, value) => {
  vm.$set(vm.data.invoiceIn[0], 'khongKhauTru', value)
  vm.deriveRow(vm.data.invoiceIn[0])
}

test('không khấu trừ: không còn dòng 1331, thuế cộng vào hàng; đánh dấu lại cho cùng kết quả', async() => {
  const vm = await purchase()
  const deductible = ledger(vm)
  expect(deductible).toEqual([['1561', '1.000.000', ''], ['1331', '100.000', '']])
  mark(vm, true)
  const marked = () => [ledger(vm), vm.data.stockIn[0].thueKhongKhauTru, vm.data.stockIn[0].dongHachToan, vm.invoiceHints]
  const first = marked()
  expect(first).toEqual([[['1561', '1.000.000', '']], '100000', '1', []])
  await vm.$nextTick()
  expect(wrapper.find('.deduction').text()).toContain('Thuế không khấu trừ 100.000')
  mark(vm, false)
  expect(ledger(vm)).toEqual(deductible)
  expect(vm.data.stockIn[0].thueKhongKhauTru).toBe('')
  mark(vm, true)
  mark(vm, true)
  expect(marked()).toEqual(first)
})

test('phân bổ 3 dòng lẻ ngoại tệ đúng bằng tiền thuế, phần lẻ vào dòng lớn nhất', () => {
  const data = {
    entries: [{ debit: '1561' }],
    stockIn: [{ thanhTien: '33,33' }, { thanhTien: '33,34' }, { thanhTien: '33,33' }],
    invoiceIn: [{ khongKhauTru: true, tienThue: '10,00' }]
  }
  const shares = allocateTax(data, 2).map(([, value]) => value)
  expect(shares).toEqual(['3.33', '3.34', '3.33'])
  data.invoiceIn[0].tienThue = '0,05'
  const small = allocateTax(data, 2).map(([, value]) => value)
  expect(small).toHaveLength(3)
  expect(small.reduce((sum, value) => sum + Math.round(Number(value) * 100), 0)).toBe(5)
})

test('không qua kho thì người nhập chọn dòng Nợ chi phí', async() => {
  const vm = await drafts(vouchers[5][1])
  put(vm, vm.data.entries[0], { debit: '642', credit: '331', amount: '100' })
  vm.data.entries.push({ key: 'second', debit: '627', credit: '331', amount: '50' })
  put(vm, vm.data.invoiceIn[0], { tienThue: '15', khongKhauTru: true })
  vm.refreshAmounts()
  expect(vm.deduction.chosen).toBe('')
  const missing = () => vm.validateForSubmit().then(list => list.some(i => i.fieldKey === 'khongKhauTru'))
  expect(await missing()).toBe(true)
  vm.chooseDeduction('second')
  expect(vm.data.entries.map(r => r.thueKhongKhauTru || '')).toEqual(['', '15'])
  expect(await missing()).toBe(false)
  await vm.save()
  expect(saveWork.mock.calls[0][1].details.entries[1].thueKhongKhauTru).toBe('15')
})

test('cột Tồn theo ngày chứng từ, báo vật tư chưa khai và xuất quá tồn', async() => {
  const vm = await drafts(vouchers[3][1])
  put(vm, vm.data.stockOut[0], { maKhoXuat: 'K', maVatTu: 'VT1', soLuong: '8' })
  vm.switchTab('stockOut')
  await vm.$nextTick()
  await flush()
  expect(request.get).toHaveBeenCalledWith('/portal/inventory', expect.objectContaining({ params: { from: '2026-03-05', to: '2026-03-05', page: 1, size: 500 }}))
  expect(vm.stockFor(vm.data.stockOut[0])).toEqual({ text: '12', undeclared: false, short: '' })
  vm.data.stockOut.push({ key: 'x', maKhoXuat: 'K', maVatTu: 'VT1', soLuong: '5' })
  await vm.$nextTick()
  expect(vm.stockFor(vm.data.stockOut[0]).short).toBe('1')
  expect(vm.stockFor({ maKhoXuat: 'K', maVatTu: 'VT2' })).toMatchObject({ text: '3', undeclared: true })
  expect(wrapper.find('thead').text()).toContain('Tồn')
  expect(wrapper.find('.stock-cell').text()).toContain('12')
  vm.draft.date = '06/03/2026'
  await vm.$nextTick()
  await flush()
  expect(vm.stock.date).toBe('2026-03-06')
})

test('chọn hàng chịu thuế từ danh mục thì tự điền thuế suất và tiền thuế', async() => {
  const vm = await drafts(vouchers[3][1])
  vm.switchTab('invoiceOut')
  await flush()
  const row = vm.data.invoiceOut[0]
  put(vm, row, { tienHang: '200' })
  vm.formatCell(put(vm, row, { hangHoaChiuThue: '32.8' }), ['hangHoaChiuThue', 'Hàng hóa chịu thuế', 'taxableGoods'])
  expect([row.thueSuat, row.tienThue]).toEqual(['8%', '16'])
  expect(vm.goodsName(row)).toBe('Thuế suất 8%')
  expect(vm.goodsRate(goods[2])).toBe('KCT')
})

test('màn Hóa đơn có cột Khấu trừ', () => {
  expect(views.invoices.columns).toContain('deductible')
  expect(['true', 'false', null].map(value => displayValue('deductible', value))).toEqual(['Có', 'Không', '-'])
})
