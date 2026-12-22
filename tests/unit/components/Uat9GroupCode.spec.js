import { shallowMount } from '@vue/test-utils'
import { normalizeItem, groupCodeFor, servesWarehouse } from '@/views/portal/item-warehouse'
import Drafts from '@/views/portal/Drafts'
import { editDraft } from '@/views/portal/voucher-draft'
import { KINDS } from '@/views/portal/voucher-fields'
import { voucherContext } from '@/views/portal/voucher-session'
import request from '@/utils/request'
import { voucherStore } from '../voucher-store'

jest.mock('@/utils/request', () => ({ get: jest.fn(), post: jest.fn(), put: jest.fn() }))
jest.mock('@/views/portal/work', () => ({
  dateToday: () => '2026-03-05',
  readWork: jest.fn(async() => []),
  saveWork: jest.fn(),
  removeWork: jest.fn()
}))
jest.mock('@/views/portal/voucher-session', () => ({
  voucherContext: jest.fn(),
  registerWorkGuard: jest.fn(),
  releaseWorkGuard: jest.fn()
}))

const flush = () => new Promise(resolve => setTimeout(resolve, 0))
const GROUP = 'b3c1a1de-6c0a-4f6e-9a55-0c2f6f2b7d11'
const GONE = '11111111-2222-3333-4444-555555555555'
const GROUPS = [{ id: GROUP, code: 'G1', name: 'Nguyên liệu' }]
// The shape of GET /portal/items: no warehouse. The UAT-9 backend adds groupCode/category next to the group id.
const CARD = { id: 'i1', code: 'VT1', name: 'Thép cuộn', groupId: GROUP, uom: 'kg', accounts: ['152'] }
const CARD2 = { id: 'i2', code: 'VT2', name: 'Cát xây', groupId: GROUP, uom: 'm3', accounts: ['152'] }

