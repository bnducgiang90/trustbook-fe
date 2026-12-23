// FEAT-FISCAL-YEAR-01: the responses below follow PLAN sections 3 to 5; the server side is mocked.
jest.mock('@/utils/request', () => ({ get: jest.fn(), post: jest.fn() }))
jest.mock('@/utils/work-unit', () => ({
  setUnit: jest.fn(), selectedUnit: jest.fn(() => '9900000001'), selectedYear: jest.fn(() => '2025'), unassigned: () => false,
  defaultYear: jest.requireActual('@/utils/work-unit').defaultYear
}))
jest.mock('@/views/commerce/trial/sample-context', () => ({ getSampleContext: jest.fn(() => null), getSampleHeaderToken: () => '' }))
jest.mock('@/views/portal/voucher-session', () => ({ mayLeaveWork: jest.fn(async() => true), registerWorkGuard: jest.fn(), releaseWorkGuard: jest.fn() }))
jest.mock('@/api/user', () => ({ getFinancialYears: jest.fn(), login: jest.fn() }))
jest.mock('@/router', () => ({}))
jest.mock('@/utils/auth', () => ({ getToken: jest.fn(), getUser: jest.fn(), setToken: jest.fn(), setRefreshToken: jest.fn(), setUser: jest.fn() }))

import { mount, shallowMount } from '@vue/test-utils'
import request from '@/utils/request'
import { setUnit, selectedUnit, selectedYear, defaultYear } from '@/utils/work-unit'
import { getSampleContext } from '@/views/commerce/trial/sample-context'
import { mayLeaveWork } from '@/views/portal/voucher-session'
import { getFinancialYears, login } from '@/api/user'
import user from '@/store/modules/user'
import { lockedFirstYear, loadLockedFirstYear } from '@/utils/opening-year'
import Login from '@/views/login/index.vue'
import EnterBook from '@/views/portal/EnterBook.vue'
import UnitYears from '@/views/portal/UnitYears.vue'
import YearReminder from '@/views/portal/YearReminder.vue'
import OpeningBalances from '@/views/portal/OpeningBalances.vue'
import AccountForm from '@/views/danhmucchung/dm-taikhoan/components/AccountForm.vue'
import SubAccountForm from '@/views/danhmucchung/dm-taikhoan-chitiet/components/TaiKhoanChiTietForm.vue'
import AccountList from '@/views/danhmucchung/dm-taikhoan/index.vue'
import AssetForm from '@/views/danhmucchung/dm-taisan/components/AssetForm.vue'
import WarehouseGroups from '@/views/danhmucchung/dm-khohang/NhomHangList.vue'
import Service from '@/views/commerce/Service.vue'
import CashBook from '@/views/commerce/CashBook.vue'

const flush = () => new Promise(resolve => setTimeout(resolve))
const unit = extra => ({ mst: '9900000001', role: 'manager', mode: 'sme', uses_review: true, book_status: 'active',
  years: '2025,2024,2023', default_year: 2025, next_year: 2026, remind_year: 2026, ...extra })
const added = extra => ({ year: 2026, created: true, years: [2026, 2025, 2024, 2023], openedMonths: ['2026-01-01', '2026-02-01', '2026-03-01'], hasStock: true, ...extra })
const refusal = (status, code, message) => ({ response: { status, data: { code, message }}})

beforeEach(() => {
  jest.clearAllMocks()
  request.get.mockReset()
  request.post.mockReset()
  getSampleContext.mockReturnValue(null)
  selectedUnit.mockReturnValue('9900000001')
  selectedYear.mockReturnValue('2025')
})

