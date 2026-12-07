// BA spec G12: queue names, targets and age text for the operations console.
export const QUEUES = {
  payments: 'Thanh toán chờ xử lý',
  receipts: 'Đối soát tiền nhận',
  activations: 'Đã thu tiền, chưa kích hoạt',
  invoices: 'Hóa đơn chưa phát hành',
  requests: 'Yêu cầu hỗ trợ',
  books: 'Yêu cầu mở sổ'
}

export const REQUEST_KINDS = {
  consult: 'Tư vấn',
  change: 'Đổi gói',
  reconcile: 'Tra soát tiền',
  refund: 'Hoàn tiền',
  handover: 'Bàn giao sổ',
  invoice: 'Điều chỉnh hóa đơn',
  retention: 'Lưu trữ, khôi phục dữ liệu'
}

export function minutesSince(at, now = Date.now()) {
  if (!at) return 0
  return Math.max(0, Math.floor((now - new Date(at).getTime()) / 60000))
}

export function ageText(minutes) {
  if (minutes < 60) return minutes + ' phút'
  const join = (big, bigUnit, small, smallUnit) => big + ' ' + bigUnit + (small ? ' ' + small + ' ' + smallUnit : '')
  if (minutes < 1440) return join(Math.floor(minutes / 60), 'giờ', minutes % 60, 'phút')
  return join(Math.floor(minutes / 1440), 'ngày', Math.floor((minutes % 1440) / 60), 'giờ')
}

export function isLate(at, targetMinutes, now = Date.now()) {
  return Boolean(at) && minutesSince(at, now) > targetMinutes
}

export function targetText(minutes) {
  return 'Mục tiêu ' + ageText(minutes)
}
