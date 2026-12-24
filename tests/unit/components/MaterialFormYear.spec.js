// A material card keeps the opening of one year. The form must not pick that year for the user.
import { createLocalVue, mount } from '@vue/test-utils'
import ElementUI from 'element-ui'
import MaterialForm from '@/views/danhmucchung/dm-vattu-hanghoa/components/MaterialForm'
import request from '@/utils/request'

jest.mock('@/utils/request', () => ({ get: jest.fn(), post: jest.fn() }))
jest.mock('@/utils/work-unit', () => ({ selectedUnit: () => '0100000000' }))

const localVue = createLocalVue()
localVue.use(ElementUI)

const BLANK = 'Thẻ này chưa ghi năm của tồn đầu. Chọn năm trước khi lưu.'
const card = extra => ({
  id: 7, mst: '0100000000', sohieutk: '152', ma_kho: 'KHO1', ma_nhom: 'N1', ma_vattu: 'VT01', ten_vattu: 'Vật tư A',
  luong_dau_ky: 5, gia_tri_dau_ky: 500000, nam: null, trang_thai: 1, ...extra
})
const flush = () => new Promise(resolve => setTimeout(resolve, 0))

async function open(materialData) {
  const wrapper = mount(MaterialForm, {
    localVue,
    sync: false,
    stubs: ['account-select', 'el-select', 'el-option'],
    propsData: { visible: false, isEdit: Boolean(materialData), materialData }
  })
  wrapper.vm.$message = { error: jest.fn() }
  wrapper.setProps({ visible: true })
  for (let i = 0; i < 4; i++) await flush()
  return wrapper
}
const yearItem = wrapper => wrapper.findAll('.el-form-item').filter(item => item.find('label').exists() && item.find('label').text() === 'Năm').at(0)
const yearInput = wrapper => yearItem(wrapper).find('input')
const notice = wrapper => wrapper.find('.year-notice').exists() ? wrapper.find('.year-notice').text() : ''

async function type(wrapper, value) {
  yearInput(wrapper).setValue(value)
  yearInput(wrapper).trigger('change')
  await flush()
}
async function save(wrapper) {
  await wrapper.vm.handleSubmit()
  await new Promise(resolve => setTimeout(resolve, 150))
}
const saved = () => request.post.mock.calls.filter(([url]) => url.endsWith('/dm/upsert')).map(([, body]) => body)

describe('MaterialForm: năm của tồn đầu', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    request.post.mockResolvedValue({ data: { items: [] }})
  })

  test('thẻ trống năm: để trống, có dòng nhắc, có đầu kỳ thì chọn năm mới lưu được', async() => {
    const wrapper = await open(card())
    expect(yearInput(wrapper).element.value).toBe('')
    expect(notice(wrapper)).toBe(BLANK)

    await save(wrapper)
    expect(saved()).toEqual([])
    expect(yearItem(wrapper).text()).toContain('Chọn năm của tồn đầu trước khi lưu.')
    expect(wrapper.vm.$message.error).not.toHaveBeenCalled()

    await type(wrapper, '2025')
    expect(notice(wrapper)).toBe('')
    await save(wrapper)
    expect(saved()).toEqual([expect.objectContaining({ id: 7, nam: 2025, luong_dau_ky: 5 })])
    wrapper.destroy()
  })

  test.each([
    ['chỉ có lượng', { gia_tri_dau_ky: 0 }],
    ['chỉ có giá trị', { luong_dau_ky: 0 }]
  ])('thẻ trống năm %s đầu kỳ cũng không lưu được', async(name, opening) => {
    const wrapper = await open(card(opening))
    await save(wrapper)
    expect(saved()).toEqual([])
    wrapper.destroy()
  })

  test('thẻ trống năm không có đầu kỳ vẫn lưu được, không tự gắn năm', async() => {
    const wrapper = await open(card({ luong_dau_ky: 0, gia_tri_dau_ky: 0 }))
    await save(wrapper)
    expect(saved()).toHaveLength(1)
    expect(saved()[0].nam).toBeUndefined()
    wrapper.destroy()
  })

  test('đổi năm của thẻ đã ghi năm: nhắc ngay trên form, về năm cũ thì hết', async() => {
    const wrapper = await open(card({ nam: 2024 }))
    expect(notice(wrapper)).toBe('')
    await type(wrapper, '2025')
    expect(notice(wrapper)).toBe('Thẻ chỉ giữ tồn đầu một năm. Lưu sẽ thay số của năm 2024.')
    await type(wrapper, '2024')
    expect(notice(wrapper)).toBe('')
    await type(wrapper, '2025')
    await save(wrapper)
    expect(saved()).toEqual([expect.objectContaining({ nam: 2025 })])
    wrapper.destroy()
  })

  test('thêm thẻ mới giữ như cũ: năm hiện tại, không có dòng nhắc', async() => {
    const wrapper = await open(null)
    expect(yearInput(wrapper).element.value).toBe(String(new Date().getFullYear()))
    expect(notice(wrapper)).toBe('')
    wrapper.destroy()
  })
})
