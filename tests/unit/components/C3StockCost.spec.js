import { shallowMount } from '@vue/test-utils'
import StockCost from '@/views/portal/StockCost'
import BookPeriods from '@/views/portal/BookPeriods'
import Drafts from '@/views/portal/Drafts'
import PortalTable from '@/views/portal/PortalTable'
import { isPreviewExpired, formatRemainingTime, parseCostError, costStatusLabel } from '@/views/portal/stock-cost'
import { KINDS } from '@/views/portal/voucher-fields'
import { voucherContext } from '@/views/portal/voucher-session'
import request from '@/utils/request'
import { voucherStore } from '../voucher-store'

jest.mock('@/utils/request', () => ({ get: jest.fn(), post: jest.fn(), put: jest.fn() }))
jest.mock('@/views/portal/work', () => ({
  dateToday: () => '2026-03-15',
  readWork: jest.fn(async() => []),
  saveWork: jest.fn(),
  removeWork: jest.fn()
}))
jest.mock('@/views/portal/voucher-session', () => ({
  voucherContext: jest.fn(() => ({ year: '2026' })),
  registerWorkGuard: jest.fn(),
  releaseWorkGuard: jest.fn()
}))

const flush = () => new Promise(resolve => setTimeout(resolve, 0))

describe('C3 StockCost preview, pagination, blockers, 15m expiry, apply & stale (GV04-10)', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    global.crypto = { randomUUID: () => 'cost-req-1' }
  })

  test.each([
    ['2026', '2026-03-01', '2026-03-15'],
    ['2025', '2025-12-01', '2025-12-31'],
    ['2027', '2027-01-01', '2027-01-31']
  ])('năm làm việc %s: Từ ngày %s, Đến ngày %s', (year, from, to) => {
    voucherContext.mockReturnValueOnce({ year })
    const wrapper = shallowMount(StockCost, { stubs: ['router-link'], mocks: { $route: { query: {}}}})
    expect(wrapper.vm.filters).toMatchObject({ from, to })
    wrapper.destroy()
  })

  test('preview -> display affectedScopes, provisional rows, blockers block apply; clean run applies with requestId/version/sourceVersion', async() => {
    const future = new Date(Date.now() + 10 * 60 * 1000).toISOString()
    request.post.mockResolvedValueOnce({
      id: 'run-1',
      state: 'preview',
      version: 1,
      sourceVersion: 'src-v5',
      expiresAt: future,
      affectedScopes: [{ warehouse: '01', itemCode: 'VT01', account: '1561' }],
      blockers: [{ code: 'provisional_cost', message: 'Còn giá tạm ở kho 01' }],
      page: 1,
      size: 30,
      totalRows: 1,
      summary: { scopeCount: 1, movementCount: 1, postingCount: 1, totalDiffAmount: '50000', totalDelta: '50000', provisionalCount: 1, blockerCount: 1 },
      rows: [{ id: 'r1', warehouse: '01', itemId: 'it1', itemCode: 'VT01', itemName: 'Vật tư 1', account: '1561', openingQty: '2', openingAmount: '200000', inQty: '0', inAmount: '0', outQty: '3', outAmount: '300000', closingQty: '-1', closingAmount: '-100000', unitCost: '100000', diffAmount: '50000', provisional: true, costStatus: 'provisional' }],
      movements: [{ movementId: 'm1', voucherId: 'v1', voucherNumber: 'PX26-001', date: '2026-03-10', warehouse: '01', itemCode: 'VT01', account: '1561', direction: 'OUT', qty: '3', unitCost: '100000', computedAmount: '300000', deltaAmount: '50000', provisional: true }],
      postings: [{ date: '2026-03-10', voucherNumber: 'PX26-001', debitAccount: '632', creditAccount: '1561', amount: '300000', postedAmount: '250000', deltaAmount: '50000', description: 'Chênh lệch giá vốn' }]
    })

    const wrapper = shallowMount(StockCost, {
      sync: false,
      stubs: ['router-link', 'table-pager', 'status-text'],
      mocks: { $route: { query: {}}}
    })
    await wrapper.vm.runPreview()
    await wrapper.vm.$nextTick()

    expect(request.post).toHaveBeenCalledWith('/portal/stock/cost-runs/preview', expect.objectContaining({
      from: '2026-03-01',
      to: '2026-03-15'
    }), { localErrors: true })
    expect(wrapper.find('[data-testid="cost-affected-scopes"]').text()).toContain('Kho 01')
    expect(wrapper.find('[data-testid="cost-blockers"]').text()).toContain('provisional_cost')
    expect(wrapper.find('[data-testid="cost-apply-btn"]').attributes('disabled')).toBeTruthy()

    // Now preview a clean run with no blockers and apply it
    request.post.mockResolvedValueOnce({
      id: 'run-2',
      state: 'preview',
      version: 2,
      sourceVersion: 'src-v6',
      expiresAt: future,
      affectedScopes: [{ warehouse: '01', itemCode: 'VT01', account: '1561' }],
      blockers: [],
      summary: { lineCount: 1, totalOutAmount: '330000', totalDiffAmount: '30000', provisionalCount: 0 },
      rows: [{ id: 'r2', warehouse: '01', itemCode: 'VT01', account: '1561', unitCost: '110000', status: 'official', provisional: false }],
      movements: [],
      postings: []
    })
    await wrapper.vm.runPreview()
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[data-testid="cost-apply-btn"]').attributes('disabled')).toBeFalsy()

    request.post.mockResolvedValueOnce({ id: 'run-2', state: 'applied', version: 3, changedCount: 2, historyId: 'h1' })
    request.get.mockResolvedValueOnce({ id: 'run-2', state: 'applied', version: 3, sourceVersion: 'src-v6', rows: [], blockers: [] })
    wrapper.vm.applyReason = 'Chốt giá vốn kỳ 03/2026'
    await wrapper.vm.apply()

    expect(request.post).toHaveBeenLastCalledWith('/portal/stock/cost-runs/run-2/apply', {
      requestId: 'cost-req-1',
      version: 2,
      sourceVersion: 'src-v6',
      reason: 'Chốt giá vốn kỳ 03/2026'
    }, { localErrors: true })
    expect(wrapper.find('[data-testid="cost-applied"]').text()).toContain('2 bút toán/dòng')
    wrapper.destroy()
  })

  test('15-minute expiry marks preview stale and blocks apply; 409 preview_stale displays clear message', async() => {
    const past = new Date(Date.now() - 1000).toISOString()
    expect(isPreviewExpired(past)).toBe(true)
    expect(formatRemainingTime(past)).toContain('quá hạn 15 phút')
    expect(costStatusLabel('official', true)).toBe('Giá tạm')

    const parsed = parseCostError({ response: { status: 409, data: { code: 'preview_stale' }}})
    expect(parsed.code).toBe('preview_stale')
    expect(parsed.message).toContain('15 phút')

    // QA-09: BE error codes cost_recalc_required and cost_run_failed mapped cleanly
    expect(parseCostError({ response: { status: 409, data: { code: 'cost_recalc_required' }}}).isCostCloseBlocker).toBe(true)
    expect(parseCostError({ response: { status: 409, data: { code: 'cost_run_failed' }}}).isCostCloseBlocker).toBe(true)
  })

  test.each([
    [{ status: null, costStatus: null }, 'Chưa tính được'],
    [{ status: 'official', costStatus: null }, 'Chính thức'],
    [{ status: null, costStatus: 'provisional' }, 'Giá tạm'],
    [{ provisional: true }, 'Giá tạm']
  ])('hiển thị trạng thái giá vốn %j là %s', (row, label) => {
    expect(StockCost.methods.rowStatusLabel(row)).toBe(label)
  })
})

