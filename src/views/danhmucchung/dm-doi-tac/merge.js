// Calls and words of the partner merge screen (SPEC 3C and 5.2). Cards are {id, name, tax_code, ..., is_customer,
// is_supplier, active, version}.
import request from '@/utils/request'
import { formatVndAmount } from '@/utils/amount'
import { api } from './partner'

const PATH = '/portal/partner-merges'
// A merge may rewrite many rows; the answer is waited for longer than a list.
const options = { localErrors: true, timeout: 30000 }

export const MAX_PARTNERS = 10
export const FIELDS = [
  ['name', 'Tên đối tác'], ['tax_code', 'Mã số thuế'], ['address', 'Địa chỉ'], ['district', 'Quận, huyện'],
  ['province', 'Tỉnh, thành'], ['phone', 'Điện thoại'], ['email', 'Email'], ['director', 'Giám đốc'],
  ['accountant', 'Kế toán'], ['business', 'Lĩnh vực kinh doanh']
]
export const OPENINGS = [
  ['du_no', 'Dư đầu phải thu, Nợ'], ['du_co', 'Dư đầu phải thu, Có'],
  ['du_no_ncc', 'Dư đầu phải trả, Nợ'], ['du_co_ncc', 'Dư đầu phải trả, Có']
]
// Accounts 131 and 331 are shown apart and never netted against each other (SPEC C4).
export const ACCOUNTS = ['131', '331']

export function listMerges(params, background = false) {
  return request.get(api(PATH), { params, ...options, background })
}
export function previewMerge(keep, merge) {
  return request.post(api(PATH + '/preview'), { keep, merge }, options)
}
export function sendMerge(body) {
  return request.post(api(PATH), body, options)
}
export function undoMerge(id, reason) {
  return request.post(api(PATH + '/' + encodeURIComponent(id) + '/undo'), { reason }, options)
}

export function blank(value) {
  const text = String(value === null || value === undefined ? '' : value).trim()
  return !text || text === '-'
}
export function amount(value) {
  return value === null || value === undefined || value === '' ? '' : formatVndAmount(value)
}
export function statusText(active) {
  return active ? 'Đang dùng' : 'Ngừng dùng'
}
export function time(at) {
  return at ? new Date(at).toLocaleString('vi-VN') : ''
}

// What a finished merge kept and dropped, field by field (SPEC C6).
export function choices(row) {
  const cards = [row.kept, ...(row.merged || [])]
  return FIELDS.map(([field, label]) => {
    const kept = blank(row.result && row.result[field]) ? '' : String(row.result[field])
    const dropped = cards
      .filter(card => card && !blank(card[field]) && String(card[field]) !== kept)
      .map(card => ({ id: card.id, value: String(card[field]) }))
    return { field, label, kept, dropped }
  }).filter(choice => choice.dropped.length)
}
