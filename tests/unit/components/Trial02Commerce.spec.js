import { mount, shallowMount } from '@vue/test-utils'
import JSZip from 'jszip'
import { expiryBanner } from '@/views/commerce/billing/rules'
import {
  TRIAL_IN_APP_MILESTONES,
  orderDisplayState,
  findBlockingOrder,
  parseTrialError,
  trialLimitSummary
} from '@/views/commerce/trial/trial-policy'
import {
  switchSampleMode,
  getSampleContext,
  clearSampleContext,
  registerContextRequest
} from '@/views/commerce/trial/sample-context'
import {
  buildExportPackage,
  watermarkWorkbookSheets,
  applyPrintWatermark,
  WATERMARK_LABEL
} from '@/utils/trial-watermark'
import CheckoutForm from '@/views/commerce/service/CheckoutForm.vue'
import PlanStatus from '@/views/commerce/service/PlanStatus.vue'
import PendingPayment from '@/views/commerce/service/PendingPayment.vue'
import OrderDetail from '@/views/commerce/service/OrderDetail.vue'
import OpsConsole from '@/views/commerce/ops/OpsConsole.vue'
import PlanCard from '@/views/commerce/site/PlanCard.vue'
import Share from '@/views/portal/Share.vue'
import { registerWorkGuard, releaseWorkGuard } from '@/views/portal/voucher-session'
import request from '@/utils/request'

jest.mock('@/utils/request', () => ({ get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() }))

const DAY = 86400000
const offers = [
  { plan: 'Mini', version: 1, monthly: 149000, tax_bps: 1000, tax_label: 'VAT 10%', terms_version: 'T1', terms: 'Điều khoản' },
  { plan: 'Basic', version: 1, monthly: 499000, tax_bps: 1000, tax_label: 'VAT 10%', terms_version: 'T1', terms: 'Điều khoản' },
  { plan: 'Pro', version: 1, monthly: 999000, tax_bps: 1000, tax_label: 'VAT 10%', terms_version: 'T1', terms: 'Điều khoản' },
  { plan: 'Partner', version: 1, monthly: 1499000, tax_bps: 1000, tax_label: 'VAT 10%', terms_version: 'T1', terms: 'Điều khoản' }
]
const slot = { template: '<div><slot /></div>' }

describe('Trial 02: 4-plan direct trial signup & CTAs (DT01, R3-18)', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    global.crypto = { randomUUID: () => 'trial-req-1' }
  })

  test('PlanCard shows direct 14-day trial CTA alongside register for Partner and Basic', () => {
    const plan = { key: 'Partner', slug: 'dai-ly', audience: 'Đại lý', desc: 'Quản lý khách hàng', features: ['F1'], unitNoun: 'khách hàng', link: 'Xem thêm', icon: 'users' }
    const wrapper = shallowMount(PlanCard, {
      propsData: { plan, offer: offers[3], months: 1, signedIn: true },
      stubs: { 'router-link': { props: ['to'], template: '<a :data-to="JSON.stringify(to)"><slot /></a>' }, 'plan-icon': true }
    })
    const cta = wrapper.find('[data-testid="plan-trial-cta"]')
    expect(cta.exists()).toBe(true)
    expect(cta.text()).toContain('Dùng thử 14 ngày')
    expect(cta.attributes('data-to')).toContain('"plan":"Partner"')
    expect(cta.attributes('data-to')).toContain('"trial":"1"')
    wrapper.destroy()
  })

  test('CheckoutForm allows direct trial activation for Partner with requestId and no payment', async() => {
    const wrapper = mount(CheckoutForm, {
      propsData: { offers, initialPlan: 'Partner', signup: true },
      stubs: { 'router-link': true, 'order-summary': slot }
    })
    Object.assign(wrapper.vm, {
      buyerKind: 'company',
      taxCode: '0101234567',
      buyer: 'Đại lý Thuế Minh Đức',
      address: 'Hà Nội',
      email: 'partner@test.vn',
      phone: '0900000000',
      consent: true
    })
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.svc-trial').exists()).toBe(true)
    expect(wrapper.find('.svc-trial-hint').text()).toContain('10 khách hàng, 10 người dùng')
    wrapper.vm.startTrial()
    const [payload] = wrapper.emitted('trial')[0]
    expect(payload).toMatchObject({
      plan: 'Partner',
      termsVersion: 'T1',
      consent: true,
      requestId: 'trial-req-1',
      taxCode: '0101234567'
    })
    wrapper.destroy()
  })
})

