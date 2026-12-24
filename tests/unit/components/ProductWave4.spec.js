import { mount } from '@vue/test-utils'
import fs from 'fs'
import path from 'path'
import request from '@/utils/request'
import CheckoutForm from '@/views/commerce/service/CheckoutForm.vue'
import PlanStatus from '@/views/commerce/service/PlanStatus.vue'
import CustomerBell from '@/layout/components/CustomerBell.vue'
import { parseAmount, TABS } from '@/views/portal/OpeningBalances.vue'
import { pairChanges, FIELDS } from '@/views/nhapchungtu/VoucherHistory.vue'
import { TOPICS, topicFor } from '@/views/help/topics'
import { SAMPLE, trialBalance, income } from '@/views/help/sample'
import RowAction from '@/components/RowAction.vue'
import StaffArea from '@/views/commerce/ops/StaffArea.vue'
import { statusTone } from '@/utils/status-tone'

jest.mock('@/utils/request', () => ({ get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() }))

const offers = [
  { plan: 'Basic', version: 1, monthly: 499000, tax_bps: 1000, tax_label: 'VAT 10%', terms_version: 'T1', terms: 'Điều khoản' }
]
const slot = { template: '<div><slot /></div>' }

describe('P10 số dư đầu kỳ', () => {
  test('đọc số kiểu Việt Nam giống phía máy chủ', () => {
    expect(parseAmount('1.250')).toBe(1250)
    expect(parseAmount('1.500.000')).toBe(1500000)
    expect(parseAmount('12,5')).toBe(12.5)
    expect(parseAmount('2500')).toBe(2500)
    expect(parseAmount('')).toBe(0)
    expect(parseAmount('-5')).toBeNaN()
    expect(parseAmount('mười')).toBeNaN()
  })

  test('đủ bốn tab theo màn hình', () => {
    expect(TABS.map(t => t.key)).toEqual(['accounts', 'details', 'stock', 'assets'])
  })
})

describe('P12 lịch sử chứng từ', () => {
  const header = (text, day = '2026-03-05') => ({ ngay_ct: day, kyhieu_ct: 'PC1', noi_dung: text, ten_donvi: 'A' })
  const line = (amount) => ({ tk_no: '642', tk_co: '1111', so_tien: amount })

  test('mỗi lần sửa ghép trạng thái trước với lần sau hoặc bản hiện tại', () => {
    const versions = [
      { state: { header: header('Chi tiền'), lines: [line(100)] }, changedBy: 'ke.toan', changedAt: 't1', change: 'update' },
      { state: { header: header('Chi tiền điện'), lines: [line(100)] }, changedBy: 'duyet', changedAt: 't2', change: 'update' },
      { state: { header: header('Chi tiền điện'), lines: [line(120)] }, current: true }
    ]
    const pairs = pairChanges(versions)
    expect(pairs).toHaveLength(2)
    expect(pairs[0].changed).toEqual(['noi_dung'])
    expect(pairs[0].linesChanged).toBe(false)
    expect(pairs[1].changed).toEqual([])
    expect(pairs[1].linesChanged).toBe(true)
    expect(pairs[1].after.current).toBe(true)
    expect(FIELDS.map(f => f.key)).toContain('ngay_ct')
  })

  test('chứng từ đã xóa không có trạng thái sau', () => {
    const [pair] = pairChanges([{ state: { header: header('Chi'), lines: [] }, changedBy: 'a', changedAt: 't', change: 'delete' }])
    expect(pair.removed).toBe(true)
    expect(pair.after).toBeNull()
  })
})

