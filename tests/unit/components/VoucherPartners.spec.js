import { shallowMount } from '@vue/test-utils'
import Drafts from '@/views/portal/Drafts'
import { vouchers } from '@/views/portal/catalog'
import { voucherContext } from '@/views/portal/voucher-session'
import request from '@/utils/request'
import { saveWork } from '@/views/portal/work'
import { voucherStore } from '../voucher-store'

jest.mock('@/utils/request', () => ({ get: jest.fn(), post: jest.fn() }))
jest.mock('@/views/portal/work', () => ({ dateToday: () => '2026-01-01', readWork: async() => [], saveWork: jest.fn() }))
jest.mock('@/views/portal/voucher-session', () => ({ voucherContext: jest.fn(), registerWorkGuard: jest.fn(), releaseWorkGuard: jest.fn() }))

// Rows of GET /portal/partners: one code per partner, code is the tax code (PLAN 4.4).
const partners = [
  { code: '0101', name: 'Công ty Mua Hàng', kind: 'Khách hàng', partner_code: 'DT00001', customer_id: 'DT00001', supplier_id: null, old_codes: ['KH-CU'] },
  { code: '0202', name: 'Công ty Bán Hàng', kind: 'Nhà cung cấp', partner_code: 'NB', customer_id: null, supplier_id: 'NB', old_codes: null },
  { code: null, name: 'Hộ Cả Hai', kind: 'Khách hàng / Nhà cung cấp', partner_code: 'DT00003', customer_id: 'DT00003', supplier_id: 'DT00003', old_codes: [] }
]
const names = () => vm.lookupItems.map(i => i.name)
const flush = () => new Promise(resolve => setTimeout(resolve, 0))
let id = 0
let wrapper
let vm
beforeEach(async() => {
  jest.clearAllMocks()
  global.crypto = { randomUUID: () => String(++id) }
  voucherContext.mockReturnValue({ owner: 'u', mst: 'm', year: '2026' })
  request.get.mockImplementation(async path => {
    if (path === '/dm/accounts') return { items: ['111', '131', '331'].map(sohieutk => ({ sohieutk, trang_thai: 1 })) }
    if (path === '/portal/partners') return { rows: partners, total: partners.length }
    if (path === '/portal/payment_methods') return { rows: [] }
    if (path === '/portal/settings/vouchers') return { numbering: 'on_approve', overstock: 'warn', pending_invoice: false, version: 0, may_edit: false }
    return []
  })
  saveWork.mockImplementation(async(_, item) => ({ ...item, version: 1 }))
  wrapper = shallowMount(Drafts, { store: voucherStore(), attachTo: document.body, stubs: ['router-link', 'el-dialog'], mocks: { $route: { query: {}, path: vouchers[1][1] }, $message: { success: jest.fn() }, $router: { push: jest.fn() }}})
  vm = wrapper.vm
  await flush()
})
afterEach(() => wrapper.destroy())

async function open(row, key, source) {
  vm.showLookup(row, key, source, document.createElement('input'))
  await flush()
}

test('phiếu chi mặc định liệt kê nhà cung cấp đang dùng, Xem tất cả đưa về mọi đối tác', async() => {
  vm.fresh('Phiếu chi tiền mặt')
  await open(vm.data.header, 'maSoThue', 'partners')
  expect(request.get).toHaveBeenCalledWith('/portal/partners', expect.objectContaining({ params: { page: 1, size: 500, status: 'active' }}))
  expect(names()).toEqual(['Công ty Bán Hàng', 'Hộ Cả Hai'])
  expect(vm.filterNote).toBe('Đang hiện nhà cung cấp')
  expect(vm.lookupItems[0].hint).toBe('NB, Nhà cung cấp')
  vm.showAll()
  expect(names()).toEqual(['Công ty Mua Hàng', 'Công ty Bán Hàng', 'Hộ Cả Hai'])
  expect(vm.filterNote).toBe('')
  // Old codes still find the partner.
  expect(vm.lookupItems[0].match).toContain('kh-cu')
})