describe('C3 TAB StockOut reference cost & NXT provisional notice', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    let seq = 0
    global.crypto = { randomUUID: () => 'c3-id-' + ++seq }
    voucherContext.mockReturnValue({ owner: 'u1', mst: '0101', year: '2026' })
  })

  test('Drafts stockOut fetches GET /portal/stock/cost-reference by warehouse+item+account+date and shows null/provisional', async() => {
    request.get.mockImplementation(async path => {
      if (path === '/portal/voucher_kinds') return { rows: KINDS }
      if (path === '/dm/accounts') return { items: [] }
      if (path === '/portal/payment_methods') return { rows: [] }
      if (path === '/portal/access/units') return [{ mst: '0101', name: 'Công ty A' }]
      if (path === '/portal/inventory') return { rows: [], total: 0 }
      if (path === '/portal/stock/cost-reference') {
        return { qty: '5', unitCost: null, provisional: true, sourceVersion: 'sv-9', asOf: '2026-03-15' }
      }
      return []
    })

    const wrapper = shallowMount(Drafts, {
      sync: false,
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
    const row = vm.data.stockOut[0]
    vm.$set(row, 'maKhoXuat', '01')
    vm.$set(row, 'maVatTu', 'VT01')
    // Without account selected, asks user to choose account rather than guessing blended price
    expect(vm.costRefFor(row)).toEqual({ needAccount: true })

    vm.$set(row, 'tkXuat', '1561')
    await vm.loadCostReference(row)
    await vm.$nextTick()
    expect(request.get).toHaveBeenCalledWith('/portal/stock/cost-reference', expect.objectContaining({
      params: { warehouse: '01', itemId: 'VT01', account: '1561', date: '2026-03-15' }
    }))
    expect(wrapper.find('[data-testid="stockout-cost-ref"]').text()).toContain('Chưa xác định')
    expect(wrapper.find('[data-testid="stockout-cost-ref"]').text()).toContain('Giá tạm')
    wrapper.destroy()
  })

  test('PortalTable inventory view shows provisional notice and value columns when returned by BE', async() => {
    request.get.mockResolvedValue({
      mst: '0101',
      from: '2026-03-01',
      to: '2026-03-31',
      total: 1,
      rows: [{ code: 'VT01', name: 'Hàng A', warehouse: '01', opening_qty: '10', incoming: '5', outgoing: '3', closing_qty: '12', closing_amount: '1200000', unit_cost: '100000', cost_status: 'provisional', provisional: true }]
    })
    const wrapper = shallowMount(PortalTable, {
      sync: false,
      propsData: { view: 'inventory' },
      directives: { loading: () => {} },
      stubs: {
        'router-link': true,
        'el-dropdown': true,
        'el-dropdown-menu': true,
        'el-dropdown-item': true,
        'el-button': true,
        'el-table': true,
        'el-table-column': true,
        'el-dialog': true,
        'table-pager': true,
        'document-filter': true,
        'opening-warning': true,
        'row-action': true,
        'status-text': true
      },
      mocks: {
        $route: { fullPath: '/portal/inventory', path: '/portal/inventory', query: {}, meta: { portal: 'inventory' }},
        $router: { replace: jest.fn(), push: jest.fn(), resolve: () => ({ href: '#', route: { fullPath: '/portal/inventory' }}) }
      }
    })
    await flush()
    expect(wrapper.vm.hasProvisionalInventory).toBe(true)
    expect(wrapper.vm.fields).toContain('opening_amount')
    expect(wrapper.vm.fields).toContain('closing_amount')
    expect(wrapper.vm.fields).toContain('cost_status')
    expect(wrapper.find('[data-testid="inventory-provisional-notice"]').exists()).toBe(true)
    wrapper.destroy()
  })
})

