import { parseTime } from '@/utils'

// D-01: the number boxes of the two asset forms.
const ASSET_NUMBERS = ['nam_sanxuat', 'soluong_dauky', 'nguyengia', 'haomon_luyke', 'giatri_conlai', 'so_nam_phanbo', 'sothang_phanbo']

// A stored empty value opens as an empty box; el-input-number would show null as 0.
export function openNumbers(row) {
  const values = {}
  for (const field of ASSET_NUMBERS) values[field] = row[field] === null ? undefined : row[field]
  // A year of 0 would be raised to the smallest year the box allows and saved.
  values.nam_sanxuat = row.nam_sanxuat || undefined
  return values
}

// An emptied box leaves undefined, which JSON drops; the server is told null instead.
export function sendEmptyNumbers(payload) {
  for (const field of ASSET_NUMBERS) {
    if (payload[field] === undefined) payload[field] = null
  }
}

// What an asset already had when bookkeeping started. Only /dm/search knows whether it can still be entered.
export const OPENING_FIGURES = ['soluong_dauky', 'nguyengia', 'haomon_luyke', 'giatri_conlai']

// stored is the card as saved: an old card that never had a quantity may still be given one.
export function lockedFigures(openingFigures, isEdit, stored) {
  if (!openingFigures || openingFigures.editable !== false) return []
  return OPENING_FIGURES.filter(field => !isEdit || field !== 'soluong_dauky' || Boolean(Number((stored || {}).soluong_dauky)))
}

// A new card that cannot take opening figures shows empty boxes, not zeros.
export function blankNewCard(openingFigures, form) {
  for (const field of lockedFigures(openingFigures, false)) form[field] = undefined
}

// The card date is the stored text until the date picker replaces it with a local Date.
function dayOf(value) {
  if (!value) return ''
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value
  const date = new Date(value)
  return isNaN(date) ? '' : parseTime(date, '{y}-{m}-{d}')
}

// Figures on a card dated after the start of bookkeeping are allowed, only worth a second look.
export function datedAfterStart(openingFigures, form) {
  const start = openingFigures && openingFigures.editable && openingFigures.startDate
  return Boolean(start) && dayOf(form.ngaylap_the) > start && OPENING_FIGURES.some(field => Number(form[field]))
}
