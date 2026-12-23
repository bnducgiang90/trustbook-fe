import { shallowMount } from '@vue/test-utils'
import { searchWarehouseItems, openingStatusText } from '@/views/portal/item-warehouse'
import Drafts from '@/views/portal/Drafts'
import OpeningBalances from '@/views/portal/OpeningBalances'
import ReceiptForm from '@/views/purchases/ReceiptForm'
import { KINDS } from '@/views/portal/voucher-fields'
import { voucherContext, registerWorkGuard } from '@/views/portal/voucher-session'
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

describe('C2 Item search across warehouses & openingKnown (WH01, WH02, WH05)', () => {
  beforeEach(() => jest.clearAllMocks())

  test('calls GET /portal/items with warehouse, date, q and keeps leading zeros', async() => {
    request.get.mockResolvedValue({
      items: [
        { id: 'i1', code: '001', name: 'Thép cuộn', groupId: 'NL', uom: 'kg', accounts: ['152'], warehouse: '01', available: '0', openingKnown: true, version: 1 },
        { id: 'i2', code: '002', name: 'Cát xây', groupId: 'NL', uom: 'm3', accounts: ['152'], warehouse: '1', available: '0', openingKnown: false, version: 1 }
      ],
      total: 2
    })
    const res = await searchWarehouseItems({ warehouse: '01', date: '2026-03-05', q: '00' })
    expect(request.get).toHaveBeenCalledWith('/portal/items', expect.objectContaining({
      params: { warehouse: '01', date: '2026-03-05', q: '00' }
    }))
    expect(res.items[0].code).toBe('001')
    expect(res.items[0].warehouse).toBe('01')
    expect(res.items[1].warehouse).toBe('1')
    expect(openingStatusText(res.items[0])).toBe('Tồn: 0 (đã xác nhận)')
    expect(openingStatusText(res.items[1])).toBe('Chưa có số liệu tồn đầu')
  })
})

