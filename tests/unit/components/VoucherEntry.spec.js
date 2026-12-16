import { shallowMount } from '@vue/test-utils'
import Drafts from '@/views/portal/Drafts'
import VoucherSettings from '@/views/portal/VoucherSettings'
import { vouchers } from '@/views/portal/catalog'
import { KINDS } from '@/views/portal/voucher-fields'
import { voucherContext } from '@/views/portal/voucher-session'
import request from '@/utils/request'
import { saveWork, removeWork } from '@/views/portal/work'
import { voucherStore } from '../voucher-store'
import { clearProfile } from '@/utils/profile'

jest.mock('@/utils/request', () => ({ get: jest.fn(), post: jest.fn(), put: jest.fn() }))
jest.mock('@/views/portal/work', () => ({ dateToday: () => '2026-01-01', readWork: async() => [], saveWork: jest.fn(), removeWork: jest.fn() }))
jest.mock('@/views/portal/voucher-session', () => ({ voucherContext: jest.fn(), registerWorkGuard: jest.fn(), releaseWorkGuard: jest.fn() }))

const flush = () => new Promise(resolve => setTimeout(resolve, 0))
const settings = { numbering: 'on_create', overstock: 'warn', pending_invoice: false, version: 2, may_edit: true }
let id = 0
let wrapper

beforeEach(() => {
  jest.clearAllMocks()
  clearProfile()
  global.crypto = { randomUUID: () => 'id-' + ++id }
  voucherContext.mockReturnValue({ owner: 'u', mst: 'm', year: '2026' })
  request.get.mockImplementation(async path => {
    if (path === '/portal/voucher_kinds') return { rows: KINDS }
    if (path === '/portal/settings/vouchers') return settings
    if (path === '/dm/accounts') return { items: [] }
    if (path === '/portal/payment_methods') return { rows: [] }
    return []
  })
  saveWork.mockImplementation(async(_, item) => ({ ...item, version: 1, voucher_number: 'PC26-2' }))
})
afterEach(() => wrapper.destroy())

async function drafts(path = vouchers[1][1], query = {}) {
  wrapper = shallowMount(Drafts, {
    store: voucherStore(), sync: false, attachTo: document.body, stubs: ['router-link', 'el-dialog'],
    mocks: { $route: { query, path }, $message: { success: jest.fn() }, $router: { push: jest.fn(), replace: jest.fn() }, $confirm: jest.fn(async() => {}) }
  })
  await flush()
  return wrapper.vm
}
const identity = () => wrapper.find('.identity').text()

test.each([
  ['phieuthutienmat', 'TM', ['entries', 'stockOut', 'invoiceOut']],
  ['tangtaisan', 'CK', ['entries', 'assets', 'invoiceIn']],
  ['chungtuluuchuyennoibo', '', ['entries', 'stockIn', 'stockOut']],
  ['phieuxuatvattucongcu', '', ['entries', 'stockOut', 'invoiceOut']]
])('%s lấy TAB và hình thức thanh toán theo danh mục', async(kind, payment, tabs) => {
  const vm = await drafts('/nhap/' + kind)
  expect(vm.data.header.hinhThucTT || '').toBe(payment)
  expect(vm.tabs).toEqual(tabs)
  expect(vm.dirty).toBe(false)
})

test('phiếu tiền mặt đổi sang chuyển khoản được giữ khi lưu', async() => {
  const vm = await drafts()
  vm.setPayment('CK')
  await vm.save()
  const saved = saveWork.mock.calls[0][1]
  expect(saved.details.header.hinhThucTT).toBe('CK')
  expect(saved.details.kindKey).toBe('phieuchitienmat')
})

test('đơn vị cấp số khi lập: số hiện sau lần lưu đầu và loại bị khóa', async() => {
  const vm = await drafts('/portal/drafts', { kind: 'phieuchitienmat' })
  expect(identity()).toContain('Chưa cấp (cấp khi lưu nháp lần đầu)')
  expect(wrapper.find('select').element.disabled).toBe(false)
  await vm.save()
  await vm.$nextTick()
  expect(identity()).toContain('Số chứng từ · PC26-2')
  expect(wrapper.find('select').element.disabled).toBe(true)
  expect(wrapper.find('.kind-locked').text()).toContain('xóa bản nháp này và lập phiếu mới')
  expect(vm.dirty).toBe(false)
})

