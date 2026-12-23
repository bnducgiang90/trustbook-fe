import request from '@/utils/request'

// FEAT-FISCAL-YEAR-01: accounts, sub-accounts and existing assets have one set of opening figures, changed only in the
// first book year. Returns that year while working in another one, otherwise null. The server enforces the rule;
// an older server sends no firstYear, and then nothing is read only.
export function lockedFirstYear(state) {
  return state && state.firstYear && Number(state.year) !== Number(state.firstYear) ? state.firstYear : null
}

export async function loadLockedFirstYear() {
  try {
    return lockedFirstYear(await request.get('/portal/opening', { localErrors: true, background: true, timeout: 30000 }))
  } catch (e) {
    return null
  }
}

// The balances of a locked row, as stored: the number inputs round and fill in values even when disabled.
export function storedBalances(row) {
  return { du_no_dau_ky: row.du_no_dau_ky, du_co_dau_ky: row.du_co_dau_ky }
}

export function firstYearNote(year) {
  return 'Số dư tài khoản chỉ sửa được ở năm đầu ghi sổ ' + year + '.'
}

export function assetFirstYearNote(year) {
  return 'Giá trị đầu kỳ của tài sản chỉ sửa được ở năm đầu ghi sổ ' + year + '.'
}
