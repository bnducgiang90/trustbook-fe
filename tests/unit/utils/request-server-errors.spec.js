import Service from '@/views/commerce/Service'
import { parseCostError } from '@/views/portal/stock-cost'
import { SERVER_ERROR_TEXT } from '@/utils/server-error'

jest.mock('@/store', () => ({ getters: { token: 'signed-in' }}))
jest.mock('element-ui', () => ({ MessageBox: { confirm: jest.fn(() => new Promise(() => {})) }, Message: jest.fn() }))

const { Message, MessageBox } = require('element-ui')
const service = require('@/utils/request').default
const reject = error => service.interceptors.response.handlers[0].rejected(error)
const failure = (status, data, config = {}) => ({ config, response: { status, data }})

describe('UAT-9 BUG-05/BUG-09: lỗi máy chủ không mời đăng xuất', () => {
  beforeEach(() => jest.clearAllMocks())

  test.each([
    [409, { message: 'Mã số thuế này đã đăng ký.', code: 'version_conflict' }, 'Mã số thuế này đã đăng ký.'],
    [500, { error: 'null value in column "closing_qty"' }, 'Lỗi máy chủ nội bộ']
  ])('%i hiện thông báo, không mở hộp đăng nhập lại', async(status, data, shown) => {
    const error = failure(status, data)
    await expect(reject(error)).rejects.toBe(error)
    expect(Message).toHaveBeenLastCalledWith(expect.objectContaining({ message: shown }))
    expect(MessageBox.confirm).not.toHaveBeenCalled()
  })

  test('401 thật vẫn mời đăng nhập lại, kể cả khi màn tự hiện lỗi', async() => {
    const error = failure(401, {}, { localErrors: true })
    await expect(reject(error)).rejects.toBe(error)
    expect(MessageBox.confirm).toHaveBeenCalledTimes(1)
  })

  const shownByService = async error => {
    const page = { busy: false, error: '' }
    await Service.methods.run.call(page, async() => { throw error })
    return page.error
  }

  test('đăng ký trùng MST (409) hiện đúng lời máy chủ; 500 không đổ cho quyền hay dữ liệu', async() => {
    expect(await shownByService(failure(409, { message: 'Mã số thuế này đã đăng ký.' }))).toBe('Mã số thuế này đã đăng ký.')
    expect(await shownByService(failure(500, { error: 'SQL' }))).toBe(SERVER_ERROR_TEXT)
  })

  test('màn giá vốn: 500 báo lỗi máy chủ, không lộ câu lỗi nội bộ', () => {
    expect(parseCostError(failure(500, { error: 'SQL' }), 'Không xem trước được.').message).toBe(SERVER_ERROR_TEXT)
    expect(parseCostError(failure(400, {}), 'Không xem trước được.').message).toBe('Không xem trước được.')
  })
})
