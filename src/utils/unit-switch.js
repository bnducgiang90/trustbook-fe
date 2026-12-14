import request from '@/utils/request'

export function bookAccessInfo(unit) {
  const status = unit.book_status
  if (status === 'archived' || unit.archived || unit.can_enter === false) {
    return { status: 'archived', canEnter: false, label: 'Hết hạn truy cập sổ', tone: 'danger', reason: unit.book_reason || 'Đã hết thời gian truy cập sổ.' }
  }
  if (status === 'expired' || unit.expired) {
    return { status: 'expired', canEnter: true, label: 'Gói hết hạn (chỉ xem/xuất)', tone: 'warning', reason: unit.book_reason || 'Gói đã hết hạn. Chỉ xem và xuất dữ liệu trong thời hạn lưu sổ.' }
  }
  if (status === 'read_only' || unit.read_only) {
    return { status: 'read_only', canEnter: true, label: 'Chỉ đọc', tone: 'warning', reason: unit.book_reason || 'Đơn vị đang ở chế độ chỉ đọc vì vượt hạn mức của gói hiện tại.' }
  }
  return { status: 'active', canEnter: true, label: 'Đang hoạt động', tone: 'ok', reason: '' }
}

const fetchCurrentUnits = () => request.get('/portal/access/units', { localErrors: true })

export async function verifyUnitEntry(targetMst, fetchUnits = fetchCurrentUnits) {
  try {
    const units = await fetchUnits()
    const unit = units.find(u => u.mst === targetMst)
    if (!unit) return { ok: false, units, code: 'unit_access_revoked', reason: 'Quyền vào đơn vị này đã bị thu hồi.' }
    const info = bookAccessInfo(unit)
    if (!info.canEnter) return { ok: false, unit, units, code: 'book_access_archived', reason: info.reason }
    return { ok: true, unit, units }
  } catch {
    return { ok: false, code: 'verify_failed', reason: 'Không kiểm tra được tình trạng quyền vào sổ. Vui lòng thử lại.' }
  }
}
