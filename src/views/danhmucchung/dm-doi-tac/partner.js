// Shared calls and words of the partner catalog screens (FEAT-PARTNER-MERGE-01).
import request from '@/utils/request'

const base = process.env.VUE_APP_KLKT_APP_BASE_API || ''
export const TABLE = 'tblkhachhang_nhacungcap'
export const ROLES = ['customer', 'supplier']

export function api(path) {
  return base + path
}

// Errors are told apart by their code, never by the sentence the server wrote.
export function errorCode(error) {
  const data = error && error.response && error.response.data
  return (data && data.code) || ''
}
export function errorText(error, fallback) {
  const data = error && error.response && error.response.data
  return (data && (data.message || data.errorMessage)) || fallback
}
// No answer or a server failure: the write may or may not have happened.
export function unknownOutcome(error) {
  return !error || !error.response || error.response.status >= 500
}

export function roleText(isCustomer, isSupplier) {
  return [isCustomer ? 'Khách hàng' : '', isSupplier ? 'Nhà cung cấp' : ''].filter(Boolean).join(', ')
}

export function searchPartners(params) {
  const payload = { table_code: TABLE, page: params.page, pageSize: params.pageSize }
  if (params.role) payload.role = params.role
  if (params.keyword) payload.keyword = params.keyword
  return request.post(api('/dm/search'), payload, { localErrors: true, timeout: 30000 })
    .then(res => ({ items: res.data.items || [], total: Number(res.data.total || 0) }))
}

// The full card of one code. The search matches codes by substring, so the exact one is picked out of the pages.
export async function findPartner(id) {
  let page = 1
  for (;;) {
    const { items, total } = await searchPartners({ keyword: id, page, pageSize: 500 })
    const found = items.find(item => String(item.id) === String(id))
    if (found) return found
    if (!items.length || page * 500 >= total) return null
    page++
  }
}

// Bank accounts are filed under the partner's tax code, so partners sharing it share the list.
export async function loadBankAccounts(taxCode) {
  const result = await request.get(api('/portal/partner_banks'), {
    params: { ref: taxCode, size: 500, status: 'all' }, localErrors: true
  })
  if (!Array.isArray(result.rows) || result.total > result.rows.length) throw new Error('Incomplete bank list')
  return result.rows
    .filter(b => !b.partner || b.partner === taxCode)
    .map(b => ({ code: b.code.trim(), name: b.name || '', is_default: b.is_default === 'true', active: b.active !== 'false', saved: true }))
}
