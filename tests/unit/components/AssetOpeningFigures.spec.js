// FEAT-BA-1712 / DOT-B: the four opening figures of an asset card follow data.openingFigures of
// /dm/search (trustbook-api PR 33), and the three columns of the asset screen say they are opening figures.
jest.mock('@/utils/request', () => ({ get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() }))
jest.mock('@/utils/work-unit', () => ({ selectedUnit: () => '9900000001', selectedYear: () => '2025' }))

import { createLocalVue, mount, shallowMount, RouterLinkStub } from '@vue/test-utils'
import ElementUI from 'element-ui'
import request from '@/utils/request'
import AssetForm from '@/views/danhmucchung/dm-taisan/components/AssetForm.vue'
import AssetList from '@/views/danhmucchung/dm-taisan/index.vue'
import WarehouseGroups from '@/views/danhmucchung/dm-khohang/NhomHangList.vue'
import MaterialList from '@/views/danhmucchung/dm-vattu-hanghoa/index.vue'
import { columnLabel } from '@/views/portal/catalog'

const localVue = createLocalVue()
localVue.use(ElementUI)
const flush = () => new Promise(resolve => setTimeout(resolve))

const FIGURES = ['soluong_dauky', 'nguyengia', 'haomon_luyke', 'giatri_conlai']
const locked = { editable: false, firstYear: 2025, startDate: '2025-01-01' }
const open = { editable: true, firstYear: 2025, startDate: '2025-01-01' }
const card = extra => ({ mst: '9900000001', sohieutk: '2112', ma_kho: 'K1', ma_nhom: 'MM', ma_taisan: 'TS01', ten_taisan: 'Máy in', trang_thai: 1,
  ngaylap_the: '2024-06-01', soluong_dauky: 1, nguyengia: 1000, haomon_luyke: 200, giatri_conlai: 800, ...extra })
const retired = 'Mã này thuộc tài sản đã ngừng dùng. Chọn mã khác hoặc mở lại tài sản cũ.'
const refusal = data => ({ response: { status: 409, data }})

let toast
beforeEach(() => {
  jest.clearAllMocks()
  request.post.mockReset()
  request.post.mockResolvedValue({ data: { items: [], total: 0 }})
  toast = { error: jest.fn(), success: jest.fn() }
})

const options = () => ({ localVue, sync: false, mocks: { $message: toast }, stubs: { 'account-select': true, 'router-link': RouterLinkStub }})
const cells = wrapper => wrapper.findAll('.el-table__body td .cell').wrappers.map(cell => cell.text())

test.each([
  ['vật tư', MaterialList, { ma_vattu: '0001234', nam: 2026, luong_dau_ky: 12345 }],
  ['tài sản', AssetList, card({ ma_taisan: '0001234', nam_sanxuat: '2026', soluong_dauky: 12345 })]
])('danh mục %s hiển thị nguyên năm và mã, vẫn phân nhóm số lượng', async(_, component, row) => {
  request.post.mockResolvedValue({ data: { items: [row], total: 1 }})
  const wrapper = mount(component, options())
  await flush()
  expect(cells(wrapper)).toEqual(expect.arrayContaining(['2026', '0001234', '12.345']))
  expect(cells(wrapper)).not.toContain('2.026')
  wrapper.destroy()
})

test('ngăn tài sản trong danh mục kho hiển thị nguyên năm sản xuất', async() => {
  request.post.mockImplementation((url, body) => Promise.resolve({ data: body.table_code === 'tbldmtaisan'
    ? { items: [card({ nam_sanxuat: 2026 })], total: 1 }
    : { items: [], total: 0 }}))
  const wrapper = mount(WarehouseGroups, { ...options(), propsData: { warehouse: {}}})
  wrapper.vm.openTaiSanDrawer({ mst: '9900000001', sohieutk: '2112', ma_kho: 'K1', ma_nhom: 'MM' })
  await flush()
  expect(cells(wrapper)).toContain('2026')
  expect(cells(wrapper)).not.toContain('2.026')
  wrapper.destroy()
})

const box = (wrapper, prop) => wrapper.find('label[for="' + prop + '"]').element.parentElement.querySelector('input')
const boxes = wrapper => FIGURES.map(prop => [prop, box(wrapper, prop).disabled, box(wrapper, prop).value])
const disabled = wrapper => FIGURES.filter(prop => box(wrapper, prop).disabled)
// A grey "0" in a locked box would read as a figure.
const placeholders = wrapper => FIGURES.map(prop => box(wrapper, prop).getAttribute('placeholder') || '')
const note = wrapper => wrapper.find('[data-testid="first-year-note"]')
const warning = wrapper => wrapper.find('[data-testid="opening-date-warning"]')
async function type(wrapper, prop, value) {
  const input = box(wrapper, prop)
  input.value = value
  input.dispatchEvent(new Event('input'))
  input.dispatchEvent(new Event('change'))
  await flush()
}