describe('Trial 02: SubscriptionBanner, PlanStatus, F-10/Q06, and 7 in-app milestones (R3-07, R3-09, R3-22)', () => {
  const now = Date.parse('2026-12-20T06:00:00Z')

  test('expiryBanner handles trial T/E/A phases and preserves Q06 paid 15-day warning', () => {
    // Paid Q06: 16 days -> null, 15 days -> warn
    expect(expiryBanner({ managed: true, trial: false, plan: 'Basic', ends: new Date(now + 16 * DAY).toISOString() }, now)).toBeNull()
    expect(expiryBanner({ managed: true, trial: false, plan: 'Basic', ends: new Date(now + 15 * DAY).toISOString() }, now)).toMatchObject({ tone: 'warn', daysLeft: 15 })

    // Trial T (active): shows daysLeft + milestones/5
    const active = expiryBanner({
      managed: true,
      trial: true,
      plan: 'Basic',
      ends: new Date(now + 10 * DAY).toISOString(),
      trialInfo: { state: 'active', daysLeft: 10, milestonesDone: 3, canWrite: true, canExport: true }
    }, now)
    expect(active).toMatchObject({ trial: true, phase: 'active', daysLeft: 10, milestonesDone: 3, milestonesTotal: 5, canWrite: true })

    // Trial E (readonly)
    const readonly = expiryBanner({
      managed: true,
      trial: true,
      plan: 'Basic',
      ends: new Date(now - 5 * DAY).toISOString(),
      trialInfo: { state: 'readonly', canWrite: false, canExport: true }
    }, now)
    expect(readonly).toMatchObject({ trial: true, phase: 'readonly', exportOpen: true, canWrite: false })

    // Trial A (archived)
    const archived = expiryBanner({
      managed: true,
      trial: true,
      plan: 'Basic',
      ends: new Date(now - 31 * DAY).toISOString(),
      trialInfo: { state: 'archived', canWrite: false, canExport: false }
    }, now)
    expect(archived).toMatchObject({ trial: true, phase: 'archived', exportOpen: false, canExport: false })
  })

  test('PlanStatus keeps Q06 paid Gia hạn (disabled on open order) and renders Partner trial clients meter & actions', () => {
    const paid = mount(PlanStatus, {
      propsData: {
        space: { plan: 'Pro', trial: false, role: 'owner', ends: '2027-01-01T00:00:00Z' },
        canBill: true,
        hasOpenOrder: true
      }
    })
    const btn = paid.find('[data-testid="plan-primary-btn"]')
    expect(btn.text()).toBe('Gia hạn')
    expect(btn.attributes('disabled')).toBe('disabled')
    paid.destroy()

    const partnerTrial = mount(PlanStatus, {
      propsData: {
        space: { plan: 'Partner', trial: true, role: 'owner', ends: '2027-01-03T00:00:00Z' },
        trialInfo: {
          state: 'active',
          daysLeft: 12,
          canExtend: true,
          canChangePlan: true,
          limits: { units: null, clients: 10, seats: 10 },
          usage: { units: null, clients: 3, seats: 2 }
        },
        progress: { completed: 2 },
        canBill: true,
        hasOpenOrder: false
      }
    })
    expect(partnerTrial.text()).toContain('Khách hàng đại lý')
    expect(partnerTrial.text()).not.toContain('Đơn vị kế toán')
    expect(partnerTrial.find('[data-testid="trial-phase-badge"]').text()).toContain('2/5 mốc')
    expect(partnerTrial.find('[data-testid="trial-extend-btn"]').exists()).toBe(true)
    expect(partnerTrial.find('[data-testid="trial-switch-btn"]').exists()).toBe(true)
    expect(partnerTrial.find('[data-testid="trial-sample-btn"]').exists()).toBe(true)
    partnerTrial.destroy()
  })

  test('exactly 7 in-app trial notification milestones defined and per-dimension limit_exceeded parsed', () => {
    expect(TRIAL_IN_APP_MILESTONES.map(m => m.key)).toEqual(['T+0', 'T+3', 'T+7', 'E-3', 'E-1', 'E+3', 'E+25'])
    expect(trialLimitSummary('Pro')).toBe('5 đơn vị, 20 người dùng')

    const err = parseTrialError({
      response: {
        status: 409,
        data: {
          code: 'limit_exceeded',
          message: 'Vượt hạn mức gói đích',
          dimensions: {
            units: { used: 3, limit: 1 },
            clients: { used: 12, limit: 10 },
            seats: { used: 7, limit: 5 }
          }
        }
      }
    })
    expect(err.dimensions).toEqual([
      'Đơn vị: đang dùng 3 / hạn mức 1',
      'Khách hàng: đang dùng 12 / hạn mức 10',
      'Người dùng: đang dùng 7 / hạn mức 5'
    ])
    expect(parseTrialError({ response: { status: 403, data: { code: 'trial_read_only' }}}).message).toContain('chỉ đọc')
    expect(parseTrialError({ response: { status: 409, data: { code: 'trial_expired' }}}).message).toContain('thời hạn')
  })
})

