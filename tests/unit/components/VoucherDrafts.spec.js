import { shallowMount } from '@vue/test-utils'
import Drafts from '@/views/portal/Drafts'
import { vouchers } from '@/views/portal/catalog'
import { voucherContext } from '@/views/portal/voucher-session'
import request from '@/utils/request'
import { saveWork } from '@/views/portal/work'

jest.mock('@/utils/request', () => ({ get: jest.fn(), post: jest.fn() }))
jest.mock('@/views/portal/work', () => ({ dateToday: () => '2026-01-01', readWork: async() => [], saveWork: jest.fn() }))
jest.mock('@/views/portal/voucher-session', () => ({ voucherContext: jest.fn(), registerWorkGuard: jest.fn(), releaseWorkGuard: jest.fn() }))

let id = 0
function fill(row, values) {
  for (const [key, value] of Object.entries(values)) vm.$set(row, key, value)
}
let wrapper
let vm
beforeEach(async() => {
  jest.clearAllMocks()
  global.crypto = { randomUUID: () => String(++id) }
  voucherContext.mockReturnValue({ owner: 'u', mst: 'm', year: '2026' })
  request.get.mockImplementation(async path => {
    if (path === '/dm/accounts') return { items: ['111', '131', '331', '33311'].map(sohieutk => ({ sohieutk, trang_thai: 1 })) }
    if (path === '/portal/payment_methods') return { rows: [] }
    return []
  })
  saveWork.mockImplementation(async(_, item) => ({ ...item, version: 1 }))
  wrapper = shallowMount(Drafts, { attachTo: document.body, stubs: ['router-link', 'el-dialog'], mocks: { $route: { query: {}, path: vouchers[1][1] }, $message: { success: jest.fn() }, $router: { push: jest.fn() }}})
  vm = wrapper.vm
  await new Promise(resolve => setTimeout(resolve, 0))
})
afterEach(() => wrapper.destroy())

