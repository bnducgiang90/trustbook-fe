import { shallowMount } from '@vue/test-utils'
import {
  ALLOCATION_ROLES,
  allocateLargestRemainder,
  moveEntryRow,
  splitSourceLine,
  mergeSourceLines,
  reconcileAllocations
} from '@/views/portal/voucher-allocations'
import Drafts from '@/views/portal/Drafts'
import VoucherReviews from '@/views/portal/VoucherReviews'
import ReceiptForm from '@/views/purchases/ReceiptForm'
import { KINDS } from '@/views/portal/voucher-fields'
import { voucherContext } from '@/views/portal/voucher-session'
import request from '@/utils/request'
import { saveWork } from '@/views/portal/work'
import { voucherStore } from '../voucher-store'

jest.mock('@/utils/request', () => ({ get: jest.fn(), post: jest.fn() }))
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

describe('F-06 Largest Remainder (CT08, R3-11, R3-12)', () => {
  test('R3-11: [4,3,3] total 5 -> [2,1,2] and [11,10,10] total 2 -> [1,0,1]', () => {
    const a = allocateLargestRemainder('5', [
      { id: '1', base: '4' },
      { id: '2', base: '3' },
      { id: '3', base: '3' }
    ], 0)
    expect(a.map(x => x.amount)).toEqual(['2', '1', '2'])

    const b = allocateLargestRemainder('2', [
      { id: '1', base: '11' },
      { id: '2', base: '10' },
      { id: '3', base: '10' }
    ], 0)
    expect(b.map(x => x.amount)).toEqual(['1', '0', '1'])
  })

  test('R3-12: equal bases tie-break by binary ID desc, negative, zero, zero-basis block, VND HALF_UP, order invariant', () => {
    expect(allocateLargestRemainder('1', [
      { id: '1', base: '50' },
      { id: '2', base: '50' }
    ], 0).map(x => x.amount)).toEqual(['0', '1'])

    expect(allocateLargestRemainder('1', [
      { id: '1', base: '1' },
      { id: '2', base: '1' },
      { id: '3', base: '1' }
    ], 0).map(x => x.amount)).toEqual(['0', '0', '1'])

    expect(allocateLargestRemainder('-5', [
      { id: '1', base: '4' },
      { id: '2', base: '3' },
      { id: '3', base: '3' }
    ], 0).map(x => x.amount)).toEqual(['-2', '-1', '-2'])

    expect(allocateLargestRemainder('0', [
      { id: '1', base: '4' },
      { id: '2', base: '3' }
    ], 0).map(x => x.amount)).toEqual(['0', '0'])

    expect(() => allocateLargestRemainder('5', [
      { id: '1', base: '0' },
      { id: '2', base: '0' }
    ], 0)).toThrow()

    expect(() => allocateLargestRemainder('5', [
      { id: '1', base: '-1' },
      { id: '2', base: '5' }
    ], 0)).toThrow()

    // VND 1.5 HALF_UP -> 2, split [1,1] -> [1,1]
    expect(allocateLargestRemainder('1.5', [
      { id: '1', base: '1' },
      { id: '2', base: '1' }
    ], 0).map(x => x.amount)).toEqual(['1', '1'])

    // Reordering input keeps exact same allocation per ID
    const forward = allocateLargestRemainder('5', [
      { id: 'a', base: '4' },
      { id: 'b', base: '3' },
      { id: 'c', base: '3' }
    ], 0)
    const reversed = allocateLargestRemainder('5', [
      { id: 'c', base: '3' },
      { id: 'b', base: '3' },
      { id: 'a', base: '4' }
    ], 0)
    expect(Object.fromEntries(reversed.map(x => [x.id, x.amount])))
      .toEqual(Object.fromEntries(forward.map(x => [x.id, x.amount])))
  })
})

