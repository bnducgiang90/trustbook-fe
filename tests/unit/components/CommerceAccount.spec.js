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
  expect(request.post).toHaveBeenCalledWith('/commerce/registration/code', { email: '' }, { localErrors: true })
  expect(wrapper.find('input[autocomplete="one-time-code"]').exists()).toBe(true)
  expect(wrapper.text()).toContain('Kiểm tra hộp thư')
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