describe('C2 Drafts Quick-Create Item & stockOut openingKnown (WH03, WH04, WH05)', () => {
  let seq = 0
  beforeEach(() => {
    jest.clearAllMocks()
    global.crypto = { randomUUID: () => 'c2-id-' + ++seq }
    voucherContext.mockReturnValue({ owner: 'u1', mst: '0101', year: '2026' })
    request.get.mockImplementation(async path => {
      if (path === '/portal/voucher_kinds') return { rows: KINDS }
      if (path === '/dm/accounts') return { items: [] }
      if (path === '/portal/payment_methods') return { rows: [] }
      if (path === '/portal/access/units') return [{ mst: '0101', name: 'Công ty A' }]
      if (path === '/portal/items') return { items: [], groups: [{ id: 'grp-hh', code: 'HH', name: 'Hàng hóa' }], total: 0 }
      if (path === '/portal/inventory') {
        return {
          rows: [
            { code: '001', warehouse: '01', available: '0', openingKnown: true },
            { code: '002', warehouse: '01', available: '0', openingKnown: false }
          ],
          total: 2
        }
      }
      return []
    })
  })

  test('quick create saves independently, assigns to originating row, focuses soLuong, and ignores stale context response', async() => {
    const wrapper = shallowMount(Drafts, {
      store: voucherStore(),
      attachTo: document.body,
      stubs: ['router-link', 'el-dialog'],
      mocks: {
        $route: { query: {}, path: '/nhap/phieunhapvattucongcu' },
        $message: { success: jest.fn() },
        $router: { push: jest.fn(), replace: jest.fn() }
      }
    })
    await flush()
    const vm = wrapper.vm
    vm.draft.title = 'Phiếu nhập đang nhập dở'
    vm.switchTab('stockIn')
    await vm.$nextTick()

    const focusSpy = jest.spyOn(vm, 'focusCell')
    vm.openQuickItem(vm.data.stockIn[0], 0, '007')
    vm.quickItem.name = 'Vật tư mới 007'
    vm.quickItem.groupId = 'HH'
    vm.quickItem.uom = 'cái'
    vm.quickItem.accountsText = '1561, 152'

    request.post.mockResolvedValueOnce({
      id: 'item-7',
      code: '007',
      name: 'Vật tư mới 007',
      groupId: 'HH',
      uom: 'cái',
      accounts: ['1561', '152'],
      version: 1
    })

    await vm.submitQuickItem()
    expect(request.post).toHaveBeenCalledWith('/portal/items', expect.objectContaining({
      code: '007',
      name: 'Vật tư mới 007',
      groupId: 'HH',
      uom: 'cái',
      accounts: ['1561', '152'],
      requestId: expect.any(String)
    }), expect.anything())
    // Draft title preserved without saving draft
    expect(vm.draft.title).toBe('Phiếu nhập đang nhập dở')
    expect(vm.data.stockIn[0].maVatTu).toBe('007')
    expect(vm.data.stockIn[0].tenVatTu).toBe('Vật tư mới 007')
    expect(vm.data.stockIn[0].dvt).toBe('cái')
    const qtyCol = vm.fields.findIndex(f => f[0] === 'soLuong')
    expect(focusSpy).toHaveBeenCalledWith(0, qtyCol)

    // 409 item_exists reads canonical err.response.data.existing (QA-16)
    vm.openQuickItem(vm.data.stockIn[0], 0, '008')
    vm.quickItem.name = 'Trùng mã'
    vm.quickItem.groupId = 'grp-hh'
    vm.quickItem.uom = 'cái'
    request.post.mockRejectedValueOnce({
      response: {
        status: 409,
        data: { code: 'item_exists', message: 'Mã 008 đã tồn tại', existing: { id: 'i8', code: '008', name: 'Có sẵn', groupId: 'grp-hh', uom: 'kg', accounts: ['152'] }}
      }
    })
    await vm.submitQuickItem()
    expect(vm.quickItem.error).toContain('Mã 008 đã tồn tại')
    expect(vm.quickItem.existing.code).toBe('008')
    vm.useExistingQuickItem()
    expect(vm.data.stockIn[0].maVatTu).toBe('008')

    // Stale context response discarded (WH04)
    vm.openQuickItem(vm.data.stockIn[0], 0, '009')
    vm.quickItem.name = 'Đổi MST giữa chừng'
    vm.quickItem.groupId = 'grp-hh'
    vm.quickItem.uom = 'cái'
    request.post.mockImplementationOnce(async() => {
      voucherContext.mockReturnValue({ owner: 'u1', mst: '0202', year: '2026' })
      return { id: 'i9', code: '009', name: 'Sai đơn vị', uom: 'cái', accounts: ['1561'] }
    })
    await vm.submitQuickItem()
    expect(vm.data.stockIn[0].maVatTu).toBe('008')
    wrapper.destroy()
  })

  test('stockOut distinguishes confirmed 0 opening from undeclared opening', async() => {
    const wrapper = shallowMount(Drafts, {
      store: voucherStore(),
      stubs: ['router-link', 'el-dialog'],
      mocks: {
        $route: { query: {}, path: '/nhap/phieuxuatvattucongcu' },
        $message: { success: jest.fn() },
        $router: { push: jest.fn(), replace: jest.fn() }
      }
    })
    await flush()
    const vm = wrapper.vm
    vm.switchTab('stockOut')
    await vm.$nextTick()
    await flush()

    const confirmed = vm.stockFor({ maKhoXuat: '01', maVatTu: '001' })
    const undeclared = vm.stockFor({ maKhoXuat: '01', maVatTu: '002' })
    expect(confirmed).toEqual({ text: '0', undeclared: false, confirmedZero: true, short: '' })
    expect(undeclared).toEqual({ text: '0', undeclared: true, short: '' })
    wrapper.destroy()
  })
})

