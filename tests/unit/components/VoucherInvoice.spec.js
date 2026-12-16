import { shallowMount, RouterLinkStub } from '@vue/test-utils'
import VoucherReviews from '@/views/portal/VoucherReviews'
import request from '@/utils/request'

jest.mock('@/utils/request', () => ({ get: jest.fn(), post: jest.fn() }))
jest.mock('@/views/portal/voucher-session', () => ({ voucherContext: () => ({ mst: 'M', year: '2026' }) }))

let wrapper
afterEach(() => {
  wrapper.destroy()
  jest.resetAllMocks()
})

const flush = () => new Promise(resolve => setTimeout(resolve, 0))
const waiting = { line: 1, mauHoaDon: '1', kyHieu: 'C26TBB', soHoaDon: '', ngayHoaDon: null, maTraCuu: '', status: 'pending', source: null, nguoiMuaBan: 'Công ty A', maSoThue: '', tienHang: '1000000', tienThue: '100000' }
const filled = { ...waiting, soHoaDon: '125', ngayHoaDon: '2026-12-16', status: 'issued', source: 'manual' }
const voucher = (extra = {}) => ({
  id: 'r', title: 'Phiếu thu', day: '2026-12-15', body: '{"entries":[],"invoiceOut":[{}]}', history: '[]', version: 4,
  state: 'posted', header_id: 'TBV1', mine: true, may_review: false, invoice_status: 'pending', invoice_lines: [waiting], ...extra
})

async function open(row) {
  const store = { dispatch: jest.fn(), commit: jest.fn(), state: { vouchers: {}}}
  request.get.mockResolvedValue([row])
  wrapper = shallowMount(VoucherReviews, {
    sync: false, mocks: { $route: { query: { id: row.id }}, $store: store, $message: { success: jest.fn() }},
    stubs: { 'router-link': RouterLinkStub, 'status-text': { props: ['text'], template: '<span>{{ text }}</span>' }}
  })
  await flush()
  return wrapper.vm
}
const buttons = () => wrapper.findAll('.review-invoices tbody button').wrappers.map(b => b.text())
const type = (field, value) => { wrapper.vm.invoice[field] = value }

test('phiếu đã ghi sổ chờ hóa đơn: nhãn, điền trong trang, gửi đúng các trường', async() => {
  const vm = await open(voucher())
  expect(wrapper.find('tbody').text()).toContain('Chờ phát hành')
  expect(buttons()).toEqual(['Điền hóa đơn'])
  wrapper.find('.review-invoices tbody button').trigger('click')
  await vm.$nextTick()
  expect(wrapper.find('.review-invoice-form').exists()).toBe(true)
  expect(wrapper.find('el-dialog-stub').exists()).toBe(false)
  await vm.saveInvoice()
  expect(vm.invoice.error).toBe('Nhập số hóa đơn.')
  expect(request.post).not.toHaveBeenCalled()
  type('soHoaDon', '125')
  type('ngayHoaDon', '2026-12-16')
  request.post.mockResolvedValueOnce({ version: 5 })
  await vm.saveInvoice()
  expect(request.post).toHaveBeenCalledWith('/portal/voucher-reviews/r/invoice',
    { version: 4, line: 1, mauHoaDon: '1', kyHieu: 'C26TBB', soHoaDon: '125', ngayHoaDon: '2026-12-16', maTraCuu: '', reason: '' }, { localErrors: true })
  expect(vm.invoice).toBeNull()
  expect(vm.$store.dispatch).toHaveBeenCalledWith('vouchers/loadCounts')
  expect(request.get).toHaveBeenCalledTimes(2)
})

test('hóa đơn đã điền: người lập không sửa được, người duyệt sửa phải nêu lý do', async() => {
  const issued = { invoice_status: 'issued', invoice_lines: [filled] }
  await open(voucher(issued))
  expect(buttons()).toEqual([])
  wrapper.destroy()
  const vm = await open(voucher({ ...issued, mine: false, may_review: true }))
  expect(buttons()).toEqual(['Sửa hóa đơn'])
  vm.openInvoice(filled)
  await vm.saveInvoice()
  expect(vm.invoice.error).toBe('Nhập lý do sửa hóa đơn.')
  type('reason', 'Gõ sai số')
  request.post.mockResolvedValueOnce({})
  await vm.saveInvoice()
  expect(request.post.mock.calls[0][1]).toMatchObject({ reason: 'Gõ sai số', soHoaDon: '125' })
})

