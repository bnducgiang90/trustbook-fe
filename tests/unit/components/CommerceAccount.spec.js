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

test('liên kết Đăng ký mở sẵn tab Tạo tài khoản', async() => {
  const wrapper = await mountAt('/tai-khoan-dich-vu?mode=dang-ky&plan=Mini&months=12')
  expect(wrapper.find('#tab-register').attributes('aria-selected')).toBe('true')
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
  const wrapper = await mountAt('/tai-khoan-dich-vu?mode=dang-ky&plan=Basic&months=6')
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

test('Quên mật khẩu mở chế độ đặt lại riêng, chỉ có mã và mật khẩu mới', async() => {
  const wrapper = await mountAt('/tai-khoan-dich-vu')
  await wrapper.findAll('button').filter(b => b.text() === 'Đặt lại bằng mã gửi qua email').at(0).trigger('click')
  expect(wrapper.find('h1').text()).toBe('Đặt lại mật khẩu')
  expect(wrapper.find('[role=tablist]').exists()).toBe(false)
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
  await wrapper.findAll('button').filter(b => b.text() === 'Quay lại đăng nhập').at(0).trigger('click')
  expect(wrapper.find('#tab-login').attributes('aria-selected')).toBe('true')
})

test('sai mật khẩu báo ngay dưới form, không bật thông báo chung, và mời tạo tài khoản', async() => {
  const dispatch = jest.fn().mockRejectedValue({ response: { status: 403 }})
  const wrapper = await mountAt('/tai-khoan-dich-vu', dispatch)
  expect(wrapper.find('#tab-login').attributes('aria-selected')).toBe('true')
  await wrapper.find('input[type=email]').setValue('moi@example.test')
  await wrapper.find('input[type=password]').setValue('sai-mat-khau')
  await wrapper.find('form').trigger('submit')
  await flush()
  expect(dispatch).toHaveBeenCalledWith('user/login', expect.objectContaining({ username: 'moi@example.test', quiet: true }))
  expect(wrapper.find('[role=status]').text()).toContain('Email hoặc mật khẩu chưa đúng')
  await wrapper.findAll('button').filter(b => b.text() === 'Tạo tài khoản với email này').at(0).trigger('click')
  expect(wrapper.find('#tab-register').attributes('aria-selected')).toBe('true')
  expect(wrapper.find('input[type=email]').element.value).toBe('moi@example.test')
})

test('khi chưa mở đăng ký thì chỉ còn đăng nhập', async() => {
  request.get.mockResolvedValue({ available: false })
  const wrapper = await mountAt('/tai-khoan-dich-vu?mode=dang-ky')
  expect(wrapper.find('[role=tablist]').exists()).toBe(false)
  expect(wrapper.find('input[type=password]').exists()).toBe(true)
})