describe('Trial 02: P09 paid_pending_activation locks pay-again and shows lookup code (DT21-22)', () => {
  test('OrderDetail and PendingPayment show paid_pending_activation and hide payment buttons', () => {
    const order = {
      id: 'ord-9',
      state: 'paid',
      display_state: 'paid_pending_activation',
      period_start: null,
      transfer_code: 'TB-REF-999',
      reference: 'BANK-TX-888',
      plan: 'Basic',
      months: 12,
      total: 5389200,
      allocated: 5389200,
      buyer_name: 'Công ty A',
      email: 'a@test.vn',
      terms_version: 'T1',
      accepted_at: '2026-12-20T05:00:00Z'
    }
    expect(orderDisplayState(order)).toBe('paid_pending_activation')
    expect(findBlockingOrder([order])).toBe(order)

    const detail = shallowMount(OrderDetail, {
      propsData: { workspace: 'w1', order, details: { claims: [], payments: [], amendments: [], mails: [] }, canRecreate: true },
      stubs: ['router-link', 'seal-stamp', 'order-timeline']
    })
    expect(detail.find('[data-testid="paid-pending-activation"]').text()).toContain('Đã nhận tiền, đang kích hoạt')
    expect(detail.find('[data-testid="paid-pending-activation"]').text()).toContain('BANK-TX-888')
    detail.destroy()

    const pending = shallowMount(PendingPayment, {
      propsData: { workspace: 'w1', order, canBill: true, gatewayEnabled: true },
      stubs: ['router-link', 'copy-button', 'pay-countdown', 'order-timeline', 'payment-faq']
    })
    expect(pending.find('[data-testid="pending-activation-lock"]').text()).toContain('Đã nhận tiền, đang kích hoạt')
    expect(pending.find('.svc-pay__actions').exists()).toBe(false)
    pending.destroy()
  })
})

describe('Trial 02: Ops trial extension approval separate from C124/C125 (F-01, R3-01)', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    global.crypto = { randomUUID: () => 'ops-dec-1' }
  })

  test('OpsConsole loads /commerce/ops/trial-extensions and posts /commerce/ops/trial-extensions/{id}/decide', async() => {
    request.get.mockImplementation(async path => {
      if (path === '/commerce/ops/overview') return []
      if (path === '/commerce/ops/receipts') return []
      if (path === '/commerce/ops/trial-extensions') {
        return [{ id: 'ext-1', workspace: 'w1', workspaceName: 'Công ty A', plan: 'Basic', milestones: 1, state: 'pending', version: 2 }]
      }
      return []
    })
    request.post.mockResolvedValue({ ok: true })

    const wrapper = shallowMount(OpsConsole, {
      sync: false,
      propsData: { staff: { uid: 's1', name: 'Ops 1', roles: ['ops'], verified: true }},
      stubs: ['el-alert', 'el-button', 'el-tabs', 'el-tab-pane', 'el-table', 'el-table-column', 'el-dialog', 'el-form', 'el-form-item', 'el-input', 'el-radio-group', 'el-radio', 'el-select', 'el-option', 'el-date-picker', 'el-input-number', 'staff-bell', 'payments-tab', 'order-mail-log', 'book-queue', 'plan-copy-editor', 'mail-templates', 'bank-accounts', 'unit-admins', 'staff-members', 'customer-lookup', 'issue-invoice-dialog', 'row-action', 'status-text'],
      mocks: { $route: { query: { tab: 'trial_extensions' }}, $message: { success: jest.fn() }}
    })
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(request.get).toHaveBeenCalledWith('/commerce/ops/trial-extensions', { localErrors: true })

    wrapper.vm.openTrialExtensionDecision(wrapper.vm.trial_extensions[0], 'approve')
    wrapper.vm.form.note = 'Khách đang nhập tồn đầu kỳ'
    await wrapper.vm.submit()

    expect(request.post).toHaveBeenCalledWith('/commerce/ops/trial-extensions/ext-1/decide', {
      decision: 'approve',
      reason: 'Khách đang nhập tồn đầu kỳ',
      version: 2,
      requestId: 'ops-dec-1'
    }, { localErrors: true })
    wrapper.destroy()
  })
})

