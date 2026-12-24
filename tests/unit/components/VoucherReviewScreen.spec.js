// Duyệt chứng từ: status tabs with counts, search, the list and the open voucher without raw data.
import { shallowMount, RouterLinkStub } from '@vue/test-utils'
import VoucherReviews from '@/views/portal/VoucherReviews'
import request from '@/utils/request'

jest.mock('@/utils/request', () => ({ get: jest.fn(), post: jest.fn() }))
jest.mock('@/views/portal/voucher-session', () => ({ voucherContext: () => ({ mst: '0100000000', year: '2025' }) }))

let wrapper
afterEach(() => {
  wrapper.destroy()
  jest.resetAllMocks()
})
const flush = () => new Promise(resolve => setTimeout(resolve, 0))

const entries = [{ debit: '152', credit: '331', amount: '10000000', memo: 'Nhập kho' }, { debit: '1331', credit: '331', amount: '1000000' }]
const row = (id, state, extra = {}, body = {}) => ({
  id, state, day: '2025-11-20', title: 'Phiếu ' + id, version: 1, may_review: true, submitted_by_name: 'Kế toán mẫu',
  body: JSON.stringify({ kindKey: 'phieunhapvattucongcu', entries, ...body }),
  history: JSON.stringify([{ action: 'submit', actor: 'ketoan', at: '2025-11-20T02:15:00Z' }]), ...extra
})
const rows = [
  row('a', 'pending', { title: 'Mua vật tư HĐ-08' }),
  row('b', 'pending', { title: 'Chi tiền điện' }),
  row('c', 'approved', { voucher_number: 'PT-14' }),
  row('d', 'posted', { voucher_number: 'PX-22', stt_gs: 118 })
]

async function open(list, query = {}) {
  request.get.mockResolvedValue(list)
  wrapper = shallowMount(VoucherReviews, {
    mocks: { $route: { query }, $store: { state: {}, dispatch: jest.fn(), commit: jest.fn() }},
    stubs: { 'router-link': RouterLinkStub, 'status-text': { props: ['text'], template: '<span>{{ text }}</span>' }}
  })
  await flush()
}
const tabs = () => wrapper.findAll('.review-tabs button').wrappers.map(b => b.text())
const pressed = () => wrapper.find('.review-tabs button[aria-pressed="true"]').text()
const listed = () => wrapper.findAll('.review-list tbody tr').wrappers.map(r => r.find('.review-name').text())
const facts = () => wrapper.findAll('.review-info > div').wrappers.map(d => d.find('dt').text() + ': ' + d.find('dd').text())

test('hàng thẻ đếm theo trạng thái, mở màn chọn Chờ duyệt, bảng có ngày và số tiền', async() => {
  await open(rows)
  expect(wrapper.find('select').exists()).toBe(false)
  expect(tabs()).toEqual(['Chờ duyệt 2', 'Đã duyệt 1', 'Đã ghi sổ 1', 'Đã trả lại 0', 'Tất cả 4'])
  expect(pressed()).toBe('Chờ duyệt 2')
  expect(listed()).toEqual(['Mua vật tư HĐ-08', 'Chi tiền điện'])
  const cells = wrapper.findAll('.review-list tbody tr').at(0).findAll('td').wrappers.map(c => c.text())
  expect(cells).toEqual(['20/11/2025', 'Mua vật tư HĐ-08', 'Chưa cấp', 'Chưa cấp', '11.000.000', 'Chờ duyệt'])
  wrapper.find('[data-state="all"]').trigger('click')
  expect(listed()).toHaveLength(4)
  wrapper.find('[data-state="returned"]').trigger('click')
  expect(listed()).toHaveLength(0)
  expect(wrapper.find('.review-empty').text()).toBe('Không có chứng từ phù hợp.')
})

test('không có phiếu chờ duyệt thì chọn Tất cả; năm chưa có gì thì nói rõ', async() => {
  await open([rows[2]])
  expect(pressed()).toBe('Tất cả 1')
  wrapper.destroy()
  await open([])
  expect(wrapper.find('.review-empty').text()).toBe('Chưa có chứng từ trong năm làm việc.')
})

test('vào bằng ?id= thì chọn thẻ có phiếu đó và mở phiếu', async() => {
  await open(rows, { id: 'd' })
  expect(pressed()).toBe('Đã ghi sổ 1')
  expect(wrapper.find('h2').text()).toBe('Phiếu d')
  expect(wrapper.find('.review-list tr.is-open').text()).toContain('PX-22')
})

test('tìm theo diễn giải không cần dấu, hoặc theo số chứng từ', async() => {
  await open(rows)
  wrapper.find('.review-search input').setValue('mua vat tu')
  expect(listed()).toEqual(['Mua vật tư HĐ-08'])
  wrapper.find('[data-state="all"]').trigger('click')
  wrapper.find('.review-search input').setValue('pt-14')
  expect(listed()).toEqual(['Phiếu c'])
})

test('bấm cả dòng để mở; duyệt xong thẻ đi theo phiếu', async() => {
  await open(rows)
  wrapper.findAll('.review-list tbody tr').at(1).trigger('click')
  expect(wrapper.find('h2').text()).toBe('Chi tiền điện')
  request.post.mockResolvedValueOnce({})
  request.get.mockResolvedValue([rows[0], row('b', 'approved', { title: 'Chi tiền điện' }), rows[2], rows[3]])
  await wrapper.vm.decide('approve')
  expect(pressed()).toBe('Đã duyệt 2')
  expect(listed()).toEqual(['Chi tiền điện', 'Phiếu c'])
})