describe('Multi-target allocations: reorder, split, merge, reconcile (CT02, CT08)', () => {
  beforeAll(() => {
    let seq = 0
    global.crypto = { randomUUID: () => 'alloc-id-' + ++seq }
  })

  test('reordering entries preserves lineId links and updates legacy row indices', () => {
    const data = {
      currency: 'VND',
      entries: [
        { key: 'e1', lineId: 'e1', debit: '1561', credit: '331', amount: '60' },
        { key: 'e2', lineId: 'e2', debit: '1561', credit: '331', amount: '40' }
      ],
      stockIn: [
        { key: 's1', lineId: 's1', thanhTien: '60', dongHachToan: '1', allocations: [{ entryId: 'e1', role: 'goods', amount: '60' }] },
        { key: 's2', lineId: 's2', thanhTien: '40', dongHachToan: '2', allocations: [{ entryId: 'e2', role: 'goods', amount: '40' }] }
      ]
    }
    expect(moveEntryRow(data, 1, 0)).toBe(true)
    expect(data.entries[0].lineId).toBe('e2')
    expect(data.stockIn[0].dongHachToan).toBe('2')
    expect(data.stockIn[1].dongHachToan).toBe('1')
    expect(reconcileAllocations(data, 0)).toEqual([])
  })

  test('split and merge preserve role totals', () => {
    const lines = [
      { lineId: 's1', key: 's1', allocations: [{ entryId: 'e1', role: 'goods', side: 'debit', account: '1561', subjectId: '', currency: 'VND', amount: '5', baseAmount: '' }] }
    ]
    const [a, b] = splitSourceLine(lines, 0, '2', '3', 0)
    expect(Number(a.allocations[0].amount) + Number(b.allocations[0].amount)).toBe(5)
    expect(lines).toHaveLength(2)

    const merged = mergeSourceLines(lines, [0, 1], 0)
    expect(lines).toHaveLength(1)
    expect(merged.allocations[0].amount).toBe('5')
  })

  test('CT02: +1 and -1 mismatches on two lines both report without cancelling; orphan blocked; independent tabs not double-counted', () => {
    const data = {
      currency: 'VND',
      entries: [
        { lineId: 'e1', key: 'e1', debit: '1561', credit: '331', amount: '100' },
        { lineId: 'e2', key: 'e2', debit: '1561', credit: '331', amount: '100' }
      ],
      stockIn: [
        { lineId: 's1', key: 's1', thanhTien: '100', allocations: [{ entryId: 'e1', role: 'goods', amount: '101' }] },
        { lineId: 's2', key: 's2', thanhTien: '100', allocations: [{ entryId: 'e2', role: 'goods', amount: '99' }] }
      ],
      invoiceIn: [
        // Same target entries reconciled independently on invoice tab (matches 100 each)
        { lineId: 'i1', key: 'i1', tienHang: '100', allocations: [{ entryId: 'e1', role: 'goods', amount: '100' }] },
        { lineId: 'i2', key: 'i2', tienHang: '100', allocations: [{ entryId: 'e2', role: 'goods', amount: '100' }] }
      ]
    }
    const issues = reconcileAllocations(data, 0)
    const sourceMismatches = issues.filter(i => i.code === 'source_allocation_mismatch')
    const targetMismatches = issues.filter(i => i.code === 'target_allocation_mismatch')
    expect(sourceMismatches).toHaveLength(2)
    expect(targetMismatches).toHaveLength(2)
    expect(targetMismatches.map(i => i.delta)).toEqual(['1', '-1'])

    // Orphan allocation
    data.stockIn.push({ lineId: 's3', key: 's3', thanhTien: '50', allocations: [{ entryId: 'missing-id', role: 'goods', amount: '50' }] })
    expect(reconcileAllocations(data, 0).some(i => i.code === 'orphan_allocation')).toBe(true)

    // QA-06: canonical 11 roles only; legacy invalid role rejected
    expect(ALLOCATION_ROLES.map(r => r.value)).toEqual([
      'goods', 'tax_deductible', 'tax_non_deductible', 'tax_allocated', 'tax_output',
      'fee', 'payment', 'cogs', 'asset_cost', 'asset_decrease', 'asset_depreciation'
    ])
    data.invoiceIn.push({ lineId: 'i3', key: 'i3', tienThue: '10', allocations: [{ entryId: 'e1', role: 'deductible_tax', amount: '10' }] })
    expect(reconcileAllocations(data, 0).some(i => i.code === 'invalid_allocation_role')).toBe(true)
  })
})

