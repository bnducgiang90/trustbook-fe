// Voucher renumbering preview, maker-checker approval, apply, and history helpers (FEAT-BA-1712 · C4 / #5).
import request from '@/utils/request'
import { isPreviewExpired, formatRemainingTime } from './stock-cost'

function makeUuid() {
  if (typeof crypto !== 'undefined' && crypto && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return 'renum-' + Math.random().toString(36).slice(2) + '-' + Date.now().toString(36)
}

export const RENUMBER_MODES = Object.freeze([
  { value: 'number', label: 'Chỉ đánh lại số chứng từ' },
  { value: 'book', label: 'Chỉ đánh lại STT ghi sổ (toàn dãy năm)' },
  { value: 'both', label: 'Cả số chứng từ và STT ghi sổ' }
])

export const RENUMBER_STATES = Object.freeze({
  preview: 'Xem trước',
  pending: 'Chờ duyệt',
  approved: 'Đã duyệt (chờ người lập áp dụng)',
  rejected: 'Đã từ chối',
  applied: 'Đã áp dụng',
  expired: 'Đã hết hạn'
})

// Explicit series list clarifying shared PN (2 sources) and separate UNC per SPEC §6.
export const RENUMBER_SERIES = Object.freeze([
  { code: 'PT', label: 'PT - Phiếu thu' },
  { code: 'PC', label: 'PC - Phiếu chi' },
  { code: 'PN', label: 'PN - Phiếu nhập (2 nguồn chung dãy: Nhập vật tư và Mua hàng)' },
  { code: 'UNC', label: 'UNC - Ủy nhiệm chi thanh toán mua hàng (dãy riêng)' },
  { code: 'NH', label: 'NH - Chứng từ ngân hàng' },
  { code: 'BH', label: 'BH - Bán hàng thu tiền sau' },
  { code: 'PX', label: 'PX - Phiếu xuất kho' },
  { code: 'LC', label: 'LC - Lưu chuyển nội bộ' },
  { code: 'TT', label: 'TT - Tăng tài sản' },
  { code: 'GT', label: 'GT - Giảm tài sản' },
  { code: 'GS', label: 'GS - Chứng từ ghi sổ' },
  { code: 'KH', label: 'KH - Khấu hao tài sản' }
])

export const RENUMBER_ERRORS = Object.freeze({
  preview_stale: 'Bản xem trước đã quá hạn 15 phút hoặc dữ liệu nguồn vừa thay đổi (cấp số đồng thời / sửa chứng từ). Cần xem trước và duyệt lại.',
  number_conflict: 'Không đủ chỗ hoặc phát sinh trùng số với đoạn cố định sau. Có thể mở rộng sang tháng mở kế tiếp và xem trước lại.',
  period_locked: 'Có tháng đã khóa trong phạm vi đánh số lại. Không thể thay đổi số chứng từ trong kỳ khóa.',
  self_approval_forbidden: 'Người lập không được tự duyệt đợt đánh số lại của chính mình.',
  signature_bound_number: 'Có chứng từ ký số ràng buộc số chứng từ chưa xác minh được. Cần xử lý trước khi đánh số lại.',
  version_conflict: 'Đợt đánh số lại vừa thay đổi trạng thái. Đã tải lại phiên bản mới nhất.',
  request_conflict: 'Mã yêu cầu bị trùng với nội dung khác. Hãy tải lại và thực hiện lại.'
})

export function isRenumberExpired(run, now = Date.now()) {
  if (!run || ['applied', 'rejected'].includes(run.state)) return false
  return isPreviewExpired(run.expiresAt, now)
}

export function renumberRemainingText(run, now = Date.now()) {
  if (!run || !run.expiresAt) return ''
  return formatRemainingTime(run.expiresAt, now)
}

export function canSubmitRun(run, now = Date.now()) {
  if (!run || run.state !== 'preview') return false
  if (isRenumberExpired(run, now)) return false
  const blockers = Array.isArray(run.blockers) ? run.blockers : []
  return blockers.length === 0
}

export function isMaker(run, actorId) {
  if (!run || !actorId) return false
  const creator = run.createdBy != null ? run.createdBy : run.created_by
  if (creator == null || creator === '') return Boolean(run.mine)
  return String(creator) === String(actorId)
}

export function canApproveRun(run, actorId, now = Date.now()) {
  if (!run || run.state !== 'pending') return false
  if (isRenumberExpired(run, now)) return false
  if (isMaker(run, actorId)) return false
  if (run.mayApprove === false || run.may_approve === false) return false
  return true
}

export function canApplyRun(run, actorId, now = Date.now()) {
  if (!run || run.state !== 'approved') return false
  if (isRenumberExpired(run, now)) return false
  if (run.mayApply === false || run.may_apply === false) return false
  const creator = run.createdBy != null ? run.createdBy : run.created_by
  if (creator != null && creator !== '' && actorId) {
    return String(creator) === String(actorId)
  }
  return run.mine !== false
}

export function parseRenumberError(err, fallback = 'Chưa thực hiện được thao tác đánh số lại.') {
  const data = (err && err.response && err.response.data) || {}
  const code = data.code || ''
  const blockers = Array.isArray(data.blockers) ? data.blockers
    : Array.isArray(data.issues) ? data.issues : []
  const message = data.message || RENUMBER_ERRORS[code] || fallback
  return { code, message, blockers }
}

export async function previewRenumber({ year, fromMonth, toMonth, mode, codes = [], reason, page = 1, size = 30 }) {
  return request.post('/portal/renumber/preview', {
    year: String(year),
    fromMonth: Number(fromMonth),
    toMonth: Number(toMonth),
    mode,
    codes: mode === 'book' ? [] : (codes || []).map(String).filter(Boolean),
    reason: String(reason || '').trim(),
    page,
    size
  }, { localErrors: true })
}

export async function submitRenumber(id, { requestId, version, sourceVersion, reason }) {
  return request.post('/portal/renumber/' + encodeURIComponent(String(id)) + '/submit', {
    requestId: requestId || makeUuid(),
    version,
    sourceVersion,
    reason: String(reason || '').trim()
  }, { localErrors: true })
}

export async function decideRenumber(id, { requestId, version, sourceVersion, decision, decisionNote = '' }) {
  return request.post('/portal/renumber/' + encodeURIComponent(String(id)) + '/decision', {
    requestId: requestId || makeUuid(),
    version,
    sourceVersion,
    decision,
    decisionNote: String(decisionNote || '').trim()
  }, { localErrors: true })
}

export async function applyRenumber(id, { requestId, version, sourceVersion, reason }) {
  return request.post('/portal/renumber/' + encodeURIComponent(String(id)) + '/apply', {
    requestId: requestId || makeUuid(),
    version,
    sourceVersion,
    reason: String(reason || '').trim()
  }, { localErrors: true })
}

export async function readRenumber(id, { page = 1, size = 30 } = {}) {
  return request.get('/portal/renumber/' + encodeURIComponent(String(id)), {
    params: { page, size },
    localErrors: true
  })
}

export async function listRenumberRuns({ year, state = '', page = 1, size = 30 } = {}) {
  const params = { page, size }
  if (year) params.year = String(year)
  if (state) params.state = state
  return request.get('/portal/renumber', { params, localErrors: true })
}
