// FEAT-VOUCHER-ENTRY-01 section A: the voucher menu, its counts and the voucher list (AC-15 to AC-17).
import { mount, shallowMount, RouterLinkStub } from '@vue/test-utils'
import SidebarItem from '@/layout/components/Sidebar/SidebarItem'
import { navigation } from '@/layout/components/Sidebar/navigation'
import Documents from '@/views/portal/Documents'
import { KINDS } from '@/views/portal/voucher-fields'
import { voucherContext } from '@/views/portal/voucher-session'
import request from '@/utils/request'
import { voucherStore } from '../voucher-store'

jest.mock('@/utils/request', () => ({ get: jest.fn(), post: jest.fn() }))
jest.mock('@/views/portal/voucher-session', () => ({ voucherContext: jest.fn() }))

const flush = () => new Promise(resolve => setTimeout(resolve, 0))
const counts = [
  { kind: 'all', total: 7, draft: 2, pending: 3, approved: 0, posted: 2 },
  { kind: 'phieuchitienmat', total: 4, draft: 1, pending: 2, approved: 0, posted: 1 }
]
const group = navigation('').find(item => item.voucherGroup)

let wrapper
beforeEach(() => {
  jest.resetAllMocks()
  voucherContext.mockReturnValue({ owner: 'u', mst: 'M', year: '2026' })
  request.get.mockImplementation(async path => {
    if (path === '/portal/voucher_counts') return { rows: counts }
    if (path === '/portal/voucher_kinds') return { rows: KINDS.map(kind => ({ ...kind })) }
    return { rows: [], total: 0, mst: 'M', from: '2026-01-01', to: '2026-12-31' }
  })
})
afterEach(() => wrapper && wrapper.destroy())

const menu = (route, props = {}, store = voucherStore()) => mount(SidebarItem, {
  store,
  sync: false,
  attachTo: document.body,
  propsData: { item: group, basePath: group.path, ...props },
  mocks: { $route: { query: {}, meta: {}, ...route }},
  stubs: { 'router-link': RouterLinkStub }
})
const links = () => wrapper.findAll(RouterLinkStub).wrappers
const activeKinds = () => wrapper.findAll('.tb-voucher-menu__list a.is-active').wrappers.map(a => a.attributes('data-kind'))

test('menu có đủ 12 loại đúng thứ tự, số chờ duyệt ở tên nhóm và tổng ở từng loại', async() => {
  wrapper = menu({ path: '/dashboard' })
  await flush()
  const items = wrapper.findAll('.tb-voucher-menu__list li')
  expect(items).toHaveLength(12)
  expect(wrapper.findAll('.tb-voucher-menu__list .tb-voucher-menu__name').wrappers.map(x => x.text())).toEqual(KINDS.map(k => k.menu_name))
  expect(wrapper.find('.tb-voucher-menu__badge').text()).toContain('3')
  expect(items.at(1).text()).toContain('4')
  expect(links()[0].props('to')).toEqual({ path: '/portal/documents', query: {}})
  expect(links()[2].props('to').path).toBe('/portal/documents/phieuchitienmat')
  // Away from the list screen the numbers cover the whole working year.
  expect(request.get).toHaveBeenCalledWith('/portal/voucher_counts', expect.objectContaining({ params: {}}))
})

test('mũi tên chỉ mở hoặc thu nhóm, tên nhóm là liên kết', async() => {
  wrapper = menu({ path: '/dashboard' })
  await flush()
  const toggle = wrapper.find('.tb-voucher-menu__toggle')
  expect(toggle.attributes('aria-expanded')).toBe('false')
  expect(wrapper.find('.tb-voucher-menu__list').isVisible()).toBe(false)
  await toggle.trigger('click')
  await flush()
  expect(toggle.attributes('aria-expanded')).toBe('true')
  expect(wrapper.find('.tb-voucher-menu__list').isVisible()).toBe(true)
})

test.each([
  [{ path: '/nhap/phieuchitienmat' }, ['phieuchitienmat']],
  [{ path: '/portal/documents/banhangthutiensau' }, ['banhangthutiensau']],
  [{ path: '/mua-hang/nhap-kho' }, ['purchase.receipt']],
  [{ path: '/portal/drafts', query: { kind: 'phieuthutienmat' }}, ['phieuthutienmat']],
  [{ path: '/portal/documents' }, []]
])('mục đang mở sáng đúng loại: %j', async(route, expected) => {
  wrapper = menu(route)
  await flush()
  expect(activeKinds()).toEqual(expected)
  expect(wrapper.find('.tb-voucher-menu__list').isVisible()).toBe(true)
})

