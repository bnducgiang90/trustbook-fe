jest.mock('@/store', () => ({ getters: { token: 'signed-in' }}))
jest.mock('@/utils/work-unit', () => ({ delegatedUnit: () => '0101010101', selectedYear: () => 2026, setUnit: jest.fn() }))
jest.mock('element-ui', () => ({ MessageBox: {}, Message: jest.fn() }))

import service from '@/utils/request'
import { setUnit } from '@/utils/work-unit'
import { Message } from 'element-ui'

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
