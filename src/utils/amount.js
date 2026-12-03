const wholeDong = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 })

export function formatVndAmount(value) {
  return wholeDong.format(value)
}