describe('năm mặc định (FY12, FY13, FY42)', () => {
  test('lấy năm máy chủ chọn, không có năm thì không gửi, máy chủ cũ thì lấy năm đầu danh sách', () => {
    expect(defaultYear({ years: '2027,2026', default_year: 2026 })).toBe(2026)
    expect(defaultYear({ years: '', default_year: null })).toBeUndefined()
    expect(defaultYear({ years: '2027,2026' })).toBe(2027)
    expect(defaultYear({ years: null })).toBeUndefined()
  })

  test('mở sổ từ liên kết vào năm mặc định, đơn vị chưa có năm thì không chọn năm', async() => {
    const open = async row => {
      request.get.mockResolvedValueOnce([row])
      mount(EnterBook, { mocks: { $route: { params: { mst: row.mst }}, $router: { replace: jest.fn() }}, stubs: ['router-link'] })
      await flush()
    }
    await open(unit({ mode: 'household', years: '2027,2026', default_year: 2026 }))
    expect(setUnit).toHaveBeenLastCalledWith('9900000001', 2026)
    await open(unit({ mode: 'household', years: null, default_year: null }))
    expect(setUnit).toHaveBeenLastCalledWith('9900000001', undefined)
  })

  test.each([
    ['trùng năm mở sổ thì giữ ngày mở', 2025, 2025, { day: '2025-06-15' }],
    ['khác năm mở sổ thì bỏ ngày', 2026, 2026, {}],
    ['chưa có năm thì không gửi năm, bỏ ngày', null, undefined, {}]
  ])('hộ vào sổ từ Gói dịch vụ: %s', async(name, serverYear, year, query) => {
    const push = jest.fn()
    request.get.mockResolvedValueOnce([unit({ mode: 'household', default_year: serverYear })])
    await Service.methods.openBook.call({ $router: { push }}, { mst: '9900000001', mode: 'household', opened: '2025-06-15' })
    expect(setUnit).toHaveBeenLastCalledWith('9900000001', year)
    expect(push).toHaveBeenCalledWith({ path: '/portal/thu-chi/9900000001', query })
  })

  test('sổ thu chi không có ngày trên đường dẫn thì chọn ngày theo năm đang hiện trên thanh trên', () => {
    const open = (query = {}, financialYear) => CashBook.data.call({ $route: { query, params: { mst: '9900000001' }},
      $store: { state: { user: { user: { user: { financialYear }}}}}})
    const today = new Date().toLocaleDateString('sv-SE')
    expect(open()).toMatchObject({ day: '2025-12-31', dueDay: '2025-12-31', month: '2025-12' })
    selectedYear.mockReturnValue('2999')
    expect(open({}, 2025).day).toBe('2999-01-01')
    selectedYear.mockReturnValue(today.slice(0, 4))
    expect(open().day).toBe(today)
    // Nothing chosen in this tab: the top bar shows the year of the sign-in.
    selectedYear.mockReturnValue(null)
    expect(open({}, 2025).day).toBe('2025-12-31')
    expect(open().day).toBe(today)
    selectedYear.mockReturnValue('2025')
    expect(open({ day: '2025-03-02' }).day).toBe('2025-03-02')
    selectedUnit.mockReturnValue('9900000002')
    expect(open({}, 2025).day).toBe(today)
  })

  test('form đăng nhập chọn data.default_year thay vì năm lớn nhất', async() => {
    const form = Object.assign(Login.data(), Login.methods)
    getFinancialYears.mockResolvedValueOnce({ data: { items: [{ namtc: 2027 }, { namtc: 2026 }, { namtc: 2025 }], default_year: 2026 }})
    await form.fetchFinancialYears('9900000001')
    expect(form.loginForm.financialYear).toBe(2026)
  })

  test('đăng nhập vào đơn vị chưa có năm không lưu năm hiện tại máy chủ trả về', async() => {
    login.mockResolvedValue({ user: { taxCode: '9900000009', unit: '9900000001', financialYear: 2026 }})
    await user.actions.login({ commit: jest.fn() }, { username: 'ql', password: 'fixture', mst: '9900000001', financialYear: null })
    expect(setUnit.mock.calls[setUnit.mock.calls.length - 1][1]).toBeFalsy()
  })
})

