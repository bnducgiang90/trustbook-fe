import { mount, createLocalVue } from '@vue/test-utils'
import VueRouter from 'vue-router'
import ElementUI from 'element-ui'
import ServiceTabs from '@/views/commerce/service/ServiceTabs.vue'

async function mountAt(path) {
  const localVue = createLocalVue()
  localVue.use(VueRouter)
  localVue.use(ElementUI)
  const router = new VueRouter({ routes: [{ path: '*', component: { render: () => null }}] })
  await router.push(path)
  const wrapper = mount(ServiceTabs, { localVue, router, scopedSlots: {
    orders: '<p>đơn</p>', units: '<p>đơn vị</p>', members: '<p>thành viên</p>', support: '<p>hỗ trợ</p>' }})
  return { wrapper, router }
}

test('tab mở theo ?tab= và ghi lại khi đổi tab', async() => {
  const { wrapper, router } = await mountAt('/portal/service?workspace=w1&tab=units')
  expect(wrapper.vm.active).toBe('units')
  wrapper.vm.pick({ name: 'support' })
  await wrapper.vm.$nextTick()
  expect(router.currentRoute.query).toEqual({ workspace: 'w1', tab: 'support' })
  expect(wrapper.vm.active).toBe('support')
  expect(wrapper.emitted('change')[0]).toEqual(['support'])
})

test('tab không hợp lệ hoặc thiếu thì mở Đơn hàng và thanh toán', async() => {
  expect((await mountAt('/portal/service?tab=khac')).wrapper.vm.active).toBe('orders')
  const { wrapper } = await mountAt('/portal/service?order=o1')
  expect(wrapper.vm.active).toBe('orders')
  expect(wrapper.text()).toContain('Đơn hàng và thanh toán')
})