describe('UAT-9 BUG-07/BUG-03: phiếu kho dùng mã nhóm, không dùng UUID', () => {
  let seq = 0
  let wrapper
  beforeEach(() => {
    jest.clearAllMocks()
    global.crypto = { randomUUID: () => 'uat9-' + ++seq }
    voucherContext.mockReturnValue({ owner: 'u1', mst: '0101', year: '2026' })
    request.get.mockImplementation(async(path, options = {}) => {
      if (path === '/portal/voucher_kinds') return { rows: KINDS }
      if (path === '/dm/accounts') return { items: [] }
      if (path === '/portal/payment_methods') return { rows: [] }
      if (path === '/portal/access/units') return [{ mst: '0101', name: 'Công ty A' }]
      if (path === '/portal/items') {
        const q = options.params && options.params.q
        const items = q === 'VT1' ? [CARD] : [CARD, CARD2]
        return { items, groups: GROUPS, total: items.length }
      }
      return []
    })
  })
  afterEach(() => wrapper && wrapper.destroy())

  const mount = async() => {
    wrapper = shallowMount(Drafts, {
      store: voucherStore(),
      stubs: ['router-link', 'el-dialog'],
      mocks: {
        $route: { query: {}, path: '/nhap/phieunhapvattucongcu' },
        $message: { success: jest.fn() },
        $router: { push: jest.fn(), replace: jest.fn() }
      }
    })
    await flush()
    const vm = wrapper.vm
    vm.switchTab('stockIn')
    await vm.$nextTick()
    await flush()
    return vm
  }
  const stockIssues = async vm => (await vm.validateForSubmit())
    .filter(issue => issue.tab === 'stockIn' && ['maVatTu', 'maNhom'].includes(issue.fieldKey))
  const savedDraft = (maNhom) => editDraft({
    id: 'old-1',
    version: 2,
    title: 'Nháp cũ',
    date: '2026-03-05',
    details: {
      schemaVersion: 4,
      kind: 'Nhập vật tư \u2013 công cụ',
      year: '2026',
      entries: [],
      stockIn: [{ key: 'l1', lineId: 'l1', maKhoNhap: 'K1', maNhom, maVatTu: 'VT1', soLuong: '1', thanhTien: '100' }]
    }
  })

  test('mã nhóm lấy từ groupCode hoặc groups[], không bao giờ là UUID', () => {
    expect(normalizeItem(CARD, GROUPS)).toMatchObject({ category: 'G1', groupId: GROUP })
    expect(normalizeItem({ ...CARD, groupCode: 'G9' }, GROUPS).category).toBe('G9')
    expect(normalizeItem(CARD).category).toBe('')
    expect(normalizeItem({ code: 'A', category: 'NL' }).category).toBe('NL')
    expect(groupCodeFor(GROUP.toUpperCase(), GROUPS)).toBe('G1')
    expect(groupCodeFor(GONE, GROUPS)).toBe('')
    expect(servesWarehouse({ warehouse: '' }, 'K2')).toBe(true)
    expect(servesWarehouse({ warehouse: 'K1' }, 'K2')).toBe(false)
  })

  test('thêm nhanh từ lưới: gửi mã nhóm, ô Nhóm vật tư nhận mã, kiểm tra trước khi gửi không báo lệch', async() => {
    const vm = await mount()
    const row = vm.data.stockIn[0]
    Object.assign(row, { maKhoNhap: 'K1' })
    vm.openQuickItem(row, 0, 'VT3')
    await flush()
    expect(vm.quickItem.groupId).toBe('G1')
    Object.assign(vm.quickItem, { name: 'Vật tư mới', uom: 'kg' })
    request.post.mockResolvedValueOnce({ ...CARD, id: 'i3', code: 'VT3', name: 'Vật tư mới' })
    await vm.submitQuickItem()
    expect(request.post.mock.calls[0][1].groupId).toBe('G1')
    expect(row).toMatchObject({ maVatTu: 'VT3', maNhom: 'G1' })
    vm.$set(row, 'soLuong', '1')
    expect(await stockIssues(vm)).toEqual([])
  })

  test('vật tư đã có (409 item_exists) và chọn lại đều ra mã nhóm', async() => {
    const vm = await mount()
    const row = vm.data.stockIn[0]
    vm.openQuickItem(row, 0, 'VT1')
    await flush()
    Object.assign(vm.quickItem, { name: 'Trùng', uom: 'kg', groupId: 'G1' })
    request.post.mockRejectedValueOnce({ response: { status: 409, data: { code: 'item_exists', message: 'Đã có', existing: CARD }}})
    await vm.submitQuickItem()
    vm.useExistingQuickItem()
    expect(row.maNhom).toBe('G1')
  })

  test('lỗi 500 khi thêm nhanh hiện câu tiếng Việt, giữ nguyên thẻ đang nhập', async() => {
    const vm = await mount()
    vm.openQuickItem(vm.data.stockIn[0], 0, 'VT5')
    await flush()
    Object.assign(vm.quickItem, { name: 'Lỗi', uom: 'kg' })
    request.post.mockRejectedValueOnce({ message: 'Request failed with status code 500', response: { status: 500, data: { error: 'boom' }}})
    await vm.submitQuickItem()
    expect(vm.quickItem.error).toContain('Máy chủ đang gặp lỗi')
    expect(vm.quickItem.name).toBe('Lỗi')
  })

  test('tra cứu F2 theo kho không làm phiếu nhiều dòng bị báo "không khớp kho và nhóm"', async() => {
    const vm = await mount()
    const first = vm.data.stockIn[0]
    Object.assign(first, { maKhoNhap: 'K1' })
    vm.fillItem(first, normalizeItem(CARD2, GROUPS))
    vm.addLine()
    const second = vm.data.stockIn[1]
    Object.assign(second, { maKhoNhap: 'K2' })
    vm.showLookup(second, 'maVatTu', 'items', null, 'VT1')
    await flush()
    expect(vm.catalogs.items.map(item => item.code)).toEqual(['VT1'])
    vm.fillItem(second, vm.catalogs.items[0])
    vm.lookup = null
    expect(second).toMatchObject({ maNhom: 'G1', maKhoNhap: 'K2' })
    for (const row of vm.data.stockIn) vm.$set(row, 'soLuong', '1')
    expect(await stockIssues(vm)).toEqual([])
    expect(vm.catalogs.items.map(item => item.code)).toEqual(['VT1', 'VT2'])
  })

  test('vật tư nhiều TK kho: tra cứu theo TK thứ hai vẫn thấy, TK ngoài danh sách bị báo đúng ô', async() => {
    const vm = await mount()
    const card = normalizeItem({ ...CARD, groupCode: 'G1', category: 'G1', accounts: ['152', '1561'] })
    const row = vm.data.stockIn[0]
    Object.assign(row, { maKhoNhap: 'K1', tkNhap: '1561' })
    expect(vm.matchesItem(row, card)).toBe(true)
    vm.fillItem(row, card)
    expect(row).toMatchObject({ tkNhap: '1561', maNhom: 'G1' })
    vm.$set(row, 'soLuong', '1')
    vm.$set(vm.catalogs, 'items', [card])
    const tkIssues = async() => (await vm.validateForSubmit()).filter(issue => issue.tab === 'stockIn' && issue.fieldKey === 'tkNhap')
    expect(await tkIssues()).toEqual([])
    vm.$set(row, 'tkNhap', '156')
    expect((await tkIssues()).map(issue => issue.message)).toEqual(['TK kho không thuộc vật tư đã chọn'])
  })

  test('nhóm để trống được chấp nhận khi mã chỉ thuộc một nhóm, buộc chọn khi thuộc hai nhóm', async() => {
    const vm = await mount()
    const row = vm.data.stockIn[0]
    Object.assign(row, { maKhoNhap: 'K1', maNhom: '', maVatTu: 'VT1', soLuong: '1' })
    const one = normalizeItem({ ...CARD, groupCode: 'DEFAULT' })
    vm.$set(vm.catalogs, 'items', [one])
    expect(await stockIssues(vm)).toEqual([])
    vm.$set(vm.catalogs, 'items', [one, normalizeItem({ ...CARD, id: 'i9', groupCode: 'G2' })])
    expect((await stockIssues(vm)).map(issue => [issue.fieldKey, issue.message])).toEqual([['maNhom', 'Chọn Nhóm vật tư']])
  })

  test('nháp cũ lưu UUID: mở ra hiện mã nhóm, không thành "đã sửa", gửi đúng mã', async() => {
    const vm = await mount()
    vm.install(savedDraft(GROUP))
    await flush()
    expect(vm.data.stockIn[0]).toMatchObject({ maNhom: 'G1', maVatTu: 'VT1', soLuong: '1', thanhTien: '100' })
    expect(vm.dirty).toBe(false)
    expect(await stockIssues(vm)).toEqual([])
  })

  test('UUID không còn trong danh mục nhóm: giữ nguyên dữ liệu và yêu cầu chọn lại', async() => {
    const vm = await mount()
    vm.install(savedDraft(GONE))
    await flush()
    expect(vm.data.stockIn[0].maNhom).toBe(GONE)
    expect((await stockIssues(vm)).map(issue => issue.message)).toEqual(['Chọn lại nhóm vật tư'])
  })
})
