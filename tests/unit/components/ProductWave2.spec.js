import { rowsFromSheet, cell } from '@/components/CatalogTransfer.vue'
import { initials, displayName } from '@/utils/profile'

jest.mock('@/utils/request', () => ({ get: jest.fn(), post: jest.fn() }))

const columns = [
  { field: 'id', label: 'Mã đối tác', required: false },
  { field: 'mst_kh_ncc', label: 'Mã số thuế', required: false },
  { field: 'ten_congty', label: 'Tên đối tác', required: true }
]

test('tệp nhập đọc theo tiêu đề cột, bỏ dòng trống và giữ số dòng của bảng tính', () => {
  const { rows, missing } = rowsFromSheet([
    ['Tên đối tác', ' mã  số thuế ', 'Cột lạ'],
    ['Công ty Minh An ', '0101234567', 'x'],
    ['', '', ''],
    ['Công ty Bình Minh', 101234568, '']
  ], columns)
  expect(missing).toEqual([])
  expect(rows).toEqual([
    { _line: 2, id: '', mst_kh_ncc: '0101234567', ten_congty: 'Công ty Minh An' },
    { _line: 4, id: '', mst_kh_ncc: 101234568, ten_congty: 'Công ty Bình Minh' }
  ])
})

test('thiếu cột bắt buộc thì báo tên cột', () => {
  expect(rowsFromSheet([['Mã đối tác'], ['KH1']], columns).missing).toEqual(['Tên đối tác'])
})

test('ngày trong Excel gửi theo giờ máy, không lệch sang hôm trước', () => {
  expect(cell(new Date(2026, 0, 15))).toBe('2026-01-15')
  expect(cell('  KH01 ')).toBe('KH01')
  expect(cell(2500)).toBe(2500)
})

test('ảnh đại diện mặc định dùng chữ cái đầu của họ và tên', () => {
  expect(initials('Nguyễn Văn An')).toBe('NA')
  expect(initials('kiemthu')).toBe('KI')
  expect(initials('')).toBe('?')
  expect(displayName({ fullName: '', email: 'a@b.vn', username: 'a' })).toBe('a@b.vn')
})
