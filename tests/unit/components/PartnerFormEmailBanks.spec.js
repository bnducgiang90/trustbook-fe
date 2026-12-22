// The partner card: email, bank accounts and the answers of /dm/upsert. Replaces the tests of the customer and
// supplier forms, which FEAT-PARTNER-MERGE-01 merged into one inline form (SPEC section 6, no modal forms).
import { shallowMount } from '@vue/test-utils'
import service from '@/utils/request'
import PartnerForm from '@/views/danhmucchung/dm-doi-tac/PartnerForm.vue'
import PartnerCard from '@/views/danhmucchung/dm-doi-tac/PartnerCard.vue'

jest.mock('@/utils/request', () => ({ get: jest.fn(), post: jest.fn() }))

const flush = () => new Promise(resolve => setTimeout(resolve))
const failure = (status, data) => ({ response: { status, data }})
const card = { id: 'DT00001', version: 3, mst_kh_ncc: 'M', ten_congty: 'Công ty A', khach_hang: true, nha_cungcap: false,
  email: 'a@example.org', tai_khoan: ' 01 ', du_no: 1200000, du_co: null, du_no_ncc: 0.5, du_co_ncc: null, cap: 2, trang_thai: 1 }
const rows = [{ code: '01', name: 'Primary' }, { code: '02', name: 'Second', is_default: 'true' }]

let wrapper
let vm
async function open(propsData = { partner: card }) {
  wrapper = shallowMount(PartnerForm, { propsData, attachTo: document.body })
  vm = wrapper.vm
  await flush()
  return vm
}
const sent = () => service.post.mock.calls[0][1]
beforeEach(() => {
  jest.clearAllMocks()
  service.get.mockResolvedValue({ rows, total: 2 })
  service.post.mockResolvedValue({ errorCode: '000', data: null })
})
afterEach(() => wrapper.destroy())

test('sửa thẻ: gửi phiên bản, vai trò, email; số dư không đổi thì không gửi', async() => {
  await open()
  expect(vm.banksReady).toBe(true)
  expect(service.get).toHaveBeenCalledWith(expect.stringMatching(/portal\/partner_banks$/), expect.objectContaining({ params: expect.objectContaining({ ref: 'M', status: 'all' }), localErrors: true }))
  expect(vm.dirty).toBe(false)
  await wrapper.find('form').trigger('submit')
  await flush()
  expect(service.post).toHaveBeenCalledWith(expect.stringMatching(/dm\/upsert$/), expect.any(Object), expect.objectContaining({ localErrors: true }))
  expect(sent()).toMatchObject({ table_code: 'tblkhachhang_nhacungcap', id: 'DT00001', version: 3, ten_congty: 'Công ty A',
    khach_hang: true, nha_cungcap: false, email: 'a@example.org', tai_khoan: '01', cap: 2,
    bank_accounts: [{ code: '02', name: 'Second', is_default: true, active: true }] })
  for (const key of ['du_no', 'du_co', 'du_no_ncc', 'du_co_ncc', 'is_new', 'allow_duplicate']) expect(sent()).not.toHaveProperty(key)
  expect(wrapper.emitted().saved[0]).toEqual(['Công ty A'])
})

test('hai phần dư đầu gửi đúng số đã nhập, xóa trống thì gửi null', async() => {
  await open()
  expect(vm.form).toMatchObject({ du_no: '1.200.000', du_no_ncc: '0,5', du_co: '' })
  vm.form.du_no = ''
  vm.form.du_co_ncc = '2.500.000'
  await vm.submit()
  expect(sent()).toMatchObject({ du_no: null, du_co_ncc: '2500000' })
  expect(sent()).not.toHaveProperty('du_no_ncc')
})

test('ngừng dùng được tài khoản trên thẻ và tài khoản khác, không xóa dòng nào', async() => {
  service.get.mockResolvedValue({ rows: [{ code: '01', name: 'Primary', is_default: 'true', active: 'true' }, { code: '02', name: 'Second', active: 'true' }, { code: '03', name: 'Old', active: 'false' }], total: 3 })
  await open()
  expect(vm.otherBanks.map(b => b.code)).toEqual(['02', '03'])
  vm.toggleBank(vm.cardBank())
  vm.chooseDefault(vm.otherBanks[0])
  vm.toggleBank(vm.otherBanks[1])
  expect(vm.dirty).toBe(true)
  await vm.submit()
  expect(sent().bank_accounts).toEqual([
    { code: '01', name: '', is_default: false, active: false },
    { code: '02', name: 'Second', is_default: true, active: true },
    { code: '03', name: 'Old', is_default: false, active: true }
  ])
})

test('không tải được tài khoản đã lưu thì không gửi danh sách', async() => {
  service.get.mockRejectedValueOnce(failure(500, { message: 'Offline' }))
  await open()
  expect(wrapper.text()).toContain('Offline')
  await vm.submit()
  expect(sent()).not.toHaveProperty('bank_accounts')
})

test('đang tải thì không xóa tài khoản đã lưu', async() => {
  service.get.mockReturnValueOnce(new Promise(() => {}))
  await open()
  await vm.submit()
  expect(sent()).not.toHaveProperty('bank_accounts')
})

test('có dòng mới mà chưa đọc được danh sách đã lưu thì chưa lưu', async() => {
  service.get.mockRejectedValueOnce(new Error('offline'))
  await open()
  vm.additionalBanks.push({ code: '09', name: 'Mới' })
  await vm.submit()
  expect(service.post).not.toHaveBeenCalled()
  expect(vm.problem.message).toContain('Chưa tải được tài khoản đã lưu')
})

