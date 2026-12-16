// The partner catalog list. Replaces the tests of the two former screens (tbldmkhachhang, tbldmnhacungcap),
// which FEAT-PARTNER-MERGE-01 merged into one (SPEC section 6): same search, paging and stale answer cases.
jest.mock('@/utils/request', () => ({ get: jest.fn(), post: jest.fn() }))
// The router pulls in the app layout and its store, which need webpack. A real vue-router would also replace
// the $route each test provides, so only the route table is read.
jest.mock('@/layout', () => ({}))
jest.mock('vue-router', () => {
  function Router() {}
  Router.install = () => {}
  return Router
})
jest.mock('@/views/portal/voucher-session', () => ({ registerWorkGuard: jest.fn(), releaseWorkGuard: jest.fn() }))

import { shallowMount } from '@vue/test-utils'
import request from '@/utils/request'
import { registerWorkGuard } from '@/views/portal/voucher-session'
import Partners from '@/views/danhmucchung/dm-doi-tac/index.vue'
import { constantRoutes, asyncRoutes } from '@/router'
import { unitPath } from '@/utils/work-unit'
import { navigation } from '@/layout/components/Sidebar/navigation'

const flush = () => new Promise(resolve => setTimeout(resolve))
const response = (items, total = items.length) => ({ data: { items, total }})
const stubs = {
  CatalogPage: { template: '<div><slot name="actions" /><slot /></div>' },
  'router-link': { props: ['to'], template: '<a :data-to="to"><slot /></a>' },
  'el-table': true, 'el-table-column': true
}

let wrapper
let vm
let route
const router = { replace: jest.fn() }
const message = { success: jest.fn(), error: jest.fn() }
const confirm = jest.fn(async() => 'confirm')

async function open(query = {}) {
  route = { path: '/dm-doi-tac', query }
  wrapper = shallowMount(Partners, { stubs, mocks: { $route: route, $router: router, $message: message, $confirm: confirm }, directives: { loading: {}}})
  vm = wrapper.vm
  await flush()
}
const searches = () => request.post.mock.calls.filter(([url]) => /\/dm\/search$/.test(url)).map(call => call[1])

beforeEach(() => {
  jest.clearAllMocks()
  request.post.mockResolvedValue(response([{ id: 'DT00001', ten_congty: 'A', trang_thai: 1, khach_hang: true }], 15))
  request.get.mockResolvedValue({ total: 0, may_merge: true, rows: [] })
})
afterEach(() => wrapper && wrapper.destroy())

test.each([['', undefined], ['customer', 'customer'], ['supplier', 'supplier'], ['other', undefined]])(
  'tải danh mục chung theo vai trò "%s" trên đường dẫn', async(query, role) => {
    await open(query ? { role: query } : {})
    const payload = { table_code: 'tblkhachhang_nhacungcap', page: 1, pageSize: 10 }
    if (role) payload.role = role
    expect(searches()).toEqual([payload])
  })

test.each(['  thử 7  ', '9900000007', '   '])('tìm từ trang đầu với "%s"', async query => {
  await open()
  vm.pagination.page = 2
  vm.searchQuery = query
  request.post.mockClear()
  await vm.handleSearch()
  const payload = { table_code: 'tblkhachhang_nhacungcap', page: 1, pageSize: 10 }
  if (query.trim()) payload.keyword = query.trim()
  expect(searches()).toEqual([payload])
  expect(vm.pagination).toMatchObject({ page: 1, total: 15 })
})

test('bỏ qua cả dữ liệu lẫn lỗi cũ khi yêu cầu mới đang tải', async() => {
  await open()
  vm.partners = [{ id: 1 }]
  vm.pagination.total = 11
  let finish
  request.post.mockReset()
  request.post.mockResolvedValueOnce(response([{ id: 2 }]))
    .mockRejectedValueOnce(new Error('old'))
    .mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
  const first = vm.fetchPartners()
  const second = vm.fetchPartners()
  const latest = vm.handleSearch()
  await Promise.all([first, second])
  expect(vm.loading).toBe(true)
  expect(vm.partners).toEqual([{ id: 1 }])
  expect(vm.pagination.total).toBe(11)
  expect(vm.error).toBe('')
  finish(response([{ id: 3 }]))
  await latest
  expect(vm.partners).toEqual([{ id: 3 }])
  expect(vm.loading).toBe(false)
})

test('trang vượt biên chỉ tải lại một lần với cùng từ khóa', async() => {
  await open()
  vm.pagination.page = 2
  vm.searchQuery = ' lọc '
  request.post.mockReset()
  request.post.mockResolvedValue(response([]))
  await vm.fetchPartners()
  expect(searches()).toEqual([2, 1].map(page => ({ table_code: 'tblkhachhang_nhacungcap', page, pageSize: 10, keyword: 'lọc' })))
  expect(vm.pagination.page).toBe(1)
  expect(vm.loading).toBe(false)
})

test('lỗi tải hiện tại chỗ, kèm nút tải lại', async() => {
  request.post.mockRejectedValue({ response: { status: 403, data: { code: 'not_allowed', message: 'Không có quyền' }}})
  await open()
  expect(wrapper.find('[role="alert"]').text()).toContain('Không có quyền')
  expect(vm.partners).toEqual([])
})

