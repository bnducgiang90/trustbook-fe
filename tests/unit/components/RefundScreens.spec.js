// FEAT-BA-1712 / DOT-B: refund of a paid order that could not be activated (trustbook-api PR 34).
jest.mock('@/utils/request', () => ({ get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() }))
jest.mock('@/utils/work-unit', () => ({ selectedUnit: () => '9900000001', selectedYear: () => '2027' }))

import { createLocalVue, mount, RouterLinkStub } from '@vue/test-utils'
import ElementUI from 'element-ui'
import request from '@/utils/request'
import OpsConsole from '@/views/commerce/ops/OpsConsole.vue'
import PaymentsTab from '@/views/commerce/ops/PaymentsTab.vue'
import RecordPaymentDialog from '@/views/commerce/ops/RecordPaymentDialog.vue'
import OrderDetail from '@/views/commerce/service/OrderDetail.vue'
import OrderHistory from '@/views/commerce/service/OrderHistory.vue'
import { findBlockingOrder, orderDisplayState } from '@/views/commerce/trial/trial-policy'

const localVue = createLocalVue()
localVue.use(ElementUI)
const flush = async() => { for (let i = 0; i < 4; i++) await new Promise(resolve => setTimeout(resolve)) }
const refusal = message => ({ response: { status: 409, data: { message, code: 'x' }}})

let toast
beforeEach(() => {
  jest.clearAllMocks()
  request.get.mockReset()
  request.post.mockReset()
  request.post.mockResolvedValue({ amount: 2844300, state: 'proposed' })
  toast = { success: jest.fn(), error: jest.fn() }
})

const activation = extra => ({ id: 'o1', transfer_code: 'TB000001', workspace_name: 'Không gian A', plan: 'Basic', months: 6, kind: 'new',
  paid_at: '2027-01-02T03:00:00Z', lookup_code: 'ACT-1A2B3C4D', last_error: 'limit_exceeded_at_activation', invoice_state: 'pending', refund_state: null, ...extra })
const proposed = { refund_state: 'proposed', refund_amount: 2844300, refund_proposed_by: 'u1', refund_proposed_name: 'Nguyễn Vận Hành',
  refund_reason: 'Khách dùng vượt hạn mức, xin trả lại', refund_proposed_at: '2027-01-03T03:00:00Z' }
const operator = { uid: 'u1', name: 'Nguyễn Vận Hành', roles: ['ops'] }
const approver = { uid: 'u2', name: 'Trần Duyệt', roles: ['ops', 'ops_approver'] }

async function console_(me, lists, tab = 'activations') {
  request.get.mockImplementation(url => Promise.resolve(lists[url.replace('/commerce/ops/', '')] || []))
  const wrapper = mount(OpsConsole, { localVue, sync: false, propsData: { staff: me },
    mocks: { $route: { query: { tab }}, $message: toast },
    stubs: { 'staff-bell': true, 'payments-tab': true, 'issue-invoice-dialog': true, 'customer-lookup': true, 'order-mail-log': true }})
  await flush()
  return wrapper
}
const table = (wrapper, id = 'ops-activations') => wrapper.find('[data-testid="' + id + '"]')
const button = (wrapper, label) => table(wrapper).findAll('button').filter(b => b.text() === label)
const reads = path => request.get.mock.calls.filter(call => call[0] === '/commerce/ops/' + path).length
async function write(wrapper, selector, value) {
  const box = wrapper.find(selector)
  await box.setValue(value)
}

