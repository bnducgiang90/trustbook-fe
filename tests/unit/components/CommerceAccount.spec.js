import { mount, createLocalVue } from '@vue/test-utils'
import VueRouter from 'vue-router'
import request from '@/utils/request'
import Account from '@/views/commerce/Account.vue'

jest.mock('@/utils/request', () => ({ get: jest.fn(), post: jest.fn() }))
jest.mock('@/views/commerce/site/PublicLayout', () => ({ name: 'PublicLayout', render(h) { return h('div', this.$slots.default) } }))

const flush = () => new Promise(resolve => setTimeout(resolve))

async function mountAt(path, dispatch = jest.fn()) {
  const localVue = createLocalVue()
  localVue.use(VueRouter)
  const router = new VueRouter({ routes: [{ path: '*', component: { render: () => null }}] })
  await router.push(path)
  const wrapper = mount(Account, {
    localVue, router, mocks: { $store: { dispatch }}
  })
  await flush()
  return wrapper
}

beforeEach(() => {
  request.get.mockReset().mockResolvedValue({ available: true })
  request.post.mockReset().mockResolvedValue({})
})

test('trang Tạo tài khoản gửi mã đăng ký, chưa hỏi mật khẩu trước khi có mã', async() => {
  const wrapper = await mountAt('/dang-ky?plan=Mini&months=12')
  expect(wrapper.find('h1').text()).toBe('Tạo tài khoản TrustBook')
  expect(wrapper.find('[role=tablist]').exists()).toBe(false)
  expect(wrapper.find('input[type=password]').exists()).toBe(false)
  await wrapper.findAll('button').filter(b => b.text() === 'Gửi mã xác thực').at(0).trigger('click')
  await flush()
  expect(request.post).toHaveBeenCalledWith('/commerce/registration/code', { email: '', purpose: 'signup' }, { localErrors: true })
  const code = wrapper.find('input[autocomplete="one-time-code"]')
  expect(code.attributes('inputmode')).toBe('numeric')
  expect(code.attributes('maxlength')).toBe('6')
  expect(wrapper.text()).toContain('Nếu email hợp lệ, mã đã được gửi')
  // The resend button waits 60 seconds.
  expect(wrapper.findAll('button').filter(b => b.text().startsWith('Gửi lại mã sau')).length).toBe(1)
})

async function registerForm() {
  const wrapper = await mountAt('/dang-ky?plan=Basic&months=6')
  await wrapper.find('input[type=email]').setValue('moi@example.test')
  await wrapper.findAll('button').filter(b => b.text() === 'Gửi mã xác thực').at(0).trigger('click')
  await flush()
  return wrapper
}

test('ô mã chỉ giữ 6 chữ số, kể cả khi dán cả câu', async() => {
  const wrapper = await registerForm()
  const code = wrapper.find('input[autocomplete="one-time-code"]')
  await code.setValue('12 34-56 78')
  expect(code.element.value).toBe('123456')
  await code.trigger('paste', { clipboardData: { getData: () => 'Mã của bạn: 654 321' }})
  expect(wrapper.vm.code).toBe('654321')
})

test('tạo tài khoản bắt buộc đồng ý điều khoản và gửi kèm gói đã chọn', async() => {
  const wrapper = await registerForm()
  await wrapper.find('input[autocomplete="one-time-code"]').setValue('123456')
  await wrapper.find('input[autocomplete="name"]').setValue('Người mua')
  await wrapper.find('input[autocomplete="new-password"]').setValue('mot-mat-khau-dai')
  await wrapper.find('form').trigger('submit')
  await flush()
  expect(request.post).not.toHaveBeenCalledWith('/commerce/registration/confirm', expect.anything(), expect.anything())
  expect(wrapper.find('[role=status]').text()).toContain('Cần đồng ý Điều khoản sử dụng')
  const terms = wrapper.findAll('input[type=checkbox]').at(0)
  await terms.setChecked(true)
  await wrapper.find('form').trigger('submit')
  await flush()
  expect(request.post).toHaveBeenCalledWith('/commerce/registration/confirm', expect.objectContaining({
    email: 'moi@example.test', code: '123456', terms: true, plan: 'Basic', months: 6, phone: '' }), { localErrors: true })
})

test('độ mạnh mật khẩu chỉ hiện bằng chữ', async() => {
  const wrapper = await registerForm()
  const input = wrapper.find('input[autocomplete="new-password"]')
  await input.setValue('ngan')
  expect(wrapper.find('.account__strength').text()).toBe('Yếu')
  await input.setValue('mot-mat-khau-dai')
  expect(wrapper.find('.account__strength').text()).toBe('Được')
  await input.setValue('Mot-Mat-Khau-Dai-2026')
  expect(wrapper.find('.account__strength').text()).toBe('Mạnh')
})

test('Quên mật khẩu đặt lại bằng mã rồi đăng nhập bằng email', async() => {
  const dispatch = jest.fn().mockResolvedValue()
  const wrapper = await mountAt('/dang-ky?mode=dat-lai', dispatch)
  expect(wrapper.find('h1').text()).toBe('Đặt lại mật khẩu')
  expect(wrapper.text()).toContain('tài khoản kế toán có email')
  await wrapper.find('input[type=email]').setValue('cu@example.test')
  await wrapper.findAll('button').filter(b => b.text() === 'Gửi mã').at(0).trigger('click')
  await flush()
  expect(request.post).toHaveBeenCalledWith('/commerce/registration/code', { email: 'cu@example.test', purpose: 'reset' }, { localErrors: true })
  expect(wrapper.find('input[autocomplete="name"]').exists()).toBe(false)
  expect(wrapper.findAll('input[type=checkbox]').length).toBe(0)
  await wrapper.find('input[autocomplete="one-time-code"]').setValue('111111')
  await wrapper.find('input[autocomplete="new-password"]').setValue('mot-mat-khau-dai')
  await wrapper.find('form').trigger('submit')
  await flush()
  expect(request.post).toHaveBeenCalledWith('/commerce/registration/confirm', { email: 'cu@example.test', code: '111111', password: 'mot-mat-khau-dai' }, { localErrors: true })
  expect(dispatch).toHaveBeenCalledWith('user/login', { username: 'cu@example.test', password: 'mot-mat-khau-dai', quiet: true })
})

test('liên kết Đăng nhập giữ gói và địa chỉ quay lại', async() => {
  const wrapper = await mountAt('/dang-ky?plan=Basic&months=6&redirect=%2Fportal%2Fservice')
  const link = wrapper.findAll('a').filter(a => a.text() === 'Đăng nhập tài khoản đã có').at(0)
  expect(link.attributes('href')).toBe('#/dang-nhap?redirect=%2Fportal%2Fservice&plan=Basic&months=6')
})

test('khi chưa mở đăng ký thì chỉ còn lối sang trang đăng nhập', async() => {
  request.get.mockResolvedValue({ available: false })
  const wrapper = await mountAt('/dang-ky')
  expect(wrapper.find('input[type=email]').exists()).toBe(false)
  expect(wrapper.text()).toContain('Đăng ký bằng email đang tạm dừng')
  expect(wrapper.findAll('a').filter(a => a.text() === 'Đăng nhập tài khoản đã có').length).toBe(1)
})
