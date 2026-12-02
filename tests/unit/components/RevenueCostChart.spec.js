import { mount } from '@vue/test-utils'
import RevenueCostChart from '@/views/portal/RevenueCostChart'

test('hai cột chung mốc 0, giữ tháng thiếu và số tiền chính xác', async () => {
  const chart = mount(RevenueCostChart, { propsData: { rows: [
    { month: '2023-03', revenue: '9000000000.25', cost: '0' },
    { month: '2023-01', revenue: '3000000000', cost: '-2000000000' }
  ] } })
  const bars = chart.findAll('.month-row').at(0)
  const revenue = bars.find('.bar.revenue').element.style
  const cost = bars.find('.bar.cost').element.style
  expect(parseFloat(cost.left) + parseFloat(cost.width)).toBeCloseTo(parseFloat(revenue.left))
  expect(bars.text()).toContain('-2.000.000.000')
  await chart.findAll('.chart-views button').at(1).trigger('click')
  const months = chart.findAll('.period')
  expect(months.length).toBe(3)
  const positive = months.at(0).find('.revenue').element.style
  const negative = months.at(0).find('.cost').element.style
  expect(parseFloat(negative.bottom) + parseFloat(negative.height)).toBeCloseTo(parseFloat(positive.bottom))
  expect(months.at(1).findAll('.column').length).toBe(0)
  expect(months.at(2).find('.cost').element.style.height).toBe('0%')
  expect(chart.find('tbody').text()).toContain('9.000.000.000,25')
  expect(chart.find('.axis-unit').text()).toBe('Tỷ đồng')
})