describe('C2 OpeningBalances (F-07, WH05, R3-13, R3-14)', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    global.crypto = { randomUUID: () => 'ob-req-1' }
  })

  test('separates warehouse 1 vs 01 and accounts, distinguishes confirmed 0 vs undeclared, saves via PUT /portal/item-openings', async() => {
    request.get.mockResolvedValue({
      year: '2026',
      locked: false,
      manager: true,
      issues: [],
      log: [],
      accounts: [],
      details: [],
      assets: [],
      stock: [
        { itemId: 'item-1', warehouse: '01', code: '001', name: 'Thép', account: '152', quantity: 0, amount: 0, confirmed: true, version: 2 },
        { itemId: 'item-1', warehouse: '1', code: '001', name: 'Thép', account: '1561', quantity: null, amount: null, confirmed: false, version: 1 }
      ]
    })
    request.put.mockResolvedValue({ version: 2, costDirty: true })

    const wrapper = shallowMount(OpeningBalances, {
      stubs: ['catalog-transfer', 'el-dialog'],
      mocks: { $message: { success: jest.fn(), error: jest.fn() }}
    })
    await flush()
    expect(registerWorkGuard).toHaveBeenCalled()

    const vm = wrapper.vm
    vm.tab = 'stock'
    await vm.$nextTick()

    const rows = vm.state.stock
    expect(vm.rowKey(rows[0])).toBe('01|001|152')
    expect(vm.rowKey(rows[1])).toBe('1|001|1561')
    expect(vm.stockOpeningLabel(rows[0])).toBe('Đã xác nhận (tồn 0)')
    expect(vm.stockOpeningLabel(rows[1])).toBe('Chưa khai')

    vm.toggleConfirmed(rows[1], true)
    await vm.save()
    expect(request.put).toHaveBeenCalledWith('/portal/item-openings/1/item-1', {
      balances: [{ account: '1561', qty: '0', amount: '0', confirmed: true }],
      version: 1,
      requestId: 'ob-req-1'
    }, { localErrors: true })
    expect(vm.costNotice).toContain('giá vốn')
    wrapper.destroy()
  })

  test('409 opening_parent_balance: hiện nguyên câu báo, giữ dữ liệu, chưa ghi tồn vật tư nên lưu lại được', async() => {
    const message = 'Tài khoản cha đang giữ số dư đầu kỳ riêng, cần phân bổ đúng số này vào các tài khoản chi tiết trong cùng lần lưu: TK 111: Nợ 1000000.'
    request.get.mockResolvedValue({
      year: '2026', locked: false, manager: true, issues: [], log: [], details: [], assets: [],
      accounts: [{ account: '1111', name: 'Tiền Việt Nam', debit: 0, credit: 0, leaf: true }],
      stock: [{ itemId: 'item-1', warehouse: 'K1', code: 'VT1', name: 'Thép', account: '152', quantity: 1, amount: 100, confirmed: true, version: 2 }]
    })
    request.put.mockResolvedValue({ version: 3 })
    request.post.mockRejectedValueOnce({ response: { status: 409, data: { code: 'opening_parent_balance', message, errors: [] }}})

    const wrapper = shallowMount(OpeningBalances, {
      stubs: ['catalog-transfer', 'el-dialog'],
      mocks: { $message: { success: jest.fn(), error: jest.fn() }}
    })
    await flush()
    const vm = wrapper.vm
    // Stock is typed first, so it would have been saved first.
    vm.tab = 'stock'
    await vm.$nextTick()
    vm.edit(vm.state.stock[0], 'quantity', '5')
    vm.tab = 'accounts'
    await vm.$nextTick()
    vm.edit(vm.state.accounts[0], 'debit', '500.000')

    await vm.save()
    await vm.$nextTick()
    expect(wrapper.find('[role="alert"]').text()).toBe(message)
    expect(vm.value(vm.state.accounts[0], 'debit')).toBe(500000)
    expect(Object.keys(vm.changes).length).toBe(2)
    expect(request.put).not.toHaveBeenCalled()
    expect(request.get).toHaveBeenCalledTimes(1)

    vm.edit(vm.state.accounts[0], 'debit', '1.000.000')
    request.post.mockResolvedValueOnce({ ok: true })
    await vm.save()
    expect(request.put).toHaveBeenCalledWith('/portal/item-openings/K1/item-1', expect.objectContaining({ version: 2 }), { localErrors: true })
    expect(vm.error).toBe('')
    expect(vm.dirty).toBe(false)
    wrapper.destroy()
  })
})

describe('C2 Purchases non-deductible VAT (WH06, G3-G7, C1-C6)', () => {
  test('1.000.000 + 10% non-deductible VAT -> stockValue 1.100.000, deductible 1331 = 0, numbering hint follows setting', () => {
    const store = voucherStore()
    store.commit('vouchers/setting', { numbering: 'on_create' })
    const wrapper = shallowMount(ReceiptForm, {
      store,
      propsData: {
        doc: null,
        items: [{ sku: 'VT1', name: 'Hàng A', warehouse: 'K1', group: 'G1', account: '1561' }],
        partners: [{ id: 's1', name: 'NCC A' }],
        period: '2026-03',
        reviewer: true,
        open: true
      }
    })
    const vm = wrapper.vm
    expect(vm.numberHint).toContain('lưu nháp lần đầu')

    vm.form.lines[0].sku = 'VT1'
    vm.form.lines[0].warehouse = 'K1'
    vm.form.lines[0].account = '1561'
    vm.form.lines[0].qty = 10
    vm.form.lines[0].price = 100000
    vm.form.lines[0].vat = 10

    expect(vm.totals).toEqual({
      net: 1000000,
      tax: 100000,
      deductibleTax: 100000,
      nonDeductibleTax: 0,
      stockValue: 1000000,
      payable: 1100000
    })

    vm.form.nonDeductible = true
    expect(vm.totals).toEqual({
      net: 1000000,
      tax: 100000,
      deductibleTax: 0,
      nonDeductibleTax: 100000,
      stockValue: 1100000,
      payable: 1100000
    })

    vm.save()
    const [cmd] = wrapper.emitted('command')[0]
    expect(cmd.draft.nonDeductible).toBe(true)
    expect(cmd.draft.khongKhauTru).toBe(true)
    // QA-03: nonDeductible also attached to every line
    expect(cmd.draft.lines[0].nonDeductible).toBe(true)
    expect(cmd.draft.lines[0].nonDeductibleTax).toBe('100000')
    wrapper.destroy()
  })
})