test('thanh bên thu gọn vẫn mở được danh sách loại bằng bàn phím và đóng bằng Esc', async() => {
  wrapper = menu({ path: '/dashboard' }, { collapse: true })
  await flush()
  const list = wrapper.find('.tb-voucher-menu__list')
  expect(wrapper.find('.tb-voucher-menu__toggle').exists()).toBe(false)
  expect(list.isVisible()).toBe(false)
  await wrapper.find('.tb-voucher-menu').trigger('focusin')
  await flush()
  expect(list.isVisible()).toBe(true)
  await wrapper.find('.tb-voucher-menu').trigger('keydown.esc')
  await flush()
  expect(list.isVisible()).toBe(false)
})

test('danh mục loại lỗi thì menu vẫn đủ theo khai báo sẵn; đổi đơn vị thì bỏ số cũ', async() => {
  const store = voucherStore()
  request.get.mockImplementation(async path => {
    if (path === '/portal/voucher_kinds') throw new Error('offline')
    return { rows: counts }
  })
  wrapper = menu({ path: '/dashboard' }, {}, store)
  await flush()
  expect(wrapper.findAll('.tb-voucher-menu__list li')).toHaveLength(12)
  expect(store.state.vouchers.kindsFailed).toBe(true)
  expect(store.state.vouchers.counts.all.total).toBe(7)
  voucherContext.mockReturnValue({ owner: 'u', mst: 'KHAC', year: '2026' })
  request.get.mockImplementation(async() => new Promise(() => {}))
  store.dispatch('vouchers/loadCounts')
  expect(store.state.vouchers.counts).toEqual({})
  expect(store.state.vouchers.kindsFailed).toBe(false)
})

async function openList(params = {}, query = {}, store = voucherStore()) {
  const router = { replace: jest.fn(), push: jest.fn(), resolve: to => ({ route: { fullPath: JSON.stringify(to) }}) }
  wrapper = shallowMount(Documents, {
    store,
    sync: false,
    mocks: { $route: { fullPath: '/portal/documents', path: '/portal/documents', params, query, meta: { portal: 'documents' }}, $router: router, $message: { error: jest.fn() }},
    stubs: { 'router-link': RouterLinkStub, 'el-button': true, 'el-dropdown': true, 'el-dropdown-menu': true, 'el-dropdown-item': true, 'el-table': true, 'el-table-column': true }
  })
  await flush()
  return { router, store }
}

test('danh sách và số trên menu dùng cùng một bộ lọc', async() => {
  const query = { from: '2026-02-01', to: '2026-02-28', search: 'A', approval: 'pending', posting: 'unposted', invoice: 'pending' }
  const { store } = await openList({ kind: 'phieuchitienmat' }, query)
  expect(request.get).toHaveBeenCalledWith('/portal/voucher_list', expect.objectContaining({ params: { ...query, kind: 'phieuchitienmat', page: 1, size: 25 }}))
  expect(request.get).toHaveBeenCalledWith('/portal/voucher_counts', expect.objectContaining({ params: query }))
  expect(store.state.vouchers.filter).toEqual(query)
  expect(wrapper.find('h1').text()).toBe('Phiếu chi tiền mặt')
  expect(wrapper.findAll('.tb-stat strong').wrappers.map(x => x.text())).toEqual(['4', '1', '2', '1'])
  expect(wrapper.find('[data-testid="create"]').exists()).toBe(true)
})

test('mở một dòng đi đúng màn theo nguồn của phiếu', async() => {
  await openList()
  const open = wrapper.vm.openRoute
  expect(open({ source: 'work', id: 'd1' })).toEqual({ path: '/portal/drafts', query: { id: 'd1' }})
  expect(open({ source: 'review', id: 'r1', review_id: 'r1', approval: 'returned', mine: true })).toEqual({ path: '/portal/drafts', query: { id: 'r1' }})
  expect(open({ source: 'review', id: 'r2', review_id: 'r2', approval: 'returned', mine: false })).toEqual({ path: '/portal/voucher-reviews', query: { id: 'r2' }})
  expect(open({ source: 'review', id: 'r3', review_id: 'r3', approval: 'pending', mine: true })).toEqual({ path: '/portal/voucher-reviews', query: { id: 'r3' }})
  expect(open({ source: 'receipt', id: 'p1' })).toEqual({ path: '/mua-hang/nhap-kho', query: { mst: 'M' }})
  expect(open({ source: 'ledger', document_id: 'PC1', date: '2026-03-02' })).toEqual({ path: '/portal/entries', query: { ref: 'PC1', from: '2026-03-02', to: '2026-03-02' }})
})

test('địa chỉ loại không có trong danh mục quay về tất cả chứng từ', async() => {
  const { router } = await openList({ kind: 'khong-co' })
  expect(router.replace).toHaveBeenCalledWith({ path: '/portal/documents', query: {}})
  expect(request.get).not.toHaveBeenCalledWith('/portal/voucher_list', expect.anything())
})