describe('C3 BookPeriods cost_close_check_v1 blockers (GV09, R3-16)', () => {
  beforeEach(() => jest.clearAllMocks())

  test('displays cost_close_check_v1 blockers and link to StockCost when lock fails', async() => {
    request.get.mockResolvedValue({
      manager: true,
      log: [],
      months: [{ month: '2026-02-01', vouchers: 5, locked_at: null }]
    })
    request.post.mockRejectedValueOnce({
      response: {
        status: 409,
        data: {
          code: 'provisional_cost',
          message: 'Còn phát sinh dùng giá tạm trong tháng 02/2026',
          blockers: [{ code: 'provisional_cost', message: 'Kho 01 / VT01 đang dùng giá tạm', scope: '01/VT01/1561' }]
        }
      }
    })

    const wrapper = shallowMount(BookPeriods, {
      sync: false,
      stubs: ['router-link', 'row-action', 'status-text', 'el-dialog'],
      mocks: { $confirm: jest.fn().mockResolvedValue('confirm') }
    })
    await flush()

    await wrapper.vm.lock({ month: '2026-02-01' })
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[data-testid="period-close-blockers"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="period-close-blockers"]').text()).toContain('Kho 01 / VT01 đang dùng giá tạm')
    wrapper.destroy()
  })
})