test('number_locked hiện lời của máy chủ, không báo nhầm xung đột phiên bản', async() => {
  const vm = await drafts()
  const message = 'Phiếu đã có số nên không chuyển sang năm khác.'
  saveWork.mockRejectedValueOnce({ response: { status: 409, data: { code: 'number_locked', message }}})
  expect(await vm.save()).toBe(false)
  expect(vm.conflict).toBeNull()
  expect(vm.error).toBe(message)
})

test('xóa nháp đã có số thì báo số bỏ trống trước khi xóa', async() => {
  const vm = await drafts()
  expect(vm.canDelete).toBe(false)
  await vm.save()
  expect(vm.canDelete).toBe(true)
  const draftId = vm.draft.id
  removeWork.mockResolvedValueOnce([{ item_id: draftId }])
  await vm.removeDraft()
  expect(wrapper.vm.$confirm.mock.calls[0][0]).toContain('Số PC26-2 sẽ bỏ trống')
  expect(removeWork).toHaveBeenCalledWith('vouchers', expect.objectContaining({ id: draftId, version: 1 }))
  expect(vm.draft).toBeNull()
  expect(vm.rows).toEqual([])
})

test('giữ lại nháp khi không đồng ý xóa, phiếu đã gửi duyệt không có nút xóa', async() => {
  const vm = await drafts()
  await vm.save()
  wrapper.vm.$confirm.mockRejectedValueOnce('cancel')
  await vm.removeDraft()
  expect(removeWork).not.toHaveBeenCalled()
  vm.reviewMeta = { id: vm.draft.id, state: 'returned' }
  expect(vm.canDelete).toBe(false)
})

test('TAB ngoài loại chứng từ vẫn hiện và gửi đi khi nháp cũ đã có dữ liệu', async() => {
  const vm = await drafts('/nhap/chungtughiso')
  const old = JSON.parse(JSON.stringify(vm.draft))
  old.details.stockIn = [{ key: 'k', maVatTu: 'VT1' }]
  vm.install(old)
  expect(vm.tabs).toEqual(['entries', 'invoiceIn', 'stockIn'])
  expect(vm.data.stockIn[0].maVatTu).toBe('VT1')
  vm.fresh(vm.routeKind)
  expect(vm.tabs).toEqual(['entries', 'invoiceIn'])
})

const catalog = (extra = {}) => async(path, options) => {
  if (path === '/portal/voucher_kinds') return { rows: KINDS }
  if (path === '/portal/settings/vouchers') return settings
  if (path === '/dm/accounts') return { items: ['111', '1388', '141', '331'].map(sohieutk => ({ sohieutk, trang_thai: 1, requires_detail: /^1[34]/.test(sohieutk), detail_source: /^1[34]/.test(sohieutk) ? 'account_detail' : null })) }
  if (path === '/dm/accounts/details') return { items: [] }
  if (path === '/account/profile') return { fullName: 'Nguyễn Văn A' }
  if (path === '/portal/partner_banks') return { rows: [{ partner: 'M', code: '01', active: 'true' }, { partner: 'M', code: '09', active: 'false' }], total: 2 }
  if (path === '/portal/payment_methods') return { rows: [] }
  return extra[path] || []
}

test('gửi duyệt cần tên đối tác hoặc người giao dịch', async() => {
  const vm = await drafts()
  const missing = () => vm.validateForSubmit().then(list => list.some(issue => issue.fieldKey === 'tenDonVi'))
  expect(await missing()).toBe(true)
  vm.$set(vm.data.header, 'tenNguoiGiaoDich', 'Khách lẻ')
  expect(await missing()).toBe(false)
  vm.$set(vm.data.header, 'tenNguoiGiaoDich', '')
  vm.$set(vm.data.header, 'tenDonVi', 'Công ty B')
  expect(await missing()).toBe(false)
})

test('phiếu không có đối tác điền sẵn người lập, đổi loại thì bỏ tên đã điền', async() => {
  request.get.mockImplementation(catalog())
  const vm = await drafts('/portal/drafts', { kind: 'khauhaotaisan' })
  await flush()
  expect(vm.data.header.tenNguoiGiaoDich).toBe('Nguyễn Văn A')
  expect(vm.visibleHeader.map(f => f[0])).not.toContain('khachHang')
  expect(vm.dirty).toBe(false)
  vm.data.kind = vouchers[1][0]
  vm.changeKind()
  expect(vm.data.header.tenNguoiGiaoDich).toBe('')
})