test('dòng có hóa đơn từ lúc ghi sổ không sửa ở đây', async() => {
  await open(voucher({ may_review: true, invoice_status: 'issued', invoice_lines: [{ ...filled, status: null, source: null }] }))
  expect(buttons()).toEqual([])
})

test.each([
  ['period_locked', 400, 'Kỳ đã khóa.'],
  ['invoice_duplicate', 409, 'Hóa đơn đã có trong sổ.'],
  ['version_conflict', 409, 'Chứng từ đã thay đổi.']
])('lỗi %s giữ lại nội dung đã nhập', async(code, status, message) => {
  const vm = await open(voucher())
  vm.openInvoice(waiting)
  type('soHoaDon', '125')
  type('ngayHoaDon', '2026-12-16')
  request.post.mockRejectedValueOnce({ response: { status, data: { code, message, errors: [{ field: 'soHoaDon' }] }}})
  await vm.saveInvoice()
  expect(vm.invoice).toMatchObject({ soHoaDon: '125', error: message, invalid: 'soHoaDon' })
  expect(request.get).toHaveBeenCalledTimes(code === 'version_conflict' ? 2 : 1)
})

test('invoice_already_issued đóng biểu mẫu và đọc lại phiếu; mất mạng thì mời gửi lại', async() => {
  const vm = await open(voucher())
  vm.openInvoice(waiting)
  type('soHoaDon', '125')
  type('ngayHoaDon', '2026-12-16')
  request.post.mockRejectedValueOnce(new Error('timeout')).mockRejectedValueOnce({ response: { status: 502, data: {}}})
  await vm.saveInvoice()
  expect(vm.invoice.error).toContain('gửi lại')
  expect(request.post).toHaveBeenCalledTimes(2)
  request.post.mockRejectedValueOnce({ response: { status: 409, data: { code: 'invoice_already_issued', message: 'Dòng này đã có hóa đơn.' }}})
  await vm.saveInvoice()
  expect(request.post.mock.calls[2][1]).toEqual(request.post.mock.calls[0][1])
  expect(vm.invoice).toBeNull()
  expect(vm.error).toBe('Dòng này đã có hóa đơn.')
})

test('trước khi ghi sổ: người duyệt đọc cảnh báo tồn từ lịch sử và thấy nhãn chờ phát hành', async() => {
  const history = JSON.stringify([
    { action: 'submit', warnings: [{ message: 'Cảnh báo cũ' }] },
    { action: 'approve', warnings: [{ message: 'Vật tư VT1 còn 2, xuất 5.' }] }
  ])
  await open(voucher({ state: 'approved', header_id: null, invoice_status: null, invoice_lines: [], history, may_review: true }))
  expect(wrapper.find('.review-warnings').text()).toBe('Vật tư VT1 còn 2, xuất 5.')
  expect(wrapper.find('tbody').text()).toContain('Chờ phát hành')
  expect(wrapper.find('.review-invoices').exists()).toBe(false)
})

test('lịch sử ghi rõ số cũ và số mới khi sửa hóa đơn', async() => {
  const event = { action: 'invoice', line: 1, reason: 'Gõ sai', at: '2026-12-16T03:00:00Z', actor: 'u', old: { soHoaDon: '124', ngayHoaDon: '2026-12-16' }, new: { kyHieu: 'C26TBB', soHoaDon: '125', ngayHoaDon: '2026-12-16' }}
  await open(voucher({ history: JSON.stringify([event]) }))
  const text = wrapper.find('ol').text()
  expect(text).toContain('Sửa hóa đơn')
  expect(text).toContain('Dòng 1: ký hiệu C26TBB, số 125, ngày 16/12/2026 (trước đó số 124, ngày 16/12/2026)')
})
