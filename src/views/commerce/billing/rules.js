// Pure rules for the Billing page, unit tested in tests/unit/components/Billing.spec.js.

// G05: time left before a pending order expires.
export function remaining(ms) {
  if (ms <= 0) return 'Đã hết hạn thanh toán'
  const minutes = Math.floor(ms / 60000)
  const hours = Math.floor(minutes / 60)
  return 'Còn ' + (hours ? hours + ' giờ ' : '') + (minutes % 60) + ' phút để thanh toán'
}

// G03: warning from 80% of a plan limit (assumption Q3), blocked at 100%.
export const WARN_AT = 0.8
export function usageLevel(used, limit) {
  if (!limit) return 'is-ok'
  if (used >= limit) return 'is-full'
  return used / limit >= WARN_AT ? 'is-near' : 'is-ok'
}

// G09: banner state for the accounting app, from subscription end and the export window.
export function expiryBanner(status, now = Date.now()) {
  if (!status || !status.managed || !status.ends) return null
  const day = 86400000
  const ends = Date.parse(status.ends)
  const daysLeft = Math.ceil((ends - now) / day)
  if (daysLeft > 15) return null
  if (daysLeft > 0) return { tone: 'warn', daysLeft, ends }
  const exportUntil = ends + (status.exportDays || 30) * day
  return { tone: 'expired', daysLeft, ends, exportUntil, exportOpen: now < exportUntil }
}