describe('Trial 02: Sample workspace isolation & registerWorkGuard (DT04)', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    clearSampleContext()
    global.crypto = { randomUUID: () => 'sample-req-1' }
  })

  test('blocks switch when work guard returns false; cancels stale requests, clears cache, and isolates context when allowed', async() => {
    const blockGuard = jest.fn(() => false)
    registerWorkGuard(blockGuard)
    const cancelled = jest.fn()
    const cleared = jest.fn()
    registerContextRequest(cancelled)

    const blocked = await switchSampleMode({ toSample: true, workspaceId: 'w1', clearCaches: cleared })
    expect(blocked).toEqual({ switched: false, cancelledByGuard: true })
    expect(request.post).not.toHaveBeenCalled()
    expect(cancelled).not.toHaveBeenCalled()
    releaseWorkGuard(blockGuard)

    const allowGuard = jest.fn(() => true)
    registerWorkGuard(allowGuard)
    request.post.mockResolvedValueOnce({ sampleId: 'smp-1', plan: 'Basic', expiresAt: new Date(Date.now() + 3600000).toISOString() })

    const entered = await switchSampleMode({ toSample: true, workspaceId: 'w1', clearCaches: cleared })
    expect(entered.switched).toBe(true)
    expect(cancelled).toHaveBeenCalledWith('context_switched')
    expect(cleared).toHaveBeenCalled()
    expect(request.post).toHaveBeenCalledWith('/commerce/workspaces/w1/trial/sample', { requestId: 'sample-req-1' }, { localErrors: true })
    expect(getSampleContext()).toMatchObject({ workspaceId: 'w1', sampleId: 'smp-1', plan: 'Basic' })

    const left = await switchSampleMode({ toSample: false, clearCaches: cleared })
    expect(left).toEqual({ switched: true, mode: 'real', context: null })
    expect(getSampleContext()).toBeNull()
    releaseWorkGuard(allowGuard)
  })
})

describe('Trial 02: P08 Watermark on CSV-in-ZIP, Excel sheets, print, and Share view (DT13, R3-19)', () => {
  test('paid CSV stays plain CSV; trial CSV wraps compatible CSV + BAN-DUNG-THU.txt inside ZIP', async() => {
    const paid = await buildExportPackage({ baseName: 'so-chung-tu', csvContent: 'a,b\r\n1,2', isTrial: false })
    expect(paid.watermarked).toBe(false)
    expect(paid.downloadName).toBe('so-chung-tu.csv')

    const trial = await buildExportPackage({ baseName: 'so-chung-tu', csvContent: 'a,b\r\n1,2', isTrial: true, meta: { mst: '0101' }})
    expect(trial.watermarked).toBe(true)
    expect(trial.downloadName).toBe('so-chung-tu-ban-dung-thu.zip')
    expect(trial.notice).toContain('ZIP')
    expect(trial.manifest).toContain(WATERMARK_LABEL)

    const parsedZip = await JSZip.loadAsync(trial.blob)
    expect(Object.keys(parsedZip.files).sort()).toEqual(['BAN-DUNG-THU.txt', 'so-chung-tu.csv'])
    const csvText = await parsedZip.file('so-chung-tu.csv').async('string')
    expect(csvText).toContain('a,b\r\n1,2')
    const manifestText = await parsedZip.file('BAN-DUNG-THU.txt').async('string')
    expect(manifestText).toContain(WATERMARK_LABEL)
  })

  test('watermarkWorkbookSheets marks every sheet and applyPrintWatermark toggles body class', () => {
    const wb = { SheetNames: ['S1', 'S2'], Sheets: { S1: {}, S2: {}}}
    watermarkWorkbookSheets(wb, true)
    expect(wb.Sheets.S1['!watermark']).toBe(WATERMARK_LABEL)
    expect(wb.Sheets.S2['!watermark']).toBe(WATERMARK_LABEL)

    applyPrintWatermark(true)
    expect(document.body.classList.contains('tb-trial-watermark')).toBe(true)
    applyPrintWatermark(false)
    expect(document.body.classList.contains('tb-trial-watermark')).toBe(false)
  })

  test('Share view renders trial watermark banner and handles archived/expired share links', async() => {
    request.get.mockResolvedValueOnce({
      title: 'B02-DN',
      trial: true,
      payload: JSON.stringify({ form: 'dn-b02', from: '2026-01-01', to: '2026-03-31', lines: [] })
    })
    const wrapper = shallowMount(Share, {
      sync: false,
      stubs: ['router-link'],
      mocks: { $route: { fullPath: '/portal/share?id=sh1', path: '/portal/share', query: { id: 'sh1' }}, $router: { resolve: () => ({ href: '#' }) }}
    })
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(wrapper.find('[data-testid="share-trial-watermark"]').exists()).toBe(true)

    // Expired/archived share link shows clear error
    request.get.mockRejectedValueOnce({ response: { status: 403, data: { code: 'book_access_archived' }}})
    await wrapper.vm.load()
    expect(wrapper.vm.error).toContain('hết thời hạn')
    wrapper.destroy()
  })
})
