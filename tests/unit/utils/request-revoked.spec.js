jest.mock('@/store', () => ({ getters: { token: 'signed-in' }}))
jest.mock('@/utils/work-unit', () => ({ delegatedUnit: jest.fn(() => '0101010101'), selectedYear: () => 2026, setUnit: jest.fn() }))
jest.mock('element-ui', () => ({ MessageBox: {}, Message: jest.fn() }))

let service, setUnit, delegatedUnit, Message
const reload = jest.fn()
const originalLocation = Object.getOwnPropertyDescriptor(window, 'location')
beforeAll(() => {
  Object.defineProperty(window, 'location', { configurable: true, value: { reload, get hash() { return originalLocation.get.call(window).hash }, set hash(value) { originalLocation.get.call(window).hash = value } }})
})
afterAll(() => {
  Object.defineProperty(window, 'location', originalLocation)
})
beforeEach(() => {
  jest.resetModules()
  sessionStorage.clear()
  window.location.hash = '#/dashboard'
  reload.mockClear()
  service = require('@/utils/request').default
  const workUnit = require('@/utils/work-unit')
  setUnit = workUnit.setUnit
  delegatedUnit = workUnit.delegatedUnit
  Message = require('element-ui').Message
})

const reject = error => service.interceptors.response.handlers[0].rejected(error)

describe('P7 quyền vào đơn vị bị thu hồi', () => {
  it('bỏ đơn vị đang chọn và để lại lý do cho danh sách đơn vị', async() => {
    const error = { config: { localErrors: true }, response: { status: 403, data: { code: 'unit_access_revoked', message: 'Quyền vào đơn vị này đã bị thu hồi.' }}}
    await expect(reject(error)).rejects.toBe(error)
    expect(setUnit).toHaveBeenCalledWith('')
    expect(sessionStorage.getItem('tb-unit-notice')).toBe('Quyền vào đơn vị này đã bị thu hồi.')
    expect(window.location.hash).toBe('#/portal/units')
  })
  it('lỗi 409 hiện đúng lời của máy chủ', async() => {
    const error = { config: {}, response: { status: 409, data: { message: 'Bạn không thể tự thu hồi quyền của mình.' }}}
    await expect(reject(error)).rejects.toBe(error)
    expect(Message).toHaveBeenLastCalledWith(expect.objectContaining({ message: 'Bạn không thể tự thu hồi quyền của mình.' }))
  })
})

describe('book_access_archived', () => {
  const error = { config: { localErrors: true }, response: { status: 403, data: { code: 'book_access_archived', message: 'Hết hạn sổ' }}}
  test.each(['0101010101', ''])('hồi phục một lần với đơn vị ủy quyền "%s"', async mst => {
    delegatedUnit.mockReturnValue(mst)
    await expect(reject(error)).rejects.toBe(error)
    await expect(reject(error)).rejects.toBe(error)
    expect(setUnit).toHaveBeenCalledTimes(mst ? 1 : 0)
    if (mst) expect(setUnit).toHaveBeenCalledWith('')
    expect(sessionStorage.getItem('tb-unit-notice')).toBe('Hết hạn sổ')
    expect(window.location.hash).toBe('#/portal/units')
    expect(reload).toHaveBeenCalledTimes(1)
  })
  test('không lặp ở trang đơn vị có query', async() => {
    window.location.hash = '#/portal/units?x=1'
    await expect(reject(error)).rejects.toBe(error)
    expect(window.location.hash).toBe('#/portal/units?x=1')
    expect(setUnit).not.toHaveBeenCalled()
    expect(reload).not.toHaveBeenCalled()
    expect(sessionStorage.getItem('tb-unit-notice')).toBeNull()
  })
})