test('chọn khách hàng cho phiếu chi qua Xem tất cả: phiếu giữ mã đối tác, MST vẫn là MST', async() => {
  vm.fresh('Phiếu chi tiền mặt')
  await open(vm.data.header, 'maSoThue', 'partners')
  vm.showAll()
  vm.closeLookup(vm.lookupItems[0])
  expect(vm.data.header).toMatchObject({ maSoThue: '0101', nhaCungCap: 'DT00001', khachHang: '' })
})

test('phiếu thu làm tương tự với nhà cung cấp', async() => {
  vm.fresh('Phiếu thu tiền mặt')
  await open(vm.data.header, 'tenDonVi', 'partners')
  expect(names()).toEqual(['Công ty Mua Hàng', 'Hộ Cả Hai'])
  vm.showAll()
  vm.closeLookup(vm.lookupItems[1])
  expect(vm.data.header).toMatchObject({ khachHang: 'NB', nhaCungCap: '' })
})

test('phiếu hai chiều: đầu phiếu không lọc, mỗi bên chỉ nhận mã khi đối tác có vai trò đó', async() => {
  vm.fresh('Chứng từ ngân hàng')
  await open(vm.data.header, 'maSoThue', 'partners')
  expect(names()).toHaveLength(3)
  expect(vm.filterNote).toBe('')
  vm.closeLookup(vm.lookupItems[1])
  expect(vm.data.header).toMatchObject({ khachHang: '', nhaCungCap: 'NB' })
})

test('chi tiết TK 331 lọc nhà cung cấp, Xem tất cả chọn được khách hàng và ghi mã đối tác', async() => {
  vm.fresh('Chứng từ ngân hàng')
  const row = vm.data.entries[0]
  vm.$set(row, 'debit', '331')
  await open(row, 'chiTietNo', 'details')
  expect(vm.lookup.source).toBe('supplierDetails')
  expect(vm.lookupItems.map(i => i.code)).toEqual(['NB', 'DT00003'])
  expect(vm.lookupTitle).toBe('nhà cung cấp')
  vm.showAll()
  expect(vm.lookupTitle).toBe('đối tác')
  expect(vm.lookupItems.map(i => i.code)).toEqual(['DT00001', 'NB', 'DT00003'])
  vm.closeLookup(vm.lookupItems[0])
  expect(row.chiTietNo).toBe('DT00001')
})

test('chi tiết TK 131 lọc khách hàng', async() => {
  const row = vm.data.entries[0]
  vm.$set(row, 'credit', '131')
  await open(row, 'chiTietCo', 'details')
  expect(vm.lookupItems.map(i => i.code)).toEqual(['DT00001', 'DT00003'])
  expect(vm.filterNote).toBe('Đang hiện khách hàng')
})

test('người mua bán trên dòng hóa đơn theo chiều của thẻ hóa đơn', async() => {
  vm.fresh('Chứng từ ngân hàng')
  vm.switchTab('invoiceIn')
  await open(vm.data.invoiceIn[0], 'nguoiMuaBan', 'partners')
  expect(names()).toEqual(['Công ty Bán Hàng', 'Hộ Cả Hai'])
  vm.showAll()
  expect(names()).toHaveLength(3)
})

test('phiếu nháp mang mã cũ không bị đổi mã khi tải danh mục và lưu lại', async() => {
  vm.fresh('Phiếu chi tiền mặt')
  vm.$set(vm.data.header, 'nhaCungCap', 'NCC-CU')
  vm.$set(vm.data.header, 'maSoThue', '0202')
  vm.$set(vm.data.entries[0], 'debit', '331')
  vm.$set(vm.data.entries[0], 'chiTietNo', 'KH-CU')
  await open(vm.data.header, 'maSoThue', 'partners')
  vm.closeLookup()
  await vm.save()
  const saved = saveWork.mock.calls[0][1].details
  expect(saved.header.nhaCungCap).toBe('NCC-CU')
  expect(saved.entries[0].chiTietNo).toBe('KH-CU')
})
