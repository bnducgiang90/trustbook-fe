import request from '@/utils/request'
import Dialog from '@/views/commerce/ops/ReviewPaymentDialog.vue'

jest.mock('@/utils/request', () => ({ get: jest.fn(), post: jest.fn() }))

// The sentence the operator reads after the second approval, built from the server's { paid, applied, refund }.
describe('payment review: what happened to the money', () => {
  async function decide(answer, approve = true) {
    request.post.mockResolvedValue(answer)
    const screen = { entry: { id: 'e1' }, note: 'Ghi chú thử', book: null, openBook: false, error: '', busy: false,
      money: Dialog.methods.money, $emit: jest.fn() }
    await Dialog.methods.decide.call(screen, approve)
    expect(screen.$emit).toHaveBeenCalledTimes(1)
    return screen.$emit.mock.calls[0][1]
  }

  it('says the whole amount went to the refund list when nothing was applied to the order', async() => {
    const message = await decide({ paid: false, applied: 0, refund: 50000 })
    expect(message).toBe('Đã duyệt. Cả khoản 50.000 đ đã vào danh sách phải hoàn lại cho người chuyển, không ghi vào đơn.')
  })

  it('still says the order is short when money was applied and more is due', async() => {
    expect(await decide({ paid: false, applied: 500000, refund: 0 })).toBe('Đã duyệt. Đơn còn thiếu tiền.')
  })

  it.each([
    ['exactly paid', { paid: true, applied: 1200000, refund: 0 }],
    ['paid with an excess to return', { paid: true, applied: 1200000, refund: 50000 }]
  ])('keeps the paid sentence when the order is %s', async(_, answer) => {
    expect(await decide(answer)).toBe('Đã duyệt. Đơn đã thanh toán đủ.')
  })

  it('keeps the sent back sentence', async() => {
    expect(await decide({ state: 'returned' }, false)).toBe('Đã trả lại ghi nhận.')
  })
})
