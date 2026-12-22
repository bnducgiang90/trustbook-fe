// Partner names beside object codes (FEAT-PARTNER-MERGE-01, SPEC D1 to D3).
import { shallowMount } from '@vue/test-utils'
import request from '@/utils/request'
import VoucherReviews from '@/views/portal/VoucherReviews.vue'
import { views, columnLabel, displayValue, rowValue } from '@/views/portal/catalog'
import { topicFor, TOPICS } from '@/views/help/topics'

jest.mock('@/utils/request', () => ({ get: jest.fn(), post: jest.fn() }))
jest.mock('@/views/portal/voucher-session', () => ({ voucherContext: () => ({ owner: 'u', mst: 'm', year: '2026' }) }))

const flush = () => new Promise(resolve => setTimeout(resolve))

test('sổ, hạch toán và công nợ có cột tên cạnh mã', () => {
  expect(views.ledger.columns).toContain('object object_name')
  expect(views.entries.columns).toContain('debit_object debit_object_name credit_account credit_object credit_object_name')
  expect(views.debts.columns).toContain('object partner_name partner_tax_code')
  expect(columnLabel('debts', 'partner_name')).toBe('Tên đối tác')
})

test('mã không xác định được đối tác hiện nguyên mã với nhãn Chưa xác định', () => {
  expect(rowValue('partner_name', { object: 'KH-CU', resolved: false, partner_name: null })).toBe('Chưa xác định')
  expect(rowValue('object', { object: 'KH-CU', resolved: false })).toBe('KH-CU')
  expect(rowValue('partner_name', { object: 'DT1', resolved: true, partner_name: 'A' })).toBe('A')
  expect(rowValue('object_name', { object: 'X', object_name: null })).toBe('Chưa xác định')
  expect(rowValue('credit_object_name', { credit_object: 'X', credit_object_name: null })).toBe('Chưa xác định')
  // A line without an object, and a server that sends no names, show nothing extra.
  expect(displayValue('object_name', rowValue('object_name', { object: '', object_name: null }))).toBe('-')
  expect(displayValue('object_name', rowValue('object_name', { object: 'X' }))).toBe('-')
})

const partner = (partner_code, name, extra) => ({ partner_code, name, code: null, customer_id: null, supplier_id: null, old_codes: null, ...extra })
const partners = [
  partner('DT1', 'Công ty Mua', { customer_id: 'DT1', old_codes: ['001'] }),
  partner('DT2', 'Công ty Bán', { supplier_id: 'DT2', old_codes: ['001'], code: '0101' }),
  partner('DT3', 'Chi nhánh 1', { customer_id: 'DT3', code: '0202' }),
  partner('DT4', 'Chi nhánh 2', { customer_id: 'DT4', code: '0202' })
]
const entry = (debit, chiTietNo, credit = '111', chiTietCo = '') => ({ debit, chiTietNo, credit, chiTietCo, amount: '1' })
const entries = [entry('131', 'DT1'), entry('131', '001'), entry('331', '001'), entry('1311', '0101'), entry('131', '0202'), entry('138', 'A1'), entry('1312', 'CT1')]

test('màn duyệt chứng từ hiện tên cạnh mã đối tượng, không đoán khi mã chỉ nhiều đối tác', async() => {
  request.get.mockImplementation(async(url, config) => {
    if (url === '/dm/accounts') return { items: [{ sohieutk: '1312', detail_source: 'account_detail' }] }
    if (url === '/portal/partners') return { rows: partners, total: partners.length }
    return [{ id: 'r1', title: 'PC', state: 'pending', body: JSON.stringify({ entries }), history: '[]' }]
  })
  const wrapper = shallowMount(VoucherReviews, {
    stubs: ['router-link', 'status-text'],
    mocks: { $route: { query: { id: 'r1' }}, $store: { state: {}, dispatch: jest.fn() }}
  })
  await flush()
  await flush()
  expect(wrapper.findAll('.review-object').wrappers.map(w => w.text())).toEqual([
    'DT1, Công ty Mua', '001, Công ty Mua', '001, Công ty Bán', '0101, Công ty Bán', '0202, Chưa xác định', 'A1', 'CT1'
  ])
  // Inactive partners are read too: old vouchers may name them.
  expect(request.get.mock.calls.find(c => c[0] === '/portal/partners')[1].params).toEqual({ page: 1, size: 500 })
  wrapper.destroy()
})

test('trợ giúp danh mục nói về Đối tác và Ghép', () => {
  expect(topicFor('/dm-doi-tac/ghep')).toBe('danh-muc')
  expect(TOPICS['danh-muc'].steps.join(' ')).toContain('Ghép đối tác trùng')
})