describe('khối Năm làm việc (FY01, FY05, FY09, FY21, FY24, FY28, FY30)', () => {
  async function render(props, log = []) {
    request.get.mockResolvedValue(log)
    const wrapper = mount(UnitYears, { propsData: { unit: props }, mocks: { $route: { query: {}}}, stubs: { 'router-link': { props: ['to'], template: '<a :data-to="JSON.stringify(to)"><slot /></a>' }}})
    await flush()
    return wrapper
  }
  const button = wrapper => wrapper.find('[data-testid="unit-years-add"]')

  test('máy chủ chưa trả next_year thì chỉ liệt kê năm, không nút và không gọi nhật ký', async() => {
    const wrapper = await render({ mst: '9900000001', role: 'manager', years: '2025,2024' })
    expect(wrapper.findAll('.uy-years li').wrappers.map(x => x.text())).toEqual(['2025', '2024'])
    expect(button(wrapper).exists()).toBe(false)
    expect(wrapper.text()).not.toContain('đã có đến năm')
    expect(request.get).not.toHaveBeenCalled()
  })

  test('thêm năm: gửi đúng số trên nút, báo tháng đã mở, liên kết kỳ ghi sổ và ba bước tồn kho', async() => {
    const wrapper = await render(unit())
    request.post.mockResolvedValueOnce(added())
    expect(button(wrapper).text()).toBe('Thêm năm 2026')
    await button(wrapper).trigger('click')
    expect(button(wrapper).text()).toBe('Đang thêm...')
    expect(button(wrapper).attributes('disabled')).toBeTruthy()
    await flush()
    expect(request.post).toHaveBeenCalledWith('/portal/access/years', { year: 2026 }, { localErrors: true })
    expect(wrapper.emitted().changed).toHaveLength(1)
    const result = wrapper.find('[data-testid="unit-years-result"]')
    expect(result.text()).toContain('Đã thêm năm 2026.')
    expect(result.text()).toContain('Đã mở ghi sổ tháng 1, 2, 3.')
    expect(result.find('a[data-to]').attributes('data-to')).toBe('{"path":"/portal/people","query":{"year":"2026"}}')
    expect(wrapper.find('[data-testid="unit-years-stock"]').findAll('li')).toHaveLength(3)
    // Nothing is switched until the person asks for it.
    expect(setUnit).not.toHaveBeenCalled()
  })

  test('thêm xong, focus nằm ở thông báo kết quả', async() => {
    request.get.mockResolvedValue([])
    const wrapper = mount(UnitYears, { propsData: { unit: unit() }, attachToDocument: true, mocks: { $route: { query: {}}}, stubs: ['router-link'] })
    await flush()
    request.post.mockResolvedValueOnce(added())
    button(wrapper).element.focus()
    await button(wrapper).trigger('click')
    await flush()
    wrapper.setProps({ unit: unit({ next_year: null }) })
    await flush()
    expect(document.activeElement).toBe(wrapper.find('[data-testid="unit-years-result"]').element)
    wrapper.destroy()
  })

  test('chuyển sang năm mới chỉ khi người dùng chịu bỏ việc đang dở (FY27)', async() => {
    const wrapper = await render(unit())
    request.post.mockResolvedValueOnce(added({ hasStock: false, openedMonths: [] }))
    await button(wrapper).trigger('click')
    await flush()
    mayLeaveWork.mockResolvedValueOnce(false)
    await wrapper.find('[data-testid="unit-years-switch"]').trigger('click')
    await flush()
    expect(setUnit).not.toHaveBeenCalled()
    await wrapper.find('[data-testid="unit-years-switch"]').trigger('click')
    await flush()
    expect(setUnit).toHaveBeenCalledWith('9900000001', 2026)
    expect(wrapper.find('[data-testid="unit-years-stock"]').exists()).toBe(false)
  })

  test('năm đã có người thêm trước, và cú bấm thứ hai của nháy đúp không thêm năm kế', async() => {
    const wrapper = await render(unit())
    await wrapper.vm.add({ detail: 2 })
    expect(request.post).not.toHaveBeenCalled()
    request.post.mockResolvedValueOnce(added({ created: false, openedMonths: [] }))
    await wrapper.vm.add({ detail: 1 })
    await flush()
    expect(wrapper.text()).toContain('Năm 2026 đã có.')
  })

  test.each([
    [refusal(403, 'not_manager', 'x'), 'Chỉ quản trị đơn vị thêm được năm làm việc.'],
    [refusal(409, 'year_not_next', 'x'), 'Danh sách năm vừa thay đổi. Tải lại rồi thử lại.'],
    [refusal(409, 'year_inactive', 'x'), 'Năm 2026 đang ngừng dùng. Liên hệ TrustBook để mở lại.'],
    [refusal(403, 'book_read_only', 'Đơn vị đang ở chế độ chỉ đọc.'), 'Đơn vị đang ở chế độ chỉ đọc.'],
    [refusal(500, undefined, 'stack'), 'Chưa thêm được năm. Thử lại sau ít phút.']
  ])('báo lỗi theo mã %#', async(failure, text) => {
    const wrapper = await render(unit())
    request.post.mockRejectedValueOnce(failure)
    await button(wrapper).trigger('click')
    await flush()
    expect(wrapper.find('[role="alert"]').text()).toContain(text)
    expect(wrapper.find('[data-testid="unit-years-result"]').exists()).toBe(false)
  })

  test('kế toán chỉ xem, sổ lưu trữ và không gian mẫu không có nút và không gọi nhật ký', async() => {
    let wrapper = await render(unit({ role: 'accountant' }))
    expect(button(wrapper).exists()).toBe(false)
    expect(wrapper.text()).toContain('Chỉ quản trị đơn vị thêm được năm làm việc.')
    request.get.mockClear()
    wrapper = await render(unit({ book_status: 'archived' }))
    expect(button(wrapper).exists()).toBe(false)
    getSampleContext.mockReturnValue({ token: 'mau' })
    wrapper = await render(unit())
    expect(button(wrapper).exists()).toBe(false)
    expect(request.get).not.toHaveBeenCalled()
  })

  test('đủ năm, chưa có năm nào, và năm trước năm đầu', async() => {
    let wrapper = await render(unit({ years: '2027,2026', next_year: null }))
    expect(wrapper.text()).toContain('Đơn vị đã có đến năm 2027. Năm 2028 thêm được từ 01/01/2027.')
    expect(wrapper.text()).toContain('Chưa thêm được năm trước 2026. Liên hệ TrustBook để được hỗ trợ.')
    expect(button(wrapper).exists()).toBe(false)
    wrapper = await render(unit({ years: null, default_year: null }))
    expect(wrapper.text()).toContain('Đơn vị chưa có năm làm việc. Thêm năm 2026 để bắt đầu.')
    expect(button(wrapper).exists()).toBe(true)
  })

  test('nhật ký ghi giờ Việt Nam, người thêm và năm', async() => {
    const wrapper = await render(unit(), [{ year: 2026, actor: 'Nguyễn Văn A', at: '2026-12-22T09:30:00Z', months: [] }])
    expect(request.get).toHaveBeenCalledWith('/portal/access/years', { localErrors: true, background: true })
    expect(wrapper.find('[data-testid="unit-years-log"]').text()).toBe('22/12/2026 16:30: Nguyễn Văn A thêm năm 2026')
  })
})

