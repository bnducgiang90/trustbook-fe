// Stock cost calculation preview/apply, reference cost lookup, and period-close blocker helpers (FEAT-BA-1712 · C3 / #20 / #21b).
import request from '@/utils/request'
import { SERVER_ERROR_TEXT, isServerError } from '@/utils/server-error'

function makeUuid() {
  if (typeof crypto !== 'undefined' && crypto && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return 'cost-' + Math.random().toString(36).slice(2) + '-' + Date.now().toString(36)
}

export const COST_STATUS_LABELS = Object.freeze({
  reference: 'Giá tham khảo',
  provisional: 'Giá tạm',
  official: 'Chính thức',
  posted: 'Đã ghi sổ',
  preview: 'Xem trước',
  applied: 'Đã áp dụng',
  stale: 'Hết hạn / dữ liệu đổi',
  failed: 'Lỗi tính giá'
})

export const COST_ERROR_MESSAGES = Object.freeze({
  opening_missing: 'Thiếu số dư tồn đầu kỳ đã xác nhận. Hãy khai báo và xác nhận tồn đầu trước khi tính giá vốn.',
  account_mapping_required: 'Thiếu hoặc mơ hồ tài khoản tồn kho (TK tồn). Kiểm tra danh mục vật tư và chứng từ liên quan.',
  provisional_cost: 'Còn phát sinh dùng giá tạm do xuất âm hoặc thiếu giá nhập. Chưa thể áp dụng hoặc khóa kỳ khi còn giá tạm.',
  period_locked: 'Kỳ hoặc năm kế toán đã khóa, không thể thay đổi giá vốn trong kỳ đã chốt.',
  preview_stale: 'Bản xem trước đã quá hạn 15 phút hoặc dữ liệu nguồn vừa thay đổi. Bấm Xem trước lại để cập nhật.',
  cost_recalc_required: 'Dữ liệu nhập xuất kho đã thay đổi sau lần tính giá gần nhất. Cần tính lại và đối soát giá vốn trước khi khóa kỳ.',
  cost_dirty: 'Dữ liệu nhập xuất kho đã thay đổi sau lần tính giá gần nhất. Cần tính lại và đối soát giá vốn trước khi khóa kỳ.',
  cost_unreconciled: 'Chênh lệch giữa sổ phụ, thẻ kho và sổ cái theo từng TK tồn chưa bằng 0.',
  cost_run_failed: 'Đợt tính giá vốn chưa hoàn tất hoặc gặp lỗi. Cần hoàn thành tính giá trước khi khóa kỳ.',
  cost_run_incomplete: 'Đợt tính giá vốn chưa hoàn tất hoặc gặp lỗi. Cần hoàn thành tính giá trước khi khóa kỳ.',
  transfer_cycle: 'Các phiếu điều chuyển giữa các kho tạo thành vòng nên chưa tính được giá vốn.',
  invalid_transfer: 'Phiếu điều chuyển thiếu vế xuất hoặc nhập, hoặc trùng kho đi và kho đến.',
  next_year_opening_conflict: 'Tồn đầu năm sau đã khác số chuyển từ năm này nên không được ghi đè.',
  next_year_locked: 'Năm sau đã khóa kỳ hoặc đã chốt tồn đầu nên không cập nhật được số chuyển.',
  next_year_needs_full_year: 'Cần tính đến ngày 31/12 để cập nhật số chuyển sang năm sau.'
})

// What the accountant reads instead of the server code, with the next step.
// The month so far in the current working year. A past year opens on its December, a later one on its January.
export function defaultRange(year, today) {
  if (!year || today.startsWith(year)) return { from: today.slice(0, 7) + '-01', to: today }
  const month = year < today.slice(0, 4) ? '-12' : '-01'
  return { from: year + month + '-01', to: year + month + '-31' }
}

export const COST_BLOCKER_HELP = Object.freeze({
  opening_missing: { title: 'Chưa có tồn đầu đã xác nhận', action: 'Khai báo tồn đầu rồi bấm Xem trước lại.' },
  cost_recalc_required: { title: 'Còn phát sinh chưa tính giá vốn', action: 'Chọn Từ ngày sớm hơn để tính cả phát sinh cũ, rồi bấm Xem trước lại.' },
  transfer_cycle: { title: 'Điều chuyển vòng giữa các kho', action: 'Kiểm tra ngày và kho của các phiếu điều chuyển, sửa phiếu sai rồi bấm Xem trước lại.' },
  invalid_transfer: { title: 'Phiếu điều chuyển chưa đúng', action: 'Bổ sung đủ vế xuất, vế nhập và chọn hai kho khác nhau rồi bấm Xem trước lại.' },
  next_year_opening_conflict: { title: 'Tồn đầu năm sau đang khác số chuyển', action: 'Đối chiếu tồn đầu năm sau với tồn cuối năm này, chỉnh cho khớp rồi bấm Xem trước lại.' },
  next_year_locked: { title: 'Năm sau đã khóa', action: 'Mở khóa kỳ hoặc tồn đầu của năm sau rồi bấm Xem trước lại.' },
  next_year_needs_full_year: { title: 'Cần chọn đến hết năm', action: 'Chọn Đến ngày là 31/12 rồi bấm Xem trước lại.' }
})

export const NEXT_YEAR_STATE_LABELS = Object.freeze({
  update: 'Sẽ cập nhật khi áp dụng',
  conflict: 'Khác số chuyển, không ghi đè',
  locked: 'Năm đã khóa, không cập nhật'
})

// The earliest movement still waiting for a cost: `date` (yyyy-mm-dd) of the cost_recalc_required
// blockers, '' when the server sends none.
export function recalcFromDate(blockers) {
  const dates = (blockers || [])
    .filter(b => b.code === 'cost_recalc_required' && /^\d{4}-\d{2}-\d{2}$/.test(b.date))
    .map(b => b.date)
  return dates.sort()[0] || ''
}

// A preview lists them at the top level; a run that is read again only has them in its summary.
export function nextYearImpacts(run) {
  if (!run) return []
  const list = run.nextYearImpacts || (run.summary && run.summary.nextYearImpacts)
  return Array.isArray(list) ? list : []
}

export function costStatusLabel(status, provisional = false) {
  if (provisional) return COST_STATUS_LABELS.provisional
  return COST_STATUS_LABELS[status] || status || 'Chưa xác định'
}

export function previewRemainingMs(expiresAt, now = Date.now()) {
  if (!expiresAt) return 0
  const ts = Date.parse(expiresAt)
  if (Number.isNaN(ts)) return 0
  return Math.max(0, ts - now)
}

export function isPreviewExpired(expiresAt, now = Date.now()) {
  if (!expiresAt) return false
  const ts = Date.parse(expiresAt)
  return !Number.isNaN(ts) && ts <= now
}

export function formatRemainingTime(expiresAt, now = Date.now()) {
  if (!expiresAt) return ''
  const ms = previewRemainingMs(expiresAt, now)
  if (ms <= 0) return 'Đã quá hạn 15 phút (cần xem trước lại)'
  const totalSec = Math.ceil(ms / 1000)
  const mins = Math.floor(totalSec / 60)
  const secs = totalSec % 60
  return 'Còn ' + mins + ' phút ' + String(secs).padStart(2, '0') + ' giây'
}

/**
 * Extracts user-friendly error message and blocker items from cost_close_check_v1 or cost-run API failures.
 */
export function parseCostError(err, fallback = 'Chưa thực hiện được thao tác giá vốn. Thử lại sau.') {
  const data = (err && err.response && err.response.data) || {}
  const code = data.code || ''
  const rawBlockers = Array.isArray(data.blockers) ? data.blockers
    : Array.isArray(data.issues) ? data.issues : []
  const blockers = rawBlockers.map(item => {
    if (typeof item === 'string') return { code: '', message: item }
    const itemCode = item.code || ''
    return {
      code: itemCode,
      message: item.message || COST_ERROR_MESSAGES[itemCode] || itemCode || 'Chặn nghiệp vụ giá vốn',
      scope: item.scope || item.warehouse || item.account || ''
    }
  })
  const message = data.message || COST_ERROR_MESSAGES[code] || (blockers.length ? blockers[0].message : null) ||
    (isServerError(err) ? SERVER_ERROR_TEXT : fallback)
  const isCostCloseBlocker = Boolean(
    COST_ERROR_MESSAGES[code] ||
    blockers.some(b => Boolean(COST_ERROR_MESSAGES[b.code])) ||
    (data.source === 'cost_close_check_v1')
  )
  return { code, message, blockers, isCostCloseBlocker }
}

/**
 * Reference cost lookup for TAB StockOut (GET /portal/stock/cost-reference).
 * Never computes cost on FE; requires explicit warehouse, itemId, account, date.
 */
export async function fetchCostReference({ warehouse, itemId, account, date }) {
  if (!warehouse || !itemId || !account || !date) return null
  return request.get('/portal/stock/cost-reference', {
    params: {
      warehouse: String(warehouse),
      itemId: String(itemId),
      account: String(account),
      date: String(date)
    },
    localErrors: true,
    preserveEditor: true
  })
}

/**
 * Preview a stock cost run (POST /portal/stock/cost-runs/preview).
 */
export async function previewCostRun({ from, to, warehouseIds = [], itemIds = [], page = 1, size = 30 }) {
  return request.post('/portal/stock/cost-runs/preview', {
    from,
    to,
    warehouseIds: (warehouseIds || []).map(String).filter(Boolean),
    itemIds: (itemIds || []).map(String).filter(Boolean),
    page,
    size
  }, { localErrors: true })
}

/**
 * Read a stock cost run with pagination (GET /portal/stock/cost-runs/{id}).
 */
export async function readCostRun(id, { page = 1, size = 30 } = {}) {
  return request.get('/portal/stock/cost-runs/' + encodeURIComponent(String(id)), {
    params: { page, size },
    localErrors: true
  })
}

/**
 * Apply a previewed stock cost run (POST /portal/stock/cost-runs/{id}/apply).
 */
export async function applyCostRun(id, { requestId, version, sourceVersion, reason = '' }) {
  return request.post('/portal/stock/cost-runs/' + encodeURIComponent(String(id)) + '/apply', {
    requestId: requestId || makeUuid(),
    version,
    sourceVersion,
    reason: String(reason || '').trim()
  }, { localErrors: true })
}