describe('thẻ tài sản theo openingFigures (danh mục tài sản)', () => {
  async function form(openingFigures, stored) {
    const wrapper = mount(AssetForm, { ...options(), propsData: { visible: false, isEdit: !!stored, assetData: stored || {}, openingFigures }})
    wrapper.setProps({ visible: true })
    await flush()
    return wrapper
  }
  async function save(wrapper) {
    await wrapper.vm.handleSubmit()
    await flush()
    return request.post.mock.calls[request.post.mock.calls.length - 1][1]
  }
  const fill = wrapper => Object.assign(wrapper.vm.formData, { sohieutk: '2112', ma_taisan: 'TS02', ten_taisan: 'Máy lạnh', ma_kho: 'K1', ma_nhom: 'MM' })

  test('thẻ mới khi không được nhập: bốn ô khóa, để trống, có lối sang Tăng tài sản', async() => {
    const wrapper = await form(locked)
    expect(boxes(wrapper)).toEqual(FIGURES.map(prop => [prop, true, '']))
    expect(placeholders(wrapper)).toEqual(['', '', '', ''])
    expect(note(wrapper).text()).toContain('Tài sản mua mới thì ghi bằng chứng từ Tăng tài sản.')
    expect(wrapper.find(RouterLinkStub).props('to')).toBe('/nhap/tangtaisan')
    fill(wrapper)
    const sent = JSON.parse(JSON.stringify(await save(wrapper)))
    for (const prop of FIGURES) expect([prop, sent[prop] || 0]).toEqual([prop, 0])
  })

  test('bấm lối sang Tăng tài sản thì đóng biểu mẫu', async() => {
    const wrapper = await form(locked)
    wrapper.find(RouterLinkStub).trigger('click')
    await flush()
    expect(wrapper.emitted('close')).toBeTruthy()
  })

  test('câu trả lời đến sau khi đã mở biểu mẫu thẻ mới vẫn để trống bốn ô', async() => {
    const wrapper = await form(null)
    wrapper.setProps({ openingFigures: locked })
    await flush()
    expect(boxes(wrapper)).toEqual(FIGURES.map(prop => [prop, true, '']))
  })

  test('thẻ cũ có số: khóa cả bốn ô và gửi nguyên số đang lưu', async() => {
    const wrapper = await form(locked, card({ haomon_luyke: null }))
    expect(disabled(wrapper)).toEqual(FIGURES)
    expect(note(wrapper).text()).toBe('Số đầu kỳ chỉ sửa được ở năm đầu ghi sổ 2025, khi năm đó chưa khóa.')
    expect(await save(wrapper)).toMatchObject({ soluong_dauky: 1, nguyengia: 1000, haomon_luyke: null, giatri_conlai: 800, is_new: false })
  })

  test.each([null, 0])('thẻ cũ số lượng %s: ô số lượng để mở, gõ xong vẫn mở', async stored => {
    const wrapper = await form(locked, card({ soluong_dauky: stored }))
    expect(disabled(wrapper)).toEqual(['nguyengia', 'haomon_luyke', 'giatri_conlai'])
    await type(wrapper, 'soluong_dauky', '2')
    expect(box(wrapper, 'soluong_dauky').disabled).toBe(false)
    expect((await save(wrapper)).soluong_dauky).toBe(2)
  })

  test('đơn vị chưa có năm làm việc: câu nhắc không nêu năm', async() => {
    const wrapper = await form({ editable: false, firstYear: null, startDate: null }, card())
    expect(note(wrapper).text()).toBe('Đơn vị chưa có năm làm việc nên chưa sửa được số đầu kỳ.')
  })

  test.each([['được nhập', open], ['máy chủ chưa gửi trạng thái', null]])('%s: cả bốn ô mở, không có câu khóa', async(_, figures) => {
    for (const stored of [undefined, card()]) {
      const wrapper = await form(figures, stored)
      expect(disabled(wrapper)).toEqual([])
      expect(note(wrapper).exists()).toBe(false)
    }
  })

  test('ngày lập thẻ sau ngày bắt đầu ghi sổ và có số: cảnh báo nhưng vẫn lưu được', async() => {
    const wrapper = await form(open, card({ ngaylap_the: '2025-03-01' }))
    expect(warning(wrapper).text()).toContain('Ngày lập thẻ sau ngày bắt đầu ghi sổ 01/01/2025.')
    await save(wrapper)
    expect(request.post).toHaveBeenCalledTimes(1)
  })

  test('chọn ngày trên lịch và gõ số ở thẻ mới cũng cảnh báo', async() => {
    const wrapper = await form(open)
    wrapper.vm.formData.ngaylap_the = new Date(2025, 0, 2)
    await flush()
    expect(warning(wrapper).exists()).toBe(false)
    await type(wrapper, 'nguyengia', '500')
    expect(warning(wrapper).exists()).toBe(true)
  })

  test.each([
    ['đúng ngày bắt đầu (chọn trên lịch)', open, { ngaylap_the: new Date(2025, 0, 1) }],
    ['trước ngày bắt đầu', open, { ngaylap_the: '2024-12-31' }],
    ['chưa có ngày lập thẻ', open, { ngaylap_the: '' }],
    ['mọi số bằng 0 hoặc trống', open, { ngaylap_the: '2025-03-01', soluong_dauky: 0, nguyengia: null, haomon_luyke: 0, giatri_conlai: null }],
    ['không có ngày bắt đầu', { ...open, startDate: null }, { ngaylap_the: '2025-03-01' }],
    ['đang khóa', locked, { ngaylap_the: '2025-03-01' }]
  ])('không cảnh báo khi %s', async(_, figures, extra) => {
    expect(warning(await form(figures, card(extra))).exists()).toBe(false)
  })

  test('mã đã ngừng dùng: câu của máy chủ hiện cạnh ô mã, lưu lại thì xóa', async() => {
    const wrapper = await form(open)
    fill(wrapper)
    const beside = () => wrapper.find('label[for="ma_taisan"]').element.parentElement.textContent
    request.post.mockRejectedValueOnce(refusal({ code: 'asset_retired', message: retired, errorMessage: retired }))
    await save(wrapper)
    expect(beside()).toContain(retired)
    expect(toast.error).toHaveBeenCalledWith(retired)
    request.post.mockRejectedValueOnce(refusal({ code: 'opening_locked', message: 'Số dư đầu kỳ đã chốt.' }))
    await save(wrapper)
    await new Promise(resolve => setTimeout(resolve, 400))
    expect(beside()).not.toContain(retired)
    expect(toast.error).toHaveBeenLastCalledWith('Số dư đầu kỳ đã chốt.')
  })

  test('danh mục lấy openingFigures từ /dm/search và đưa vào biểu mẫu', async() => {
    request.post.mockResolvedValue({ data: { items: [], total: 0, openingFigures: locked }})
    const wrapper = shallowMount(AssetList, { sync: false, directives: { loading: () => {} }})
    await flush()
    expect(wrapper.find(AssetForm).props('openingFigures')).toEqual(locked)
    expect(request.post.mock.calls.map(call => call[0].replace(/^.*?(?=\/dm)/, ''))).toEqual(['/dm/search'])
  })
})

