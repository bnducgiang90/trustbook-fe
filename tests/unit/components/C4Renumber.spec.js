import { shallowMount } from '@vue/test-utils'
import VoucherRenumber from '@/views/portal/VoucherRenumber'
import {
  RENUMBER_SERIES,
  canSubmitRun,
  canApproveRun,
  canApplyRun,
  isRenumberExpired,
  parseRenumberError
} from '@/views/portal/voucher-renumber'
import { voucherContext, registerWorkGuard } from '@/views/portal/voucher-session'
import request from '@/utils/request'

jest.mock('@/utils/request', () => ({ get: jest.fn(), post: jest.fn() }))
jest.mock('@/views/portal/voucher-session', () => ({
  voucherContext: jest.fn(),
  registerWorkGuard: jest.fn(),
  releaseWorkGuard: jest.fn()
}))

describe('C4 Renumber state rules & maker-checker separation (DS01-07, P05)', () => {
  const future = new Date(Date.now() + 10 * 60 * 1000).toISOString()
  const past = new Date(Date.now() - 1000).toISOString()

  test('PN notes 2 shared sources and UNC is a separate series', () => {
    const pn = RENUMBER_SERIES.find(s => s.code === 'PN')
    const unc = RENUMBER_SERIES.find(s => s.code === 'UNC')
    expect(pn.label).toContain('2 nguồn chung dãy')
    expect(unc.label).toContain('dãy riêng')
  })

  test('enforces maker != approver, maker-only apply, blockers, and 15m expiry', () => {
    const previewRun = { id: 'r1', state: 'preview', createdBy: 'u1', expiresAt: future, blockers: [] }
    expect(canSubmitRun(previewRun)).toBe(true)
    expect(canSubmitRun({ ...previewRun, blockers: [{ code: 'period_locked' }] })).toBe(false)
    expect(canSubmitRun({ ...previewRun, expiresAt: past })).toBe(false)

    const pendingRun = { id: 'r1', state: 'pending', createdBy: 'u1', expiresAt: future }
    // Maker cannot self-approve
    expect(canApproveRun(pendingRun, 'u1')).toBe(false)
    // Different approver can approve
    expect(canApproveRun(pendingRun, 'u2')).toBe(true)
    expect(canApproveRun({ ...pendingRun, expiresAt: past }, 'u2')).toBe(false)

    const approvedRun = { id: 'r1', state: 'approved', createdBy: 'u1', approvedBy: 'u2', expiresAt: future }
    // Only maker can apply
    expect(canApplyRun(approvedRun, 'u1')).toBe(true)
    expect(canApplyRun(approvedRun, 'u2')).toBe(false)
    // Expired run cannot be applied (approval never extends 15m window)
    expect(isRenumberExpired({ ...approvedRun, expiresAt: past })).toBe(true)
    expect(canApplyRun({ ...approvedRun, expiresAt: past }, 'u1')).toBe(false)

    expect(parseRenumberError({ response: { status: 409, data: { code: 'preview_stale' }}}).message).toContain('15 phút')
    expect(parseRenumberError({ response: { status: 409, data: { code: 'number_conflict' }}}).message).toContain('trùng số')
  })
})

