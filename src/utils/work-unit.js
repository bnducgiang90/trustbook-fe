import { getUser } from './auth'

function identity() {
  const session = getUser()
  return session && session.user && session.user.user
}
export function selectedUnit() {
  const user = identity()
  if (!user) return ''
  return sessionStorage.getItem('tb-unit-' + user.uId) || user.taxCode
}
export function delegatedUnit() {
  const user = identity()
  return user && selectedUnit() !== user.taxCode ? selectedUnit() : ''
}
// A buyer who signed up on the public site gets a private placeholder organization (TBUSR-...) so the
// legacy login works. It is not a tax code and opens no books. Until the buyer is granted a real unit
// and picks it, only the service and unit pages are useful; the server rejects every accounting API.
export function holdingAccount() {
  const user = identity()
  return Boolean(user && String(user.taxCode || '').startsWith('TBUSR-'))
}
export function unassigned() {
  return holdingAccount() && !delegatedUnit()
}
export const UNASSIGNED_PATHS = ['/portal/service', '/portal/units', '/noi-bo', '/dang-nhap', '/404', '/401']
// Screens a selected unit opens besides its portal pages. Catalog screens work on the selected unit (spec P6);
// "Danh mục khác" holds shared catalogs and stays with the home unit.
const UNIT_PATHS = ['/', '/dang-nhap', '/dashboard', '/goi-dich-vu', '/mua-hang/nhap-kho', '/noi-bo']
export function unitPath(path) {
  return UNIT_PATHS.includes(path) || (path.startsWith('/dm-') && path !== '/dm-others')
}
export function selectedYear() {
  const user = identity()
  return user && sessionStorage.getItem('tb-year-' + user.uId + '-' + selectedUnit())
}
// FEAT-FISCAL-YEAR-01: the server picks the default year of a unit, null when it has none yet, so no year is sent.
// A server without default_year keeps the old choice, the newest year of the list.
export function defaultYear(unit) {
  const year = unit.default_year !== undefined ? unit.default_year : String(unit.years || '').split(',')[0]
  return year ? Number(year) : undefined
}
export function setUnit(mst,year) {
  const user = identity()
  if (user) {
    sessionStorage.removeItem('tb-year-' + user.uId + '-' + selectedUnit())
    sessionStorage.setItem('tb-unit-' + user.uId,mst || user.taxCode)
    if (year) sessionStorage.setItem('tb-year-' + user.uId + '-' + selectedUnit(),String(year))
  }
}
