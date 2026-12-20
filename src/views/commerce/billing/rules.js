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

// G09 & F-04/F-10/Q06: banner state for the accounting app, from subscription end, trialInfo, and export window.
// Paid plans keep Q06 behavior (warn from 15 days before end). Trial workspaces display T/E/A phase and milestones/5.
export function expiryBanner(status, now = Date.now()) {
  if (!status || !status.managed) return null
  const day = 86400000
  if (status.trial === true) {
    const info = status.trialInfo || status.trial_info || {}
    const endsIso = status.ends || info.endsAt
    const ends = endsIso ? Date.parse(endsIso) : NaN
    const daysLeft = info.daysRemaining != null
      ? Number(info.daysRemaining)
      : info.daysLeft != null
        ? Number(info.daysLeft)
        : (!Number.isNaN(ends) ? Math.ceil((ends - now) / day) : 0)
    const archiveIso = info.archiveAt || (!Number.isNaN(ends) ? new Date(ends + (status.exportDays || 30) * day).toISOString() : null)
    const exportUntil = archiveIso ? Date.parse(archiveIso) : (!Number.isNaN(ends) ? ends + 30 * day : NaN)
    const rawState = String(info.state || '').toLowerCase()
    const phase = (rawState === 'archived' || rawState === 'a' || (!Number.isNaN(exportUntil) && now >= exportUntil))
      ? 'archived'
      : (rawState === 'readonly' || rawState === 'read_only' || rawState === 'expired' || rawState === 'e' || daysLeft <= 0)
        ? 'readonly'
        : 'active'
    const milestonesDone = typeof info.milestones === 'number'
      ? info.milestones
      : info.milestonesDone != null
        ? Number(info.milestonesDone)
        : Array.isArray(info.milestones)
          ? info.milestones.filter(m => m && m.done).length
          : (info.milestones && info.milestones.completed != null ? Number(info.milestones.completed) : 0)
    const milestonesTotal = info.milestonesTotal != null ? Number(info.milestonesTotal) : 5
    const canWrite = typeof info.canWrite === 'boolean' ? info.canWrite : phase === 'active'
    const canExport = typeof info.canExport === 'boolean' ? info.canExport : phase !== 'archived'
    return {
      trial: true,
      phase,
      tone: phase === 'active' ? 'warn' : 'expired',
      daysLeft: Math.max(0, daysLeft),
      ends,
      exportUntil,
      exportOpen: phase === 'readonly' && canExport,
      canWrite,
      canExport,
      milestonesDone,
      milestonesTotal
    }
  }
  if (!status.ends) return null
  const ends = Date.parse(status.ends)
  const daysLeft = Math.ceil((ends - now) / day)
  if (daysLeft > 15) return null
  if (daysLeft > 0) return { tone: 'warn', daysLeft, ends }
  const exportUntil = ends + (status.exportDays || 30) * day
  return { tone: 'expired', daysLeft, ends, exportUntil, exportOpen: now < exportUntil }
}
