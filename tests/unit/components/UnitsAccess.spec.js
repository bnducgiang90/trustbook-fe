jest.mock('@/utils/request', () => ({ get: jest.fn() }))
jest.mock('@/utils/work-unit', () => ({
  setUnit: jest.fn(), selectedUnit: () => '9900001010', selectedYear: () => '2025',
  unassigned: jest.fn(() => false), UNASSIGNED_PATHS: ['/portal/units'],
  defaultYear: jest.requireActual('@/utils/work-unit').defaultYear
}))
jest.mock('@/router', () => ({ beforeEach: jest.fn(), afterEach: jest.fn() }))
jest.mock('@/store', () => ({}))
jest.mock('@/utils/auth', () => ({ getToken: () => 'user' }))
jest.mock('@/utils/get-page-title', () => () => '')
jest.mock('nprogress/nprogress.css', () => ({}))
jest.mock('nprogress', () => ({ start: jest.fn(), done: jest.fn(), configure: jest.fn() }))
jest.mock('@/views/portal/work', () => ({ readWork: () => [] }))

import { mount } from '@vue/test-utils'
import request from '@/utils/request'
import { setUnit, unassigned } from '@/utils/work-unit'
import { bookAccessInfo, verifyUnitEntry } from '@/utils/unit-switch'
import Units from '@/views/portal/Units.vue'
import EnterBook from '@/views/portal/EnterBook.vue'
import UnitWorkload from '@/views/portal/UnitWorkload.vue'
import Dashboard from '@/views/portal/Dashboard.vue'
import Service from '@/views/commerce/Service.vue'
import router from '@/router'
import '@/permission'

const guard = router.beforeEach.mock.calls[0][0]
const home = { mst: '9900001010', years: '2026,2025', role: 'manager' }
const active = { mst: '9900001014', years: '2026,2025', role: 'accountant' }
const archived = { mst: '9900001011', years: '2026', book_status: 'archived', book_reason: 'Đã hết thời gian truy cập sổ.' }
const warning = jest.fn()
const reload = jest.fn()
const originalLocation = Object.getOwnPropertyDescriptor(window, 'location')
beforeAll(() => {
  Object.defineProperty(window, 'location', { configurable: true, value: { reload, get hash() { return originalLocation.get.call(window).hash }, set hash(value) { originalLocation.get.call(window).hash = value } }})
})
afterAll(() => Object.defineProperty(window, 'location', originalLocation))
beforeEach(() => {
  jest.clearAllMocks()
  request.get.mockReset()
  unassigned.mockReturnValue(false)
  sessionStorage.clear()
  window.location.hash = '#/portal/units'
})

async function renderUnits(units) {
  request.get.mockResolvedValueOnce(units)
  const wrapper = mount(Units, {
    mocks: { $message: { warning }, $store: { state: { user: { user: { user: {}}}}}},
    directives: { loading: () => {} },
    stubs: {
      'el-dialog': true, 'router-link': true, 'unit-workload': { template: '<aside />' },
      'el-table': { props: ['data'], render(h) { return h('section', this.$slots.default) } },
      'el-table-column': {
        props: ['label'],
        render(h) {
          const cell = this.$scopedSlots.default
          return h('div', { attrs: { title: this.label }}, cell ? this.$parent.data.map(row => cell({ row })) : [])
        }
      }
    }
  })
  await new Promise(resolve => setTimeout(resolve))
  return wrapper
}

test('vai trò và tình trạng sổ có cột riêng, lý do ngay dưới nhãn và khóa vẫn bấm được', async() => {
  const wrapper = await renderUnits([home, archived])
  expect(wrapper.find('[title="Vai trò"]').text()).toContain('Quản trị đơn vị')
  const status = wrapper.find('[title="Tình trạng sổ"]')
  expect(status.find('.tb-status--bad').text()).toBe('Hết hạn truy cập sổ')
  expect(status.find('.tb-status--bad').element.nextElementSibling.textContent).toBe(archived.book_reason)
  expect(wrapper.find('aside').exists()).toBe(true)
  request.get.mockResolvedValueOnce([home, archived])
  await wrapper.find('button[aria-label="Hết hạn truy cập sổ"]').trigger('click')
  await new Promise(resolve => setTimeout(resolve))
  expect(wrapper.find('[data-testid="unit-notice"]').text()).toContain(archived.book_reason)
  expect(setUnit).not.toHaveBeenCalled()
})

