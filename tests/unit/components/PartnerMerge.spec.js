// The merge screen (FEAT-PARTNER-MERGE-01, SPEC 3C). Answers follow the JSON examples of PLAN 4.4.
jest.mock('@/utils/request', () => ({ get: jest.fn(), post: jest.fn() }))
jest.mock('@/views/portal/voucher-session', () => ({ registerWorkGuard: jest.fn(), releaseWorkGuard: jest.fn() }))

import { mount, createLocalVue } from '@vue/test-utils'
import ElementUI from 'element-ui'
import request from '@/utils/request'
import PartnerMerge from '@/views/danhmucchung/dm-doi-tac/ghep.vue'

const localVue = createLocalVue()
localVue.use(ElementUI)
const flush = () => new Promise(resolve => setTimeout(resolve))
const card = (id, extra = {}) => ({ id, name: 'Công ty ' + id, tax_code: '0101', address: null, district: null, province: null, phone: null,
  email: null, director: null, accountant: null, business: null, is_customer: true, is_supplier: false, active: true, version: 1, ...extra })
const A = card('DT1', { address: '1 Lê Lợi' })
const B = card('DT2', { address: '25 Trần Phú', is_customer: false, is_supplier: true })
const money = (du_no, du_no_ncc, t131, t331) => ({ du_no, du_co: null, du_no_ncc, du_co_ncc: null,
  turnover: { 131: { lines: t131[0], debit: t131[1], credit: t131[2] }, 331: { lines: t331[0], debit: t331[1], credit: t331[2] }}})
const preview = keep => ({
  keep,
  partners: [{ ...A, ...money(1500000, null, [2, 700000, 100000], [0, 0, 0]) }, { ...B, ...money(null, 900000, [0, 0, 0], [3, 50000, 800000]) }],
  conflicts: [{ field: 'name', values: [{ id: 'DT1', value: A.name }, { id: 'DT2', value: B.name }] },
    { field: 'address', values: [{ id: 'DT1', value: A.address }, { id: 'DT2', value: B.address }] }],
  after: { ...(keep === 'DT1' ? A : B), is_customer: true, is_supplier: true, ...money(1500000, 900000, [2, 700000, 100000], [3, 50000, 800000]) },
  versions: { DT1: 1, DT2: 4 },
  may_merge: true
})
const group = { key: 'tax:0101', reason: 'tax_code', needs_check: false, partners: [A, B] }
const refused = (status, code) => ({ response: { status, data: { code, message: 'x ' + code }}})

let wrapper
let vm
let route
let lists
let previewAnswer
let mergeAnswers
const confirm = jest.fn(async() => 'confirm')
const router = { replace: jest.fn(({ query }) => { route.query = query }) }
const posts = path => request.post.mock.calls.filter(([url]) => url.endsWith(path))
const merges = () => posts('/portal/partner-merges').map(call => call[1])

beforeEach(() => {
  jest.clearAllMocks()
  let id = 0
  global.crypto = { randomUUID: () => 'id-' + (++id) }
  lists = { suggested: { total: 1, may_merge: true, rows: [group] }, done: { total: 0, may_merge: true, rows: [] }}
  previewAnswer = async body => preview(body.keep)
  mergeAnswers = []
  request.get.mockImplementation(async(url, config) => lists[config.params.tab])
  request.post.mockImplementation(async(url, body) => {
    if (url.endsWith('/preview')) return previewAnswer(body)
    if (url.endsWith('/undo')) return { id: 'm', partners: [] }
    if (url.endsWith('/dm/search')) {
      return { data: { total: 3, items: ['DT1', 'DT2', 'DT3'].map(i => ({ id: i, ten_congty: 'Công ty ' + i, mst_kh_ncc: '0101', khach_hang: true, trang_thai: 1 })) }}
    }
    const next = mergeAnswers.shift()
    if (next) throw next
    return { id: body.id, partner: A }
  })
})
afterEach(() => wrapper.destroy())

async function open(query = {}) {
  const Vue = require('vue')
  route = Vue.observable({ path: '/dm-doi-tac/ghep', query })
  wrapper = mount(PartnerMerge, {
    localVue,
    stubs: { 'router-link': { props: ['to'], template: '<a :data-to="to"><slot /></a>' }},
    mocks: { $route: route, $router: router, $confirm: confirm },
    attachTo: document.body
  })
  vm = wrapper.vm
  await flush()
}
async function compare() {
  wrapper.find('.merge-open').trigger('click')
  await flush()
}
const row = name => wrapper.find('[data-row="' + name + '"]')
const cells = name => row(name).findAll('td').wrappers.map(td => td.text())