test('tài khoản mới được hỏi trước khi lưu, không trả lời thì không lưu vào danh mục', async() => {
  request.get.mockImplementation(catalog())
  const vm = await drafts()
  const type = async account => {
    vm.$set(vm.data.header, 'maSoThue', 'M')
    vm.$set(vm.data.header, 'soTaiKhoan', account)
    vm.headerInput('soTaiKhoan')
    await flush()
  }
  await type('09')
  expect(wrapper.find('.bank-ask').exists()).toBe(false)
  expect(vm.lookupItems).toEqual([])
  await type('02')
  expect(wrapper.find('.bank-ask').text()).toContain('Lưu tài khoản này cho lần sau?')
  await vm.save()
  expect(saveWork.mock.calls[0][1].details.header.luuTaiKhoan).toBe('false')
  await type('03')
  wrapper.find('.bank-ask__yes').trigger('click')
  await vm.save()
  expect(saveWork.mock.calls[1][1].details.header.luuTaiKhoan).toBe('true')
  await type('04')
  expect(vm.data.header.luuTaiKhoan).toBeUndefined()
})

test.each([
  ['141', 'Chọn nhân viên cho TK 141', '/dm-nhan-vien'],
  ['1388', 'Bổ sung chi tiết TK 1388', '/dm-tai-khoan/quan-ly']
])('TK %s bắt buộc chi tiết và chỉ đường khi chưa khai', async(code, message, to) => {
  request.get.mockImplementation(catalog())
  const vm = await drafts()
  await vm.fetchCatalog('accounts', true)
  const row = vm.data.entries[0]
  vm.$set(row, 'debit', code)
  vm.$set(row, 'amount', '10')
  const issues = await vm.validateForSubmit()
  expect(issues.map(i => i.message)).toContain(message)
  expect(vm.detailLink(row, ['chiTietNo', 'Chi tiết Nợ', 'details']).to).toBe(to)
})

test('cảnh báo trả về khi gửi duyệt được giữ cho màn duyệt', async() => {
  const vm = await drafts()
  const warnings = [{ code: 'stock_detail_missing', message: 'Dòng 1 · TK 1561 chưa có dòng vật tư.' }]
  request.post.mockResolvedValueOnce({ warnings })
  vm.validateForSubmit = async() => []
  await vm.submitReview()
  expect(vm.$store.state.vouchers.warnings).toEqual({ id: vm.draft.id, list: warnings })
})

describe('màn thiết lập chứng từ', () => {
  async function open(data = settings) {
    request.get.mockImplementation(async() => data)
    wrapper = shallowMount(VoucherSettings, { store: voucherStore(), sync: false })
    await flush()
    return wrapper.vm
  }

  test('người không có quyền chỉ xem', async() => {
    await open({ ...settings, may_edit: false })
    expect(wrapper.findAll('fieldset').wrappers.every(f => f.element.disabled)).toBe(true)
    expect(wrapper.find('.vs-actions').exists()).toBe(false)
    expect(wrapper.text()).toContain('Chỉ quản trị đơn vị sửa được')
    expect(wrapper.text()).toContain('Hỏi người phụ trách thuế trước khi bật')
  })

  test('lưu đủ ba thiết lập kèm phiên bản', async() => {
    const vm = await open()
    request.put.mockResolvedValueOnce({ ...settings, overstock: 'block', version: 3 })
    vm.form.overstock = 'block'
    await vm.save()
    expect(request.put).toHaveBeenCalledWith('/portal/settings/vouchers', { numbering: 'on_create', overstock: 'block', pending_invoice: false, version: 2 }, { localErrors: true })
    expect(vm.version).toBe(3)
    expect(vm.saved).toBe('Đã lưu thiết lập.')
  })

  test('phiên bản cũ thì tải lại và báo cho người dùng', async() => {
    const vm = await open()
    request.put.mockRejectedValueOnce({ response: { status: 409, data: { code: 'version_conflict', message: 'x' }}})
    request.get.mockImplementation(async() => ({ ...settings, numbering: 'on_approve', version: 5 }))
    vm.form.pending_invoice = true
    await vm.save()
    expect(vm.version).toBe(5)
    expect(vm.form.numbering).toBe('on_approve')
    expect(vm.error).toContain('Kiểm tra bản mới rồi lưu lại')
  })
})

