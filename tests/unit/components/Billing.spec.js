import { mount } from '@vue/test-utils'
import { remaining, usageLevel, expiryBanner } from '@/views/commerce/billing/rules'
import UsageMeter from '@/views/commerce/billing/UsageMeter.vue'

const DAY = 86400000

describe('G05 đếm ngược hạn thanh toán', () => {
  test('ghi giờ và phút còn lại', () => {
    expect(remaining(2 * 3600000 + 5 * 60000)).toBe('Còn 2 giờ 5 phút để thanh toán')
    expect(remaining(59 * 60000)).toBe('Còn 59 phút để thanh toán')
  })
  test('hết hạn', () => { expect(remaining(0)).toBe('Đã hết hạn thanh toán') })
})

describe('G03 hạn mức', () => {
  test('cảnh báo từ 80%, đầy ở 100%', () => {
    expect(usageLevel(3, 5)).toBe('is-ok')
    expect(usageLevel(4, 5)).toBe('is-near')
    expect(usageLevel(5, 5)).toBe('is-full')
    expect(usageLevel(6, 5)).toBe('is-full')
    expect(usageLevel(1, 0)).toBe('is-ok')
  })
  test('thanh hạn mức báo đầy và gợi ý nâng gói', () => {
    const wrapper = mount(UsageMeter, { propsData: { label: 'Đơn vị', used: 5, limit: 5 }})
    expect(wrapper.text()).toContain('5 / 5')
    expect(wrapper.text()).toContain('Đã đạt hạn mức')
    expect(wrapper.find('[role="progressbar"]').attributes('aria-valuemax')).toBe('5')
  })
})

describe('G09 banner hết hạn', () => {
  const now = Date.parse('2027-01-31T03:00:00Z')
  const status = (ends, extra = {}) => ({ managed: true, plan: 'Basic', ends, exportDays: 30, canBill: true, ...extra })
  test('không hiện khi còn hơn 15 ngày hoặc đơn vị không thuộc gói', () => {
    expect(expiryBanner(status(new Date(now + 20 * DAY).toISOString()), now)).toBeNull()
    expect(expiryBanner({ managed: false }, now)).toBeNull()
  })
  test('cảnh báo trước hạn', () => {
    const banner = expiryBanner(status(new Date(now + 7 * DAY).toISOString()), now)
    expect(banner.tone).toBe('warn')
    expect(banner.daysLeft).toBe(7)
  })
  test('sau hạn còn trong và đã qua thời gian xuất', () => {
    expect(expiryBanner(status(new Date(now - 10 * DAY).toISOString()), now)).toMatchObject({ tone: 'expired', exportOpen: true })
    expect(expiryBanner(status(new Date(now - 31 * DAY).toISOString()), now)).toMatchObject({ tone: 'expired', exportOpen: false })
  })
})
