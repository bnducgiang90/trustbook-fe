import { mount, createLocalVue } from '@vue/test-utils'
import ElementUI from 'element-ui'
import VoucherLookup from '@/views/portal/VoucherLookup.vue'

const items = Array.from({ length: 100 }, (_, i) => ({ code: 'KH' + i, name: 'Khách ' + i, hint: '', matchCode: 'kh' + i, match: 'kh' + i + ' khach ' + i }))

beforeAll(() => { Element.prototype.scrollIntoView = Element.prototype.scrollIntoView || function() {} })

function open(props = {}) {
  const localVue = createLocalVue()
  localVue.use(ElementUI)
  return mount(VoucherLookup, { localVue, propsData: { ...props, label: 'đối tác', items, busy: false, error: '' }, attachTo: document.body })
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

test('lọc mã ban đầu và bỏ lọc kho', async() => {
  const wrapper = open({ initialTerm: 'KH92', filterNote: 'Kho 1', canShowAll: true })
  await wrapper.vm.$nextTick()
  expect(wrapper.vm.results).toEqual([items[92]])
  expect(wrapper.text()).toContain('Kho 1')
  wrapper.findAll('button').wrappers.find(b => b.text().includes('Xem tất cả')).trigger('click')
  expect(wrapper.emitted('show-all')).toHaveLength(1)
  wrapper.destroy()
})

test('nút Xem tất cả giữ chữ cũ cho vật tư, đổi được cho đối tác', async() => {
  const label = async props => {
    const wrapper = open({ canShowAll: true, ...props })
    await wrapper.vm.$nextTick()
    const text = wrapper.findAll('button').wrappers.map(b => b.text()).find(t => t.startsWith('Xem tất cả'))
    wrapper.destroy()
    return text
  }
  expect(await label()).toBe('Xem tất cả vật tư trong đơn vị')
  expect(await label({ showAllLabel: 'Xem tất cả đối tác' })).toBe('Xem tất cả đối tác')
})