test('chi tiết: thông tin có nhãn, dòng Cộng, các phần của phiếu, không còn JSON hay khóa kỹ thuật', async() => {
  await open([row('a', 'pending', {}, {
    header: { tenDonVi: 'Công ty Minh An', hinhThucTT: 'CK' },
    invoiceIn: [{ lineId: 'i', soHoaDon: '215', tienHang: '10000000', tienThue: '1000000' }],
    stockIn: [{ lineId: 's', maVatTu: 'VT01', tenVatTu: 'Vật tư A', soLuong: '100', thanhTien: '10000000' }],
    stockOut: [{ key: 'blank', lineId: 'blank' }],
    supportsAllocations: true
  })], { id: 'a' })
  expect(facts()).toEqual(['Loại chứng từ: Phiếu nhập vật tư - công cụ', 'Ngày chứng từ: 20/11/2025', 'Số chứng từ: Cấp khi duyệt',
    'STT ghi sổ: Cấp khi ghi sổ', 'Đối tác: Công ty Minh An', 'Thanh toán: Chuyển khoản', 'Người gửi: Kế toán mẫu'])
  expect(wrapper.find('[data-testid="review-total"]').text()).toBe('11.000.000')
  expect(wrapper.findAll('h3').wrappers.map(h => h.text())).toEqual(['Hạch toán', 'Hóa đơn mua vào', 'Nhập vật tư', 'Lịch sử'])
  expect(wrapper.find('[data-tab="stockIn"]').text()).toContain('VT01 Vật tư A')
  expect(wrapper.find('pre').exists()).toBe(false)
  expect(wrapper.text()).not.toMatch(/tienHang|soLuong|maVatTu|kindKey|supportsAllocations|lineId|[{}]/)
})

test('người duyệt thấy câu nhắc CT03 trong lịch sử của phiếu', async() => {
  const history = JSON.stringify([{ action: 'submit', actor: 'ketoan', at: '2025-11-20T02:15:00Z', warnings: [{ message: 'Tiền hàng trên hóa đơn là 1.000.000, hạch toán là 1.050.000.' }] }])
  await open([row('a', 'pending', { history })], { id: 'a' })
  expect(wrapper.find('.review-warnings').text()).toBe('Tiền hàng trên hóa đơn là 1.000.000, hạch toán là 1.050.000.')
})

test('Người gửi và Lịch sử dùng tên hiển thị, thay mã bị thiếu tên bằng Không rõ', async() => {
  const id = '00000000-0000-4444-8888-000000000001'
  const at = '2025-11-20T03:15:00Z'
  const history = JSON.stringify([
    { action: 'submit', actor: id, actorName: 'Người Lập', at },
    { action: 'approve', actor: id, actorName: null, at },
    { action: 'reopen', actor: id, actorName: 'Người Ghi', reopenedBy: id, reopenedByName: 'Người Mở Lại', priorVersion: 2, priorApprovedBy: id, at }
  ])
  await open([row('a', 'pending', { history, submitted_by_name: null })], { id: 'a' })
  expect(facts()).toContain('Người gửi: Không rõ')
  const events = wrapper.findAll('.review-detail > ol > li').wrappers.map(item => item.text())
  expect(events[0]).toContain('Người Lập')
  expect(events[1]).toContain('Không rõ')
  expect(events[2]).toContain('Người Mở Lại')
  expect(events[2]).not.toContain('Người Ghi')
  expect(wrapper.text()).not.toContain(id)
})

test.each([
  ['USD', '25345', ['3.054.073', '305.407', '3.359.480']],
  ['USD', undefined, ['', '', '']],
  ['VND', '25345', null]
])('bảng Hạch toán của phiếu %s với tỷ giá %s', async(currency, rate, converted) => {
  await open([row('a', 'pending', {}, {
    currency, rate,
    entries: [
      { debit: '152', credit: '331', amount: '120.5' },
      { debit: '1331', credit: '331', amount: '12.05' }
    ]
  })], { id: 'a' })
  const table = wrapper.find('.review-ledger')
  const headers = table.findAll('thead th').wrappers.map(th => th.text())
  const column = headers.indexOf('Quy đổi (VND)')
  if (!converted) {
    expect(column).toBe(-1)
    expect(table.find('tbody tr').findAll('td')).toHaveLength(4)
    return
  }
  expect(column).toBe(3)
  expect(table.findAll('tbody tr').wrappers.map(tr => tr.findAll('td').at(column).text()))
    .toEqual(converted.slice(0, 2))
  expect(table.findAll('tfoot td').at(column - 1).text()).toBe(converted[2])
})

test('phiếu đã ghi sổ có hóa đơn bán ra: bảng khi gửi duyệt ghi rõ, bảng điền hóa đơn giữ nguyên', async() => {
  const line = { line: 1, status: 'pending', tienHang: '500', tienThue: '50', soHoaDon: '' }
  await open([row('a', 'posted', { header_id: 'TBV1', mine: true, invoice_lines: [line] }, { invoiceOut: [{ tienHang: '500', tienThue: '50' }] })], { id: 'a' })
  expect(wrapper.findAll('h3').wrappers.map(h => h.text())).toEqual(['Hạch toán', 'Hóa đơn bán ra khi gửi duyệt', 'Hóa đơn bán ra', 'Lịch sử'])
  expect(wrapper.find('.review-invoices tbody button').text()).toBe('Điền hóa đơn')
})