describe('UAT-9 BUG-01: blocker điều chuyển đọc được bằng tiếng Việt', () => {
  beforeEach(() => jest.clearAllMocks())

  test('transfer_cycle hiện tiêu đề, hướng xử lý và chặn áp dụng', async() => {
    request.post.mockResolvedValueOnce({
      id: 'run-9', state: 'preview', version: 1, sourceVersion: 'src-9', rows: [],
      blockers: [{ code: 'transfer_cycle', message: 'Phát hiện vòng lặp điều chuyển kho không xác định được giá vốn.' }]
    })
    const wrapper = shallowMount(StockCost, {
      stubs: ['router-link', 'status-text', 'table-pager'],
      mocks: { $route: { query: {}, path: '/portal/stock-cost' }}
    })
    await wrapper.vm.runPreview()
    const box = wrapper.find('[data-testid="cost-blockers"]').text()
    expect(box).toContain('Điều chuyển vòng giữa các kho')
    expect(box).toContain('Xem trước lại')
    expect(box).not.toContain('transfer_cycle')
    expect(wrapper.find('[data-testid="cost-apply-btn"]').attributes('disabled')).toBeTruthy()
    wrapper.destroy()
  })
})

describe('FIX-A: còn phát sinh chưa tính giá vốn trước Từ ngày', () => {
  beforeEach(() => jest.clearAllMocks())

  // Blocker of portal_v2.cost_pending_before; `date` is the field PR #27 adds.
  const pending = (date, item) => ({ code: 'cost_recalc_required', warehouse: 'K1', itemCode: item, account: '156', date,
    message: 'Kho K1, mã ' + item + ' còn phát sinh ngày ' + date.split('-').reverse().join('/') + ' chưa tính giá vốn. Hãy chọn Từ ngày không muộn hơn ngày đó.' })
  const open = async blockers => {
    request.post.mockResolvedValueOnce({ id: 'run-p', state: 'preview', version: 1, sourceVersion: 'src-p', rows: [], blockers })
    const wrapper = shallowMount(StockCost, {
      stubs: ['router-link', 'status-text', 'table-pager'],
      mocks: { $route: { query: {}, path: '/portal/stock-cost' }}
    })
    await wrapper.vm.runPreview()
    return wrapper
  }

  test('đọc được, nút đặt Từ ngày sớm nhất rồi xem trước lại', async() => {
    const wrapper = await open([pending('2026-02-12', 'VT2'), pending('2026-01-20', 'VT1')])
    const box = wrapper.find('[data-testid="cost-blockers"]').text()
    expect(box).toContain('Còn phát sinh chưa tính giá vốn')
    expect(box).not.toContain('cost_recalc_required')
    // The server sentence already says what to do; the button does it.
    expect(box).not.toContain('Chọn Từ ngày sớm hơn')
    expect(wrapper.vm.filters.from).toBe('2026-03-01')

    const button = wrapper.find('[data-testid="cost-recalc-btn"]')
    expect(button.text()).toBe('Xem trước lại từ ngày 20/01/2026')
    request.post.mockResolvedValueOnce({ id: 'run-q', state: 'preview', version: 1, sourceVersion: 'src-q', rows: [], blockers: [] })
    button.trigger('click')
    await flush()
    expect(request.post).toHaveBeenLastCalledWith('/portal/stock/cost-runs/preview',
      expect.objectContaining({ from: '2026-01-20', to: '2026-03-15' }), { localErrors: true })
    expect(wrapper.vm.filters.from).toBe('2026-01-20')
    expect(wrapper.find('[data-testid="cost-blockers"]').exists()).toBe(false)
    wrapper.destroy()
  })

  test('không có trường date thì chỉ hiện hướng dẫn, không dò ngày trong câu báo', async() => {
    const blocker = pending('2026-01-20', 'VT1')
    delete blocker.date
    const wrapper = await open([blocker])
    expect(wrapper.find('[data-testid="cost-blockers"]').text()).toContain('Chọn Từ ngày sớm hơn')
    expect(wrapper.find('[data-testid="cost-recalc-btn"]').exists()).toBe(false)
    wrapper.destroy()
  })
})

