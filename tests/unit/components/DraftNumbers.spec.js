import { shallowMount } from '@vue/test-utils'
import Drafts from '@/views/portal/Drafts'
import { vouchers } from '@/views/portal/catalog'
import { editDraft, storedDraft, signature } from '@/views/portal/voucher-draft'
import { voucherContext } from '@/views/portal/voucher-session'
import request from '@/utils/request'
import { readWork, saveWork } from '@/views/portal/work'
import { parseAmount } from '@/views/portal/voucher-fields'
import { voucherStore } from '../voucher-store'

jest.mock('@/utils/request', () => ({ get: jest.fn(), post: jest.fn() }))
jest.mock('@/views/portal/work', () => ({ dateToday: () => '2026-01-01', readWork: jest.fn(), saveWork: jest.fn() }))
jest.mock('@/views/portal/voucher-session', () => ({ voucherContext: jest.fn(), registerWorkGuard: jest.fn(), releaseWorkGuard: jest.fn() }))

// The server reads the figures of every detail tab as plain numbers, so a save must never send "1.000.000".
let id = 0
let wrapper
let vm
const copy = value => JSON.parse(JSON.stringify(value))
const sent = (call = 0) => saveWork.mock.calls[call][1]
const kindName = path => vouchers.find(v => v[1].endsWith('/' + path))[0]

beforeEach(async() => {
  jest.clearAllMocks()
  global.crypto = { randomUUID: () => 'id-' + (++id) }
  voucherContext.mockReturnValue({ owner: 'u', mst: 'm', year: '2026' })
  request.get.mockImplementation(async path => path === '/portal/settings/vouchers' ? { numbering: 'on_approve' } : path === '/dm/accounts' ? { items: [] } : [])
  request.post.mockResolvedValue({})
  readWork.mockResolvedValue([])
  saveWork.mockImplementation(async(_, item) => ({ ...copy(item), version: item.version + 1 }))
  wrapper = shallowMount(Drafts, { store: voucherStore(), stubs: ['router-link', 'el-dialog'], mocks: { $route: { query: {}, path: vouchers[1][1] }, $message: { success: jest.fn() }, $router: { push: jest.fn() }}})
  vm = wrapper.vm
  await new Promise(resolve => setTimeout(resolve, 0))
})
afterEach(() => wrapper.destroy())

function voucher(path, tabs, currency = 'VND') {
  vm.fresh(kindName(path))
  vm.$set(vm.data, 'currency', currency)
  for (const [tab, values] of Object.entries(tabs)) {
    for (const [key, value] of Object.entries(values)) vm.$set(vm.data[tab][0], key, value)
  }
}
// What the screen shows after the draft comes back from the server.
const reopened = stored => editDraft(copy(stored))

test('purchase voucher: invoice and stock figures are sent as plain numbers', async() => {
  voucher('phieunhapvattucongcu', {
    invoiceIn: { tienHang: '1.000.000', tienThue: '100.000', tongTien: '1.100.000', khongKhauTru: true },
    stockIn: { soLuong: '1,234', donGiaBan: '810.372,77', thanhTien: '1.000.000' }
  })
  vm.allocateDeduction()
  await vm.save()
  const details = sent().details
  expect(details.invoiceIn[0]).toMatchObject({ tienHang: '1000000', tienThue: '100000', tongTien: '1100000', khongKhauTru: true })
  expect(details.stockIn[0]).toMatchObject({ soLuong: '1.2340', donGiaBan: '810372.77', thanhTien: '1000000', thueKhongKhauTru: '100000' })
  expect(details.schemaVersion).toBe(5)
  expect(vm.data.invoiceIn[0].tienHang).toBe('1.000.000')
  expect(vm.dirty).toBe(false)
})

