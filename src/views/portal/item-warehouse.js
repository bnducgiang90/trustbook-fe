// Multi-warehouse item search, quick-create, and opening balance helpers (FEAT-BA-1712 · C2 / #19).
import request from '@/utils/request'

export const DEFAULT_STOCK_ACCOUNTS = Object.freeze(['152', '153', '155', '156', '1561', '1562', '157'])

function makeUuid() {
  if (typeof crypto !== 'undefined' && crypto && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return 'item-' + Math.random().toString(36).slice(2) + '-' + Date.now().toString(36)
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const isUuid = value => UUID.test(String(value || ''))

/**
 * Vouchers carry the group code (mã nhóm), never the group id. Returns '' for an id that is not in `groups`.
 */
export function groupCodeFor(value, groups = []) {
  const text = String(value || '')
  if (!isUuid(text)) return text
  const found = groups.find(g => String(g.id).toLowerCase() === text.toLowerCase())
  return found && found.code ? String(found.code) : ''
}

// Cards of the shared item list belong to the whole unit, so a card without a warehouse serves all of them.
export const servesWarehouse = (item, warehouse) => !warehouse || !item.warehouse || warehouse === item.warehouse

// The stock account of a line has to be one of the card's accounts. A card that lists none accepts any.
export function holdsAccount(item, account) {
  const accounts = item.accounts && item.accounts.length ? item.accounts : [item.account].filter(Boolean)
  return !account || !accounts.length || accounts.includes(account)
}

export function normalizeItem(raw, groups = []) {
  if (!raw || typeof raw !== 'object') return null
  const accounts = Array.isArray(raw.accounts)
    ? raw.accounts.map(a => String(a || '').trim()).filter(Boolean)
    : (raw.account ? [String(raw.account).trim()] : [])
  const openingKnown = typeof raw.openingKnown === 'boolean'
    ? raw.openingKnown
    : typeof raw.opening_known === 'boolean'
      ? raw.opening_known
      : (raw.opening_qty !== null && raw.opening_qty !== undefined)
  const available = raw.available != null
    ? String(raw.available)
    : raw.on_hand != null
      ? String(raw.on_hand)
      : null
  return {
    id: raw.id != null ? String(raw.id) : '',
    code: String(raw.code || ''),
    name: String(raw.name || ''),
    groupId: String(raw.groupId || raw.group_id || raw.category || ''),
    category: String(raw.groupCode || raw.group_code || '') ||
      groupCodeFor(raw.category, groups) || groupCodeFor(raw.groupId || raw.group_id, groups),
    uom: String(raw.uom || raw.unit || ''),
    unit: String(raw.unit || raw.uom || ''),
    warehouse: raw.warehouse != null ? String(raw.warehouse) : '',
    account: accounts[0] || '',
    accounts,
    available,
    openingKnown,
    version: raw.version != null ? Number(raw.version) : 0
  }
}

export function openingStatusText(item) {
  if (!item) return ''
  if (item.openingKnown === false) return 'Chưa có số liệu tồn đầu'
  if (item.available == null || item.available === '') return 'Đã xác nhận tồn đầu'
  if (Number(item.available) === 0) return 'Tồn: 0 (đã xác nhận)'
  return 'Tồn: ' + item.available
}

/**
 * Search items by warehouse, voucher date, and query (GET /portal/items?warehouse=...&date=...&q=...).
 */
export async function searchWarehouseItems({ warehouse = '', date = '', q = '' } = {}) {
  const params = {}
  if (warehouse !== '' && warehouse != null) params.warehouse = String(warehouse)
  if (date) params.date = String(date)
  if (q) params.q = String(q).trim()
  const res = await request.get('/portal/items', { params, localErrors: true, preserveEditor: true })
  const list = Array.isArray(res) ? res : (res && (res.items || res.rows)) || []
  const groups = Array.isArray(res && res.groups) ? res.groups : []
  return {
    items: list.map(raw => normalizeItem(raw, groups)).filter(Boolean),
    groups,
    total: res && res.total != null ? Number(res.total) : list.length
  }
}

/**
 * Create a shared item card independently of the draft (POST /portal/items).
 */
export async function quickCreateItem({ code, name, groupId, uom, accounts, requestId, groups = [] }) {
  const cleanCode = String(code || '').trim()
  const cleanName = String(name || '').trim()
  const cleanGroup = String(groupId || '').trim()
  const cleanUom = String(uom || '').trim()
  const cleanAccounts = (Array.isArray(accounts) ? accounts : String(accounts || '').split(/[,;\s]+/))
    .map(a => String(a || '').trim())
    .filter(Boolean)
  if (!cleanCode) throw new Error('Nhập mã vật tư.')
  if (!cleanName) throw new Error('Nhập tên vật tư.')
  if (!cleanGroup) throw new Error('Chọn nhóm vật tư.')
  if (!cleanUom) throw new Error('Nhập đơn vị tính.')
  if (!cleanAccounts.length) throw new Error('Chọn ít nhất một tài khoản kho.')
  const payload = {
    code: cleanCode,
    name: cleanName,
    groupId: cleanGroup,
    uom: cleanUom,
    accounts: cleanAccounts,
    requestId: requestId || makeUuid()
  }
  const created = await request.post('/portal/items', payload, { localErrors: true, preserveEditor: true })
  return normalizeItem(created && created.item ? created.item : created, groups)
}

/**
 * Save opening balances for one item in a warehouse (PUT /portal/item-openings/{warehouse}/{itemId}).
 */
export async function saveItemOpening({ warehouse, itemId, balances, version = 0, requestId }) {
  const url = '/portal/item-openings/' + encodeURIComponent(String(warehouse)) + '/' + encodeURIComponent(String(itemId))
  return request.put(url, {
    balances: (balances || []).map(b => ({
      account: String(b.account || '').trim(),
      qty: String(b.qty == null ? '0' : b.qty),
      amount: String(b.amount == null ? '0' : b.amount),
      confirmed: Boolean(b.confirmed)
    })),
    version: Number(version || 0),
    requestId: requestId || makeUuid()
  }, { localErrors: true })
}
