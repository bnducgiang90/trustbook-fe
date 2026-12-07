import Login from '@/views/login/index.vue'
import user from '@/store/modules/user'
import { getFinancialYears, login } from '@/api/user'
import { setUnit } from '@/utils/work-unit'

jest.mock('@/api/user', () => ({ getFinancialYears: jest.fn(), login: jest.fn() }))
jest.mock('@/router', () => ({}))
jest.mock('@/utils/work-unit', () => ({ setUnit: jest.fn() }))
jest.mock('@/utils/auth', () => ({
  getToken: jest.fn(), getUser: jest.fn(), setToken: jest.fn(), setRefreshToken: jest.fn(), setUser: jest.fn()
}))

test('gửi đúng đơn vị và năm trên form đăng nhập', async() => {
  login.mockResolvedValue({ user: { taxCode: '001' } })
  await user.actions.login({ commit: jest.fn() }, {
    username: ' tester ', password: 'fixture', mst: ' 001 ', financialYear: 2025
  })
  expect(login).toHaveBeenCalledWith({ username: 'tester', password: 'fixture', mst: '001', financialYear: 2025 })
})

test('MST của đơn vị được cấp quyền mở luôn đơn vị đó sau khi đăng nhập', async() => {
  setUnit.mockClear()
  login.mockResolvedValue({ user: { taxCode: 'TBUSR-x', unit: '1111111111-111' }})
  await user.actions.login({ commit: jest.fn() }, { username: 'buyer@example.test', password: 'fixture', mst: '1111111111-111', financialYear: 2026 })
  expect(setUnit).toHaveBeenCalledWith('1111111111-111', 2026)
  login.mockResolvedValue({ user: { taxCode: '001', unit: '001' }})
  await user.actions.login({ commit: jest.fn() }, { username: 'tester', password: 'fixture', mst: '001', financialYear: 2025 })
  expect(setUnit).toHaveBeenLastCalledWith('', 2025)
})

test('bỏ phản hồi năm cũ sau khi đổi MST', async() => {
  const form = Object.assign(Login.data(), Login.methods)
  let finishOld
  getFinancialYears.mockImplementationOnce(() => new Promise(resolve => { finishOld = resolve }))
  const oldRequest = form.fetchFinancialYears('001')
  form.resetYears()
  getFinancialYears.mockResolvedValueOnce({ data: { items: [{ namtc: '2024' }, { namtc: '2025' }] }})
  await form.fetchFinancialYears('002')
  finishOld({ data: { items: [{ namtc: '2026' }] }})
  await oldRequest
  expect(form.loginForm.financialYear).toBe('2025')
  expect(form.financialYears.map(year => year.value)).toEqual(['2024', '2025'])
  expect(form.loadingFinancialYears).toBe(false)
})
