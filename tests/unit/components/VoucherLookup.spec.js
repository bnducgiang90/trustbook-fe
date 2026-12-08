import { mount, createLocalVue } from '@vue/test-utils'
import ElementUI from 'element-ui'
import VoucherLookup from '@/views/portal/VoucherLookup.vue'

const items = Array.from({ length: 100 }, (_, i) => ({ code: 'KH' + i, name: 'Khách ' + i, hint: '', matchCode: 'kh' + i, match: 'kh' + i + ' khach ' + i }))

beforeAll(() => { Element.prototype.scrollIntoView = Element.prototype.scrollIntoView || function() {} })

function open() {
  const localVue = createLocalVue()
  localVue.use(ElementUI)
  return mount(VoucherLookup, { localVue, propsData: { label: 'đối tác', items, busy: false, error: '' }, attachTo: document.body })
}

test('thanh phân trang: nút luôn có chỗ, khóa khi hết trang, ghi khoảng đang xem', async() => {
  const wrapper = open()
  // el-dialog renders its body on the next tick.
  await wrapper.vm.$nextTick()
  const nav = wrapper.find('nav[aria-label="Trang kết quả tra cứu"]')
  expect(nav.exists()).toBe(true)
  const [prev, next] = nav.findAll('button').wrappers
  expect(prev.text()).toBe('Trang trước')
  expect(prev.attributes('disabled')).toBe('disabled')
  expect(nav.text()).toContain('1 đến 40 trong 100, trang 1 trên 3')
  await next.trigger('click')
  expect(nav.text()).toContain('41 đến 80 trong 100, trang 2 trên 3')
  expect(wrapper.find('[aria-selected=true]').text()).toContain('KH40')
  await next.trigger('click')
  expect(nav.text()).toContain('81 đến 100 trong 100, trang 3 trên 3')
  expect(next.attributes('disabled')).toBe('disabled')
  await prev.trigger('click')
  expect(nav.text()).toContain('trang 2 trên 3')
  wrapper.destroy()
})

test('ít kết quả thì không có thanh phân trang', async() => {
  const wrapper = open()
  await wrapper.find('input[type=search]').setValue('KH9')
  expect(wrapper.find('nav').exists()).toBe(false)
  expect(wrapper.text()).toContain('11 kết quả')
  wrapper.destroy()
})