describe('tab Kích hoạt: lý do và đề nghị hoàn tiền', () => {
  test('lý do bằng tiếng Việt kèm mã tra soát, không hiện mã thô', async() => {
    const wrapper = await console_(operator, { activations: [activation(), activation({ id: 'o2', last_error: 'trial_archived_at_activation', lookup_code: 'ACT-22222222' }),
      activation({ id: 'o3', last_error: 'some_new_code', lookup_code: 'ACT-33333333' })] })
    const text = table(wrapper).text()
    expect(text).toContain('Vượt hạn mức của gói')
    expect(text).toContain('Quá hạn dùng thử')
    expect(text).toContain('ACT-1A2B3C4D')
    expect(text).toContain('ACT-33333333')
    expect(text).not.toMatch(/_at_activation|some_new_code/)
  })

  test('đề nghị hoàn với lý do ngay tại dòng, gửi xong tải lại', async() => {
    const wrapper = await console_(operator, { activations: [activation()] })
    await button(wrapper, 'Đề nghị hoàn tiền').at(0).trigger('click')
    await flush()
    await write(wrapper, '[data-testid="refund-reason"]', 'abc')
    await button(wrapper, 'Gửi đề nghị').at(0).trigger('click')
    await flush()
    expect(request.post).not.toHaveBeenCalled()
    expect(table(wrapper).text()).toContain('ít nhất 5 ký tự')
    await write(wrapper, '[data-testid="refund-reason"]', '  Vượt hạn mức, khách xin trả lại  ')
    const before = reads('activations')
    await button(wrapper, 'Gửi đề nghị').at(0).trigger('click')
    await flush()
    expect(request.post).toHaveBeenCalledWith('/commerce/ops/activations/o1/refund', { reason: 'Vượt hạn mức, khách xin trả lại' }, { localErrors: true })
    expect(reads('activations')).toBeGreaterThan(before)
    expect(toast.success.mock.calls[0][0]).toContain('2.844.300 đ')
    expect(wrapper.find('[data-testid="refund-reason"]').exists()).toBe(false)
  })

  test('đang gửi thì khóa nút, bị từ chối thì hiện câu máy chủ và tải lại', async() => {
    const wrapper = await console_(operator, { activations: [activation()] })
    await button(wrapper, 'Đề nghị hoàn tiền').at(0).trigger('click')
    await flush()
    await write(wrapper, '[data-testid="refund-reason"]', 'Khách xin trả lại')
    let refuse
    request.post.mockReturnValueOnce(new Promise((resolve, reject) => { refuse = reject }))
    const before = reads('activations')
    await button(wrapper, 'Gửi đề nghị').at(0).trigger('click')
    await flush()
    expect(button(wrapper, 'Gửi đề nghị').at(0).attributes('disabled')).toBeDefined()
    refuse(refusal('Đơn đã có đề nghị hoàn tiền.'))
    await flush()
    expect(wrapper.text()).toContain('Đơn đã có đề nghị hoàn tiền.')
    expect(reads('activations')).toBeGreaterThan(before)
  })

  test('đơn đã xuất hóa đơn không cho đề nghị và hiện câu của máy chủ', async() => {
    const wrapper = await console_(operator, { activations: [activation({ invoice_state: 'issued' })] })
    expect(button(wrapper, 'Đề nghị hoàn tiền')).toHaveLength(0)
    expect(table(wrapper).text()).toContain('Đơn đã xuất hóa đơn. Tạm chưa hoàn được trên hệ thống, liên hệ kế toán.')
  })

  test('người duyệt thấy số tiền, người đề nghị, lý do; từ chối bắt buộc ghi chú', async() => {
    const wrapper = await console_(approver, { activations: [activation(proposed)] })
    const text = table(wrapper).text()
    for (const part of ['2.844.300 đ', 'Nguyễn Vận Hành', 'Khách dùng vượt hạn mức, xin trả lại']) expect(text).toContain(part)
    expect(button(wrapper, 'Đề nghị hoàn tiền')).toHaveLength(0)
    await button(wrapper, 'Từ chối').at(0).trigger('click')
    await flush()
    expect(request.post).not.toHaveBeenCalled()
    expect(table(wrapper).text()).toContain('Ghi lý do từ chối, ít nhất 5 ký tự.')
    await write(wrapper, '[data-testid="refund-note"]', 'Khách đã đổi ý, kích hoạt lại')
    await button(wrapper, 'Từ chối').at(0).trigger('click')
    await flush()
    expect(request.post).toHaveBeenCalledWith('/commerce/ops/activations/o1/refund/decide', { approve: false, note: 'Khách đã đổi ý, kích hoạt lại' }, { localErrors: true })
    await button(wrapper, 'Duyệt').at(0).trigger('click')
    await flush()
    expect(request.post).toHaveBeenLastCalledWith('/commerce/ops/activations/o1/refund/decide', { approve: true, note: '' }, { localErrors: true })
  })

  test.each([['người đề nghị có quyền duyệt', { ...approver, uid: 'u1' }, 'Chờ người khác duyệt'], ['người không có quyền duyệt', { ...operator, uid: 'u3' }, 'Chờ người có quyền duyệt']])(
    '%s không thấy nút duyệt', async(_, me, wait) => {
      const wrapper = await console_(me, { activations: [activation(proposed)] })
      expect(button(wrapper, 'Duyệt')).toHaveLength(0)
      expect(button(wrapper, 'Từ chối')).toHaveLength(0)
      expect(table(wrapper).text()).toContain(wait)
    })

  test('hóa đơn cần sửa có nhãn, hóa đơn khác thì không', async() => {
    const invoice = extra => ({ order_id: 'o1', state: 'issued', transfer_code: 'TB000001', series: '1C27TTB', number: '12', total: 1000, ...extra })
    const flagged = await console_({ uid: 'u1', name: 'A', roles: ['finance'] }, { invoices: [invoice({ needs_adjustment: true })] }, 'invoices')
    expect(table(flagged, 'ops-invoices').text()).toContain('Cần điều chỉnh hoặc thay thế')
    const clean = await console_({ uid: 'u1', name: 'A', roles: ['finance'] }, { invoices: [invoice({ needs_adjustment: false })] }, 'invoices')
    expect(table(clean, 'ops-invoices').text()).not.toContain('Cần điều chỉnh')
  })
})

