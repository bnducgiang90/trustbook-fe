import { shallowMount, RouterLinkStub } from '@vue/test-utils'
import VoucherReviews from '@/views/portal/VoucherReviews'
import Purchases from '@/views/purchases/index'
import ReceiptForm from '@/views/purchases/ReceiptForm'
import request from '@/utils/request'

jest.mock('@/utils/request', () => ({ get: jest.fn(), post: jest.fn() }))
jest.mock('@/views/portal/voucher-session', () => ({ voucherContext: () => ({ mst: 'M', year: '2026' }) }))

let wrapper
afterEach(() => {
  wrapper.destroy()
  jest.resetAllMocks()
})

const flush = () => new Promise(resolve => setTimeout(resolve, 0))
const store = { dispatch: jest.fn(), commit: jest.fn(), state: { vouchers: {}}}
const review = { id: 'r', title: 'Phiếu chi', body: '{"entries":[]}', history: '[]', version: 1, state: 'pending', may_review: true }
async function openReview(row, mocks = {}) {
  request.get.mockResolvedValueOnce([row])
  wrapper = shallowMount(VoucherReviews, {
    mocks: { $route: { query: { id: row.id }}, $store: store, ...mocks },
    stubs: { 'router-link': RouterLinkStub }
  })
  await flush()
}

// The labelled facts above the ledger of the open voucher.
const fact = label => wrapper.findAll('.review-info > div').wrappers.find(d => d.find('dt').text() === label).find('dd').text()

test('duyệt không có $message vẫn tải lại số chính thức', async() => {
  await openReview(review)
  expect(wrapper.find('thead').text()).toContain('Số chứng từ')
  expect(wrapper.find('thead').text()).toContain('STT ghi sổ')
  expect(wrapper.findAll('tbody').at(0).text().match(/Chưa cấp/g)).toHaveLength(2)
  expect(fact('Số chứng từ')).toBe('Cấp khi duyệt')
  const result = { voucher_number: 'PC26-1', state: 'approved' }
  request.post.mockResolvedValueOnce(result)
  request.get.mockResolvedValueOnce([{ ...review, ...result }])
  await wrapper.vm.decide('approve')
  expect(wrapper.vm.error).toBe('')
  // The numbers on the voucher menu are read again after a decision.
  expect(store.dispatch).toHaveBeenCalledWith('vouchers/loadCounts')
  expect(wrapper.find('tbody').text()).toContain('PC26-1')
  expect(fact('Số chứng từ')).toBe('PC26-1')
  expect(fact('STT ghi sổ')).toBe('Cấp khi ghi sổ')
})

test('chờ ký cấp hai, thông báo số và STT, liên kết vẫn dùng header_id', async() => {
  const success = jest.fn()
  const row = { ...review, state: 'approved', signing_required: true, may_sign: true }
  await openReview(row, { $message: { success }})
  expect(fact('Số chứng từ')).toBe('Chờ ký cấp hai')
  const signed = { ...row, signed_by: 'u', voucher_number: 'PC26-2', version: 2 }
  const posted = { ...signed, state: 'posted', header_id: 'TBV8', stt_gs: 37 }
  request.post.mockResolvedValueOnce(signed).mockResolvedValueOnce(posted)
  request.get.mockResolvedValueOnce([signed]).mockResolvedValueOnce([posted])
  await wrapper.vm.decide('sign')
  expect(success).toHaveBeenCalledWith(expect.stringContaining('PC26-2'))
  await wrapper.vm.decide('post')
  expect(success).toHaveBeenLastCalledWith(expect.stringContaining('STT ghi sổ: 37'))
  expect(wrapper.find('tbody').text()).toContain('37')
  expect(fact('STT ghi sổ')).toBe('37')
  expect(wrapper.findAll(RouterLinkStub).at(1).props('to').query.ref).toBe('TBV8')
})

const draft = { id: 'd', code: 'PN-1', status: 'PENDING', history: [], body: { date: '2026-01-01', lines: [] }}
const receipt = { ...draft, id: 'p', code: 'PN-2', voucher_number: 'PN26-1', status: 'POSTED', stt_gs: 35 }

test('đầu phiếu không dùng mã tạm khi chưa duyệt', async() => {
  wrapper = shallowMount(ReceiptForm, { propsData: { doc: draft, items: [], partners: [], period: '2026-01' }})
  expect(wrapper.find('h2').text()).toBe('Phiếu nhập kho (chưa cấp số)')
  expect(wrapper.text()).not.toContain('PN-1')
  expect(wrapper.text()).toContain('Chưa cấp (cấp khi duyệt)')
  await wrapper.setProps({ doc: { ...receipt, status: 'APPROVED', stt_gs: null }})
  expect(wrapper.find('h2').text()).toBe('PN26-1')
  expect(wrapper.text()).toContain('Chưa cấp (cấp khi ghi sổ)')
  await wrapper.setProps({ doc: receipt })
  expect(wrapper.text()).toContain('STT ghi sổ: 35')
})

test('tìm số và mã cũ, hiển thị số nguồn và thanh toán, mở bằng id', async() => {
  const entry = { ...receipt, credit: '331', amount: 50 }
  const payments = [
    { id: 'a', receipt: 'p', amount: 10, header_id: 'PC8', voucher_number: 'UNC26-1', stt_gs: 36 },
    { id: 'b', receipt: 'p', amount: 20, header_id: 'PC9' }
  ]
  request.get.mockResolvedValueOnce([{ mst: 'M', month: '2026-01-01' }])
    .mockResolvedValueOnce({ docs: [draft, receipt], partners: [], items: [], stock: [entry], entries: [entry], payments })
  wrapper = shallowMount(Purchases, { mocks: { $route: { query: {}}}, directives: { loading() {} }})
  await flush()
  expect(wrapper.find('tbody').text().match(/Chưa cấp/g)).toHaveLength(2)
  expect(wrapper.find('tbody').text()).toContain('35')
  for (const search of ['pn26-1', 'PN-2']) {
    await wrapper.setData({ search })
    expect(wrapper.findAll('tbody tr')).toHaveLength(1)
    expect(wrapper.find('.source').text()).toBe('PN26-1')
  }
  for (const tab of ['entries', 'stock', 'payables']) {
    await wrapper.setData({ tab })
    expect(wrapper.find('.source').text()).toBe('PN26-1')
  }
  expect(wrapper.text()).toContain('UNC26-1')
  expect(wrapper.text()).toContain('STT ghi sổ: 36')
  expect(wrapper.text()).toContain('PC9')
  expect(wrapper.text()).not.toContain('PC8')
  await wrapper.setData({ tab: 'docs' })
  await wrapper.find('.source').trigger('click')
  expect(wrapper.vm.id).toBe('p')
})