test.each([[false], [true]])('chờ phát hành %s: hóa đơn bán ra để trống cả số và ngày', async pending => {
  request.get.mockImplementation(catalog())
  const base = request.get.getMockImplementation()
  request.get.mockImplementation(async(path, options) => path === '/portal/settings/vouchers' ? { ...settings, pending_invoice: pending } : base(path, options))
  const vm = await drafts('/nhap/phieuthutienmat')
  const row = { key: 'h1', tienHang: '100', tienThue: '10', thueSuat: '10%' }
  vm.$set(vm.data, 'invoiceOut', [row])
  const fields = async() => (await vm.validateForSubmit()).filter(i => i.tab === 'invoiceOut').map(i => i.fieldKey)
  expect(await fields()).toEqual(pending ? [] : ['soHoaDon', 'ngayHoaDon', 'maSoThue'])
  vm.$set(row, 'soHoaDon', '125')
  expect(await fields()).toEqual(['ngayHoaDon', 'maSoThue'])
  const date = (await vm.validateForSubmit()).find(i => i.fieldKey === 'ngayHoaDon')
  expect(date.message).toContain(pending ? 'để trống cả hai' : 'Cần thông tin hóa đơn')
})

describe('gửi duyệt: lỗi theo code và gửi lại', () => {
  async function ready(path) {
    const vm = await drafts(path)
    vm.validateForSubmit = async() => []
    return vm
  }
  const refused = (status, data) => ({ response: { status, data }})

  test('hết giờ hoặc 5xx thì tự gửi lại một lần đúng nội dung', async() => {
    const vm = await ready()
    request.post.mockRejectedValueOnce(new Error('timeout')).mockResolvedValueOnce({ warnings: [] })
    await vm.submitReview()
    expect(request.post).toHaveBeenCalledTimes(2)
    expect(request.post.mock.calls[1][1]).toBe(request.post.mock.calls[0][1])
    expect(request.post.mock.calls[0][1]).not.toHaveProperty('version')
    expect(vm.$router.push).toHaveBeenCalled()
  })

  test('mất phản hồi hai lần thì mời người dùng gửi lại', async() => {
    const vm = await ready()
    request.post.mockRejectedValue(refused(503, {}))
    await vm.submitReview()
    expect(request.post).toHaveBeenCalledTimes(2)
    expect(vm.error).toContain('không bị tạo hai lần')
  })

  test('phiếu bị trả lại gửi kèm phiên bản, version_conflict không tự gửi lại', async() => {
    const vm = await ready()
    vm.reviewMeta = { id: vm.draft.id, state: 'returned', version: 3 }
    request.post.mockRejectedValueOnce(refused(409, { code: 'version_conflict', message: 'Chứng từ đã bị trả lại.' }))
    await vm.submitReview()
    expect(request.post).toHaveBeenCalledTimes(1)
    expect(request.post.mock.calls[0][1].version).toBe(3)
    expect(vm.error).toBe('Chứng từ đã bị trả lại.')
  })

  test('lỗi có vị trí được đưa vào đúng dòng, kèm đường tới màn khai báo', async() => {
    const vm = await ready('/nhap/phieuthutienmat')
    vm.$set(vm.data.entries[0], 'amount', '5')
    vm.data.entries.unshift({ key: 'blank' })
    const message = 'Dòng 1 · TK 1388 chưa khai tài khoản chi tiết.'
    request.post.mockRejectedValueOnce(refused(400, { code: 'validation_failed', message, errors: [{ tab: 'entries', line: 1, field: 'chiTietNo', link: '/dm-tai-khoan/quan-ly' }] }))
    await vm.submitReview()
    await vm.$nextTick()
    expect(vm.error).toBe('')
    expect(vm.issues).toEqual([expect.objectContaining({ tab: 'entries', rowIndex: 1, fieldKey: 'chiTietNo', message, link: '/dm-tai-khoan/quan-ly' })])
    expect(wrapper.find('.issue-link').exists()).toBe(true)
  })
})