describe('tab Thanh toán: khoản phải hoàn', () => {
  const data = () => ({ claims: [], entries: [], done: [], accounts: [], refunds: [
    { id: 'r1', kind: 'order', state: 'refund_pending', reason: 'Vượt hạn mức', transfer_code: 'TB000001', reference: 'FT1', amount: 2844300 },
    { id: 'r2', kind: 'unapplied', state: 'open', reason: 'Chuyển thừa', transfer_code: 'TB000002', reference: 'FT2', amount: 5000 }] })
  async function tab(prompt) {
    request.get.mockImplementation(() => Promise.resolve(data()))
    const wrapper = mount(PaymentsTab, { localVue, sync: false, propsData: { me: { uid: 'u2', canApprove: true }},
      mocks: { $message: toast, $prompt: prompt }, stubs: { 'record-payment-dialog': true, 'review-payment-dialog': true, 'order-mail-log': true }})
    await flush()
    return wrapper
  }

  test('có cột Loại và Lý do', async() => {
    const rows = (await tab()).find('[data-testid="ops-refunds"]').findAll('.el-table__body tr')
    expect(rows.at(0).text()).toContain('Cả đơn')
    expect(rows.at(0).text()).toContain('Vượt hạn mức')
    expect(rows.at(1).text()).toContain('Phần thừa')
    expect(rows.at(1).text()).toContain('Chuyển thừa')
  })

  test('xác nhận bị từ chối thì câu máy chủ còn lại sau khi tải lại', async() => {
    const wrapper = await tab(() => Promise.resolve({ value: 'FT999' }))
    request.post.mockRejectedValueOnce(refusal('Khoản này đã được xác nhận.'))
    await wrapper.vm.refundDone(data().refunds[0])
    await flush()
    expect(request.get).toHaveBeenCalledTimes(2)
    expect(wrapper.text()).toContain('Khoản này đã được xác nhận.')
  })
})

