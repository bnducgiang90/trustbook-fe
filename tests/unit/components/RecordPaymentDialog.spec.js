import { mount, createLocalVue } from '@vue/test-utils'
import ElementUI from 'element-ui'
import request from '@/utils/request'
import RecordPaymentDialog from '@/views/commerce/ops/RecordPaymentDialog.vue'

jest.mock('@/utils/request', () => ({ get: jest.fn(), post: jest.fn() }))
const flush = () => new Promise(resolve => setTimeout(resolve))
const order = { id: 'o1', transfer_code: 'TB123456', buyer_name: 'Công ty A', plan: 'Basic', months: 6, total: 2844300, left_amount: 2844300,
  state: 'confirming', expires: '2026-12-10T03:30:00Z', bank_name: 'VCB', bank_account: '0123', reopenable: false }
const accounts = [{ id: 'a1', bank_name: 'VCB', account_no: '0123456789', state: 'active' }]

async function open(lookup = order, claim = null) {
  const localVue = createLocalVue()
  localVue.use(ElementUI)
  request.get.mockReset().mockResolvedValue(lookup)
  request.post.mockReset().mockResolvedValue({ id: 'e1', state: 'proposed' })
  const wrapper = mount(RecordPaymentDialog, { localVue, propsData: { visible: true, accounts, claim }, attachTo: document.body })
  await flush()
  return wrapper
}

test('mở từ báo chuyển khoản thì điền sẵn đơn, số tiền và tra đơn', async() => {
  const wrapper = await open(order, { id: 'c1', transfer_code: 'TB123456', amount: 2844300, paid_at: '2026-12-07T03:30:00Z' })
  expect(request.get).toHaveBeenCalledWith('/commerce/ops/payments/orders', { localErrors: true, params: { code: 'TB123456' }})
  expect(wrapper.vm.amount).toBe(2844300)
  expect(wrapper.text()).toContain('Công ty A')
  expect(wrapper.vm.bankAccountId).toBe('a1')
  wrapper.destroy()
})

test('bắt buộc có file chứng từ', async() => {
  const wrapper = await open()
  wrapper.vm.orderCode = 'TB123456'
  await wrapper.vm.save(false)
  expect(request.post).not.toHaveBeenCalled()
  expect(wrapper.vm.error).toContain('Cần ít nhất một file chứng từ')
  wrapper.destroy()
})

test('nội dung thiếu mã đơn thì hỏi xác nhận, tiền thừa thì hỏi tách hồ sơ hoàn', async() => {
  const wrapper = await open()
  wrapper.vm.orderCode = 'TB123456'
  await wrapper.vm.lookup()
  wrapper.vm.memo = 'CHUYEN TIEN DICH VU'
  wrapper.vm.amount = 3000000
  await wrapper.vm.$nextTick()
  expect(wrapper.text()).toContain('Tôi đã kiểm tra, nội dung không có mã đơn')
  expect(wrapper.text()).toContain('Ghi đủ số còn phải thu và lập hồ sơ hoàn phần thừa')
  wrapper.vm.memo = 'CT TB123456'
  wrapper.vm.amount = 2844300
  await wrapper.vm.$nextTick()
  expect(wrapper.text()).not.toContain('nội dung không có mã đơn')
  expect(wrapper.text()).not.toContain('hồ sơ hoàn phần thừa')
  wrapper.destroy()
})

test('gửi multipart với file và lựa chọn tách tiền thừa', async() => {
  const wrapper = await open()
  Object.assign(wrapper.vm, { orderCode: 'TB123456', reference: 'FT123', amount: 3000000, memo: 'TB123456', split: true, paidAt: '2026-12-07T10:00' })
  await wrapper.vm.lookup()
  wrapper.vm.files.push(new File(['x'], 'sao-ke.png', { type: 'image/png' }))
  await wrapper.vm.save(false)
  const [url, form] = request.post.mock.calls[0]
  expect(url).toBe('/commerce/ops/payments')
  expect(form.get('action')).toBe('split')
  expect(form.get('reference')).toBe('FT123')
  expect(form.getAll('files').length).toBe(1)
  expect(wrapper.emitted('saved')).toBeTruthy()
  wrapper.destroy()
})
