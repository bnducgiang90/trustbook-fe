import request from '@/utils/request'
export function dateToday() {
  const now = new Date()
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-')
}
export function unpack(row, category) {
  const details = JSON.parse(row.payload)
  let title = row.title
  if (category === 'vouchers' && details.kind === 'Nhập vật tư \u2013 công cụ') {
    if (!details.inputTitle && title === details.kind) title = 'Nhập vật tư - công cụ'
    details.kind = 'Nhập vật tư - công cụ'
  }
  if (category === 'reconciliations' && /^Đối chiếu \d{4}-\d{2}-\d{2} \u2014 \d{4}-\d{2}-\d{2}$/.test(title)) {
    title = title.replace(' \u2014 ', ' - ')
  }
  return { ...row, title, details }
}
export async function readWork(category) {
  const rows = await request.get('/portal/work/' + category, { localErrors: true, preserveEditor: category === 'vouchers' })
  return rows.map(row => unpack(row, category))
}
export async function saveWork(category, item) {
  const result = await request.put('/portal/work/' + category + '/' + item.id, {
    date: item.date, title: item.title, details: item.details, version: item.version
  }, { localErrors: true, preserveEditor: category === 'vouchers' })
  return unpack(result, category)
}
export function removeWork(category, item) {
  return request.delete('/portal/work/' + category + '/' + item.id, { params: { version: item.version }, localErrors: true })
}
export function saveFailure(error) {
  return error.response && error.response.status === 409
    ? 'Bản ghi đã thay đổi. Mở lại bản mới nhất trước khi lưu.'
    : 'Chưa lưu được dữ liệu. Vui lòng thử lại.'
}