describe('Drafts B4R3: legacy tab guard, 409 client_upgrade_required, server issues[]', () => {
  let seq = 0
  beforeEach(() => {
    jest.clearAllMocks()
    global.crypto = { randomUUID: () => 'draft-b4-' + ++seq }
    voucherContext.mockReturnValue({ owner: 'u1', mst: '0101', year: '2026' })
    request.get.mockImplementation(async path => {
      if (path === '/portal/voucher_kinds') return { rows: KINDS }
      if (path === '/dm/accounts') return { items: [] }
      if (path === '/portal/payment_methods') return { rows: [] }
      if (path === '/portal/access/units') return [{ mst: '0101', name: 'Đơn vị A' }]
      return []
    })
  })

  test('legacy tab warns and disables adding new lines, while save handles 409 client_upgrade_required and 400 issues[]', async() => {
    const wrapper = shallowMount(Drafts, {
      store: voucherStore(),
      stubs: ['router-link', 'el-dialog'],
      mocks: {
        $route: { query: {}, path: '/nhap/chungtunganhang' },
        $message: { success: jest.fn() },
        $router: { push: jest.fn(), replace: jest.fn() }
      }
    })
    await flush()
    const vm = wrapper.vm
    // Simulate legacy stockIn data on NH voucher (NH only allows invoiceIn)
    vm.$set(vm.data.stockIn[0], 'maVatTu', 'VT01')
    vm.keptTabs = ['stockIn']
    vm.switchTab('stockIn')
    await vm.$nextTick()
    expect(vm.isLegacyTab).toBe(true)
    expect(wrapper.find('[data-testid="legacy-tab-warning"]').exists()).toBe(true)
    const beforeCount = vm.data.stockIn.length
    vm.addLine()
    expect(vm.data.stockIn.length).toBe(beforeCount)

    // 409 client_upgrade_required keeps editor data intact and surfaces clear error
    saveWork.mockRejectedValueOnce({
      response: { status: 409, data: { code: 'client_upgrade_required', message: 'Cần cập nhật trình duyệt' }}
    })
    const saved1 = await vm.save()
    expect(saved1).toBe(false)
    expect(vm.error).toContain('Cần cập nhật trình duyệt')

    // 400 validation_failed with issues[] populates clickable issues
    saveWork.mockRejectedValueOnce({
      response: {
        status: 400,
        data: {
          code: 'validation_failed',
          message: 'Sai đối chiếu',
          issues: [{ code: 'mismatch', tab: 'entries', row: 1, field: 'amount', expected: '100', actual: '110', delta: '10', currency: 'VND', message: 'Lệch tiền hàng' }]
        }
      }
    })
    const saved2 = await vm.save()
    expect(saved2).toBe(false)
    expect(vm.issues).toHaveLength(1)
    expect(vm.issues[0].message).toContain('Lệch tiền hàng')
    expect(vm.issues[0].message).toContain('10')
    wrapper.destroy()
  })

  test('QA-UAT-79-03: Drafts.save sends [] for empty hidden tabs and preserves legacy hidden tab rows', async() => {
    saveWork.mockImplementation(async(_kind, payload) => ({ ...payload, version: (payload.version || 0) + 1 }))
    const wrapper = shallowMount(Drafts, {
      store: voucherStore(),
      stubs: ['router-link', 'el-dialog'],
      mocks: {
        $route: { query: {}, path: '/nhap/phieuthutienmat' },
        $message: { success: jest.fn() },
        $router: { push: jest.fn(), replace: jest.fn() }
      }
    })
    await flush()
    const vm = wrapper.vm
    vm.draft.title = 'Thu tiền khách lẻ'
    const ok1 = await vm.save()
    expect(ok1).toBe(true)
    const firstPayload = saveWork.mock.calls[0][1].details
    expect(firstPayload.stockIn).toEqual([])
    expect(firstPayload.invoiceIn).toEqual([])
    expect(firstPayload.assets).toEqual([])

    // Legacy hidden row on stockIn must be preserved on save while invoiceIn/assets stay []
    vm.$set(vm.data.stockIn[0], 'maVatTu', 'VT-OLD')
    vm.$set(vm.data.stockIn[0], 'soLuong', '3')
    const ok2 = await vm.save()
    expect(ok2).toBe(true)
    const secondPayload = saveWork.mock.calls[1][1].details
    expect(secondPayload.stockIn).toHaveLength(1)
    expect(secondPayload.stockIn[0]).toMatchObject({ maVatTu: 'VT-OLD', soLuong: '3' })
    expect(secondPayload.invoiceIn).toEqual([])
    expect(secondPayload.assets).toEqual([])
    wrapper.destroy()
  })
})