describe('ngăn tài sản trong danh mục kho', () => {
  async function drawer(openingFigures, stored) {
    request.post.mockImplementation((url, body) => Promise.resolve(body && body.table_code === 'tbldmtaisan'
      ? { data: { items: [], total: 0, openingFigures }}
      : { data: { items: [], total: 0 }}))
    const wrapper = mount(WarehouseGroups, { ...options(), propsData: { warehouse: {}}})
    wrapper.vm.openTaiSanDrawer({ mst: '9900000001', sohieutk: '2112', ma_kho: 'K1', ma_nhom: 'MM' })
    await flush()
    wrapper.vm.openTaiSanForm(!!stored, stored)
    await flush()
    return wrapper
  }

  test('thẻ mới bị khóa như ở danh mục tài sản', async() => {
    const wrapper = await drawer(locked)
    expect(boxes(wrapper)).toEqual(FIGURES.map(prop => [prop, true, '']))
    expect(placeholders(wrapper)).toEqual(['', '', '', ''])
    expect(note(wrapper).text()).toContain('Tăng tài sản')
    wrapper.find(RouterLinkStub).trigger('click')
    await flush()
    expect(wrapper.vm.taiSanDrawer.visible).toBe(false)
  })

  test('thẻ cũ số lượng trống: chỉ ô số lượng mở', async() => {
    const wrapper = await drawer(locked, card({ soluong_dauky: null }))
    expect(disabled(wrapper)).toEqual(['nguyengia', 'haomon_luyke', 'giatri_conlai'])
  })

  test('được nhập: mở cả bốn ô và cảnh báo theo ngày lập thẻ', async() => {
    const wrapper = await drawer(open, card({ ngaylap_the: '2025-03-01' }))
    expect(disabled(wrapper)).toEqual([])
    expect(warning(wrapper).exists()).toBe(true)
  })

  test('mã đã ngừng dùng hiện cạnh ô mã', async() => {
    const wrapper = await drawer(open)
    Object.assign(wrapper.vm.taiSanDrawer.formData, { ma_taisan: 'TS02', ten_taisan: 'Máy lạnh', dvt: 'Cái' })
    request.post.mockRejectedValueOnce(refusal({ code: 'asset_retired', message: retired }))
    await wrapper.vm.submitTaiSanForm()
    await flush()
    expect(wrapper.find('label[for="ma_taisan"]').element.parentElement.textContent).toContain(retired)
    expect(toast.error).toHaveBeenCalledWith(retired)
  })
})

describe('tên cột màn Tài sản & chi phí trả trước', () => {
  test('ba cột là số đầu kỳ, kể cả khi xuất tệp (dùng chung columnLabel)', () => {
    expect(['cost', 'accumulated', 'residual'].map(field => columnLabel('assets', field)))
      .toEqual(['Nguyên giá đầu kỳ (VND)', 'Hao mòn đầu kỳ (VND)', 'Giá trị còn lại đầu kỳ (VND)'])
  })

  test('màn Khấu hao & phân bổ giữ tên cũ', () => {
    expect(['cost', 'accumulated', 'residual'].map(field => columnLabel('allocations', field)))
      .toEqual(['Nguyên giá (VND)', 'Lũy kế (VND)', 'Giá trị còn lại (VND)'])
  })
})
