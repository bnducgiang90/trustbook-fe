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
export function selectedYear() {
  const user = identity()
  return user && sessionStorage.getItem('tb-year-' + user.uId + '-' + selectedUnit())
}
export function setUnit(mst,year) {
  const user = identity()
  if (user) {
    sessionStorage.removeItem('tb-year-' + user.uId + '-' + selectedUnit())
    sessionStorage.setItem('tb-unit-' + user.uId,mst || user.taxCode)
    if (year) sessionStorage.setItem('tb-year-' + user.uId + '-' + selectedUnit(),String(year))
  }
}