describe('P13 chuông thông báo', () => {
  test('tắt nhóm lưu danh sách nhóm tắt rồi tải lại', async() => {
    request.put.mockResolvedValue({})
    const ctx = { muted: ['service'], load: jest.fn(() => Promise.resolve()), $message: { error: jest.fn() }}
    await CustomerBell.methods.toggle.call(ctx, 'books', false)
    expect(request.put).toHaveBeenCalledWith('/portal/notices/muted', { groups: ['service', 'books'] }, expect.anything())
    await CustomerBell.methods.toggle.call(ctx, 'service', true)
    expect(request.put).toHaveBeenLastCalledWith('/portal/notices/muted', { groups: [] }, expect.anything())
    expect(ctx.load).toHaveBeenCalledTimes(2)
  })

  test('đánh dấu đã đọc bỏ dấu chưa đọc', async() => {
    request.post.mockResolvedValue({})
    const ctx = { unread: 2, items: [{ title: 'A', unread: true }, { title: 'B', unread: true }] }
    await CustomerBell.methods.markRead.call(ctx)
    expect(ctx.unread).toBe(0)
    expect(ctx.items.every(n => !n.unread)).toBe(true)
  })
})

describe('P14 dùng thử', () => {
  test('nút dùng thử gửi gói, điều khoản và đơn vị', async() => {
    const wrapper = mount(CheckoutForm, { propsData: { offers, initialPlan: 'Basic', signup: true }, stubs: { 'router-link': true, 'order-summary': slot }})
    Object.assign(wrapper.vm, { unitMst: '0101234567', unitName: 'Công ty Minh An', unitAddress: 'Hà Nội', email: 'a@b.vn', phone: '0900000000', consent: true })
    await wrapper.vm.$nextTick()
    const button = wrapper.find('.svc-trial')
    expect(button.text()).toBe('Dùng thử miễn phí 14 ngày')
    wrapper.vm.startTrial()
    const [form] = wrapper.emitted('trial')[0]
    expect(form).toMatchObject({ plan: 'Basic', termsVersion: 'T1', consent: true, unit: { mst: '0101234567', name: 'Công ty Minh An' }})
  })

  test('không cho dùng thử thì không có nút', () => {
    const wrapper = mount(CheckoutForm, { propsData: { offers, initialPlan: 'Basic', signup: true, trialAllowed: false }, stubs: { 'router-link': true, 'order-summary': slot }})
    expect(wrapper.find('.svc-trial').exists()).toBe(false)
  })

  test('gói dùng thử ghi rõ giới hạn và nút Mua gói', () => {
    const wrapper = mount(PlanStatus, { propsData: { space: { plan: 'Basic', trial: true, role: 'owner', ends: new Date(Date.now() + 10 * 86400000).toISOString() }, expired: false, canBill: true }})
    expect(wrapper.text()).toMatch('Basic, dùng thử')
    expect(wrapper.find('[data-testid="trial-note"]').text()).toMatch('1 đơn vị và 2 người dùng')
    expect(wrapper.find('.svc-btn').text()).toBe('Mua gói')
  })
})

describe('P16 hướng dẫn và đơn vị mẫu', () => {
  test('mỗi màn chính trỏ tới một chủ đề có thật', () => {
    for (const p of ['/nhap/phieu-chi', '/portal/documents', '/portal/opening', '/portal/periods', '/portal/units', '/portal/service', '/dashboard']) {
      expect(TOPICS[topicFor(p)]).toBeTruthy()
    }
    expect(topicFor('/huong-dan/khoa-so')).toBe('')
  })

  test('đơn vị mẫu cân: Nợ bằng Có ở đầu kỳ, phát sinh và cuối kỳ', () => {
    const tb = trialBalance()
    const sum = k => tb.reduce((s, r) => s + r[k], 0)
    expect(sum('openDebit')).toBe(sum('openCredit'))
    expect(sum('debit')).toBe(sum('credit'))
    expect(sum('closeDebit')).toBe(sum('closeCredit'))
    expect(income().pop().value).toBe(8000000)
    expect(SAMPLE.name).toMatch('dữ liệu giả')
  })

  test('màn mới không dùng ký tự hay từ cấm', () => {
    const files = ['views/help/Help.vue', 'views/help/SampleUnit.vue', 'views/help/topics.js', 'views/help/sample.js', 'views/portal/BookPeriods.vue',
      'views/portal/OpeningBalances.vue', 'views/nhapchungtu/VoucherHistory.vue', 'layout/components/CustomerBell.vue',
      'views/commerce/service/PlanStatus.vue', 'views/commerce/service/CheckoutForm.vue', 'views/commerce/service/StartSteps.vue']
    const text = files.map(f => fs.readFileSync(path.join(__dirname, '../../../src/', f), 'utf8')).join('')
    expect(text).not.toMatch(/[—–−→·“”✓]/)
    expect(text).not.toMatch(/toàn diện|tối ưu|liền mạch|mạnh mẽ|vượt trội|nâng tầm|hành trình|trải nghiệm|giải phóng|đột phá|không chỉ|bạn đã sẵn sàng/i)
    expect(text).not.toMatch(/gradient|purple|violet/i)
  })
})

