import { shallowMount } from '@vue/test-utils'
import Drafts from '@/views/portal/Drafts'
import { voucherContext } from '@/views/portal/voucher-session'
import { setUnit } from '@/utils/work-unit'
import request from '@/utils/request'
import { readWork, saveWork } from '@/views/portal/work'
import { voucherStore } from '../voucher-store'

jest.mock('@/utils/request', () => ({ get: jest.fn(), post: jest.fn() }))
jest.mock('@/utils/work-unit', () => ({ setUnit: jest.fn(), selectedUnit: () => 'm', selectedYear: () => '2026' }))
jest.mock('@/views/portal/work', () => ({ dateToday: () => '2026-01-01', readWork: jest.fn(), saveWork: jest.fn() }))
jest.mock('@/views/portal/voucher-session', () => ({ voucherContext: jest.fn(), registerWorkGuard: jest.fn(), releaseWorkGuard: jest.fn() }))

// A voucher dated in 2026 but drafted while 2025 was the working year is listed by date in the 2026 voucher book.
const draft = (id, year, date = '2026-12-01') => ({ id, version: 1, title: 'Phiếu ' + id, date,
  details: { kind: 'Chứng từ ghi sổ', year, inputDate: date.split('-').reverse().join('/'), inputTitle: 'Phiếu ' + id, schemaVersion: 5,
    currency: 'VND', entries: [{ key: id, amount: '1000', inputAmount: '1.000' }] }})

let wrapper
let vm
let rows
let reload
const location = window.location

beforeAll(() => {
  Object.defineProperty(window, 'crypto', { configurable: true, value: { randomUUID: () => 'line-' + Math.random() }})
})
beforeEach(() => {
  jest.clearAllMocks()
  reload = jest.fn()
  delete window.location
  window.location = { reload, hash: '' }
  voucherContext.mockReturnValue({ owner: 'u', mst: 'm', year: '2026' })
  rows = [draft('now', '2026'), draft('old', '2025'), draft('gone', '2024', '2026-11-02'), draft('blank', '')]
  readWork.mockImplementation(async() => rows)
  request.get.mockImplementation(async path => path === '/portal/access/units' ? [{ mst: 'm', name: 'Đơn vị thử', years: '2026,2025' }]
    : path === '/portal/settings/vouchers' ? { numbering: 'on_approve' } : path === '/dm/accounts' ? { items: [] } : [])
})
afterEach(() => {
  wrapper.destroy()
  window.location = location
})

async function open(query = {}) {
  wrapper = shallowMount(Drafts, { store: voucherStore(), stubs: ['router-link', 'el-dialog'], mocks: {
    $route: { query, path: '/portal/drafts' }, $message: { success: jest.fn() },
    $router: { push: jest.fn(), replace: jest.fn(), resolve: jest.fn(to => ({ href: '#/portal/drafts?id=' + to.query.id })) }
  }})
  vm = wrapper.vm
  await new Promise(resolve => setTimeout(resolve, 0))
}
const notice = () => wrapper.find('[data-testid="draft-other-year"]')
const otherRows = () => wrapper.findAll('[data-testid="other-year-row"]').wrappers.map(row => row.text())

test('a draft of another year is explained, not reported missing, and nothing is opened or saved', async() => {
  await open({ id: 'old' })
  expect(vm.error).toBe('')
  expect(vm.draft).toBeNull()
  expect(notice().text()).toContain('lập khi đang chọn năm làm việc 2025')
  expect(notice().text()).toContain('bạn đang ở năm 2026')
  expect(saveWork).not.toHaveBeenCalled()
})

test('one click switches to the year of the draft and reloads on it', async() => {
  const replace = jest.spyOn(window.history, 'replaceState')
  await open({ id: 'old' })
  notice().find('button').trigger('click')
  await new Promise(resolve => setTimeout(resolve, 0))
  expect(setUnit).toHaveBeenCalledWith('m', '2025')
  expect(replace.mock.calls[replace.mock.calls.length - 1][2]).toBe('#/portal/drafts?id=old')
  expect(reload).toHaveBeenCalled()
  expect(saveWork).not.toHaveBeenCalled()
  replace.mockRestore()
})

test('a year the unit no longer has offers no switch and says why', async() => {
  await open({ id: 'gone' })
  expect(notice().text()).toContain('2024')
  expect(notice().text()).toContain('không còn quyền')
  expect(notice().find('button').exists()).toBe(false)
})

test('the draft list does not silently hide drafts of other years', async() => {
  await open()
  expect(vm.visibleRows.map(row => row.id)).toEqual(['now', 'blank'])
  const text = otherRows()
  expect(text).toHaveLength(2)
  expect(text[0]).toContain('Phiếu old')
  expect(text[0]).toContain('Chuyển sang năm 2025 và mở')
  expect(text[1]).toContain('Lập ở năm 2024')
  expect(text[1]).not.toContain('Chuyển sang')
})

test('the period filter of the list also applies to the other years', async() => {
  await open({ from: '2026-12-01', to: '2026-12-31' })
  expect(otherRows()).toHaveLength(1)
})

test('a draft without a year opens in the working year as before', async() => {
  await open({ id: 'blank' })
  expect(vm.draft.id).toBe('blank')
  expect(notice().exists()).toBe(false)
})

test('without a working year the drafts are still listed', async() => {
  voucherContext.mockReturnValue({ owner: 'u', mst: 'm', year: '' })
  await open({ id: 'old' })
  expect(notice().text()).toContain('chưa chọn năm làm việc')
  expect(otherRows()).toHaveLength(3)
})

test('unsaved changes are asked about before the year is switched', async() => {
  await open({ id: 'now' })
  vm.draft.title = 'đang sửa'
  const switching = vm.openInYear(rows[1])
  await new Promise(resolve => setTimeout(resolve, 0))
  vm.finishLeave('stay')
  await switching
  expect(setUnit).not.toHaveBeenCalled()
  expect(reload).not.toHaveBeenCalled()
  expect(vm.draft.title).toBe('đang sửa')
})

test('an unknown id still says the draft was not found', async() => {
  await open({ id: 'nothing' })
  expect(vm.error).toBe('Không tìm thấy bản nháp trong đơn vị và năm đã chọn.')
  expect(notice().exists()).toBe(false)
})

test('a conflicting copy saved under another year is not taken into this year', async() => {
  await open({ id: 'now' })
  vm.conflict = draft('now', '2025')
  vm.$confirm = () => Promise.resolve()
  vm.replaceConflict()
  await new Promise(resolve => setTimeout(resolve, 0))
  expect(vm.draft).toBeNull()
  expect(notice().text()).toContain('2025')
})

test('a date outside the working year is still saved, and the screen says where the draft is kept', async() => {
  await open({ id: 'now' })
  vm.draft.date = '01/12/2025'
  await vm.$nextTick()
  expect(wrapper.text()).toContain('Nháp vẫn lưu được và nằm ở năm làm việc 2026')
  saveWork.mockImplementation(async(_, item) => ({ ...item, version: 2 }))
  await vm.save()
  expect(saveWork.mock.calls[0][1].details.year).toBe('2026')
})
