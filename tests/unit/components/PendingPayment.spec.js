import { mount, createLocalVue } from '@vue/test-utils'
import VueRouter from 'vue-router'
import request from '@/utils/request'
import PendingPayment from '@/views/commerce/service/PendingPayment.vue'

jest.mock('@/utils/request', () => ({ get: jest.fn(), post: jest.fn() }))
const flush = () => new Promise(resolve => setTimeout(resolve))
const order = { id: 'o1', state: 'pending', transfer_code: 'TB123456', plan: 'Basic', months: 6, kind: 'new', total: 2844300, allocated: 0,
  bank_name: 'Vietcombank', bank_account: '0123456789', beneficiary: 'CONG TY TNHH TRUSTBOOK', expires: new Date(Date.now() + 3600e3).toISOString(), accepted_at: '2026-12-07T03:00:00Z' }
const company = { sla: 'trong giờ làm việc, thường dưới 2 giờ', hours: '8:00 đến 17:30, thứ Hai đến thứ Sáu' }

function mountWith(props) {
  const localVue = createLocalVue()
  localVue.use(VueRouter)
  return mount(PendingPayment, { localVue, router: new VueRouter(), propsData: { workspace: 'w1', order, company, canBill: true, ...props }})
}

beforeAll(() => { global.URL.createObjectURL = jest.fn(() => 'blob:qr'); global.URL.revokeObjectURL = jest.fn() })
beforeEach(() => { request.get.mockReset().mockResolvedValue(new Blob(['png'], { type: 'image/png' })) })

test('khối thanh toán có QR, thông tin chuyển khoản và nút sao chép', async() => {
  const wrapper = mountWith()
  await flush()
  expect(request.get).toHaveBeenCalledWith('/commerce/workspaces/w1/orders/o1/qr.png?left=2844300', { localErrors: true, responseType: 'blob' })
  const img = wrapper.find('img')
  expect(img.attributes('src')).toBe('blob:qr')
  expect(img.attributes('alt')).toBe('Mã QR chuyển khoản đơn TB123456')
  const text = wrapper.text()
  for (const s of ['Vietcombank', '0123456789', 'CONG TY TNHH TRUSTBOOK', 'TB123456', 'thường dưới 2 giờ']) expect(text).toContain(s)
  expect(wrapper.findAll('.tb-copy').length).toBe(4)
  expect(wrapper.text()).toMatch(/Chuyển 2\.844\.300/)
  await wrapper.findAll('button').filter(b => b.text() === 'Tôi đã chuyển khoản').at(0).trigger('click')
  expect(wrapper.emitted('claim')[0][0].id).toBe('o1')
})

test('người chỉ xem không thấy nút báo chuyển khoản', async() => {
  const wrapper = mountWith({ canBill: false })
  await flush()
  expect(wrapper.findAll('button').filter(b => b.text() === 'Tôi đã chuyển khoản').length).toBe(0)
})

test('đơn đang xác nhận hiện số tiền đã báo và không có nút hủy', async() => {
  const wrapper = mountWith({ order: { ...order, state: 'confirming' }, claims: [{ id: 'c1', order_id: 'o1', amount: 2844300, paid_at: '2026-12-07T03:30:00Z', created_at: '2026-12-07T03:31:00Z' }] })
  await flush()
  expect(wrapper.find('h2').text()).toBe('Đang xác nhận thanh toán')
  expect(wrapper.text()).toContain('Đã nhận thông tin chuyển khoản.')
  expect(wrapper.findAll('button').filter(b => b.text() === 'Gửi thêm thông tin').length).toBe(1)
  expect(wrapper.findAll('button').filter(b => b.text() === 'Hủy đơn').length).toBe(0)
  expect(wrapper.find('[aria-current=step]').text()).toContain('Đã xác nhận thanh toán')
})

test('không có mã QR thì vẫn hiện thông tin chuyển khoản bằng chữ', async() => {
  request.get.mockRejectedValue({ response: { status: 404 }})
  const wrapper = mountWith()
  await flush()
  expect(wrapper.find('img').exists()).toBe(false)
  expect(wrapper.text()).toContain('Chưa có mã QR')
})
