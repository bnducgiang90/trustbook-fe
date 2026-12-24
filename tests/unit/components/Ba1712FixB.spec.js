// FEAT-BA-1712 / TASK-BA-1712-FIX-B: the way into sample data is hidden (P2-02) and an emptied
// asset number is saved as null (D-01).
jest.mock('@/utils/request', () => ({ get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() }))
jest.mock('@/utils/work-unit', () => ({
  setUnit: jest.fn(), selectedUnit: () => '9900000001', selectedYear: () => '2025', unassigned: () => false, defaultYear: jest.fn()
}))

import { createLocalVue, mount, shallowMount } from '@vue/test-utils'
import ElementUI from 'element-ui'
import request from '@/utils/request'
import * as policy from '@/views/commerce/trial/trial-policy'
import { getSampleContext, setSampleContext, clearSampleContext } from '@/views/commerce/trial/sample-context'
import PlanStatus from '@/views/commerce/service/PlanStatus.vue'
import Service from '@/views/commerce/Service.vue'
import Dashboard from '@/views/portal/Dashboard.vue'
import SubscriptionBanner from '@/layout/components/SubscriptionBanner.vue'
import AssetForm from '@/views/danhmucchung/dm-taisan/components/AssetForm.vue'
import WarehouseGroups from '@/views/danhmucchung/dm-khohang/NhomHangList.vue'

const flush = () => new Promise(resolve => setTimeout(resolve))

beforeEach(() => {
  jest.clearAllMocks()
  request.get.mockReset()
  request.get.mockResolvedValue([])
  request.post.mockReset()
  request.post.mockResolvedValue({})
  clearSampleContext()
})

describe('ẩn lối vào dữ liệu mẫu (P2-02)', () => {
  const progress = (sampleDone = false) => ({ milestones: 0, milestonesTotal: 5,
    nextStep: sampleDone ? 'Thêm vật tư hoặc đối tác đầu tiên vào danh mục.' : 'Mở không gian dữ liệu mẫu để làm quen nhanh.',
    items: [{ key: 'sample', label: 'Mở không gian dữ liệu mẫu', done: sampleDone }, { key: 'catalog', label: 'Tạo danh mục vật tư hoặc đối tác', done: false }] })
  const trial = { managed: true, trial: true, plan: 'Basic', workspace: 'w1', canBill: true, trialInfo: { state: 'active', daysRemaining: 11 }}

  const planStatus = () => mount(PlanStatus, { propsData: { space: { plan: 'Basic', trial: true, role: 'owner' }, canBill: true }, stubs: ['router-link'] })
  async function dashboard(trialProgress = progress()) {
    const wrapper = shallowMount(Dashboard, { sync: false, directives: { loading: () => {} },
      stubs: ['router-link', 'row-action', 'revenue-cost-chart', 'onboarding-checklist', 'el-table', 'el-table-column'] })
    await flush()
    wrapper.setData({ trialStatus: trial, trialProgress })
    await wrapper.vm.$nextTick()
    return wrapper
  }
  const toggle = wrapper => wrapper.find('[data-testid="dashboard-sample-toggle"]')
  const nextStep = wrapper => wrapper.find('[data-testid="dashboard-trial-next-step"]').text()

  test('không còn nút vào dữ liệu mẫu ở Gói dịch vụ và Tổng quan', async() => {
    expect(planStatus().find('[data-testid="trial-sample-btn"]').exists()).toBe(false)
    expect(toggle(await dashboard()).exists()).toBe(false)
  })

  test('bật lại cờ thì hai nút và câu cũ hiện lại', async() => {
    policy.TRIAL_SAMPLE.entry = true
    try {
      expect(planStatus().find('[data-testid="trial-sample-btn"]').exists()).toBe(true)
      const wrapper = await dashboard()
      expect(toggle(wrapper).text()).toBe('Mở dữ liệu mẫu')
      expect(nextStep(wrapper)).toContain('Mở không gian dữ liệu mẫu')
    } finally {
      policy.TRIAL_SAMPLE.entry = false
    }
  })

  test('người đang ở chế độ mẫu vẫn quay lại dữ liệu thật được', async() => {
    setSampleContext({ workspaceId: 'w1', token: 't1', plan: 'Basic' })
    const wrapper = await dashboard()
    expect(toggle(wrapper).text()).toBe('Quay lại dữ liệu thật')
    expect(wrapper.find('[data-testid="dashboard-sample-banner"] button').exists()).toBe(true)
    const banner = shallowMount(SubscriptionBanner, { stubs: ['router-link'] })
    await flush()
    await banner.find('[data-testid="sample-mode-banner"] button').trigger('click')
    await flush()
    expect(getSampleContext()).toBeNull()
  })

  test('bước tiếp theo không chỉ tới nút đã ẩn', async() => {
    expect(nextStep(await dashboard())).toContain('Tạo danh mục vật tư hoặc đối tác')
    expect(nextStep(await dashboard())).not.toContain('dữ liệu mẫu')
    expect(nextStep(await dashboard(progress(true)))).toContain('Thêm vật tư hoặc đối tác đầu tiên vào danh mục.')
  })

  test('danh sách tiến độ ở Gói dịch vụ ghi rõ mục mẫu tạm chưa mở', async() => {
    const wrapper = shallowMount(Service, { sync: false, mocks: { $route: { query: {}, path: '/portal/service' }, $router: { replace: jest.fn() }}, stubs: ['router-link'] })
    await flush()
    wrapper.setData({ loaded: true, spaces: [{ id: 'w1', plan: 'Basic', trial: true, role: 'member' }], selected: 'w1',
      details: { orders: [], units: [], members: [], invitations: [] }, trialProgress: progress() })
    await wrapper.vm.$nextTick()
    const card = wrapper.find('[data-testid="trial-progress-card"]')
    expect(card.text()).not.toContain('Bước tiếp theo: Mở không gian dữ liệu mẫu')
    expect(card.findAll('[data-testid="trial-milestone-items"] li').at(0).text()).toContain('Mở không gian dữ liệu mẫu (tạm chưa mở)')
  })

  test('mốc thông báo đầu không hứa không gian dữ liệu mẫu', () => {
    expect(policy.TRIAL_IN_APP_MILESTONES[0].title).toBe('Bắt đầu dùng thử')
  })
})