test('gợi ý ghi lý do, nhãn cần kiểm tra và không ghép khi chưa xem trước', async() => {
  lists.suggested.rows = [group, { ...group, key: 'name:a', reason: 'name', needs_check: true }]
  await open()
  const groups = wrapper.findAll('.merge-group').wrappers
  expect(groups[0].text()).toContain('Cùng mã số thuế')
  expect(groups[0].text()).not.toContain('Cần kiểm tra')
  expect(groups[1].text()).toContain('Trùng tên')
  expect(groups[1].text()).toContain('Cần kiểm tra')
  expect(wrapper.find('.merge-submit').exists()).toBe(false)
  expect(request.post).not.toHaveBeenCalled()
})

test('so sánh hiện trạng thái từng bên và phát sinh 131, 331 tách riêng', async() => {
  await open()
  await compare()
  expect(posts('/preview')[0][1]).toEqual({ keep: 'DT1', merge: ['DT2'] })
  expect(cells('active')).toEqual(['Đang dùng', 'Đang dùng', 'Đang dùng'])
  expect(cells('131-debit')).toEqual(['700.000', '0', '700.000'])
  expect(cells('331-credit')).toEqual(['0', '800.000', '800.000'])
  expect(cells('131-lines')).toEqual(['2', '0', '2'])
  expect(cells('du_no')).toEqual(['1.500.000', '', '1.500.000'])
  expect(cells('du_no_ncc')).toEqual(['', '900.000', '900.000'])
  // The kept partner's value is preselected.
  expect(row('address').find('input[type=radio]:checked').element.value).toBe('1 Lê Lợi')
})

test('đổi bên giữ lại thì xem trước lại, gửi ghép đúng mã, giá trị chọn và phiên bản', async() => {
  await open()
  await compare()
  wrapper.find('th[data-partner="DT2"] input').trigger('change')
  await flush()
  expect(posts('/preview')[1][1]).toEqual({ keep: 'DT2', merge: ['DT1'] })
  expect(row('address').find('input[type=radio]:checked').element.value).toBe('25 Trần Phú')
  row('address').findAll('input[type=radio]').at(0).trigger('change')
  wrapper.find('.merge-submit').trigger('click')
  await flush()
  expect(confirm).toHaveBeenCalledTimes(1)
  expect(merges()).toEqual([{ id: 'id-1', keep: 'DT2', merge: ['DT1'], values: { name: B.name, address: '1 Lê Lợi' }, versions: { DT1: 1, DT2: 4 }}])
  expect(wrapper.find('.merge-compare').exists()).toBe(false)
  expect(wrapper.find('.merge-done').text()).toContain('Đã ghép vào DT1')
})

test('đổi bên giữ lại: bảng ở nguyên chỗ khi tải lại, nút ghép chờ xong, tiêu điểm không rơi', async() => {
  await open()
  await compare()
  const input = wrapper.find('th[data-partner="DT2"] input').element
  let finish
  previewAnswer = body => new Promise(resolve => { finish = () => resolve(preview(body.keep)) })
  wrapper.find('th[data-partner="DT2"] input').trigger('change')
  await flush()
  expect(wrapper.find('th[data-partner="DT2"] input').element).toBe(input)
  expect(wrapper.find('.merge-refresh').exists()).toBe(true)
  expect(wrapper.find('.merge-submit').attributes('disabled')).toBe('disabled')
  finish()
  await flush()
  expect(wrapper.find('th[data-partner="DT2"] input').element).toBe(input)
  expect(wrapper.find('.merge-refresh').exists()).toBe(false)
  expect(wrapper.find('.merge-submit').attributes('disabled')).toBeUndefined()
})

test.each([['hết giờ', new Error('timeout')], ['lỗi máy chủ', refused(502, '')]])('%s: khóa lựa chọn và gửi lại đúng id, đúng nội dung', async(_, failure) => {
  await open()
  await compare()
  mergeAnswers = [failure]
  wrapper.find('.merge-submit').trigger('click')
  await flush()
  expect(wrapper.find('.merge-problem').text()).toContain('không bị ghép hai lần')
  expect(wrapper.find('th[data-partner="DT2"] input').element.disabled).toBe(true)
  confirm.mockRejectedValueOnce('cancel')
  expect(await vm.mayLeave()).toBe(false)
  wrapper.find('.merge-resend').trigger('click')
  await flush()
  expect(merges()).toHaveLength(2)
  expect(merges()[1]).toEqual(merges()[0])
  expect(wrapper.find('.merge-done').exists()).toBe(true)
})

