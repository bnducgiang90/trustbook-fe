// Plan descriptions in the database (PO 2026-12-07): the public pages render the published copy,
// fall back to version 1 in content.js, and the operations preview renders a draft.
import fs from 'fs'
import path from 'path'
import { mount } from '@vue/test-utils'
import request from '@/utils/request'
import CompareTable from '@/views/commerce/site/CompareTable.vue'
import { plans as basePlans } from '@/views/commerce/site/content'
import { applyPlanCopy, contentOf, linkText, loadPlanCopy, mergePlans, planCopy, resetPlanCopy } from '@/views/commerce/site/planCopy'

jest.mock('@/utils/request', () => ({ get: jest.fn() }))

const offers = { Mini: { units: 1, seats: 2 }, Basic: { units: 1, seats: 5 }, Pro: { units: 5, seats: 20 }, Partner: { units: 10, seats: 10 }}
const version1 = () => contentOf(basePlans, planCopy.groups)

afterEach(() => resetPlanCopy())

test('ghép câu chữ từ database vào phần cấu trúc trong code', () => {
  const copy = version1()
  copy.plans[2].audience = 'Tập đoàn nhiều pháp nhân'
  copy.plans[2].features = ['Hợp nhất theo pháp nhân']
  const pro = mergePlans(copy.plans)[2]
  expect(pro).toMatchObject({ key: 'Pro', icon: 'structure', slug: 'doanh-nghiep-lon', consult: true, audience: 'Tập đoàn nhiều pháp nhân' })
  expect(pro.features).toEqual(['Hợp nhất theo pháp nhân'])
  expect(pro.link).toBe('Xem giải pháp cho tập đoàn nhiều pháp nhân')
  expect(linkText('Hộ kinh doanh')).toBe('Xem giải pháp cho hộ kinh doanh')
})

test('chưa tải được thì dùng phiên bản 1 trong code', async() => {
  request.get.mockRejectedValueOnce(new Error('offline'))
  await loadPlanCopy()
  expect(planCopy.version).toBeNull()
  expect(planCopy.plans.map(p => p.desc)).toEqual(basePlans.map(p => p.desc))
})

test('bảng so sánh đổi theo phiên bản đã xuất bản, hạn mức vẫn lấy từ bảng giá', async() => {
  const wrapper = mount(CompareTable, { propsData: { offers }})
  expect(wrapper.text()).toContain('Mở chứng từ gốc từ báo cáo')
  const copy = version1()
  copy.groups[2].rows[2].label = 'Từ báo cáo mở lại chứng từ gốc'
  applyPlanCopy({ version: 7, content: copy })
  await wrapper.vm.$nextTick()
  expect(planCopy.version).toBe(7)
  expect(wrapper.text()).toContain('Từ báo cáo mở lại chứng từ gốc')
  expect(wrapper.text()).not.toContain('Mở chứng từ gốc từ báo cáo')
  expect(wrapper.text()).toContain('5 đơn vị')
})

test('màn vận hành xem trước bản nháp mà không đổi trang công khai', () => {
  const draft = version1()
  draft.groups[0].name = 'Quy mô và đối tượng'
  const preview = mount(CompareTable, { propsData: { offers, content: draft }})
  expect(preview.text()).toContain('Quy mô và đối tượng')
  expect(mount(CompareTable, { propsData: { offers }}).text()).not.toContain('Quy mô và đối tượng')
})

// The server checks proposals against its own copy of the banned phrase list; both lists must stay the same.
const serverList = path.resolve(__dirname, '../../../../klktaccouting-v2/src/main/resources/commerce/site-copy-banned.txt')
const sameList = fs.existsSync(serverList) ? test : test.skip
sameList('danh sách cụm từ cấm ở máy chủ giống danh sách ở giao diện', () => {
  const read = file => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n').trim()
  expect(read(serverList)).toBe(read(path.resolve(__dirname, '../site-copy-banned.txt')))
})
