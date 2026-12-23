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