test('version_conflict tải lại bảng so sánh và không tự ghép', async() => {
  await open()
  await compare()
  mergeAnswers = [refused(409, 'version_conflict')]
  wrapper.find('.merge-submit').trigger('click')
  await flush()
  expect(posts('/preview')).toHaveLength(2)
  expect(merges()).toHaveLength(1)
  expect(wrapper.find('.merge-problem').text()).toContain('đã tải lại')
  wrapper.find('.merge-submit').trigger('click')
  await flush()
  expect(merges()[1].id).not.toBe(merges()[0].id)
})

test('đối tác đã ghép ở nơi khác thì quay về danh sách', async() => {
  await open()
  previewAnswer = async() => { throw refused(409, 'partner_merged') }
  await compare()
  expect(wrapper.find('.merge-submit').exists()).toBe(false)
  wrapper.find('.merge-leave').trigger('click')
  await flush()
  expect(wrapper.find('.merge-compare').exists()).toBe(false)
  expect(request.get).toHaveBeenCalledTimes(2)
})

test('người không có quyền xem và so sánh được nhưng không có nút ghép, hoàn tác', async() => {
  lists.suggested.may_merge = false
  previewAnswer = async body => ({ ...preview(body.keep), may_merge: false })
  await open()
  expect(wrapper.find('.merge-open').text()).toBe('So sánh')
  await compare()
  expect(wrapper.find('.merge-table').exists()).toBe(true)
  expect(wrapper.find('.merge-submit').exists()).toBe(false)
  expect(wrapper.find('.merge-readonly').exists()).toBe(true)
})

test('tự chọn từ 2 đến 10 đối tác rồi so sánh', async() => {
  await open()
  wrapper.find('.merge-pick-open').trigger('click')
  await flush()
  wrapper.find('.merge-picker input').setValue('0101')
  wrapper.find('.merge-picker form').trigger('submit')
  await flush()
  const pick = wrapper.findAll('.merge-picker li button')
  pick.at(2).trigger('click')
  await flush()
  expect(wrapper.find('.merge-compare-picked').element.disabled).toBe(true)
  pick.at(0).trigger('click')
  await flush()
  wrapper.find('.merge-compare-picked').trigger('click')
  await flush()
  expect(posts('/preview')[0][1]).toEqual({ keep: 'DT3', merge: ['DT1'] })
  vm.picked = Array.from({ length: 10 }, (_, i) => ({ id: 'P' + i, name: 'P' }))
  await flush()
  expect(wrapper.findAll('.merge-picker li button').at(1).element.disabled).toBe(true)
})

const done = extra => ({ id: 'm1', at: '2026-12-16T10:00:00+07:00', actor: 'migration', kept: A, merged: [B], values: {},
  result: { ...A, is_supplier: true }, can_undo: true, undone_at: null, undone_by: null, undo_reason: null, ...extra })

test('lịch sử ghi đã giữ, đã bỏ gì; hoàn tác phải có lý do', async() => {
  lists.done = { total: 2, may_merge: true, rows: [done(), done({ id: 'm0', can_undo: false })] }
  await open({ tab: 'done' })
  const entries = wrapper.findAll('.merge-entry').wrappers
  expect(entries[0].text()).toContain('Hệ thống tự ghép khi chuyển dữ liệu')
  expect(entries[0].text()).toMatch(/Địa chỉ: giữ\s*1 Lê Lợi, bỏ\s*25 Trần Phú \(mã DT2\)/)
  expect(entries[1].find('.merge-undo').exists()).toBe(false)
  entries[0].find('.merge-undo').trigger('click')
  await flush()
  wrapper.find('.merge-undo-form').trigger('submit')
  await flush()
  expect(posts('/undo')).toHaveLength(0)
  wrapper.find('.merge-undo-form textarea').setValue('  Ghép nhầm  ')
  wrapper.find('.merge-undo-form').trigger('submit')
  await flush()
  expect(posts('/undo')[0].slice(0, 2)).toEqual(['/portal/partner-merges/m1/undo', { reason: 'Ghép nhầm' }])
  expect(wrapper.find('.merge-done').text()).toContain('Đã hoàn tác')
})

test('merge_not_latest giải thích và tải lại lịch sử', async() => {
  lists.done = { total: 1, may_merge: true, rows: [done()] }
  await open({ tab: 'done' })
  request.post.mockRejectedValueOnce(refused(409, 'merge_not_latest'))
  wrapper.find('.merge-undo').trigger('click')
  await flush()
  wrapper.find('.merge-undo-form textarea').setValue('Ghép nhầm')
  wrapper.find('.merge-undo-form').trigger('submit')
  await flush()
  expect(wrapper.find('.merge-history .merge-problem').text()).toContain('lần ghép mới hơn')
  expect(request.get).toHaveBeenCalledTimes(2)
})
