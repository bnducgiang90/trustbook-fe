jest.mock('@/utils/request', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() }}))
import { shallowMount, createLocalVue } from '@vue/test-utils'
import fs from 'fs'
import path from 'path'
import request from '@/utils/request'
import { unitPath } from '@/utils/work-unit'
import IssueInvoiceDialog from '@/views/commerce/ops/IssueInvoiceDialog'
import OnboardingChecklist from '@/views/portal/OnboardingChecklist'

const localVue = createLocalVue()
const EL = ['el-dialog', 'el-alert', 'el-form', 'el-form-item', 'el-input', 'el-date-picker', 'el-button']
const flush = () => new Promise(resolve => setTimeout(resolve))
const read = f => fs.readFileSync(path.join(__dirname, '../../../src/', f), 'utf8')

describe('P6 danh mục theo đơn vị được chọn', () => {
  test('màn danh mục mở được khi làm việc ở đơn vị được cấp quyền', () => {
    for (const p of ['/dm-tai-khoan', '/dm-tai-khoan/quan-ly', '/dm-khach-hang', '/dm-kho-hang', '/dashboard']) expect(unitPath(p)).toBe(true)
  })
  test('danh mục khác và màn quản trị chung vẫn dùng đơn vị gốc', () => {
    for (const p of ['/dm-others', '/nhap/phieu-thu', '/profile/index']) expect(unitPath(p)).toBe(false)
  })
})

describe('P1 ghi nhận hóa đơn dịch vụ', () => {
  const row = { order_id: 'o1', transfer_code: 'TB123456', buyer_name: 'Công ty Minh An', state: 'pending', paid_at: '2026-12-01T03:00:00Z' }
  test('chỉ cho lưu khi ký hiệu, số, ngày và đường dẫn https hợp lệ', async() => {
    const w = shallowMount(IssueInvoiceDialog, { localVue, propsData: { row }, stubs: EL })
    expect(w.vm.ready).toBe(false)
    w.setData({ series: '1c26ttb', number: '123', lookupUrl: 'https://tracuu.example.test/hd' })
    expect(w.vm.ready).toBe(true)
    w.setData({ lookupUrl: 'http://tracuu.example.test/hd' })
    expect(w.vm.ready).toBe(false)
    w.setData({ lookupUrl: 'https://tracuu.example.test/hd', series: '1C26TT' })
    expect(w.vm.ready).toBe(false)
  })
  test('gửi dạng multipart tới đúng đơn', async() => {
    request.post.mockResolvedValueOnce({ state: 'issued' })
    const w = shallowMount(IssueInvoiceDialog, { localVue, propsData: { row }, stubs: EL })
    w.setData({ series: '1C26TTB', number: '00000123', lookupUrl: 'https://tracuu.example.test/hd', lookupCode: 'A1B2' })
    await w.vm.save()
    const [url, form] = request.post.mock.calls[0]
    expect(url).toBe('/commerce/ops/invoices/o1/issue')
    expect(form.get('series')).toBe('1C26TTB')
    expect(form.get('lookupCode')).toBe('A1B2')
    expect(w.emitted().saved[0][0]).toMatch('Thư hóa đơn đang được gửi')
  })
  test('ngày phát hành không trước ngày thanh toán, không ở tương lai', () => {
    const w = shallowMount(IssueInvoiceDialog, { localVue, propsData: { row }, stubs: EL })
    expect(w.vm.disabledDate(new Date('2026-11-30T05:00:00Z'))).toBe(true)
    expect(w.vm.disabledDate(new Date(Date.now() + 2 * 86400000))).toBe(true)
  })
})

describe('P2 bắt đầu với sổ mới', () => {
  const state = (steps, extra = {}) => ({ mst: '0101234567', mode: 'sme', hidden: false, manager: true, canSeed: false, accounts: 186,
    steps: { accounts: true, balances: false, partners: false, invite: false, voucher: false, ...steps }, ...extra })
  test('hiện khi còn bước chưa xong', async() => {
    request.get.mockResolvedValueOnce(state({}))
    const w = shallowMount(OnboardingChecklist, { localVue, stubs: ['router-link'] })
    await flush()
    expect(w.vm.visible).toBe(true)
    expect(w.vm.done).toBe(1)
  })
  test('ẩn khi đã ẩn, khi đủ năm bước, hoặc với sổ thu chi của hộ', async() => {
    for (const s of [state({}, { hidden: true }), state({ balances: true, partners: true, invite: true, voucher: true }), state({}, { mode: 'household' })]) {
      request.get.mockResolvedValueOnce(s)
      const w = shallowMount(OnboardingChecklist, { localVue, stubs: ['router-link'] })
      await flush()
      expect(w.vm.visible).toBe(false)
    }
  })
  test('đánh dấu bước bằng tay', async() => {
    request.get.mockResolvedValueOnce(state({}))
    request.post.mockResolvedValueOnce(state({ balances: true }))
    const w = shallowMount(OnboardingChecklist, { localVue, stubs: ['router-link'] })
    await flush()
    await w.vm.mark('balances')
    expect(request.post).toHaveBeenLastCalledWith('/portal/onboarding/steps/balances', {}, { localErrors: true })
    expect(w.vm.done).toBe(2)
  })
})

describe('chữ trên các màn mới', () => {
  test('không dùng ký tự cấm', () => {
    const text = ['views/commerce/ops/IssueInvoiceDialog.vue', 'views/commerce/ops/StaffBell.vue', 'views/portal/EnterBook.vue',
      'views/portal/OnboardingChecklist.vue', 'views/commerce/service/UnitsTab.vue'].map(read).join('')
    expect(text).not.toMatch(/[—–−→·“”✓]/)
  })
})