describe('UAT-9 BUG-02: số chuyển sang năm sau', () => {
  beforeEach(() => jest.clearAllMocks())

  const impact = { warehouse: 'K1', itemCode: 'VT1', account: '152', year: 2027, oldQty: '5', oldAmount: '500000', newQty: '15', newAmount: '2250000', state: 'update' }
  const open = async result => {
    request.post.mockResolvedValueOnce({ id: 'run-n', state: 'preview', version: 1, sourceVersion: 'src-n', rows: [], blockers: [], ...result })
    const wrapper = shallowMount(StockCost, {
      stubs: ['router-link', 'table-pager'],
      mocks: { $route: { query: {}, path: '/portal/stock-cost' }}
    })
    await wrapper.vm.runPreview()
    return wrapper
  }

  test('state=update: hiện số cũ, số mới và nhắc ngay cạnh nút Áp dụng', async() => {
    const wrapper = await open({ nextYearImpacts: [impact], summary: { nextYearImpacts: [impact] }})
    const box = wrapper.find('[data-testid="cost-next-year"]').text()
    expect(box).toContain('1 dòng')
    expect(box).toContain('2027')
    expect(box).toContain('2.250.000')
    expect(wrapper.find('[data-testid="cost-next-year-note"]').text()).toContain('tồn đầu năm 2027 cho 1 dòng')
    expect(wrapper.find('[data-testid="cost-apply-btn"]').attributes('disabled')).toBeFalsy()
    // Reading the run again only brings the summary.
    request.get.mockResolvedValueOnce({ id: 'run-n', state: 'preview', version: 1, sourceVersion: 'src-n', rows: [], blockers: [], summary: { nextYearImpacts: [impact] }})
    await wrapper.vm.changePage(2)
    expect(wrapper.find('[data-testid="cost-next-year"]').exists()).toBe(true)
    wrapper.destroy()
  })

  test.each([
    ['next_year_opening_conflict', 'Tồn đầu năm sau đang khác số chuyển'],
    ['next_year_locked', 'Năm sau đã khóa'],
    ['next_year_needs_full_year', 'Cần chọn đến hết năm']
  ])('%s chặn áp dụng, đọc được, không nhắc là sẽ ghi', async(code, title) => {
    const wrapper = await open({ blockers: [{ code, message: 'Lời máy chủ' }], nextYearImpacts: [impact] })
    const box = wrapper.find('[data-testid="cost-blockers"]').text()
    expect(box).toContain(title)
    expect(box).not.toContain(code)
    expect(wrapper.vm.impactLabel(impact)).toBe('Chưa cập nhật')
    expect(wrapper.find('[data-testid="cost-next-year-note"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="cost-apply-btn"]').attributes('disabled')).toBeTruthy()
    wrapper.destroy()
  })
})

describe('Tính giá vốn: thiếu tồn đầu chỉ rõ chỗ khai báo', () => {
  beforeEach(() => jest.clearAllMocks())

  // Blocker of portal_v2.compute_stock_cost: the sentence names the year, item, warehouse and account.
  const missing = (item, tail = '') => ({ code: 'opening_missing', warehouse: 'K1', itemCode: item, account: '152',
    message: 'Chưa xác nhận tồn đầu kỳ năm 2026 cho vật tư ' + item + ' kho K1 TK 152.' + tail })

  test('hiện nguyên câu của máy chủ, tiêu đề tiếng Việt và đường dẫn đúng màn', async() => {
    request.post.mockResolvedValueOnce({ id: 'run-o', state: 'preview', version: 1, sourceVersion: 'src-o', rows: [], blockers: [
      missing('VT1'), missing('CU2', ' Vào Quản lý vật tư, sửa thẻ của mã này ở kho K1: chọn Năm 2026, nhập Lượng đầu kỳ và Giá trị đầu kỳ.')
    ] })
    const wrapper = shallowMount(StockCost, {
      stubs: { 'router-link': { props: ['to'], template: '<a :data-to="JSON.stringify(to)"><slot /></a>' }, 'status-text': true, 'table-pager': true },
      mocks: { $route: { query: {}, path: '/portal/stock-cost' }}
    })
    await wrapper.vm.runPreview()
    const items = wrapper.findAll('[data-testid="cost-blockers"] li')
    expect(items.at(0).text()).toContain('Chưa có tồn đầu đã xác nhận: Chưa xác nhận tồn đầu kỳ năm 2026 cho vật tư VT1 kho K1 TK 152.')
    expect(items.at(0).text()).not.toContain('opening_missing')
    expect(items.at(0).find('a').text()).toBe('Mở màn Số dư đầu kỳ')
    expect(JSON.parse(items.at(0).find('a').attributes('data-to'))).toEqual({ path: '/portal/opening', query: { tab: 'stock' }})
    // An old card has no line on the opening screen: its opening is declared in the item catalogue.
    expect(items.at(1).find('a').text()).toBe('Mở Quản lý vật tư')
    expect(JSON.parse(items.at(1).find('a').attributes('data-to'))).toEqual({ path: '/dm-vatu-hanghoa' })
    wrapper.destroy()
  })
})