test('đổi mã số thuế thì đọc lại danh sách của mã mới, giữ dòng đang gõ', async() => {
  await open()
  vm.additionalBanks.push({ code: '09', name: 'Mới' })
  service.get.mockResolvedValueOnce({ rows: [{ code: '77', name: 'Của N' }], total: 1 })
  vm.form.mst_kh_ncc = 'N'
  await vm.mstChanged()
  expect(vm.additionalBanks.map(b => b.code)).toEqual(['77', '09'])
  await vm.submit()
  expect(sent().bank_accounts.map(b => b.code)).toEqual(['77', '09'])
})

test('thẻ mới: nhận vai trò theo bộ lọc, chỉ gửi tài khoản thêm vào', async() => {
  await open({ role: 'supplier' })
  expect(vm.form).toMatchObject({ khach_hang: false, nha_cungcap: true })
  expect(service.get).not.toHaveBeenCalled()
  Object.assign(vm.form, { ten_congty: 'Mới', tai_khoan: '01' })
  await vm.submit()
  expect(sent()).toMatchObject({ is_new: true, ten_congty: 'Mới' })
  for (const key of ['id', 'version', 'bank_accounts', 'du_no', 'du_co_ncc']) expect(sent()).not.toHaveProperty(key)
})

test('thẻ mới có mã số thuế: tài khoản đã lưu của mã đó không bị ngừng dùng', async() => {
  await open({})
  Object.assign(vm.form, { ten_congty: 'Chi nhánh', mst_kh_ncc: 'M', id: 'CN1' })
  await vm.mstChanged()
  vm.additionalBanks.push({ code: '09', name: 'Mới' })
  await vm.submit()
  expect(sent()).toMatchObject({ id: 'CN1', is_new: true })
  expect(sent().bank_accounts.map(b => [b.code, b.active])).toEqual([['01', true], ['02', true], ['09', true]])
})

test.each([
  [{ ten_congty: '  ' }, 'Nhập tên đối tác.'],
  [{ khach_hang: false }, 'Chọn ít nhất một vai trò'],
  [{ email: 'sai' }, 'Email không hợp lệ.'],
  [{ du_no: 'abc' }, 'Số dư đầu chưa đúng']
])('chặn trước khi gửi %p', async(values, message) => {
  await open()
  Object.assign(vm.form, values)
  await vm.submit()
  await wrapper.vm.$nextTick()
  expect(service.post).not.toHaveBeenCalled()
  expect(wrapper.find('[role="alert"]').text()).toContain(message)
})

test('trùng mã số thuế: liệt kê, mở được thẻ có sẵn, hoặc xác nhận vẫn tạo', async() => {
  await open({})
  Object.assign(vm.form, { ten_congty: 'Trùng', mst_kh_ncc: 'M' })
  await vm.mstChanged()
  service.post.mockRejectedValueOnce(failure(409, { code: 'partner_exists', message: 'Đã có đối tác cùng mã số thuế.', partners: [{ id: 'DT7', name: 'Công ty cũ', address: 'Hạ Long', roles: ['customer', 'supplier'] }] }))
  await vm.submit()
  await vm.$nextTick()
  const box = wrapper.find('[data-problem="partner_exists"]')
  expect(box.text()).toContain('Công ty cũ')
  expect(box.text()).toContain('Khách hàng, Nhà cung cấp')
  expect(document.activeElement).toBe(box.element)
  box.find('[data-open="DT7"]').trigger('click')
  expect(wrapper.emitted().open[0]).toEqual(['DT7'])
  box.find('.partner-anyway').trigger('click')
  await flush()
  expect(service.post.mock.calls[1][1]).toMatchObject({ allow_duplicate: true, is_new: true })
  expect(wrapper.emitted().saved.length).toBe(1)
})

test.each([
  [{ code: 'version_conflict', message: 'm' }, 'DT00001'],
  [{ code: 'partner_merged', message: 'm', errors: [{ kept_code: 'DT9' }] }, 'DT9']
])('xét lỗi theo code: %p cho tải lại thẻ %s', async(data, id) => {
  await open()
  service.post.mockRejectedValueOnce(failure(409, data))
  await vm.submit()
  await vm.$nextTick()
  const box = wrapper.find('[data-problem="' + data.code + '"]')
  box.find('button').trigger('click')
  expect(wrapper.emitted().reload[0]).toEqual([id])
  expect(wrapper.emitted().saved).toBeUndefined()
})

test.each([new Error('timeout'), failure(503, {})])('không rõ kết quả thì nói rõ, không tự gửi lại', async error => {
  await open()
  service.post.mockRejectedValueOnce(error)
  await vm.submit()
  expect(vm.problem.code).toBe('unknown')
  expect(service.post).toHaveBeenCalledTimes(1)
  expect(wrapper.emitted().saved).toBeUndefined()
})

test('phím Esc đóng biểu mẫu', async() => {
  await open()
  await wrapper.find('input').trigger('keydown.esc')
  expect(wrapper.emitted().cancel).toBeTruthy()
})

test('thẻ xem: hai phần dư đầu, email và các tài khoản khác tài khoản trên thẻ', async() => {
  wrapper = shallowMount(PartnerCard, { propsData: { partner: card }})
  await flush()
  expect(wrapper.text()).toContain(card.email)
  expect(wrapper.text()).toContain('Second')
  expect(wrapper.text()).not.toContain('Primary')
  expect(wrapper.text()).toContain('Dư đầu phải thu: Nợ (VND)')
  expect(wrapper.text()).toContain('Dư đầu phải trả: Nợ (VND)')
  expect(service.get.mock.calls[0][1].localErrors).toBe(true)
})
