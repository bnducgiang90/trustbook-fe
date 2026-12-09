// Status words in grids get one of five text colours so a row's state reads at a glance (PO 09/12/2026).
// Order matters: "Chưa duyệt" is pending and "Hủy kích hoạt" is stopped, although they contain words of done states.
const RULES = [
  ['bad', ['ngừng', 'từ chối', 'hủy', 'hết hạn', 'lỗi', 'thất bại', 'có vấn đề', 'không duyệt', 'quá hạn', 'trả lại', 'thu hồi', 'chậm', 'không khớp', 'chênh lệch', 'bị khóa']],
  ['warn', ['chờ', 'chưa', 'đang xử lý', 'đang lập', 'cần bổ sung', 'nháp', 'sắp hết', 'đang rà soát', 'đang kiểm tra', 'đề xuất', 'mới']],
  ['muted', ['đã khóa', 'đã đóng', 'đóng', 'đã rút', 'đã thay', 'bỏ qua', 'không có']],
  ['ok', ['hoạt động', 'đang dùng', 'đã duyệt', 'đã xác nhận', 'đã thanh toán', 'đã thu', 'hoàn tất', 'đã phát hành', 'đang nhận', 'có hiệu lực', 'còn hiệu lực', 'đã ghi', 'khớp', 'đã gửi', 'sẵn sàng', 'đã kích hoạt', 'đã hoàn tiền', 'đủ tiền', 'đang mở', 'đã mở', 'đã nhận', 'đã cấp']],
  ['info', ['đang làm việc', 'đã rà soát', 'đang', 'đã']]
]

export function statusTone(text) {
  const t = String(text == null ? '' : text).toLowerCase().trim()
  if (!t || t === '-') return ''
  for (const [tone, words] of RULES) if (words.some(w => t === w || t.startsWith(w + ' ') || t.includes(w))) return tone
  return ''
}

export function statusClass(text) {
  const tone = statusTone(text)
  return tone ? 'tb-status tb-status--' + tone : 'tb-status'
}
