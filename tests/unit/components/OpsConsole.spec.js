import { ageText, isLate, minutesSince, targetText, QUEUES } from '@/views/commerce/ops/queues'
import fs from 'fs'
import path from 'path'

describe('G12 hàng chờ vận hành', () => {
  const now = Date.parse('2027-01-10T08:00:00Z')
  test('tính tuổi hàng chờ', () => {
    expect(minutesSince('2027-01-10T07:45:00Z', now)).toBe(15)
    expect(minutesSince(null, now)).toBe(0)
    expect(ageText(45)).toBe('45 phút')
    expect(ageText(125)).toBe('2 giờ 5 phút')
    expect(ageText(1500)).toBe('1 ngày 1 giờ')
    expect(ageText(60)).toBe('1 giờ')
    expect(ageText(1440)).toBe('1 ngày')
    expect(targetText(15)).toBe('Mục tiêu 15 phút')
  })
  test('quá mục tiêu khi vượt số phút', () => {
    expect(isLate('2027-01-10T07:45:00Z', 15, now)).toBe(false)
    expect(isLate('2027-01-10T07:44:00Z', 15, now)).toBe(true)
    expect(isLate(null, 15, now)).toBe(false)
  })
  test('đủ năm hàng chờ theo MD 13.1 và hàng thanh toán (R4.1)', () => {
    expect(Object.keys(QUEUES)).toEqual(['payments', 'receipts', 'activations', 'invoices', 'requests', 'books'])
  })
  test('màn vận hành không dùng ký tự cấm', () => {
    const text = ['OpsConsole.vue', 'queues.js', 'PaymentsTab.vue', 'RecordPaymentDialog.vue', 'ReviewPaymentDialog.vue', 'BankAccounts.vue', 'OrderMailLog.vue']
      .map(f => fs.readFileSync(path.join(__dirname, '../../../src/views/commerce/ops/', f), 'utf8')).join('')
    expect(text).not.toMatch(/[\u2014\u2013\u2212\u2192\u00b7\u201c\u201d]/)
  })
})
