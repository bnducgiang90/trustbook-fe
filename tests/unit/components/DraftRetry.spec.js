// Entry screen: the error box leaves after a save that works, "Thử lại" repeats what failed and never sends for
// approval by itself, and server sentences carry no technical keys.
import { shallowMount } from '@vue/test-utils'
import Drafts from '@/views/portal/Drafts'
import { vouchers } from '@/views/portal/catalog'
import { voucherContext } from '@/views/portal/voucher-session'
import { formatServerIssue, plainMessage } from '@/views/portal/voucher-allocations'
import request from '@/utils/request'
import { saveWork } from '@/views/portal/work'
import { voucherStore } from '../voucher-store'

jest.mock('@/utils/request', () => ({ get: jest.fn(), post: jest.fn() }))
jest.mock('@/views/portal/work', () => ({ dateToday: () => '2026-01-01', readWork: async() => [], saveWork: jest.fn() }))
jest.mock('@/views/portal/voucher-session', () => ({ voucherContext: jest.fn(), registerWorkGuard: jest.fn(), releaseWorkGuard: jest.fn() }))

const flush = () => new Promise(resolve => setTimeout(resolve, 0))
const saved = async(_, item) => ({ ...JSON.parse(JSON.stringify(item)), version: item.version + 1 })
const stockMismatch = { code: 'stock_entry_mismatch', severity: 'error', tab: 'stockIn', row: 1, field: 'thanhTien', entryId: '1',
  currency: 'VND', expected: '100', actual: '90', delta: '-10',
  message: 'TAB stockIn ↔ Hạch toán dòng 1 · Tổng tiền nhập kho (90) khác hạch toán (100), lệch -10.' }
const refused = () => Object.assign(new Error('rejected'),
  { response: { status: 400, data: { code: 'validation_failed', message: stockMismatch.message, issues: [stockMismatch] }}})
let id = 0
let wrapper
let vm

beforeEach(() => {
  jest.clearAllMocks()
  global.crypto = { randomUUID: () => 'id-' + (++id) }
  voucherContext.mockReturnValue({ owner: 'u', mst: 'm', year: '2026' })
  request.post.mockResolvedValue({})
  saveWork.mockImplementation(saved)
})
afterEach(() => wrapper.destroy())

async function editor() {
  request.get.mockImplementation(async path => {
    if (path === '/dm/accounts') return { items: ['1111', '6422'].map(sohieutk => ({ sohieutk, trang_thai: 1 })) }
    if (path === '/portal/settings/vouchers') return { numbering: 'on_approve' }
    return []
  })
  const path = vouchers.find(v => v[1].endsWith('/phieuchitienmat'))[1]
  wrapper = shallowMount(Drafts, { store: voucherStore(), stubs: ['router-link', 'el-dialog'],
    mocks: { $route: { query: {}, path }, $message: { success: jest.fn() }, $router: { push: jest.fn() }}})
  vm = wrapper.vm
  await flush()
  vm.$set(vm.data.header, 'tenNguoiGiaoDich', 'Khách lẻ')
  vm.$set(vm.data, 'entries', [{ key: 'e0', lineId: 'e0', debit: '6422', credit: '1111', amount: '100' }])
}
const retry = () => wrapper.findAll('.tb-notice button').wrappers.find(b => b.text() === 'Thử lại')
const text = 'Nhập vật tư và Hạch toán dòng 1 · Tổng tiền nhập kho (90) khác hạch toán (100), lệch -10. (Kỳ vọng 100 VND, thực tế 90 VND, chênh lệch -10 VND)'

test('lưu lại được thì khung lỗi tự xóa', async() => {
  await editor()
  saveWork.mockRejectedValueOnce(refused())
  expect(await vm.save()).toBe(false)
  await vm.$nextTick()
  expect(vm.issues.map(i => i.message)).toEqual([text])
  expect(vm.error).not.toMatch(/TAB|stockIn/)
  await vm.save()
  expect(vm.issues).toEqual([])
  expect(retry()).toBeUndefined()
})