test('foreign currency keeps its decimals, asset, sale and stock out figures are plain too', async() => {
  voucher('phieunhapvattucongcu', { invoiceIn: { tienHang: '1.234,56', tienThue: '123,46', tongTien: '1.358,02' }}, 'USD')
  await vm.save()
  expect(sent().details.invoiceIn[0]).toMatchObject({ tienHang: '1234.56', tienThue: '123.46', tongTien: '1358.02' })
  voucher('tangtaisan', { assets: { value: '55.000.000', quantity: '1.000' }, invoiceIn: { tienHang: '-200.000' }})
  await vm.save()
  expect(sent(1).details.assets[0]).toMatchObject({ value: '55000000', quantity: '1000' })
  expect(sent(1).details.invoiceIn[0]).toMatchObject({ tienHang: '-200000' })
  voucher('banhangthutiensau', { invoiceOut: { tongTien: '1.100.000' }, stockOut: { donGiaBan: '1.500', thanhTienBan: '1.500.000' }})
  await vm.save()
  expect(sent(2).details.invoiceOut[0].tongTien).toBe('1100000')
  expect(sent(2).details.stockOut[0]).toMatchObject({ donGiaBan: '1500', thanhTienBan: '1500000' })
})

test('saving, reopening and saving again never changes a figure', async() => {
  voucher('phieunhapvattucongcu', {
    invoiceIn: { tienHang: '1.000.000', tienThue: '100.000', tongTien: '1.100.000' },
    stockIn: { soLuong: '1,234', donGiaBan: '1.500', thanhTien: '0' }
  })
  await vm.save()
  const first = sent().details
  let stored = sent()
  for (let turn = 0; turn < 3; turn++) {
    const shown = reopened(stored)
    expect(shown.details.invoiceIn[0]).toMatchObject({ tienHang: '1.000.000', tienThue: '100.000', tongTien: '1.100.000' })
    expect(shown.details.stockIn[0]).toMatchObject({ soLuong: '1,234', donGiaBan: '1.500', thanhTien: '0' })
    stored = storedDraft(shown, '2026')
    for (const tab of ['invoiceIn', 'stockIn']) expect(signature(stored.details[tab])).toBe(signature(first[tab]))
  }
})

test('a draft saved by the old screen holds typed text and is read as typed text', () => {
  const old = { id: 'a', version: 3, title: 'Cũ', date: '2026-01-01', details: {
    schemaVersion: 4, kind: kindName('phieunhapvattucongcu'), currency: 'VND', inputDate: '01/01/2026', inputTitle: 'Cũ',
    invoiceIn: [{ key: 'i', tienHang: '1.000.000', tienThue: '100000' }], stockIn: [{ key: 's', soLuong: '1.234', donGiaBan: '1.234,5' }]
  }}
  const shown = reopened(old)
  expect(shown.details.stockIn[0]).toMatchObject({ soLuong: '1.234', donGiaBan: '1.234,5' })
  const stored = storedDraft(shown, '2026').details
  expect(stored.invoiceIn[0]).toMatchObject({ tienHang: '1000000', tienThue: '100000' })
  expect(stored.stockIn[0]).toMatchObject({ soLuong: '1234', donGiaBan: '1234.5' })
})

test('a draft saved through the API holds plain numbers and is shown the usual way', () => {
  const api = { id: 'b', version: 1, title: 'API', date: '2026-01-01', details: {
    schemaVersion: 4, kind: kindName('phieunhapvattucongcu'), currency: 'USD',
    invoiceIn: [{ key: 'i', tienHang: '1000000', tienThue: 99.99, tongTien: '99.99', giamTru: '100000' }], stockIn: [{ key: 's', soLuong: '1.234' }]
  }}
  const shown = reopened(api)
  expect(shown.details.invoiceIn[0]).toMatchObject({ tienHang: '1.000.000', tienThue: '99,99', tongTien: '99,99' })
  expect(shown.details.stockIn[0].soLuong).toBe('1,234')
  const stored = storedDraft(shown, '2026').details
  // The screen has no cell for a reduction: it goes back to the server as it came.
  expect(stored.invoiceIn[0]).toMatchObject({ tienHang: '1000000', tienThue: '99.99', tongTien: '99.99', giamTru: '100000' })
  expect(stored.stockIn[0].soLuong).toBe('1.2340')
})

test('a draft the server built from an XML invoice keeps its comma decimals', () => {
  const xml = { id: 'c', version: 1, title: 'XML', date: '2026-01-01', details: {
    kind: 'Chứng từ ghi sổ', invoice: { currency: 'VND' }, invoiceIn: [{ tienHang: '1000000', tienThue: '1234,5' }]
  }}
  const shown = reopened(xml)
  expect(shown.details.invoiceIn[0]).toMatchObject({ tienHang: '1.000.000', tienThue: '1234,5' })
  shown.details.currency = 'USD'
  expect(storedDraft(shown, '2026').details.invoiceIn[0]).toMatchObject({ tienHang: '1000000', tienThue: '1234.5' })
})