test.each([[true, 'Xem và ghép'], [false, 'Xem và so sánh']])('có gợi ý trùng thì báo một dòng, quản trị %s', async(may, label) => {
  request.get.mockResolvedValue({ total: 3, may_merge: may, rows: [{}] })
  await open()
  expect(request.get).toHaveBeenCalledWith(expect.stringMatching(/\/portal\/partner-merges$/), expect.objectContaining({ params: { tab: 'suggested', page: 1, size: 1 }, localErrors: true, background: true }))
  expect(wrapper.find('.partner-suggest').text()).toContain('Có 3 nhóm đối tác có thể trùng.')
  expect(wrapper.find('.partner-suggest a').text()).toBe(label)
  expect(wrapper.find('.partner-suggest a').attributes('data-to')).toBe('/dm-doi-tac/ghep')
})

test('không đọc được gợi ý thì danh mục vẫn dùng được', async() => {
  request.get.mockRejectedValue(new Error('offline'))
  await open()
  expect(wrapper.find('.partner-suggest').exists()).toBe(false)
  expect(vm.partners.length).toBe(1)
  expect(message.error).not.toHaveBeenCalled()
})

test('nút lọc đổi đường dẫn, không tự đổi dữ liệu', async() => {
  await open()
  await wrapper.find('[data-role="supplier"]').trigger('click')
  expect(router.replace).toHaveBeenCalledWith({ path: '/dm-doi-tac', query: { role: 'supplier' }})
})

test.each([[1, 0, 'Ngừng dùng'], [0, 1, 'Dùng lại']])('đổi trạng thái %s sang %s sau khi xác nhận', async(from, to, verb) => {
  await open()
  request.post.mockClear()
  await vm.changeStatus({ id: 'DT00001', ten_congty: 'A', trang_thai: from })
  expect(confirm).toHaveBeenCalledWith(expect.stringContaining(verb + ' đối tác "A" (mã DT00001)?'), expect.any(String), expect.any(Object))
  expect(request.post).toHaveBeenNthCalledWith(1, expect.stringMatching(/\/dm\/update-status$/), { table_code: 'tblkhachhang_nhacungcap', id: 'DT00001', trang_thai: to }, { localErrors: true })
})

test('hủy xác nhận thì không đổi trạng thái', async() => {
  await open()
  request.post.mockClear()
  confirm.mockRejectedValueOnce('cancel')
  await vm.changeStatus({ id: 'DT00001', trang_thai: 1 })
  expect(request.post).not.toHaveBeenCalled()
})

test('thẻ đang nhập dở thì hỏi trước khi rời, đổi đơn vị hoặc năm', async() => {
  await open()
  expect(registerWorkGuard).toHaveBeenCalledWith(vm.mayLeave)
  expect(await vm.mayLeave()).toBe(true)
  const refs = vm.$refs
  refs.form = { dirty: true }
  confirm.mockRejectedValueOnce('cancel')
  expect(await vm.mayLeave()).toBe(false)
  expect(await vm.mayLeave()).toBe(true)
  delete refs.form
})

test('mở đối tác trùng mã số thuế bằng đúng mã, không lấy mã chỉ chứa chuỗi đó', async() => {
  await open()
  request.post.mockReset()
  request.post.mockResolvedValueOnce(response([{ id: '15' }, { id: '5', ten_congty: 'Đúng' }]))
  await vm.openExisting('5')
  expect(searches()).toEqual([{ table_code: 'tblkhachhang_nhacungcap', page: 1, pageSize: 500, keyword: '5' }])
  expect(vm.panel).toMatchObject({ mode: 'edit', partner: { id: '5', ten_congty: 'Đúng' }})
})

describe('đường dẫn đã lưu', () => {
  const all = routes => routes.reduce((list, r) => list.concat(r, all(r.children || [])), [])
  const routes = all(constantRoutes.concat(asyncRoutes))
  test.each([['/dm-khach-hang', 'customer', 'tbldmkhachhang'], ['/dm-nha-cung-cap', 'supplier', 'tbldmnhacungcap']])(
    '%s mở danh mục chung với đúng bộ lọc', (path, role, name) => {
      const old = routes.find(r => r.path === path)
      expect(old.name).toBe(name)
      expect(old.redirect({ query: { search: 'a' }})).toEqual({ path: '/dm-doi-tac', query: { search: 'a', role }})
    })
  test('màn Ghép là trang ẩn nằm dưới menu Đối tác', () => {
    expect(routes.find(r => r.path === '/dm-doi-tac/ghep')).toMatchObject({ hidden: true, meta: { activeMenu: '/dm-doi-tac' }})
  })
  test('địa chỉ màn Đối tác cũ cũng sang màn mới', () => {
    expect(routes.find(r => r.path === '/portal/partners').redirect({ query: { search: 'x' }})).toEqual({ path: '/dm-doi-tac', query: { search: 'x' }})
  })
  test('người được ủy quyền vẫn vào được cả đường dẫn cũ và mới', () => {
    for (const path of ['/dm-doi-tac', '/dm-doi-tac/ghep', '/dm-khach-hang', '/dm-nha-cung-cap']) expect(unitPath(path)).toBe(true)
  })
  test('menu Đối tác trỏ về màn mới', () => {
    for (const delegated of ['', '0101234567']) {
      const children = navigation(delegated).find(item => item.path === '/dm').children.map(item => item.path)
      expect(children).toContain('/dm-doi-tac')
      expect(children).not.toContain('/portal/partners')
    }
  })
})
