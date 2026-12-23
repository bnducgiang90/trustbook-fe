// Trial lifecycle, 4-plan limits, 7 in-app milestones, P09 paid_pending_activation, and trial APIs (FEAT-BA-1712).
import request from '@/utils/request'
import { isRefund } from '../service/format'

function makeUuid() {
  if (typeof crypto !== 'undefined' && crypto && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return 'trial-' + Math.random().toString(36).slice(2) + '-' + Date.now().toString(36)
}

export const TRIAL_PLAN_LIMITS = Object.freeze({
  Mini: Object.freeze({ units: 1, clients: null, seats: 2, label: '1 đơn vị, 2 người dùng' }),
  Basic: Object.freeze({ units: 1, clients: null, seats: 5, label: '1 đơn vị, 5 người dùng' }),
  Pro: Object.freeze({ units: 5, clients: null, seats: 20, label: '5 đơn vị, 20 người dùng' }),
  Partner: Object.freeze({ units: null, clients: 10, seats: 10, label: '10 khách hàng, 10 người dùng' })
})

// P2-02: the sample data screens are still empty, so the way in is hidden. Set entry to true to bring it back.
// Leaving sample mode never depends on this flag.
export const TRIAL_SAMPLE = { entry: false }

// The server still lists opening the sample as one of its five steps; while hidden, do not ask for it.
export function trialNextStep(progress) {
  if (!progress) return ''
  const items = Array.isArray(progress.items) ? progress.items : []
  if (TRIAL_SAMPLE.entry || !items.some(i => i.key === 'sample' && !i.done)) return progress.nextStep || ''
  const open = items.find(i => i.key !== 'sample' && !i.done)
  return open ? open.label : ''
}

export function trialItemLabel(item) {
  return !TRIAL_SAMPLE.entry && item.key === 'sample' && !item.done ? item.label + ' (tạm chưa mở)' : item.label
}

// F-05 (R3-09/R3-10): exactly 7 in-app milestones; no trial email settings or email sending.
export const TRIAL_IN_APP_MILESTONES = Object.freeze([
  { key: 'T+0', offset: 'T+0', title: TRIAL_SAMPLE.entry ? 'Bắt đầu dùng thử và mở không gian dữ liệu mẫu' : 'Bắt đầu dùng thử' },
  { key: 'T+3', offset: 'T+3', title: 'Gợi ý lập chứng từ thật đầu tiên nếu chưa phát sinh' },
  { key: 'T+7', offset: 'T+7', title: 'Tổng kết tiến độ 7 ngày dùng thử' },
  { key: 'E-3', offset: 'E-3', title: 'Nhắc còn 3 ngày dùng thử với bảng giá chuẩn' },
  { key: 'E-1', offset: 'E-1', title: 'Nhắc còn 1 ngày: mua gói hoặc xin gia hạn' },
  { key: 'E+3', offset: 'E+3', title: 'Sổ đang chỉ đọc: mua gói để khôi phục quyền ghi' },
  { key: 'E+25', offset: 'E+25', title: 'Còn 5 ngày để xuất dữ liệu trước khi khóa lưu trữ' }
])

export const TRIAL_ERROR_MESSAGES = Object.freeze({
  sample_read_only: 'Đang ở chế độ dữ liệu mẫu (chỉ xem/mô phỏng), không thể ghi vào sổ thật. Quay lại dữ liệu thật để hạch toán.',
  trial_read_only: 'Không gian dùng thử đã hết hạn ghi dữ liệu (chế độ chỉ đọc). Bạn vẫn xem, xuất dữ liệu có dấu Bản dùng thử hoặc mua gói để ghi sổ tiếp.',
  trial_expired: 'Hành động dùng thử không thể thực hiện vì đã quá thời hạn dùng thử hoặc đã chuyển lưu trữ.',
  trial_already_used: 'Mã số thuế hoặc tài khoản đã dùng hết lượt dùng thử cho gói này. Bạn có thể mua gói để sử dụng tiếp.',
  extension_used: 'Không gian này đã dùng hết lượt gia hạn dùng thử (+7 ngày).',
  plan_change_used: 'Không gian dùng thử chỉ được đổi gói một lần.',
  order_pending: 'Đang có đơn hàng chờ thanh toán hoặc đang kích hoạt. Hãy hoàn tất hoặc tra soát đơn hiện tại trước.',
  limit_exceeded: 'Mức sử dụng hiện tại vượt hạn mức của gói đích.'
})

export function trialLimitSummary(plan, limits) {
  if (limits && typeof limits === 'object') {
    const parts = []
    if (limits.units != null) parts.push(limits.units + ' đơn vị')
    if (limits.clients != null) parts.push(limits.clients + ' khách hàng')
    if (limits.seats != null) parts.push(limits.seats + ' người dùng')
    if (parts.length) return parts.join(', ')
  }
  const spec = TRIAL_PLAN_LIMITS[plan]
  return spec ? spec.label : '1 đơn vị, 2 người dùng'
}

/**
 * P09: returns 'paid_pending_activation' when payment has been received but period is not activated yet.
 */
export function orderDisplayState(order) {
  if (!order) return ''
  if (isRefund(order)) return order.display_state
  if (order.display_state === 'paid_pending_activation' || order.state === 'paid_pending_activation') {
    return 'paid_pending_activation'
  }
  if (order.state === 'paid' && !order.period_start) {
    return 'paid_pending_activation'
  }
  return order.state || ''
}

export function isPaidPendingActivation(order) {
  return orderDisplayState(order) === 'paid_pending_activation'
}

export function findBlockingOrder(orders) {
  return (orders || []).find(o => ['pending', 'confirming'].includes(o.state) || isPaidPendingActivation(o)) || null
}

/**
 * Formats 409 limit_exceeded per-dimension violations (units, clients, seats) and other trial errors.
 */
export function parseTrialError(err, fallback = 'Không thể thực hiện thao tác dùng thử. Thử lại sau.') {
  const status = err && err.response && err.response.status
  const data = (err && err.response && err.response.data) || {}
  const code = data.code || ''
  const dimensions = []
  const rawDims = (Array.isArray(data.issues) && data.issues.length ? data.issues : null) ||
    data.dimensions || data.exceeded || data.limits || null
  const labels = { units: 'Đơn vị', clients: 'Khách hàng', seats: 'Người dùng' }
  if (Array.isArray(rawDims)) {
    for (const d of rawDims) {
      if (!d) continue
      const key = d.dimension || d.key
      if (key && d.used != null && d.limit != null) {
        const name = labels[key] || d.label || key
        dimensions.push(name + ': đang dùng ' + d.used + ' / hạn mức ' + d.limit)
      } else if (d.message) {
        dimensions.push(d.message)
      }
    }
  } else if (rawDims && typeof rawDims === 'object') {
    for (const key of ['units', 'clients', 'seats']) {
      const item = rawDims[key]
      if (item && typeof item === 'object' && item.used != null && item.limit != null) {
        dimensions.push(labels[key] + ': đang dùng ' + item.used + ' / hạn mức ' + item.limit)
      }
    }
  }
  const base = data.message || TRIAL_ERROR_MESSAGES[code] || fallback
  const message = dimensions.length ? base + ' (' + dimensions.join('; ') + ')' : base
  return { status, code, message, dimensions }
}

/**
 * Computes trial lifecycle phase from server trialInfo or fallback timestamps:
 * 'active' in [T, E), 'readonly' in [E, A), 'archived' at/after A.
 */
export function trialPhase(statusOrSpace, now = Date.now()) {
  if (!statusOrSpace || !statusOrSpace.trial) return 'paid'
  const info = statusOrSpace.trialInfo || statusOrSpace.trial_info || null
  if (info && info.state) {
    const s = String(info.state).toLowerCase()
    if (s === 'archived' || s === 'a') return 'archived'
    if (s === 'readonly' || s === 'read_only' || s === 'expired' || s === 'e') return 'readonly'
    if (s === 'active' || s === 't' || s === 'trial') return 'active'
  }
  const ends = statusOrSpace.ends || (info && info.endsAt)
  const archiveAt = (info && info.archiveAt) || (ends ? new Date(Date.parse(ends) + 30 * 86400000).toISOString() : null)
  if (archiveAt && Date.parse(archiveAt) <= now) return 'archived'
  if (ends && Date.parse(ends) <= now) return 'readonly'
  return 'active'
}

export async function requestTrialExtension(workspaceId, { version, requestId }) {
  return request.post('/commerce/workspaces/' + encodeURIComponent(String(workspaceId)) + '/trial/extension', {
    version: Number(version || 0),
    requestId: requestId || makeUuid()
  }, { localErrors: true })
}

export async function changeTrialPlan(workspaceId, { version, requestId, plan }) {
  return request.post('/commerce/workspaces/' + encodeURIComponent(String(workspaceId)) + '/trial/plan', {
    version: Number(version || 0),
    requestId: requestId || makeUuid(),
    plan
  }, { localErrors: true })
}

export async function fetchTrialProgress(workspaceId) {
  return request.get('/commerce/workspaces/' + encodeURIComponent(String(workspaceId)) + '/trial/progress', {
    localErrors: true,
    background: true
  })
}

export async function enterTrialSample(workspaceId, { requestId } = {}) {
  return request.post('/commerce/workspaces/' + encodeURIComponent(String(workspaceId)) + '/trial/sample', {
    requestId: requestId || makeUuid()
  }, { localErrors: true })
}

export async function listOpsTrialExtensions() {
  return request.get('/commerce/ops/trial-extensions', { localErrors: true })
}

export async function decideOpsTrialExtension(id, { reason, version, requestId, decision }) {
  return request.post('/commerce/ops/trial-extensions/' + encodeURIComponent(String(id)) + '/decide', {
    reason: String(reason || '').trim(),
    version: Number(version || 0),
    requestId: requestId || makeUuid(),
    decision
  }, { localErrors: true })
}