describe('ghi tiền cho đơn đã hoàn', () => {
  const order = extra => ({ id: 'o1', transfer_code: 'TB000001', buyer_name: 'Công ty A', plan: 'Basic', months: 6, total: 2844300, left_amount: 0,
    state: 'cancelled', expires: '2027-01-01T00:00:00Z', reopenable: false, refunded: true, ...extra })
  async function dialog(lookup) {
    request.get.mockResolvedValue(lookup)
    const wrapper = mount(RecordPaymentDialog, { localVue, sync: false, propsData: { visible: true, accounts: [], claim: { id: 'c1', transfer_code: 'TB000001', amount: 100000, paid_at: '2027-01-04T03:00:00Z' }}})
    await flush()
    return wrapper
  }

  test('báo rõ cả khoản sẽ vào danh sách phải hoàn, không nhắc lập hồ sơ', async() => {
    const text = (await dialog(order())).text()
    expect(text).toContain('Cả khoản 100.000 đ sẽ vào danh sách phải hoàn')
    expect(text).not.toContain('Giá đã thay đổi')
    expect(text).not.toContain('Mở lại đơn với giá cũ')
  })

  test('đơn hủy chưa hoàn giữ câu cũ', async() => {
    const text = (await dialog(order({ refunded: false }))).text()
    expect(text).toContain('Giá đã thay đổi')
    expect(text).not.toContain('danh sách phải hoàn')
  })
})

describe('phía khách: đơn đang hoàn và đã hoàn tiền', () => {
  const order = display => ({ id: 'o1', transfer_code: 'TB000001', kind: 'new', plan: 'Basic', months: 6, total: 2844300, allocated: 2844300,
    state: 'cancelled', display_state: display, accepted_at: '2027-01-01T00:00:00Z', paid_at: '2027-01-02T00:00:00Z', invoice_state: 'cancelled', terms_version: '2026-12-07', buyer_name: 'Công ty A' })
  const detail = display => mount(OrderDetail, { localVue, sync: false, stubs: { 'router-link': RouterLinkStub },
    propsData: { workspace: 'w1', order: order(display), details: {}, canRecreate: true }})

  test.each([['refund_pending', 'Đang hoàn tiền'], ['refunded', 'Đã hoàn tiền']])('%s: nhãn, không hứa hóa đơn, không mời trả tiền', (display, label) => {
    const wrapper = detail(display)
    const text = wrapper.text()
    expect(wrapper.find('.svc-detail__head').text()).toContain(label)
    expect(wrapper.find('[data-testid="order-refund"]').text()).toContain('Không chuyển khoản thêm cho đơn này.')
    expect(text).toContain('Không phát hành hóa đơn cho đơn này')
    for (const promise of ['Đang xử lý', 'Phát hành sau khi', 'Gói có hiệu lực', 'Đã có hóa đơn', 'Đã hủy']) expect(text).not.toContain(promise)
    expect(wrapper.find('.svc-time').text()).toContain(label)
    const links = wrapper.findAll(RouterLinkStub).wrappers.map(link => link.text())
    expect(links).not.toContain('In xác nhận đặt hàng')
    const history = mount(OrderHistory, { localVue, propsData: { orders: [order(display)] }})
    expect(history.find('tbody').text()).toContain(label)
  })

  test('đơn đã hoàn không chặn đặt đơn mới', () => {
    for (const display of ['refund_pending', 'refunded']) {
      expect(orderDisplayState(order(display))).toBe(display)
      expect(findBlockingOrder([order(display)])).toBeNull()
    }
  })

  test('đơn hủy thường giữ như cũ', () => {
    const wrapper = detail('cancelled')
    expect(wrapper.find('.svc-detail__head').text()).toContain('Đã hủy')
    expect(wrapper.find('[data-testid="order-refund"]').exists()).toBe(false)
    expect(wrapper.findAll(RouterLinkStub).wrappers.map(link => link.text())).toContain('In xác nhận đặt hàng')
  })
})