test('text that cannot be read is kept, no wrong number is sent and submit stops', async() => {
  voucher('phieunhapvattucongcu', { invoiceIn: { tienThue: '12,,3' }, stockIn: { soLuong: '1.5' }})
  await vm.save()
  const stored = sent()
  expect(stored.details.invoiceIn[0]).toMatchObject({ tienThue: '', inputValues: { tienThue: '12,,3' }})
  expect(stored.details.stockIn[0]).toMatchObject({ soLuong: '', inputValues: { soLuong: '1.5' }})
  const shown = reopened(stored)
  expect(shown.details.invoiceIn[0].tienThue).toBe('12,,3')
  expect(shown.details.stockIn[0].soLuong).toBe('1.5')
  expect(shown.details.invoiceIn[0].inputValues).toBeUndefined()

  vm.validateForSubmit = async() => []
  await vm.submitReview()
  expect(vm.error).toContain('Kiểm tra')
  expect(request.post).not.toHaveBeenCalled()
})

test('submit still sends the same numbers, without the draft helpers', async() => {
  voucher('phieunhapvattucongcu', {
    invoiceIn: { tienHang: '1.000.000' },
    stockIn: { soLuong: '1,234', donGiaBan: '1.234,56' }
  }, 'USD')
  vm.$set(vm.data, 'rateInput', '25.000')
  vm.validateForSubmit = async() => []
  await vm.submitReview()
  const [url, body] = request.post.mock.calls[0]
  expect(url).toBe('/portal/voucher-reviews')
  expect(body.payload.invoiceIn[0].tienHang).toBe('1000000')
  expect(body.payload.stockIn[0]).toMatchObject({ soLuong: '1.2340', donGiaBan: '1234.56' })
  expect(body.payload.stockIn[0].inputValues).toBeUndefined()
  expect(body.payload.schemaVersion).toBe(4)
})

test('a typed allocation amount is kept as a plain number', async() => {
  voucher('phieunhapvattucongcu', { entries: { debit: '1561', credit: '331', amount: '1.000.000' }, invoiceIn: { tienHang: '1.000.000' }})
  vm.openAllocations('invoiceIn', vm.data.invoiceIn[0], 0)
  Object.assign(vm.allocationEditor.list[0], { entryId: vm.data.entries[0].lineId, amount: '1.000.000' })
  vm.saveAllocationEditor()
  await vm.save()
  expect(sent().details.invoiceIn[0].allocations[0].amount).toBe('1000000')
})

test('a lost answer followed by a second save is still recognised as the same write', async() => {
  voucher('phieunhapvattucongcu', { invoiceIn: { tienHang: '1.000.000' }})
  saveWork.mockRejectedValueOnce(new Error('timeout'))
  await vm.save()
  const lost = copy(sent())
  saveWork.mockRejectedValueOnce({ response: { status: 409, data: { code: 'version_conflict' }}})
  readWork.mockResolvedValueOnce([{ ...lost, version: 1 }])
  await vm.save()
  expect(vm.conflict).toBeFalsy()
  expect(saveWork).toHaveBeenCalledTimes(3)
  expect(sent(2).details.invoiceIn[0].tienHang).toBe('1000000')
})

// A tab still running the old screen reads "1.234" as 1234. With a fourth decimal it reports the cell instead.
test.each([['1,234', '1.2340'], ['0,125', '0.1250'], ['-12,500', '-12.5'], ['-12,345', '-12.3450'], ['999,001', '999.0010']])('quantity %s is stored so the old screen cannot read it as a grouped number', async(typed, plain) => {
  voucher('phieunhapvattucongcu', { stockIn: { soLuong: typed }})
  await vm.save()
  const stored = sent().details.stockIn[0].soLuong
  expect(stored).toBe(plain)
  expect(parseAmount(stored, 8)).toBeNull()
  expect(Number(stored)).toBe(Number(typed.replace(',', '.')))
  expect(storedDraft(reopened(sent()), '2026').details.stockIn[0].soLuong).toBe(plain)
})
