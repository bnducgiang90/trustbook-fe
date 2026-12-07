import { navigation } from '@/layout/components/Sidebar/navigation'

const mockSession = { user: { user: { uId: 'u1', taxCode: 'TBUSR-0123456789abcdef01234567' }}}
jest.mock('@/utils/auth', () => ({ getUser: () => mockSession }))
const { holdingAccount, unassigned, setUnit, UNASSIGNED_PATHS } = require('@/utils/work-unit')

beforeEach(() => { sessionStorage.clear(); mockSession.user.user.taxCode = 'TBUSR-0123456789abcdef01234567' })

test('tài khoản mua dịch vụ chưa chọn đơn vị là chưa có đơn vị', () => {
  expect(holdingAccount()).toBe(true)
  expect(unassigned()).toBe(true)
})

test('chọn đơn vị được cấp quyền thì mở lại chức năng kế toán', () => {
  setUnit('9900000001', 2026)
  expect(holdingAccount()).toBe(true)
  expect(unassigned()).toBe(false)
})

test('tài khoản kế toán có MST thật không bị giới hạn', () => {
  mockSession.user.user.taxCode = '9900000001'
  expect(holdingAccount()).toBe(false)
  expect(unassigned()).toBe(false)
})

test('menu khi chưa có đơn vị chỉ còn Gói dịch vụ và Đơn vị kế toán, đều là trang được phép', () => {
  const menu = navigation('', true)
  expect(menu.map(item => item.path)).toEqual(['/portal/service', '/portal/units'])
  expect(menu.every(item => UNASSIGNED_PATHS.includes(item.path))).toBe(true)
  expect(navigation('', false).length).toBeGreaterThan(5)
})
