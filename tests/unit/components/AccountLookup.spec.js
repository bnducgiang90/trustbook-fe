import Vue from 'vue'
import AccountLookup from '@/views/danhmucchung/dm-taikhoan/AccountLookup'
import request from '@/utils/request'

jest.mock('@/utils/request', () => ({ get: jest.fn() }))

const accounts = Array.from({ length: 22 }, (_, i) => ({
  sohieutk: String(100 + i),
  ten_tk: i === 21 ? 'Tiền đang chuyển' : 'Tài khoản ' + i,
  sohieutk_cha: i === 21 ? '100' : null
}))

async function lookup() {
  request.get.mockResolvedValueOnce({ mst: 'demo', items: accounts })
  const vm = new (Vue.extend(AccountLookup))()
  await Vue.nextTick()
  return vm
}

beforeEach(() => request.get.mockReset())

test('tìm theo mã hoặc tên và mở cha ngoài trang kết quả', async() => {
  const vm = await lookup()
  vm.page = 2
  expect(vm.pageRows.length).toBe(2)
  vm.query = 'tien dang'
  await Vue.nextTick()
  expect(vm.page).toBe(1)
  expect(vm.matches.map(row => row.sohieutk)).toEqual(['121'])
  request.get.mockResolvedValue([])
  await vm.open(vm.pageRows[0])
  expect(vm.parentAccount.sohieutk).toBe('100')
  await vm.open(vm.parentAccount)
  expect(vm.children.map(row => row.sohieutk)).toEqual(['121'])
  vm.query = '121'
  expect(vm.matches).toHaveLength(1)
  vm.query = 'absent'
  expect(vm.matches).toHaveLength(0)
  vm.$destroy()
})

test('giữ chi tiết của lựa chọn cuối khi phản hồi đến khác thứ tự', async() => {
  const vm = await lookup()
  let finish
  request.get.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
  const first = vm.open(accounts[0])
  request.get.mockResolvedValueOnce([{ ma_chitiet: 'B' }])
  await vm.open(accounts[1])
  finish([{ ma_chitiet: 'A' }])
  await first
  expect(vm.details).toEqual([{ ma_chitiet: 'B' }])
  expect(vm.money('9999999999999999.10')).toBe('9.999.999.999.999.999,1 ₫')
  expect(vm.money(null)).toBe('-')
  vm.$destroy()
})

test('phân biệt lỗi tải chi tiết và danh sách rỗng sau khi thử lại', async() => {
  const vm = await lookup()
  request.get.mockRejectedValueOnce(new Error('offline'))
  await vm.open(accounts[0])
  expect(vm.detailError).toBe(true)
  request.get.mockResolvedValueOnce([])
  await vm.open(accounts[0])
  expect(vm.detailError).toBe(false)
  expect(vm.details).toEqual([])
  vm.$destroy()
})

test('cha thiếu trong danh mục của MST hiện tại vẫn giữ mã tham chiếu', async() => {
  const child = { sohieutk: '111', sohieutk_cha: '999' }
  request.get.mockResolvedValueOnce({ mst: 'demo', items: [child] })
  const vm = new (Vue.extend(AccountLookup))()
  await Vue.nextTick()
  request.get.mockResolvedValueOnce([])
  await vm.open(child)
  expect(vm.selected.sohieutk_cha).toBe('999')
  expect(vm.parentAccount).toBeUndefined()
  expect(vm.children).toEqual([])
  vm.$destroy()
})