describe('P03 Reopen approved vouchers in VoucherReviews and ReceiptForm', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    global.crypto = { randomUUID: () => 'req-reopen-1' }
    voucherContext.mockReturnValue({ owner: 'u2', mst: '0101', year: '2026' })
  })

  test('VoucherReviews sends POST /portal/voucher-reviews/{id}/reopen with version, reason, requestId and shows warning', async() => {
    const reviewRow = {
      id: 'rev-1',
      title: 'Phiếu chi 01',
      day: '2026-03-05',
      state: 'approved',
      version: 3,
      voucher_number: 'PC26-001',
      approved_by: 'approver1',
      signed_by: 'signer1',
      mine: false,
      may_reopen: true,
      may_review: true,
      signing_required: true,
      body: JSON.stringify({ entries: [{ debit: '1561', credit: '111', amount: '1000', memo: 'Mua' }] }),
      history: JSON.stringify([{
        action: 'reopen',
        reopenedBy: 'approver2',
        reopenedAt: '2026-03-06T08:00:00Z',
        priorVersion: 2,
        priorApprovedBy: 'approver1',
        priorSignedBy: 'signer1',
        reason: 'Mở lại lần trước'
      }])
    }
    request.get.mockResolvedValue([reviewRow])
    request.post.mockResolvedValue({ id: 'rev-1', state: 'returned', version: 4, voucher_number: 'PC26-001', requiresSignature: true })

    const success = jest.fn()
    const wrapper = shallowMount(VoucherReviews, {
      store: voucherStore(),
      stubs: ['router-link', 'status-text'],
      mocks: { $route: { query: { id: 'rev-1' }}, $message: { success }}
    })
    await flush()

    expect(wrapper.find('[data-testid="reopen-open"]').exists()).toBe(true)
    // QA-17: renders canonical priorVersion / priorApprovedBy / priorSignedBy reopen history
    expect(wrapper.find('[data-testid="reopen-prior-info"]').text()).toContain('v2')
    expect(wrapper.find('[data-testid="reopen-prior-info"]').text()).toContain('duyệt Không rõ')
    expect(wrapper.find('[data-testid="reopen-prior-info"]').text()).toContain('ký Không rõ')
    wrapper.find('[data-testid="reopen-open"]').trigger('click')
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[data-testid="reopen-warning"]').text()).toContain('ký mới đúng phiên bản')

    wrapper.vm.reopenReason = '  Sai tài khoản chi tiết  '
    await wrapper.vm.submitReopen()
    expect(request.post).toHaveBeenCalledWith(
      '/portal/voucher-reviews/rev-1/reopen',
      { version: 3, reason: 'Sai tài khoản chi tiết', requestId: 'req-reopen-1' },
      { localErrors: true }
    )
    expect(success).toHaveBeenCalledWith(expect.stringContaining('ký lại'))
    wrapper.destroy()
  })

  test('VoucherReviews hides reopen for own voucher (no self-reopen)', async() => {
    request.get.mockResolvedValue([{
      id: 'rev-2',
      title: 'Phiếu tự lập',
      day: '2026-03-05',
      state: 'approved',
      version: 1,
      mine: true,
      may_reopen: true,
      body: JSON.stringify({ entries: [] }),
      history: JSON.stringify([])
    }])
    const wrapper = shallowMount(VoucherReviews, {
      store: voucherStore(),
      stubs: ['router-link', 'status-text'],
      mocks: { $route: { query: { id: 'rev-2' }}, $message: { success: jest.fn() }}
    })
    await flush()
    expect(wrapper.find('[data-testid="reopen-open"]').exists()).toBe(false)
    wrapper.destroy()
  })

  test('ReceiptForm emits C003 REOPEN with trimmed reason and requestId', async() => {
    const doc = {
      id: 'rcpt-1',
      status: 'APPROVED',
      version: 2,
      voucher_number: 'PN26-005',
      mine: false,
      may_reopen: true,
      body: { date: '2026-03-05', invoiceDate: '2026-03-05', supplier: 's1', series: 'AA', invoice: '1', note: '', lines: [{ sku: 'VT1', warehouse: 'K1', group: 'G1', account: '1561', qty: 1, price: 100, vat: 10 }] },
      history: []
    }
    const wrapper = shallowMount(ReceiptForm, {
      propsData: {
        doc,
        items: [{ sku: 'VT1', name: 'Vật tư 1', warehouse: 'K1', group: 'G1', account: '1561' }],
        partners: [{ id: 's1', name: 'NCC 1' }],
        period: '2026-03',
        reviewer: true,
        open: true
      }
    })
    expect(wrapper.find('[data-testid="purchase-reopen-open"]').exists()).toBe(true)
    wrapper.find('[data-testid="purchase-reopen-open"]').trigger('click')
    await wrapper.vm.$nextTick()
    wrapper.vm.reopenReason = 'Cập nhật lại thuế không khấu trừ'
    wrapper.vm.confirmReopen()
    expect(wrapper.emitted('command')[0][0]).toEqual({
      action: 'REOPEN',
      reason: 'Cập nhật lại thuế không khấu trừ',
      requestId: 'req-reopen-1'
    })
    wrapper.destroy()
  })
})