test('Thử lại sau khi lưu lỗi chỉ lưu lại, không gửi duyệt', async() => {
  await editor()
  saveWork.mockRejectedValueOnce(refused())
  await vm.save()
  await vm.$nextTick()
  retry().trigger('click')
  await flush()
  expect(saveWork).toHaveBeenCalledTimes(2)
  expect(request.post).not.toHaveBeenCalled()
  expect(vm.issues).toEqual([])
})

test('Thử lại sau khi Gửi duyệt lỗi thì gửi duyệt lại, kể cả lỗi ở bước lưu', async() => {
  await editor()
  saveWork.mockRejectedValueOnce(refused())
  await vm.submitReview()
  await vm.$nextTick()
  expect(request.post).not.toHaveBeenCalled()
  retry().trigger('click')
  await flush()
  await flush()
  expect(request.post.mock.calls.map(c => c[0])).toEqual(['/portal/voucher-reviews'])
})

test('lưu lỗi sau khi Gửi duyệt bị chặn: Thử lại không tự gửi duyệt', async() => {
  await editor()
  request.post.mockRejectedValueOnce(refused())
  await vm.submitReview()
  saveWork.mockRejectedValueOnce(new Error('offline'))
  await vm.save()
  await vm.$nextTick()
  request.post.mockClear()
  retry().trigger('click')
  await flush()
  expect(request.post).not.toHaveBeenCalled()
})

test('câu báo của máy chủ dùng nhãn tiếng Việt, không còn khóa kỹ thuật', () => {
  expect(plainMessage('Dòng 2 · soLuong không hợp lệ.')).toBe('Dòng 2 · Số lượng không hợp lệ.')
  expect(plainMessage('TAB invoiceIn dòng 1 · Tổng phân bổ tax_deductible (5) khác số nguồn (6), lệch -1.'))
    .toBe('Hóa đơn mua vào dòng 1 · Tổng phân bổ Thuế khấu trừ (5) khác số nguồn (6), lệch -1.')
  expect(plainMessage('TAB stockIn ↔ Hạch toán dòng 2 (3f2a9c10-1111-2222-3333-444455556666, vế debit) · Tổng phân bổ (1) khác số tiền hạch toán (2), lệch -1.'))
    .toBe('Nhập vật tư và Hạch toán dòng 2 (vế Nợ) · Tổng phân bổ (1) khác số tiền hạch toán (2), lệch -1.')
  expect(plainMessage('TAB stockOut dòng 1 · Liên kết phân bổ trỏ tới dòng hạch toán không tồn tại (e9).'))
    .toBe('Xuất vật tư dòng 1 · Liên kết phân bổ trỏ tới dòng hạch toán không tồn tại (e9).')
  expect(plainMessage('TAB stockIn · Dòng hạch toán liên kết 4 không tồn tại.')).toBe('Nhập vật tư · Dòng hạch toán liên kết 4 không tồn tại.')
  const labels = { stockIn: 'Nhập vật tư' }
  expect(formatServerIssue({ tab: 'stockIn', row: 1, field: 'thanhTien', message: 'Thiếu giá trị.' }, labels)).toBe('Nhập vật tư · Dòng 1 · Thành tiền: Thiếu giá trị.')
  expect(formatServerIssue({ tab: 'stockIn', row: 1, field: 'thanhTien', message: 'TAB stockIn dòng 1 · Chưa có giá vốn chính thức, đánh dấu chờ tính.' }, labels))
    .toBe('Nhập vật tư dòng 1 · Chưa có giá vốn chính thức, đánh dấu chờ tính.')
  expect(formatServerIssue({ tab: 'entries', row: 2, field: 'goods', message: 'x' }, { entries: 'Hạch toán' })).toBe('Hạch toán · Dòng 2 · Tiền hàng: x')
  expect(formatServerIssue({ tab: 'entries', row: 2, field: 'lineId', message: 'x' }, { entries: 'Hạch toán' })).toBe('Hạch toán · Dòng 2: x')
})