describe('Header grid theo màu thương hiệu', () => {
  test('mọi header bảng dùng nền Mực xanh, chữ trắng, chỉ trên màn hình', () => {
    const css = fs.readFileSync(path.join(__dirname, '../../../src/styles/portal.scss'), 'utf8')
    expect(css).toMatch(/--tb-grid-head: #1B2E6E;/)
    expect(css).toMatch(/--tb-grid-head-ink: #fff;/)
    const rule = css.slice(css.indexOf('#app thead th'))
    expect(rule.slice(0, rule.indexOf('}'))).toMatch(/background: var\(--tb-grid-head\) !important;[\s\S]*color: var\(--tb-grid-head-ink\) !important;/)
    expect(css.slice(css.lastIndexOf('@media screen {', css.indexOf('#app thead th')), css.indexOf('#app thead th'))).not.toMatch(/^}/m)
    const popup = fs.readFileSync(path.join(__dirname, '../../../src/components/VuePopupTable/index.vue'), 'utf8')
    expect(popup).toMatch(/headerColor: \{ type: String, default: '#1B2E6E' \}/)
  })
})

describe('Khoảng ngày dễ đọc', () => {
  const { day, dayRange } = require('@/utils/day-range')
  test('ngày viết dd/mm/yyyy, khoảng nối bằng chữ "đến"', () => {
    expect(day('2024-01-01')).toBe('01/01/2024')
    expect(dayRange('2024-01-01', '2024-12-31')).toBe('01/01/2024 đến 31/12/2024')
    expect(dayRange('2024-01-01', '')).toBe('từ 01/01/2024')
    expect(dayRange('', '')).toBe('')
    expect(day('31/12/2024')).toBe('31/12/2024')
  })
})

describe('Mở sổ trước, đối chiếu sau', () => {
  const { mstCheckDigit } = require('@/views/commerce/service/CheckoutForm.vue')
  test('số kiểm tra MST giống phía máy chủ', () => {
    expect(mstCheckDigit('5701750144')).toBe(true)
    expect(mstCheckDigit('5701750144-001')).toBe(true)
    expect(mstCheckDigit('5701750145')).toBe(false)
    expect(mstCheckDigit('12345')).toBe(false)
  })

  test('gõ nhầm MST thì có cảnh báo nhưng vẫn đặt được hàng', async() => {
    const wrapper = mount(CheckoutForm, { propsData: { offers, initialPlan: 'Basic', signup: true }, stubs: { 'router-link': true, 'order-summary': slot }})
    wrapper.vm.unitMst = '5701750145'
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[data-testid="mst-warning"]').text()).toMatch('không khớp số kiểm tra')
    wrapper.vm.unitMst = '5701750144'
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[data-testid="mst-warning"]').exists()).toBe(false)
  })
})

describe('Thao tác trên dòng dạng icon', () => {
  test('nút icon giữ tên thao tác cho trình đọc màn hình và tooltip', async() => {
    const wrapper = mount(RowAction, { propsData: { icon: 'el-icon-edit', label: 'Sửa' }, attrs: { 'data-testid': 'x' } })
    const button = wrapper.find('button')
    expect(button.attributes('aria-label')).toBe('Sửa')
    expect(button.attributes('title')).toBe('Sửa')
    expect(button.attributes('data-testid')).toBe('x')
    expect(button.find('i.el-icon-edit').exists()).toBe(true)
    expect(button.text()).toBe('')
    await button.trigger('click')
    expect(wrapper.emitted().click).toHaveLength(1)
  })

  test('các bảng chính không còn nút chữ trong cột thao tác', () => {
    const read = f => fs.readFileSync(path.join(__dirname, '../../../src', f), 'utf8')
    for (const [file, labels] of [
      ['views/portal/PortalTable.vue', ['>Chi tiết<']],
      ['views/portal/Units.vue', ['>Thu hồi quyền<', "'Áp dụng'}}"]],
      ['views/commerce/ops/BookQueue.vue', ['>Khớp<', '>Mở sổ<']],
      ['views/commerce/ops/PaymentsTab.vue', ['>Ghi nhận<', '>Xem và duyệt<']],
      ['components/TableData/index.vue', ['>Sửa</el-button']]
    ]) for (const label of labels) expect(read(file)).not.toContain(label)
  })
})

describe('Email nhận mã khu nội bộ', () => {
  const stubs = { 'ops-console': true, 'user-avatar': true, 'el-dropdown': true, 'el-dropdown-menu': true, 'el-dropdown-item': true, 'router-link': true }
  test('mặc định là email tài khoản, cho nhập email khác', async() => {
    request.get.mockImplementation(url => Promise.resolve(url === '/commerce/ops/me' ? { uid: 'u1', name: 'A', roles: ['ops'], verified: false, email: 'a@openx.test' } : {}))
    request.post.mockResolvedValueOnce({ sentTo: 'k***@example.test' })
    const wrapper = mount(StaffArea, { stubs, mocks: { $store: { dispatch: jest.fn() }, $router: { push: jest.fn(), replace: jest.fn() } } })
    await new Promise(r => setTimeout(r))
    const input = wrapper.find('#staff-code-email')
    expect(input.element.value).toBe('a@openx.test')
    await input.setValue('khac@example.test')
    await wrapper.find('form').trigger('submit')
    await new Promise(r => setTimeout(r))
    expect(request.post).toHaveBeenCalledWith('/commerce/ops/verify/code', { email: 'khac@example.test' }, expect.anything())
    expect(wrapper.text()).toContain('Mã gồm 6 chữ số đã gửi tới k***@example.test')
    const change = wrapper.findAll('button').filter(b => b.text() === 'Đổi email nhận mã')
    await change.at(0).trigger('click')
    expect(wrapper.find('#staff-code-email').element.value).toBe('khac@example.test')
  })
})

describe('Màu trạng thái, thanh tab và dropdown đồng nhất', () => {
  test('mỗi nhóm trạng thái có một màu', () => {
    expect(statusTone('Hoạt động')).toBe('ok')
    expect(statusTone('Ngừng sử dụng')).toBe('bad')
    expect(statusTone('Hủy kích hoạt')).toBe('bad')
    expect(statusTone('Chờ duyệt')).toBe('warn')
    expect(statusTone('Chưa duyệt')).toBe('warn')
    expect(statusTone('Đã duyệt')).toBe('ok')
    expect(statusTone('Bị từ chối')).toBe('bad')
    expect(statusTone('Đã khóa sổ')).toBe('muted')
    expect(statusTone('Đang mở')).toBe('ok')
    expect(statusTone('Chênh lệch')).toBe('bad')
    expect(statusTone('Khớp')).toBe('ok')
    expect(statusTone('-')).toBe('')
  })

  test('mọi thanh tab dùng kiểu của khu nội bộ, dropdown trong bộ lọc cao như ô nhập', () => {
    const read = f => fs.readFileSync(path.join(__dirname, '../../../src', f), 'utf8')
    const css = read('styles/portal.scss')
    expect(css).toMatch(/#app \.el-tabs--top:not\(\.el-tabs--card\):not\(\.el-tabs--border-card\) > \.el-tabs__header/)
    expect(css).toMatch(/--tb-control-height:\s*40px/)
    expect(css).toMatch(/:is\(input:not\(\[type\]\),[\s\S]*?select, textarea\)[\s\S]*?min-height: var\(--tb-control-height\)/)
    for (const f of ['views/portal/Drafts.vue', 'views/portal/OpeningBalances.vue', 'views/help/SampleUnit.vue']) expect(read(f)).toContain('tb-tabbar')
    expect(read('views/commerce/ops/OpsConsole.vue')).not.toContain('.ops-tabs ::v-deep')
  })
})
