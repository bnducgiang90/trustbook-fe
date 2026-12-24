// Shared wording and formats of the service and billing screen (spec R5.2.5, R7.7).
export const ORDER_STATES = {
  pending: 'Chờ thanh toán',
  confirming: 'Đang xác nhận thanh toán',
  paid_pending_activation: 'Đã nhận tiền, đang kích hoạt',
  paid: 'Đã thanh toán',
  expired: 'Đơn hết hạn',
  cancelled: 'Đã hủy',
  refund_pending: 'Đang hoàn tiền',
  refunded: 'Đã hoàn tiền'
}
// A paid order that was closed to send the money back. Its state is cancelled; display_state says which step.
export function isRefund(o) { return ['refund_pending', 'refunded'].includes(o.display_state) }
export const BUYER_KINDS = [
  { value: 'company', label: 'Doanh nghiệp' },
  { value: 'household', label: 'Hộ kinh doanh' },
  { value: 'person', label: 'Cá nhân' }
]
export const MAIL_NAMES = {
  E05: 'Thông tin chuyển khoản', E06: 'Nhắc sắp hết hạn', E07: 'Đơn hết hạn', E08: 'Đã nhận báo chuyển khoản',
  E09: 'Đã nhận một phần', E10: 'Thanh toán thành công', E11: 'Chưa xác nhận được thanh toán', E14: 'Hóa đơn điện tử',
  E15: 'Gia hạn gói', E17: 'Báo giá', E18: 'Giao dịch cần đối soát', G00: 'Thông báo dịch vụ'
}
const ZONE = { timeZone: 'Asia/Ho_Chi_Minh' }
export function money(value) {
  const n = Number(value || 0)
  const text = Math.abs(n).toLocaleString('vi-VN') + ' đ'
  return n < 0 ? '(' + text + ')' : text
}
// "10:30, 10/12/2026" in Vietnam time.
export function time(value) {
  if (!value) return ''
  const d = new Date(value)
  const hm = d.toLocaleTimeString('vi-VN', { ...ZONE, hour: '2-digit', minute: '2-digit', hour12: false })
  return hm + ', ' + date(value)
}
export function date(value) {
  if (!value) return ''
  return new Date(value).toLocaleDateString('vi-VN', { ...ZONE, day: '2-digit', month: '2-digit', year: 'numeric' })
}
export function orderTitle(o) {
  const kind = { change: 'Đổi sang gói ', addon: 'Mua thêm cho gói ', renew: 'Gia hạn gói ', new: 'Gói ' }[o.kind] || 'Gói '
  return kind + o.plan + (o.months ? ', ' + o.months + ' tháng' : '')
}
export function left(o) { return Number(o.total) - Number(o.allocated) }
// Five milestones of an order (spec R7.5, R8.8). Done steps carry their time.
export function milestones(o, claims = []) {
  const reported = claims.filter(c => c.order_id === o.id).map(c => c.created_at).sort()[0]
  const steps = [
    { key: 'created', label: 'Đã tạo đơn', at: o.accepted_at },
    { key: 'claimed', label: 'Đã báo chuyển khoản', at: reported || (o.paid_at ? o.paid_at : null), skipped: !reported && Boolean(o.paid_at) },
    { key: 'paid', label: 'Đã xác nhận thanh toán', at: o.paid_at }
  ]
  // A refunded order gets no plan and no invoice, so neither step is promised.
  if (isRefund(o)) return [...steps, { key: 'refund', label: ORDER_STATES[o.display_state], at: null, done: o.display_state === 'refunded' }]
  return [
    ...steps,
    { key: 'active', label: 'Gói có hiệu lực', at: o.period_start },
    { key: 'invoiced', label: 'Đã có hóa đơn', at: o.issued_at }
  ]
}