test('đầu phiếu và chi tiết giữ mã sửa tay', async() => {
  expect(vm.dirty).toBe(false)
  expect(wrapper.find('.transaction-info').element.open).toBe(true)
  expect(wrapper.find('[data-header="khachHang"]').exists()).toBe(false)
  expect(wrapper.find('[aria-label="Hình thức thanh toán"]').element.disabled).toBe(true)
  expect(vm.fields.map(f => f[0])).toEqual(['debit', 'chiTietNo', 'credit', 'chiTietCo', 'amount', 'memo'])
  vm.fresh(vouchers[4][0])
  const row = vm.data.entries[0]
  fill(row, { debit: '131', credit: '331' })
  vm.fillPartner({ code: 'M', name: 'A', customer_id: 'KH', supplier_id: 'NCC' })
  expect(row).toMatchObject({ chiTietNo: 'KH', chiTietCo: 'NCC' })
  row.chiTietNo = 'manual'
  vm.fillPartner({ code: 'N', name: 'B', customer_id: 'KH2', supplier_id: 'NCC2' })
  expect(row).toMatchObject({ chiTietNo: 'manual', chiTietCo: 'NCC2' })
  expect(vm.conflicts.length).toBe(1)
  vm.acceptChanges()
  expect(row.chiTietNo).toBe('KH2')
  vm.data.header.maNguoiGiaoDich = 'OLD'
  vm.headerInput('tenNguoiGiaoDich')
  expect(vm.data.header.maNguoiGiaoDich).toBe('')
})
test('đợi chi tiết, khử trùng, lỗi mạng và focus', async() => {
  const row = vm.data.entries[0]
  fill(row, { debit: '111', credit: '111', amount: '0' })
  request.get.mockRejectedValueOnce(new Error('offline'))
  const errors = await vm.validateForSubmit()
  expect(errors.map(e => e.fieldKey)).toEqual(['chiTietNo', 'chiTietCo', 'amount'])
  request.get.mockResolvedValueOnce([{ ma_chitiet: 'X', ten_chitiet: 'Tên' }])
  const [a, b] = await Promise.all([vm.ensureDetails('111'), vm.ensureDetails('111')])
  expect(a).toBe(b)
  expect(a.items[0].code).toBe('X')
  expect(request.get.mock.calls.filter(([url]) => url === '/dm/accounts/details')).toHaveLength(2)
  vm.switchTab('invoiceIn')
  await vm.submitReview()
  await vm.$nextTick()
  expect(vm.tab).toBe('entries')
  expect(document.activeElement.getAttribute('aria-label')).toBe('Chi tiết Nợ')
  expect(request.post).not.toHaveBeenCalled()
})
test('gửi thuế thuần, giữ nháp và chặn sai tenant', async() => {
  fill(vm.data.entries[0], { debit: '111', credit: '331', chiTietCo: 'NCC', amount: '116' })
  fill(vm.data.invoiceIn[0], { tienHang: '105', thueSuat: '10%', tienThue: '11', soHoaDon: '1', ngayHoaDon: '01012026', maSoThue: 'M' })
  await vm.submitReview()
  expect(request.post).toHaveBeenCalledTimes(1)
  expect(request.post.mock.calls[0][1].payload.invoiceIn[0].thueSuat).toBe('10')
  expect(vm.data.invoiceIn[0].thueSuat).toBe('10%')
  voucherContext.mockReturnValue({ owner: 'x' })
  await vm.submitReview()
  expect(await vm.save()).toBe(false)
  expect(request.post).toHaveBeenCalledTimes(1)
  expect(vm.catalogs).toEqual({})
})
test('vật tư đúng kho, không điền giá vốn vào hóa đơn bán', async() => {
  vm.fresh(vouchers[3][0])
  const item = { account: '156', warehouse: 'K', category: 'G', code: 'VT', name: 'Hàng', unit: 'Cái' }
  vm.$set(vm.catalogs, 'items', [item, { ...item, warehouse: 'K2' }])
  vm.tab = 'stockOut'
  const row = vm.lines[0]
  fill(row, { maVatTu: 'VT', maKhoXuat: 'K', thanhTien: '100' })
  await vm.directItem(row)
  expect(row).toMatchObject({ tkXuat: '156', maNhom: 'G', dvt: 'Cái' })
  vm.refreshAmounts()
  expect(vm.data.invoiceOut[0].tienHang).toBeUndefined()
  fill(vm.data.header, { khachHang: 'KH' })
  fill(vm.data.entries[0], { debit: '131' })
  fill(vm.data.invoiceOut[0], { tienThue: '10' })
  vm.applyTax(vm.invoiceActions()[0])
  expect(vm.data.entries[1]).toMatchObject({ debit: '131', chiTietNo: 'KH', credit: '33311', amount: '10' })
})
test('kiểm tra năm, email, tài khoản, kho và hóa đơn', async() => {
  vm.draft.date = '01012025'
  vm.data.header.email = 'abc'
  fill(vm.data.entries[0], { debit: '999', credit: '331', amount: '-1' })
  vm.data.stockIn[0].soLuong = '0'
  vm.data.invoiceIn[0].thueSuat = 'abc'
  const errors = await vm.validateForSubmit()
  expect(errors.map(e => e.fieldKey)).toEqual(expect.arrayContaining(['date', 'email', 'debit', 'chiTietCo', 'amount', 'maVatTu', 'maKhoNhap', 'soLuong', 'soHoaDon', 'ngayHoaDon', 'maSoThue', 'thueSuat']))
})

test.each(['Lưu chuyển nội bộ', 'Nhập vật tư - công cụ', 'Phiếu chi tiền mặt'])('%s gửi duyệt nhập kho không hóa đơn', async kind => {
  vm.fresh(kind)
  vm.$set(vm.catalogs, 'items', [{ code: 'VT', warehouse: 'K', category: 'G' }])
  fill(vm.data.entries[0], { debit: '111', credit: '331', chiTietCo: 'NCC', amount: '100' })
  fill(vm.data.stockIn[0], { maKhoNhap: 'K', maNhom: 'G', maVatTu: 'VT', soLuong: '1', thanhTien: '100' })
  vm.refreshAmounts()
  expect(vm.populated(vm.data.invoiceIn[0])).toBe(false)
  if (kind === 'Lưu chuyển nội bộ') {
    // A draft saved by the previous version may contain an invisible invoice.
    fill(vm.data.invoiceIn[0], { tienHang: '100', thueSuat: 'invalid' })
  } else {
    vm.switchTab('invoiceIn')
    fill(vm.lines[0], { soHoaDon: 'HD1' })
    vm.refreshAmounts()
    expect(vm.lines[0].tienHang).toBe('100')
    vm.drop(0)
    expect(vm.populated(vm.lines[0])).toBe(false)
  }
  await vm.submitReview()
  expect(vm.issues).toEqual([])
  expect(request.post).toHaveBeenCalledTimes(1)
  expect(request.post.mock.calls[0][1].payload.invoiceIn).toEqual([])
})

