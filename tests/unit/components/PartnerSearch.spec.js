jest.mock('@/utils/request', () => ({ post: jest.fn() }))

import request from '@/utils/request'
import Customers from '@/views/danhmucchung/dm-khachhang/index.vue'
import Suppliers from '@/views/danhmucchung/dm-nha-cungcap/index.vue'

const response = (items, total = items.length) => ({ data: { items, total }})

describe.each([
  ['tbldmnhacungcap', Suppliers, 'fetchSuppliers', 'suppliers'],
  ['tbldmkhachhang', Customers, 'fetchCustomers', 'customers']
])('%s', (table, component, fetch, list) => {
  let vm
  beforeEach(() => {
    request.post.mockReset()
    vm = { ...component.data(), ...component.methods, $message: { error: jest.fn() }}
    vm.pagination.page = 2
  })

  test.each(['  thử 7  ', '9900000007', '   '])('tìm từ trang đầu với "%s"', async query => {
    vm.searchQuery = query
    request.post.mockResolvedValueOnce(response([{ id: 7 }], 15))
    await vm.handleSearch()
    const payload = { table_code: table, page: 1, pageSize: vm.pagination.pageSize }
    if (query.trim()) payload.keyword = query.trim()
    expect(request.post).toHaveBeenCalledWith(expect.stringMatching(/\/dm\/search$/), payload)
    expect(vm.pagination).toMatchObject({ page: 1, total: 15 })
    expect(vm[list]).toEqual([{ id: 7 }])
  })

  test('bỏ qua cả dữ liệu lẫn lỗi cũ khi yêu cầu mới đang tải', async() => {
    vm[list] = [{ id: 1 }]
    vm.pagination.total = 11
    let finish
    request.post.mockResolvedValueOnce(response([{ id: 2 }]))
      .mockRejectedValueOnce(new Error('old'))
      .mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
    const first = vm[fetch]()
    const second = vm[fetch]()
    const latest = vm.handleSearch()
    await Promise.all([first, second])
    expect(vm.loading).toBe(true)
    expect(vm[list]).toEqual([{ id: 1 }])
    expect(vm.pagination.total).toBe(11)
    expect(vm.$message.error).not.toHaveBeenCalled()
    finish(response([{ id: 3 }]))
    await latest
    expect(vm[list]).toEqual([{ id: 3 }])
    expect(vm.loading).toBe(false)
  })

  test('trang vượt biên chỉ tải lại một lần với cùng từ khóa', async() => {
    vm.searchQuery = ' lọc '
    request.post.mockResolvedValue(response([]))
    await vm[fetch]()
    expect(request.post.mock.calls.map(call => call[1])).toEqual([2, 1].map(page => ({
      table_code: table, page, pageSize: vm.pagination.pageSize, keyword: 'lọc'
    })))
    expect(vm.pagination.page).toBe(1)
    expect(vm.loading).toBe(false)
  })
})
