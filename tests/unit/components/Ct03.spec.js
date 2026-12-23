import { shallowMount } from '@vue/test-utils'
import Drafts from '@/views/portal/Drafts'
import VoucherReviews from '@/views/portal/VoucherReviews'
import { vouchers } from '@/views/portal/catalog'
import { voucherContext } from '@/views/portal/voucher-session'
import request from '@/utils/request'
import { saveWork } from '@/views/portal/work'
import { voucherStore } from '../voucher-store'

jest.mock('@/utils/request', () => ({ get: jest.fn(), post: jest.fn() }))
jest.mock('@/views/portal/work', () => ({ dateToday: () => '2026-01-01', readWork: async() => [], saveWork: jest.fn() }))
jest.mock('@/views/portal/voucher-session', () => ({ voucherContext: jest.fn(), registerWorkGuard: jest.fn(), releaseWorkGuard: jest.fn() }))

const NO_TAX_LINE = 'Hóa đơn có thuế 100.000 nhưng chưa có dòng Nợ 133. Thêm dòng thuế hoặc đánh dấu Không khấu trừ.'
const SHORT = 'Tiền hàng trên hóa đơn là 1.000.000, hạch toán mới có 100.'
const flush = () => new Promise(resolve => setTimeout(resolve, 0))
let id = 0
let wrapper
let vm

beforeEach(() => {
  jest.clearAllMocks()
  global.crypto = { randomUUID: () => 'id-' + (++id) }
  voucherContext.mockReturnValue({ owner: 'u', mst: 'm', year: '2026' })
  request.post.mockResolvedValue({})
  saveWork.mockImplementation(async(_, item) => ({ ...JSON.parse(JSON.stringify(item)), version: item.version + 1 }))
})
afterEach(() => wrapper.destroy())

async function editor() {
  request.get.mockImplementation(async path => {
    if (path === '/dm/accounts') return { items: ['1111', '1331', '6422'].map(sohieutk => ({ sohieutk, trang_thai: 1 })) }
    if (path === '/portal/settings/vouchers') return { numbering: 'on_approve' }
    return []
  })
  const path = vouchers.find(v => v[1].endsWith('/phieuchitienmat'))[1]
  wrapper = shallowMount(Drafts, { store: voucherStore(), stubs: ['router-link', 'el-dialog'],
    mocks: { $route: { query: {}, path }, $message: { success: jest.fn() }, $router: { push: jest.fn() }}})
  vm = wrapper.vm
  await flush()
  vm.$set(vm.data.header, 'tenNguoiGiaoDich', 'Khách lẻ')
}

function fill(entries, invoice = {}) {
  vm.$set(vm.data, 'entries', entries.map((entry, i) => ({ key: 'e' + i, lineId: 'e' + i, ...entry })))
  vm.$set(vm.data, 'invoiceIn', [{ key: 'i0', lineId: 'i0', soHoaDon: '1', ngayHoaDon: '01/01/2026', maSoThue: '0123456789',
    tienHang: '1.000.000', tienThue: '100.000', tongTien: '1.100.000', ...invoice }])
}
const line = (debit, amount) => ({ debit, credit: '1111', amount })
const hints = () => wrapper.findAll('[data-testid="invoice-hint"]').wrappers.map(h => h.text())
const stockHint = () => wrapper.find('[data-testid="stock-gap"]')
const found = errors => errors.map(e => [e.tab, e.rowIndex, e.fieldKey, e.message])

test('the draft shows what does not match and is still saved', async() => {
  await editor()
  fill([line('6422', '100')])
  await vm.$nextTick()
  expect(hints()).toEqual([NO_TAX_LINE, SHORT])
  await vm.save()
  expect(saveWork).toHaveBeenCalledTimes(1)
  expect(vm.error).toBe('')
  expect(vm.issues).toEqual([])
})

test('submit stops before sending and goes to the cell of each refusal', async() => {
  await editor()
  // The blank first line is not sent, so the server and the screen count differently.
  fill([{}, line('6422', '100')])
  expect(found(await vm.validateForSubmit())).toEqual([
    ['invoiceIn', 0, 'tienThue', NO_TAX_LINE],
    ['entries', 1, 'amount', SHORT]
  ])
  await vm.submitReview()
  expect(vm.tab).toBe('invoiceIn')
  expect(request.post).not.toHaveBeenCalled()
})

test('a blank goods amount is reported on Tiền hàng', async() => {
  await editor()
  fill([line('6422', '1.000.000'), line('1331', '100.000')], { tienHang: '' })
  expect(found(await vm.validateForSubmit())).toEqual([['invoiceIn', 0, 'tienHang', 'Nhập tiền hàng trên hóa đơn']])
})

test('a warning is shown and does not stop the submit', async() => {
  await editor()
  fill([line('6422', '1.000.000'), line('1331', '100.000'), line('6422', '50.000')])
  await vm.$nextTick()
  expect(hints()).toEqual(['Tiền hàng trên hóa đơn là 1.000.000, hạch toán là 1.050.000.'])
  expect(await vm.validateForSubmit()).toEqual([])
})

