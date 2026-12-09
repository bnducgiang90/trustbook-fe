import { mount, createLocalVue } from '@vue/test-utils'
import fs from 'fs'
import path from 'path'
import CheckoutForm from '@/views/commerce/service/CheckoutForm.vue'
import UnitsTab, { STATES } from '@/views/commerce/service/UnitsTab.vue'
import Service from '@/views/commerce/Service.vue'
import { STATES as QUEUE_STATES } from '@/views/commerce/ops/BookQueue.vue'
import { TAB_ROLES } from '@/views/commerce/ops/OpsConsole.vue'

jest.mock('@/utils/request', () => ({ get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() }))

const offers = [
  { plan: 'Mini', version: 1, monthly: 149000, tax_bps: 1000, tax_label: 'VAT 10%', terms_version: 'T1', terms: 'Điều khoản' },
  { plan: 'Basic', version: 1, monthly: 499000, tax_bps: 1000, tax_label: 'VAT 10%', terms_version: 'T1', terms: 'Điều khoản' },
  { plan: 'Partner', version: 1, monthly: 1499000, tax_bps: 1000, tax_label: 'VAT 10%', terms_version: 'T1', terms: 'Điều khoản' }
]
const stubs = { 'router-link': true, 'order-summary': true }

describe('P3 đăng ký ngắn', () => {
  test('khách mới điền đơn vị cùng đơn hàng; đơn vị cũng là bên nhận hóa đơn', async() => {
    const wrapper = mount(CheckoutForm, { propsData: { offers, initialPlan: 'Basic', signup: true }, stubs })
    expect(wrapper.find('[data-testid="signup-unit"]').exists()).toBe(true)
    expect(wrapper.vm.regime).toMatch(/Thông tư 99/)
    Object.assign(wrapper.vm, { unitMst: '0101234567', unitName: 'Công ty Minh An', unitAddress: 'Hà Nội', email: 'a@b.vn', phone: '0900000000', consent: true })
    wrapper.vm.submit()
    const [form] = wrapper.emitted('submit')[0]
    expect(form.sameBuyer).toBe(true)
    expect(form.unit).toEqual({ mst: '0101234567', name: 'Công ty Minh An', address: 'Hà Nội', mode: 'sme', opened: wrapper.vm.opened })
    expect(form.unit.opened).toMatch(/^\d{4}-\d{2}-01$/)
  })

  test('Mini mở sổ thu chi của hộ; Partner giữ luồng cũ không có đơn vị', async() => {
    const mini = mount(CheckoutForm, { propsData: { offers, initialPlan: 'Mini', signup: true }, stubs })
    expect(mini.vm.mode).toBe('household')
    const partner = mount(CheckoutForm, { propsData: { offers, initialPlan: 'Partner', signup: true }, stubs })
    expect(partner.find('[data-testid="signup-unit"]').exists()).toBe(false)
    const old = mount(CheckoutForm, { propsData: { offers, initialPlan: 'Basic' }, stubs })
    expect(old.find('[data-testid="signup-unit"]').exists()).toBe(false)
  })

  const ctx = (details, extra = {}) => ({
    space: { id: 'w1', role: 'owner', plan: null }, details, expired: false, setTab: jest.fn(), goOrder: jest.fn(), openNewBook: jest.fn(),
    bookRequest: Service.computed.bookRequest.call({ details }), ...extra
  })

  test('các bước: đặt hàng, chờ xác nhận thanh toán, rồi TrustBook mở sổ', () => {
    const fresh = Service.computed.steps.call(ctx({ orders: [], requests: [] }))
    expect(fresh.map(s => s.title)).toEqual(['Chọn gói', 'Tạo tài khoản', 'Thông tin đơn vị và đặt hàng', 'Thanh toán', 'TrustBook mở sổ'])
    expect(fresh.findIndex(s => !s.done)).toBe(2)
    const waiting = Service.computed.steps.call(ctx({ orders: [{ id: 'o1', state: 'pending', transfer_code: 'TB1' }],
      requests: [{ id: 'r1', status: 'awaiting_payment', name: 'A', mst: '1' }] }))
    expect(waiting.findIndex(s => !s.done)).toBe(3)
    expect(waiting[3].hint).toMatch(/thường dưới 2 giờ trong giờ làm việc/)
  })

  test('sau thanh toán: cần bổ sung thì dẫn tới tab Đơn vị kế toán', () => {
    const c = ctx({ orders: [], requests: [{ id: 'r1', status: 'pending', name: 'A', mst: '1' }, { id: 'r2', status: 'need_info', name: 'B', mst: '2' }] },
      { space: { id: 'w1', role: 'owner', plan: 'Basic' }})
    expect(c.bookRequest.id).toBe('r2')
    const steps = Service.computed.steps.call(c)
    expect(steps[4].hint).toMatch(/cần bổ sung thông tin cho B/)
    steps[4].action.run()
    expect(c.setTab).toHaveBeenCalledWith('units')
  })
})