test('không tải công việc khi sổ hiện tại đã hết hạn truy cập', async() => {
  const wrapper = await renderUnits([{ ...archived, mst: home.mst }])
  expect(wrapper.find('aside').exists()).toBe(false)
})

test('sổ vừa hết hạn, giữ nguyên phiên, năm các dòng khác và chặn bấm đúp', async() => {
  const row = { ...active, mst: archived.mst }
  const { vm } = await renderUnits([home, row, active])
  vm.years[active.mst] = '2025'
  request.get.mockResolvedValueOnce([home, archived, active])
  await Promise.all([vm.choose(row), vm.choose(row)])
  expect(request.get).toHaveBeenCalledTimes(2)
  expect(request.get).toHaveBeenLastCalledWith('/portal/access/units', { localErrors: true })
  expect(vm.active).toBe(home.mst)
  expect(vm.activeYear).toBe('2025')
  expect(vm.years[active.mst]).toBe('2025')
  expect(vm.switching).toBe(false)
  expect(vm.notice).toContain(archived.mst)
  expect(warning).toHaveBeenCalledWith(vm.notice)
  expect(setUnit).not.toHaveBeenCalled()
  expect(reload).not.toHaveBeenCalled()
  expect(window.location.hash).toBe('#/portal/units')
})

test.each([['2026,2025', '2025'], ['2026', '2026']])('chọn năm hợp lệ từ %s', async(years, expected) => {
  const { vm } = await renderUnits([home, active])
  vm.years[active.mst] = '2025'
  request.get.mockResolvedValueOnce([{ ...active, years }])
  await vm.choose(active.mst)
  expect(setUnit).toHaveBeenCalledWith('9900001014', expected)
  expect(window.location.hash).toBe('#/dashboard')
  expect(reload).toHaveBeenCalledTimes(1)
})

test.each(['active', 'expired', 'read_only'])('vào được sổ %s', async status => {
  const unit = status === 'active' ? active : { ...active, book_status: status }
  expect(bookAccessInfo(unit)).toMatchObject({ status, canEnter: true })
  expect(await verifyUnitEntry(unit.mst, async() => [unit])).toMatchObject({ ok: true, unit })
})

test('từ chối khi mất quyền hoặc không xác minh được', async() => {
  expect(await verifyUnitEntry(active.mst, async() => [])).toMatchObject({ ok: false, code: 'unit_access_revoked' })
  request.get.mockRejectedValueOnce(new Error())
  expect(await verifyUnitEntry(active.mst)).toMatchObject({ ok: false, code: 'verify_failed' })
})

test('EnterBook giữ nguyên phiên và hiển thị lý do', async() => {
  request.get.mockResolvedValueOnce([archived])
  const vm = { mst: archived.mst }
  await EnterBook.created.call(vm)
  expect(vm.message).toBe(archived.book_reason)
  expect(vm.busy).toBe(false)
  expect(setUnit).not.toHaveBeenCalled()
})

test.each([Service.methods.openBook, UnitWorkload.methods.open])('kiểm tra lại quyền trước khi vào sổ từ %p', async open => {
  const vm = { $message: { warning }, month: '2026-01' }
  request.get.mockResolvedValueOnce([archived])
  await open.call(vm, { mst: archived.mst, opened: '2026-01-01' }, {})
  if (open === Service.methods.openBook) expect(vm.books).toEqual([archived])
  expect(warning).toHaveBeenCalledWith(archived.book_reason)
  expect(setUnit).not.toHaveBeenCalled()
})

test('enterOnlyUnit không tự chọn sổ duy nhất đã hết hạn truy cập', async() => {
  unassigned.mockReturnValue(true)
  request.get.mockResolvedValueOnce([archived])
  const next = jest.fn()
  await guard({ path: '/dashboard', meta: {}}, {}, next)
  expect(next).toHaveBeenCalledWith(expect.objectContaining({ path: '/portal/service' }))
  expect(setUnit).not.toHaveBeenCalled()
})

test('tổng quan giữ thông báo lỗi máy chủ', async() => {
  request.get.mockRejectedValueOnce({ response: { data: { message: archived.book_reason }}})
  const vm = {}
  await Dashboard.methods.load.call(vm)
  expect(vm.errorMessage).toBe(archived.book_reason)
})