describe('xóa trắng ô số tài sản gửi null (D-01)', () => {
  const localVue = createLocalVue()
  localVue.use(ElementUI)
  const row = extra => ({ mst: '9900000001', sohieutk: '2112', ma_kho: 'K1', ma_nhom: 'MM', ma_taisan: 'TS01', ten_taisan: 'Máy in', trang_thai: 1,
    nam_sanxuat: 2020, soluong_dauky: 1, nguyengia: 45000000, haomon_luyke: 9000000, giatri_conlai: 36000000, so_nam_phanbo: 3, sothang_phanbo: 36, ...extra })
  const numbers = ['nam_sanxuat', 'soluong_dauky', 'nguyengia', 'haomon_luyke', 'giatri_conlai', 'so_nam_phanbo', 'sothang_phanbo']

  async function open(stored, props = {}) {
    const wrapper = mount(AssetForm, { localVue, propsData: { visible: false, isEdit: true, assetData: stored, ...props }, stubs: ['account-select'] })
    wrapper.setProps({ visible: true })
    await flush()
    return wrapper
  }
  const input = (wrapper, prop) => wrapper.find('label[for="' + prop + '"]').element.parentElement.querySelector('input')
  async function type(wrapper, prop, value) {
    const box = input(wrapper, prop)
    box.value = value
    box.dispatchEvent(new Event('input'))
    box.dispatchEvent(new Event('change'))
    await flush()
  }
  async function save(wrapper) {
    await wrapper.vm.handleSubmit()
    return request.post.mock.calls[request.post.mock.calls.length - 1][1]
  }

  test('danh mục tài sản: ô xóa trắng gửi null, ô không đụng giữ số', async() => {
    const wrapper = await open(row())
    for (const prop of numbers) await type(wrapper, prop, '')
    const sent = await save(wrapper)
    for (const prop of numbers) expect(sent).toHaveProperty(prop, null)
    const untouched = await save(await open(row()))
    expect(untouched).toMatchObject({ nguyengia: 45000000, sothang_phanbo: 36, nam_sanxuat: 2020 })
  })

  test('danh mục tài sản: số đang trống mở lại vẫn trống, số 0 vẫn là 0', async() => {
    const empty = Object.fromEntries(numbers.map(prop => [prop, null]))
    const wrapper = await open(row(empty))
    for (const prop of numbers) expect([prop, input(wrapper, prop).value]).toEqual([prop, ''])
    expect(input(await open(row({ nguyengia: 0 })), 'nguyengia').value).toBe('0')
  })

  test('danh mục tài sản: ô đang khóa gửi nguyên số đang lưu', async() => {
    const sent = await save(await open(row({ haomon_luyke: null, soluong_dauky: 1.5 }), { openingFigures: { editable: false, firstYear: 2023, startDate: '2023-01-01' }}))
    expect(sent).toMatchObject({ soluong_dauky: 1.5, nguyengia: 45000000, haomon_luyke: null })
  })

  test('ngăn tài sản trong kho: mở ô trống, xóa trắng gửi null', async() => {
    const list = { taiSanDrawer: {}, $refs: { taiSanForm: { validate: run => run(true) }}, $message: { success: jest.fn(), error: jest.fn() }, fetchTaiSan: jest.fn() }
    WarehouseGroups.methods.openTaiSanForm.call(list, true, row({ nguyengia: null, haomon_luyke: 0, sothang_phanbo: null }))
    expect(list.taiSanDrawer.formData.nguyengia).toBeUndefined()
    expect(list.taiSanDrawer.formData.haomon_luyke).toBe(0)
    // What el-input-number leaves after the box is emptied.
    list.taiSanDrawer.formData.giatri_conlai = undefined
    await WarehouseGroups.methods.submitTaiSanForm.call(list)
    await flush()
    const sent = request.post.mock.calls[0][1]
    expect(sent).toMatchObject({ nguyengia: null, giatri_conlai: null, sothang_phanbo: null, haomon_luyke: 0, soluong_dauky: 1 })
  })
})
