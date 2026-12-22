import { shallowMount } from '@vue/test-utils'
import Employees from '@/views/danhmucchung/dm-nhan-vien/index'
import request from '@/utils/request'

jest.mock('@/utils/request', () => ({ post: jest.fn() }))

const flush = () => new Promise(resolve => setTimeout(resolve, 0))
const person = { ma: 'NV01', ten: 'Trần B', bo_phan: 'Kế toán', chuc_vu: '', trang_thai: 1 }
let wrapper

beforeEach(async() => {
  jest.clearAllMocks()
  request.post.mockImplementation(async url => url === '/dm/search' ? { data: { items: [person], total: 1 }} : { errorCode: '000' })
  wrapper = shallowMount(Employees, { stubs: ['catalog-page', 'el-table', 'el-table-column', 'table-pager'], mocks: { $message: { success: jest.fn() }}, directives: { loading: {}}})
  await flush()
})
afterEach(() => wrapper.destroy())

const upserts = () => request.post.mock.calls.filter(([url]) => url === '/dm/upsert').map(call => call[1])

test('tải danh sách của đơn vị và thêm nhân viên mới', async() => {
  const vm = wrapper.vm
  expect(request.post.mock.calls[0][1]).toEqual({ table_code: 'tbldmcanbo_141', page: 1, pageSize: 10 })
  expect(vm.rows).toEqual([person])
  vm.startNew()
  Object.assign(vm.form, { ma: 'NV02', ten: 'Lê C' })
  await vm.save()
  expect(upserts()[0]).toMatchObject({ table_code: 'tbldmcanbo_141', is_new: true, ma: 'NV02', ten: 'Lê C', trang_thai: '1' })
  expect(vm.form).toBeNull()
})

test('mã trùng thì giữ biểu mẫu và hiện lời của máy chủ', async() => {
  const vm = wrapper.vm
  vm.startNew()
  Object.assign(vm.form, { ma: 'NV01', ten: 'Lê C' })
  request.post.mockRejectedValueOnce({ response: { status: 409, data: { errorMessage: 'Mã nhân viên đã có. Chọn mã khác.' }}})
  await vm.save()
  expect(vm.form.ma).toBe('NV01')
  expect(vm.error).toBe('Mã nhân viên đã có. Chọn mã khác.')
})

test('sửa thì không đổi được mã, ngừng dùng thay cho xóa', async() => {
  const vm = wrapper.vm
  vm.edit(person)
  expect(vm.form.is_new).toBe(false)
  await vm.toggle(person)
  expect(upserts()[0]).toMatchObject({ is_new: false, ma: 'NV01', trang_thai: '0', bo_phan: 'Kế toán' })
})