describe('lời nhắc thiếu năm (FY29)', () => {
  const render = props => shallowMount(YearReminder, { propsData: props })
  const words = wrapper => wrapper.text().replace(/\s+/g, ' ')

  test('chỉ nhắc khi máy chủ trả remind_year, nêu năm trên nút, câu theo vai trò', () => {
    expect(render({ unit: unit({ remind_year: null }) }).text()).toBe('')
    expect(render({ unit: unit({ remind_year: undefined, next_year: undefined }) }).text()).toBe('')
    expect(words(render({ unit: unit({ remind_year: 2026, next_year: 2024 }) }))).toContain('Đơn vị chưa có năm 2024. Thêm năm để nhập chứng từ năm 2024.')
    expect(words(render({ unit: unit({ role: 'accountant' }) }))).toContain('Đơn vị chưa có năm 2026. Nhờ quản trị đơn vị thêm năm.')
  })

  test('sổ thu chi đưa mã số thuế, lời nhắc tự tìm đơn vị', async() => {
    request.get.mockResolvedValueOnce([unit({ mode: 'household' })])
    const wrapper = render({ mst: '9900000001' })
    await flush()
    expect(words(wrapper)).toContain('Đơn vị chưa có năm 2026.')
  })
})

describe('số dư dùng chung ở năm sau năm đầu (FY16, FY33, FY38)', () => {
  const state = extra => ({ year: 2026, firstYear: 2023, locked: false, manager: true, issues: [], log: [],
    accounts: [{ account: '111', name: 'Tiền mặt', leaf: true, debit: 100, credit: 0 }], details: [],
    stock: [{ warehouse: 'K', code: 'VT01', name: 'Vật tư', account: '152', quantity: 1, amount: 10, confirmed: true }],
    assets: [{ code: 'TS1', name: 'Máy', account: '211', cost: 5, depreciation: 1 }], ...extra })
  async function render(data, query = {}) {
    request.get.mockResolvedValue(data)
    const wrapper = mount(OpeningBalances, { mocks: { $route: { query }}, stubs: { 'catalog-transfer': { props: ['canImport'], template: '<i :data-import="String(canImport)" />' }, 'el-dialog': true }})
    await flush()
    return wrapper
  }

  test('chỉ lấy năm đầu khi đang ở năm khác, thiếu firstYear thì không khóa', () => {
    expect(lockedFirstYear({ year: 2026, firstYear: 2023 })).toBe(2023)
    expect(lockedFirstYear({ year: 2023, firstYear: 2023 })).toBeNull()
    expect(lockedFirstYear({ year: 2026 })).toBeNull()
  })

  test('không tải được trạng thái thì để máy chủ quyết định', async() => {
    request.get.mockRejectedValueOnce(new Error('offline'))
    expect(await loadLockedFirstYear()).toBeNull()
  })

  test('ba tab chỉ xem và không nhập Excel, tồn kho vẫn nhập được', async() => {
    const wrapper = await render(state())
    expect(wrapper.text()).toContain('Năm bắt đầu ghi sổ 2023')
    expect(wrapper.find('[data-testid="opening-first-year"]').text()).toBe('Số dư tài khoản năm 2026 được tính từ số dư ban đầu năm 2023 và phát sinh các năm trước. Chỉ cần khai tồn kho cho năm 2026.')
    for (const tab of ['accounts', 'details', 'assets']) {
      wrapper.setData({ tab })
      await flush()
      expect(wrapper.findAll('.ob-table input')).toHaveLength(0)
      expect(wrapper.find('[data-import]').attributes('data-import')).toBe('false')
    }
    wrapper.setData({ tab: 'stock' })
    await flush()
    expect(wrapper.findAll('.ob-input')).toHaveLength(2)
    expect(wrapper.find('[data-import]').attributes('data-import')).toBe('true')
  })

  test('năm đầu và máy chủ cũ vẫn sửa được, liên kết khai tồn kho mở đúng tab', async() => {
    for (const data of [state({ year: 2023 }), state({ firstYear: undefined })]) {
      const wrapper = await render(data)
      expect(wrapper.findAll('.ob-input')).toHaveLength(2)
      expect(wrapper.find('[data-testid="opening-first-year"]').exists()).toBe(false)
    }
    const wrapper = await render(state(), { tab: 'stock' })
    expect(wrapper.find('[data-testid="opening-stock"]').exists()).toBe(true)
  })

  const passThrough = { template: '<div><slot /></div>' }
  const stubs = { 'el-dialog': passThrough, 'el-form': passThrough, 'el-row': passThrough, 'el-col': passThrough, 'el-form-item': passThrough,
    'el-input': true, 'el-date-picker': true, 'el-switch': true, 'el-button': true, 'account-select': true,
    'el-input-number': { props: ['disabled', 'value'], template: '<i class="number" :data-disabled="String(Boolean(disabled))" />' }}
  const disabled = wrapper => wrapper.findAll('.number[data-disabled="true"]').length

  test.each([['tài khoản', AccountForm], ['tài khoản chi tiết', SubAccountForm]])('form %s: hai ô số dư chỉ xem', (name, Form) => {
    const wrapper = mount(Form, { propsData: { visible: false, lockedToYear: 2023 }, stubs })
    expect(disabled(wrapper)).toBe(2)
    expect(wrapper.find('[data-testid="first-year-note"]').text()).toBe('Số dư tài khoản chỉ sửa được ở năm đầu ghi sổ 2023.')
    expect(disabled(mount(Form, { propsData: { visible: false }, stubs }))).toBe(0)
  })

  test('tài sản đã có khóa ba ô, tài sản mới vẫn nhập được', () => {
    const asset = isEdit => mount(AssetForm, { propsData: { visible: false, isEdit, lockedToYear: 2023 }, stubs })
    expect(disabled(asset(true))).toBe(3)
    expect(disabled(asset(false))).toBe(0)
    const note = 'Giá trị đầu kỳ của tài sản chỉ sửa được ở năm đầu ghi sổ 2023.'
    expect(asset(true).find('[data-testid="first-year-note"]').text()).toBe(note)
    expect(WarehouseGroups.computed.lockNote.call({ lockedToYear: 2023 })).toBe(note)
    const drawer = isEdit => WarehouseGroups.computed.openingReadOnly.call({ taiSanDrawer: { isEdit }, lockedToYear: 2023 })
    expect(drawer(true)).toBe(true)
    expect(drawer(false)).toBe(false)
  })

  describe('số dư bị khóa gửi nguyên số đang lưu', () => {
    const stored = { id: 7, mst: '9900000001', sohieutk: '131', ma_chitiet: 'A', du_no_dau_ky: 1500.55, du_co_dau_ky: null, trang_thai: 1 }
    // What the number inputs leave in the form after rounding and filling in.
    const typed = { mst: '9900000001', sohieutk: '131', ma_chitiet: 'A', ten_chitiet: 'Tên mới', du_no_dau_ky: 1501, du_co_dau_ky: 0, trang_thai: 1 }
    const sent = () => request.post.mock.calls[0][1]
    const form = (lockedToYear) => ({ isEdit: true, lockedToYear, accountData: stored, formData: { ...typed },
      $refs: { form: { validate: async() => true }}, $emit: jest.fn(), $message: { error: jest.fn() }, handleClose: jest.fn() })

    test.each([['tài khoản', AccountForm], ['tài khoản chi tiết', SubAccountForm]])('form %s', async(name, Form) => {
      await Form.methods.handleSubmit.call(form(2023))
      expect(sent()).toMatchObject({ du_no_dau_ky: 1500.55, du_co_dau_ky: null })
      request.post.mockClear()
      await Form.methods.handleSubmit.call(form(null))
      expect(sent()).toMatchObject({ du_no_dau_ky: 1501, du_co_dau_ky: 0 })
    })

    test('dòng chi tiết trong danh mục tài khoản, tổng không lệch vì làm tròn', async() => {
      const drawer = { isEdit: true, showForm: true, formData: { ...typed }, currentRecord: stored, accounts: [stored], totalDuNoDauKy: 1500.55, totalDuCoDauKy: 0 }
      expect(AccountList.computed.shownTotals.call({ subAccountDrawer: drawer, lockedToYear: 2023 }).unsaved).toBe(false)
      const list = { subAccountDrawer: drawer, lockedToYear: 2023, $refs: { subAccountForm: { validate: run => run(true) }}, $message: { success: jest.fn(), error: jest.fn() },
        fetchSubAccounts: jest.fn(), fetchSubAccountBalance: jest.fn(), updateMainAccountBalance: jest.fn(), fetchAccounts: jest.fn() }
      await AccountList.methods.submitSubAccountForm.call(list)
      await flush()
      expect(sent()).toMatchObject({ ten_chitiet: 'Tên mới', du_no_dau_ky: 1500.55, du_co_dau_ky: null })
    })
  })

  describe('sửa tài sản gửi is_new: false (FY38)', () => {
    const missing = { response: { status: 400, data: { errorCode: '400', errorMessage: 'Không tìm thấy tài sản để sửa.' }}}
    const key = { mst: '9900000001', sohieutk: '2112', ma_kho: 'K1', ma_nhom: 'MM', ma_taisan: 'TS01' }
    const form = isEdit => ({ isEdit, formData: { ...key, ten_taisan: 'Máy in', trang_thai: 1 }, assetData: {},
      $refs: { form: { validate: async() => true }}, $emit: jest.fn(), $message: { error: jest.fn() }})
    const drawer = isEdit => ({ taiSanDrawer: { isEdit, formData: { ...key }}, $refs: { taiSanForm: { validate: run => run(true) }},
      $message: { success: jest.fn(), error: jest.fn() }, fetchTaiSan: jest.fn() })

    test.each([['danh mục tài sản', form, AssetForm.methods.handleSubmit], ['ngăn tài sản trong kho', drawer, WarehouseGroups.methods.submitTaiSanForm]])(
      '%s: sửa gửi is_new false, thêm thì không gửi, lỗi hiện câu của máy chủ', async(name, context, submit) => {
        request.post.mockResolvedValue({})
        await submit.call(context(true))
        await flush()
        expect(request.post).toHaveBeenLastCalledWith(expect.stringContaining('/dm/upsert'), expect.objectContaining({ ...key, is_new: false }), { localErrors: true })
        await submit.call(context(false))
        await flush()
        expect(request.post.mock.calls[1][1]).not.toHaveProperty('is_new')
        const failed = context(true)
        request.post.mockRejectedValueOnce(missing)
        await submit.call(failed)
        await flush()
        expect(failed.$message.error).toHaveBeenCalledWith('Không tìm thấy tài sản để sửa.')
      })

    test('mở để sửa không tự điền năm sản xuất và giữ các trường không có ô nhập', () => {
      const row = { ...key, nam_sanxuat: null, sothang_phanbo: 12, taikhoan_phanbo: '642', chitiet_taikhoan_phanbo: 'A', congdoan_sanxuat: 'CD1' }
      const list = { taiSanDrawer: {}}
      WarehouseGroups.methods.openTaiSanForm.call(list, true, row)
      expect(list.taiSanDrawer.formData).toMatchObject({ sothang_phanbo: 12, taikhoan_phanbo: '642', chitiet_taikhoan_phanbo: 'A', congdoan_sanxuat: 'CD1' })
      expect(list.taiSanDrawer.formData.nam_sanxuat).toBeUndefined()
      const dialog = { isEdit: true, assetData: row, formData: {}}
      AssetForm.methods.initForm.call(dialog)
      expect(dialog.formData.nam_sanxuat).toBeUndefined()
    })
  })

  test('ở năm sau, lưu tài khoản chi tiết không ghi lại số dư tài khoản cha', async() => {
    const drawer = { sohieutk: '131', totalDuNoDauKy: 5, totalDuCoDauKy: 0, formData: { mst: '9900000001' }, accounts: [] }
    await AccountList.methods.updateMainAccountBalance.call({ subAccountDrawer: drawer, lockedToYear: 2023 })
    expect(request.post).not.toHaveBeenCalled()
    await AccountList.methods.updateMainAccountBalance.call({ subAccountDrawer: drawer, lockedToYear: null })
    expect(request.post).toHaveBeenCalledTimes(1)
  })
})
