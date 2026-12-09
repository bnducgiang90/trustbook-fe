// A day written for people: 2024-01-01 becomes 01/01/2024. Anything that is not an ISO day is shown as it is.
export function day(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value == null ? '' : value))
  return m ? m[3] + '/' + m[2] + '/' + m[1] : String(value == null ? '' : value)
}

// A period: "01/01/2024 đến 31/12/2024". The word keeps the range apart from the separators inside each day.
export function dayRange(from, to) {
  if (!from && !to) return ''
  if (!to) return 'từ ' + day(from)
  if (!from) return 'đến ' + day(to)
  return day(from) + ' đến ' + day(to)
}
