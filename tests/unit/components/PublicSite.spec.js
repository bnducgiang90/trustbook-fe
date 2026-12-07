import { mount, createLocalVue } from '@vue/test-utils'
import VueRouter from 'vue-router'
import BrandMark from '@/views/commerce/site/BrandMark.vue'
import SiteHeader from '@/views/commerce/site/SiteHeader.vue'
import SiteFooter from '@/views/commerce/site/SiteFooter.vue'
import { routeExists } from '@/views/commerce/site/nav'
import { isIllustrative } from '@/views/commerce/site/catalog'

jest.mock('@/utils/request', () => ({ get: jest.fn() }))

function router(paths) {
  return new VueRouter({ routes: [...paths.map(path => ({ path, component: { render: () => null }})), { path: '*', component: { render: () => null }}] })
}
function mountWith(component, { paths = ['/trang-chu', '/goi-dich-vu'], token = '' } = {}) {
  const localVue = createLocalVue()
  localVue.use(VueRouter)
  return mount(component, { localVue, router: router(paths), mocks: { $store: { getters: { token }}}, attachToDocument: true })
}

describe('BrandMark', () => {
  test('logo đầy đủ có nếp gấp và nét chốt sổ màu son', () => {
    const svg = mount(BrandMark, { propsData: { size: 30 }}).find('svg')
    expect(svg.attributes('aria-label')).toBe('TrustBook Cloud')
    expect(svg.findAll('path').length).toBe(4)
    expect(svg.html()).toContain('#EF5A24')
  })
  test('cỡ dưới 20px bỏ nếp gấp và gộp nét đôi', () => {
    expect(mount(BrandMark, { propsData: { size: 16 }}).findAll('path').length).toBe(3)
  })
  test('kèm chữ thì biểu tượng chỉ để trang trí', () => {
    const wrapper = mount(BrandMark, { propsData: { wordmark: true }})
    expect(wrapper.find('svg').attributes('aria-hidden')).toBe('true')
    expect(wrapper.text()).toBe('TrustBook Cloud')
  })
})

describe('SiteHeader', () => {
  test('menu Giải pháp mở bằng nút và đóng bằng Esc', async() => {
    const wrapper = mountWith(SiteHeader)
    const trigger = wrapper.find('[aria-controls="tb-site-solutions"]')
    expect(trigger.attributes('aria-expanded')).toBe('false')
    trigger.trigger('click')
    await wrapper.vm.$nextTick()
    expect(trigger.attributes('aria-expanded')).toBe('true')
    expect(wrapper.findAll('#tb-site-solutions a').length).toBe(5)
    wrapper.find('header').trigger('keydown.esc')
    await wrapper.vm.$nextTick()
    expect(trigger.attributes('aria-expanded')).toBe('false')
    wrapper.destroy()
  })
  test('chưa đăng nhập thấy Đăng ký, đã đăng nhập thấy Vào ứng dụng', () => {
    expect(mountWith(SiteHeader).text()).toContain('Đăng ký')
    const signedIn = mountWith(SiteHeader, { token: 'x' })
    expect(signedIn.text()).toContain('Vào ứng dụng')
    expect(signedIn.text()).not.toContain('Đăng nhập')
  })
  test('Liên hệ trỏ về bảng giá khi chưa có trang liên hệ', () => {
    const link = mountWith(SiteHeader).findAll('a').filter(a => a.text() === 'Liên hệ').at(0)
    expect(link.attributes('href')).toContain('/goi-dich-vu#lien-he')
  })
})

describe('SiteFooter', () => {
  test('chỉ hiện liên kết pháp lý khi trang đã có', () => {
    expect(mountWith(SiteFooter).text()).not.toContain('Điều khoản')
    expect(mountWith(SiteFooter, { paths: ['/trang-chu', '/dieu-khoan'] }).text()).toContain('Điều khoản')
  })
})

describe('helpers', () => {
  test('routeExists bỏ qua trang 404', () => {
    const r = router(['/dieu-khoan'])
    expect(routeExists(r, '/dieu-khoan')).toBe(true)
    expect(routeExists(r, '/lien-he')).toBe(false)
  })
  test('giá minh họa khi còn phiên bản uat hoặc chưa có dữ liệu', () => {
    expect(isIllustrative([])).toBe(true)
    expect(isIllustrative([{ version: 'uat-1' }, { version: '2027-01' }])).toBe(true)
    expect(isIllustrative([{ version: '2027-01' }])).toBe(false)
  })
})