const reviews = '/portal/voucher-reviews'

test('ẩn số chỉ thay đổi hiển thị, loại số ở cả ba cấp khi gửi duyệt', async() => {
  const fields = { voucherNumber: 'X', voucher_number: 'Y', bookNumber: 4, stt_gs: 5, header_id: 'Z' }
  fill(vm.data, fields)
  fill(vm.data.header, { ...fields, hienSoChungTu: false })
  fill(vm.data.entries[0], { ...fields, debit: '111', credit: '331', chiTietCo: 'NCC', amount: '116' })
  await vm.submitReview()
  const { payload } = request.post.mock.calls[0][1]
  expect(payload.header.hienSoChungTu).toBe(false)
  for (const part of [payload, payload.header, payload.entries[0]]) {
    for (const key of Object.keys(fields)) expect(part).not.toHaveProperty(key)
  }
})

test('chỉ lấy số khi mở nháp đã lưu, ẩn số không ảnh hưởng STT', async() => {
  expect(request.get.mock.calls.some(([url]) => url === reviews)).toBe(false)
  const identity = () => wrapper.find('.identity').text()
  expect(identity()).toContain('Chưa cấp (cấp khi duyệt)')
  expect(identity()).toContain('Chưa cấp (cấp khi ghi sổ)')
  const saved = { ...vm.draft, version: 1 }
  request.get.mockResolvedValueOnce([{ id: 'other' }, { id: saved.id, voucher_number: 'PC26-1', stt_gs: 42 }])
  vm.install(saved)
  await new Promise(resolve => setTimeout(resolve, 0))
  expect(request.get).toHaveBeenCalledWith(reviews, { localErrors: true, preserveEditor: true })
  expect(identity()).toContain('PC26-1')
  expect(identity()).toContain('STT ghi sổ · 42')
  expect(vm.dirty).toBe(false)
  fill(vm.data.header, { hienSoChungTu: false })
  await vm.$nextTick()
  expect(identity()).toContain('Đang ẩn khi xem/in (số vẫn do hệ thống cấp tự động)')
  expect(identity()).not.toContain('PC26-1')
  expect(identity()).toContain('STT ghi sổ · 42')
  fill(vm.$route.query, { id: saved.id })
  vm.fresh(vouchers[1][0])
  expect(vm.reviewMeta).toBeNull()
  expect(request.get.mock.calls.filter(([url]) => url === reviews)).toHaveLength(1)
})

test('xóa số khi lập phiếu mới hoặc xóa danh mục', async() => {
  vm.reviewMeta = { voucher_number: 'PC26-1' }
  await vm.startNew()
  expect(vm.reviewMeta).toBeNull()
  fill(vm, { reviewMeta: { voucher_number: 'PC26-2' }})
  vm.clearCatalogs()
  expect(vm.reviewMeta).toBeNull()
})

test('bỏ qua lỗi tải số khi mở theo id, vẫn lưu được nháp', async() => {
  vm.$route.query.id = vm.draft.id
  request.get.mockRejectedValueOnce(new Error('offline'))
  vm.install(vm.draft)
  await vm.$nextTick()
  expect(request.get).toHaveBeenCalledWith(reviews, expect.any(Object))
  expect(vm.reviewMeta).toBeNull()
  expect(vm.error).toBe('')
  expect(await vm.save()).toBe(true)
})

test('phản hồi cũ không ghi đè số của phiếu mới hoặc đơn vị mới', async() => {
  const id = vm.draft.id
  let finish
  request.get.mockReturnValueOnce(new Promise(resolve => { finish = resolve }))
  vm.install({ ...vm.draft, version: 1 })
  vm.fresh(vouchers[1][0])
  finish([{ id, voucher_number: 'OLD' }])
  await vm.$nextTick()
  expect(vm.reviewMeta).toBeNull()
  request.get.mockResolvedValueOnce([{ id: vm.draft.id, voucher_number: 'OLD' }])
  fill(vm.draft, { version: 1 })
  const pending = vm.loadReviewMeta(vm.draft.id)
  expect(request.get.mock.calls.filter(([url]) => url === reviews)).toHaveLength(2)
  voucherContext.mockReturnValue({ mst: 'other' })
  await pending
  expect(vm.reviewMeta).toBeNull()
})
