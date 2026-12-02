import { getUser } from '@/utils/auth'
import { selectedUnit, selectedYear } from '@/utils/work-unit'

export function voucherContext() {
  const session = (getUser() || {}).user || {}
  return {
    owner: String((session.user || {}).uId || ''),
    mst: selectedUnit(),
    year: String(selectedYear() || session.financialYear || '')
  }
}

let guard
export function registerWorkGuard(next) {
  guard = next
}
export function releaseWorkGuard(current) {
  if (guard === current) guard = null
}
export async function mayLeaveWork(nextQuery) {
  return guard ? guard(nextQuery) : true
}