test('the stock warning and the invoice findings take turns, never both', async() => {
  await editor()
  fill([line('6422', '900.000')], { soHoaDon: '', tienHang: '', tienThue: '', tongTien: '' })
  vm.$set(vm.data, 'stockIn', [{ key: 's0', lineId: 's0', thanhTien: '1.000.000' }])
  await vm.$nextTick()
  const gap = 'Hạch toán thiếu 100.000 so với vật tư và thuế đầu vào.'
  expect(stockHint().text()).toBe(gap)
  expect(hints()).toEqual([])
  // Only a warning: nothing about it stops the submit.
  expect((await vm.validateForSubmit()).filter(e => e.tab === 'entries' && e.fieldKey === 'amount')).toEqual([])

  vm.$set(vm.data.invoiceIn[0], 'tienHang', '1.000.000')
  await vm.$nextTick()
  expect(stockHint().exists()).toBe(false)
  expect(hints()).toEqual(['Tiền hàng trên hóa đơn là 1.000.000, hạch toán mới có 900.000.'])

  vm.$set(vm.data, 'invoiceIn', [{ key: 'i1', lineId: 'i1' }])
  await vm.$nextTick()
  expect(stockHint().text()).toBe(gap)
  expect(hints()).toEqual([])
})

const refusal = (code, tab, row, field, message) => ({ code, severity: 'error', tab, row, field, entryId: null, message,
  currency: 'VND', expected: '100000', actual: '99999', delta: '-1' })
const rejected = (status, data) => Object.assign(new Error('rejected'), { response: { status, data }})
const TAX_MESSAGE = 'Thuế trên hóa đơn là 100.000, hạch toán Nợ 133 là 99.999, lệch 1.'
const taxRefusal = refusal('invoice_tax_mismatch', 'entries', 2, 'amount', TAX_MESSAGE)

test('a refusal from the server at submit names the column of the screen', async() => {
  await editor()
  fill([line('6422', '1.000.000'), line('1331', '100.000')])
  vm.validateForSubmit = async() => []
  request.post.mockRejectedValueOnce(rejected(400, { code: 'validation_failed', message: TAX_MESSAGE, errors: [taxRefusal], issues: [taxRefusal] }))
  await vm.submitReview()
  expect(vm.issues.map(i => [i.tab, i.rowIndex, i.fieldKey, i.message])).toEqual([
    ['entries', 1, 'amount', 'Hạch toán, dòng 2, Số tiền: ' + TAX_MESSAGE]
  ])
})

async function review(row) {
  request.get.mockResolvedValue([{ id: 'r1', day: '2026-01-05', title: 'PC', state: 'pending', version: 1, may_review: true, mine: false,
    body: JSON.stringify({ entries: [] }), history: '[]', ...row }])
  wrapper = shallowMount(VoucherReviews, { store: voucherStore(), stubs: ['router-link', 'status-text'],
    mocks: { $route: { query: { id: 'r1' }}, $message: { success: jest.fn() }}})
  vm = wrapper.vm
  await flush()
}
const problems = () => wrapper.find('[data-testid="review-problems"]')
async function refused(action, errors = [taxRefusal]) {
  request.post.mockRejectedValueOnce(rejected(400, { code: 'validation_failed', message: errors[0] ? errors[0].message : 'Kỳ đã khóa.', errors, issues: errors }))
  await vm.decide(action)
  await vm.$nextTick()
}

test('a refused approval says where the voucher is wrong and to return it', async() => {
  await review({})
  await refused('approve')
  expect(problems().text()).toContain('Hạch toán, dòng 2, Số tiền: ' + TAX_MESSAGE)
  expect(problems().text()).toContain('Bấm Trả lại (ghi lý do) để người lập sửa rồi gửi lại.')
})

test.each(['sign', 'post'])('a refused %s of an approved voucher says to reopen it', async action => {
  await review({ state: 'approved', may_reopen: true })
  await refused(action)
  expect(problems().text()).toContain('Bấm Mở lại phiếu đã duyệt để người lập sửa rồi gửi lại.')
})

test('someone who cannot reopen is told who can', async() => {
  await review({ state: 'approved', may_reopen: false })
  await refused('post')
  expect(problems().text()).toContain('Nhờ người có quyền mở lại phiếu (không phải người lập) bấm Mở lại phiếu.')
})

test('other refusals stay as they were, and the list goes away with the voucher', async() => {
  await review({})
  await refused('approve', [])
  expect(problems().exists()).toBe(false)
  expect(vm.error).toBe('Kỳ đã khóa.')
  await refused('approve')
  expect(problems().exists()).toBe(true)
  wrapper.setData({ selected: 'other' })
  await vm.$nextTick()
  expect(vm.problems).toEqual([])
  wrapper.setData({ selected: 'r1' })
  await refused('approve')
  // Read again, for example after the voucher was reopened: the old remedy must not stay.
  await vm.load()
  expect(vm.problems).toEqual([])
})