describe('C4 VoucherRenumber component: 3 areas (Preview, Inbox, History)', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    global.crypto = { randomUUID: () => 'rn-req-1' }
    voucherContext.mockReturnValue({ owner: 'u1', mst: '0101', year: '2026' })
  })

  test('preview -> submit -> approver decision -> maker apply flow', async() => {
    const future = new Date(Date.now() + 12 * 60 * 1000).toISOString()
    const wrapper = shallowMount(VoucherRenumber, {
      sync: false,
      stubs: ['router-link', 'table-pager', 'status-text'],
      mocks: { $route: { query: {}}}
    })
    expect(registerWorkGuard).toHaveBeenCalled()

    const vm = wrapper.vm
    vm.fromMonth = 1
    vm.toMonth = 3
    vm.mode = 'both'
    vm.codes = ['PN', 'UNC']
    vm.reason = 'Đánh lại số quý 1 sau khi hủy nháp'

    request.post.mockResolvedValueOnce({
      id: 'rn-10',
      state: 'preview',
      version: 1,
      sourceVersion: 'sv-1',
      createdBy: 'u1',
      expiresAt: future,
      reason: vm.reason,
      blockers: [],
      reservedNumbers: [{ number: 'PN26-009', reason: 'Bản nháp giữ số' }],
      page: 1,
      size: 30,
      totalRows: 2,
      restoreOfRunId: 'rn-01',
      summary: { totalCount: 2, changedCount: 2, reservedCount: 1, skippedCount: 0, blockerCount: 0 },
      rows: [
        { voucherId: 'v1', headerId: 'h1', sourceType: 'PN_WORK', series: 'PN', kindCode: 'PN', date: '2026-01-10', oldNumber: 'PN26-002', newNumber: 'PN26-001', oldBookNumber: 2, newBookNumber: 1, action: 'renumber', reserved: false },
        { voucherId: 'v2', headerId: 'h2', sourceType: 'PN_PURCHASE', series: 'PN', kindCode: 'PN', date: '2026-01-12', oldNumber: 'PN26-003', newNumber: 'PN26-002', oldBookNumber: 3, newBookNumber: 2, action: 'renumber', reserved: false }
      ]
    })

    await vm.doPreview()
    await vm.$nextTick()
    expect(request.post).toHaveBeenCalledWith('/portal/renumber/preview', expect.objectContaining({
      year: '2026',
      fromMonth: 1,
      toMonth: 3,
      mode: 'both',
      codes: ['PN', 'UNC'],
      reason: 'Đánh lại số quý 1 sau khi hủy nháp'
    }), { localErrors: true })
    expect(wrapper.find('[data-testid="rn-reserved"]').text()).toContain('PN26-009')

    // Submit for approval
    request.post.mockResolvedValueOnce({ id: 'rn-10', state: 'pending', version: 2 })
    request.get.mockResolvedValueOnce({
      id: 'rn-10',
      state: 'pending',
      version: 2,
      sourceVersion: 'sv-1',
      createdBy: 'u1',
      expiresAt: future,
      reason: vm.reason,
      blockers: [],
      rows: [],
      total: 2
    })
    await vm.doSubmit()
    await vm.$nextTick()
    expect(request.post).toHaveBeenLastCalledWith('/portal/renumber/rn-10/submit', {
      requestId: 'rn-req-1',
      version: 1,
      sourceVersion: 'sv-1',
      reason: 'Đánh lại số quý 1 sau khi hủy nháp'
    }, { localErrors: true })
    // Maker sees self-approval block message
    expect(wrapper.find('[data-testid="rn-self-approve-block"]').exists()).toBe(true)

    // Switch actor to approver u2 -> approve with decisionNote
    vm.context = { owner: 'u2', mst: '0101', year: '2026' }
    await vm.$nextTick()
    expect(wrapper.find('[data-testid="rn-decision-box"]').exists()).toBe(true)
    vm.decisionNote = 'Đã đối chiếu sổ và dãy số giữ chỗ'
    request.post.mockResolvedValueOnce({ id: 'rn-10', state: 'approved', version: 3 })
    request.get.mockResolvedValueOnce({
      id: 'rn-10',
      state: 'approved',
      version: 3,
      sourceVersion: 'sv-1',
      createdBy: 'u1',
      approvedBy: 'u2',
      expiresAt: future,
      reason: vm.reason,
      decisions: [{ action: 'approve', actor: 'u2', at: '2026-03-15T10:00:00Z', decisionNote: 'Đã đối chiếu sổ và dãy số giữ chỗ' }],
      rows: [],
      total: 2
    })
    await vm.doDecision('approve')
    await vm.$nextTick()
    expect(request.post).toHaveBeenLastCalledWith('/portal/renumber/rn-10/decision', {
      requestId: 'rn-req-1',
      version: 2,
      sourceVersion: 'sv-1',
      decision: 'approve',
      decisionNote: 'Đã đối chiếu sổ và dãy số giữ chỗ'
    }, { localErrors: true })
    // Approver u2 cannot apply (maker-only)
    expect(wrapper.find('[data-testid="rn-only-maker-apply"]').exists()).toBe(true)

    // Switch back to maker u1 -> apply
    vm.context = { owner: 'u1', mst: '0101', year: '2026' }
    await vm.$nextTick()
    request.post.mockResolvedValueOnce({ id: 'rn-10', state: 'applied', version: 4, changedCount: 2, historyId: 'h-1' })
    request.get.mockResolvedValueOnce({
      id: 'rn-10',
      state: 'applied',
      version: 4,
      sourceVersion: 'sv-1',
      createdBy: 'u1',
      approvedBy: 'u2',
      decisions: [
        { action: 'approve', actor: 'u2', at: '2026-03-15T10:00:00Z', decisionNote: 'Đã đối chiếu sổ và dãy số giữ chỗ' },
        { action: 'apply', actor: 'u1', at: '2026-03-15T10:02:00Z', reason: vm.reason }
      ],
      rows: [],
      total: 2
    })
    await vm.doApply()
    await vm.$nextTick()
    expect(request.post).toHaveBeenLastCalledWith('/portal/renumber/rn-10/apply', {
      requestId: 'rn-req-1',
      version: 3,
      sourceVersion: 'sv-1',
      reason: 'Đánh lại số quý 1 sau khi hủy nháp'
    }, { localErrors: true })
    expect(wrapper.find('[data-testid="renumber-notice"]').text()).toContain('2 chứng từ')
    expect(wrapper.find('[data-testid="rn-decisions-log"]').text()).toContain('Đã đối chiếu sổ')
    wrapper.destroy()
  })
})