describe('P5 yêu cầu mở sổ phía khách', () => {
  const svc = (requests, role = 'owner') => ({ space: { plan: null, role }, details: { units: [], requests }, books: [], busy: false, error: '',
    replyBook: jest.fn(() => Promise.resolve()), attachBook: jest.fn() })

  test('hiện yêu cầu trước khi gói có hiệu lực, có ô trả lời khi cần bổ sung', async() => {
    const s = svc([{ id: 'r1', name: 'Hộ A', mst: '0101', status: 'need_info', info_request: 'Gửi giấy đăng ký', files: '[{"id":"f1","name":"giay.png"}]' }])
    const wrapper = mount(UnitsTab, { provide: { svc: s }, stubs })
    expect(wrapper.text()).toMatch('Cần bổ sung thông tin')
    expect(wrapper.text()).toMatch('Gửi giấy đăng ký')
    expect(wrapper.text()).toMatch('giay.png')
    wrapper.vm.$set(wrapper.vm.answers, 'r1', 'Đã gửi bản chụp')
    await wrapper.vm.reply(wrapper.vm.requests[0])
    expect(s.replyBook).toHaveBeenCalledWith(expect.objectContaining({ id: 'r1' }), 'Đã gửi bản chụp')
    expect(wrapper.vm.answers.r1).toBe('')
  })

  test('chỉ chủ không gian trả lời; mọi trạng thái đều có nhãn', () => {
    const wrapper = mount(UnitsTab, { provide: { svc: svc([{ id: 'r1', name: 'Hộ A', mst: '0101', status: 'need_info', info_request: 'x', files: [] }], 'member') }, stubs })
    expect(wrapper.find('textarea').exists()).toBe(false)
    const all = ['awaiting_payment', 'pending', 'in_review', 'need_info', 'approved', 'declined']
    expect(Object.keys(STATES)).toEqual(all)
    all.forEach(k => expect(QUEUE_STATES[k]).toBeTruthy())
  })
})

describe('P4 khu nội bộ', () => {
  test('mỗi tab gắn vai trò; nhân viên và khách hàng', () => {
    expect(TAB_ROLES.staff).toEqual(['admin'])
    expect(TAB_ROLES.books).toEqual(['legal'])
    expect(TAB_ROLES.customers).toBeNull()
    expect(TAB_ROLES.payments).toEqual(['ops'])
  })

  test('màn khách và nội bộ mới không dùng ký tự hay từ cấm', () => {
    const files = ['ops/StaffArea.vue', 'ops/BookQueue.vue', 'ops/StaffMembers.vue', 'ops/CustomerLookup.vue', 'service/UnitsTab.vue',
      'service/StartSteps.vue', 'service/CheckoutForm.vue', 'Service.vue']
    const text = files.map(f => fs.readFileSync(path.join(__dirname, '../../../src/views/commerce/', f), 'utf8')).join('')
    expect(text).not.toMatch(/[—–−→·“”✓]/)
    expect(text).not.toMatch(/toàn diện|tối ưu|liền mạch|mạnh mẽ|vượt trội|nâng tầm|hành trình|trải nghiệm|đột phá|không chỉ/i)
  })
})
