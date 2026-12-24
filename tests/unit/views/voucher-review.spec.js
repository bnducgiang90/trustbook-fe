// Review screen: the sent voucher in words, without technical keys and without dropping a value.
import { reviewView, voucherTotal } from '@/views/portal/voucher-review'

const view = (body, names) => reviewView({ entries: [], ...body }, names)
const info = result => result.info.map(([label, value]) => label + ': ' + value)
const table = (result, tab) => result.tables.find(t => t.tab === tab)
// Each row as { column label: text }, extra lines under 'thêm'.
const rows = (result, tab) => table(result, tab).rows.map(row => {
  const out = {}
  table(result, tab).columns.forEach((column, i) => { out[column.label] = row.cells[i] })
  if (row.notes.length) out['thêm'] = row.notes
  return out
})

test('phiếu mua vật tư: nhãn tiếng Việt, ngày và số kiểu Việt, phần rỗng ẩn đi', () => {
  const result = view({
    schemaVersion: 5, supportsAllocations: true, kindKey: 'phieunhapvattucongcu', kind: 'Nhập vật tư - công cụ', year: '2025', currency: 'VND',
    partner: 'Công ty Minh An', inputTitle: 'x', inputDate: '20/11/2025', savedAt: '2025-11-20T02:00:00Z',
    header: { hienSoChungTu: true, hinhThucTT: 'CK', tenDonVi: 'Công ty Minh An', maSoThue: '0100000000', tenNguoiGiaoDich: 'An', maNguoiGiaoDich: 'ND1' },
    entries: [
      { lineId: 'a', key: 'a', debit: '152', credit: '331', chiTietCo: 'NCC012', amount: '10000000', inputAmount: '10.000.000', memo: 'Nhập kho vật tư' },
      { lineId: 'b', debit: '1331', credit: '331', amount: '1000000', memo: 'Thuế', thoiHanThanhToan: '2025-12-20' }
    ],
    invoiceIn: [{ lineId: 'i', kyHieu: '1C25TAA', soHoaDon: '215', ngayHoaDon: '2025-11-20', tienHang: '10000000', thueSuat: '10', tienThue: '1000000', tongTien: '11000000', khongKhauTru: false }],
    stockIn: [{ lineId: 's', maKhoNhap: 'KHO1', maVatTu: 'VT01', tenVatTu: 'Vật tư A', dvt: 'Cái', soLuong: '100', donGiaBan: '60000', thanhTien: '6000000', dongHachToan: '1' }],
    stockOut: [], invoiceOut: [], assets: []
  })
  expect(info(result)).toEqual(['Loại chứng từ: Phiếu nhập vật tư - công cụ', 'Đối tác: Công ty Minh An', 'Thanh toán: Chuyển khoản',
    'MST đối tác: 0100000000', 'Người giao dịch: An (ND1)'])
  expect(result.tables.map(t => t.title)).toEqual(['Hóa đơn mua vào', 'Nhập vật tư'])
  expect(rows(result, 'invoiceIn')).toEqual([{ 'Ký hiệu': '1C25TAA', 'Số hóa đơn': '215', 'Ngày hóa đơn': '20/11/2025',
    'Tiền hàng': '10.000.000', 'Thuế suất': '10%', 'Tiền thuế': '1.000.000', 'Tổng tiền': '11.000.000' }])
  expect(rows(result, 'stockIn')).toEqual([{ 'Kho nhập': 'KHO1', 'Vật tư': 'VT01 Vật tư A', 'ĐVT': 'Cái', 'Số lượng': '100',
    'Đơn giá': '60.000', 'Thành tiền': '6.000.000', 'Dòng hạch toán': '1' }])
  expect(result.entries.map(e => e.amount)).toEqual(['10.000.000', '1.000.000'])
  expect(result.entries[1].notes).toEqual(['Hạn thanh toán: 20/12/2025'])
  expect(result.total).toBe('11.000.000')
  expect(result.currency).toBe('VND')
})

test('thuế không khấu trừ, phân bổ, tài sản và ô chưa đọc được đều hiện', () => {
  const result = view({
    kindKey: 'tangtaisan', header: { hienSoChungTu: false, luuTaiKhoan: 'true', soTaiKhoan: '001', nganHang: 'NH A' },
    entries: [{ lineId: 'e1', debit: '211', credit: '331', amount: '100', thueKhongKhauTru: '10' }],
    invoiceIn: [{ tienHang: '100', khongKhauTru: true, tienThue: '', inputValues: { tienThue: '12,,3' },
      allocations: [{ entryId: 'e1', role: 'asset_cost', amount: '100', account: '211' }, { entryId: 'zz', role: 'fee', amount: '5' }] }],
    assets: [{ code: 'TS01', account: '211', quantity: '1', value: '100', entry: '1' }]
  })
  expect(info(result)).toContain('In số chứng từ: Không')
  expect(info(result)).toContain('Số tài khoản: 001')
  expect(info(result)).toContain('Lưu số tài khoản vào danh mục: Có')
  expect(result.entries[0].notes).toEqual(['Thuế không khấu trừ cộng khi ghi sổ: 10'])
  expect(rows(result, 'invoiceIn')[0]['Không khấu trừ']).toBe('Có')
  expect(rows(result, 'invoiceIn')[0]['thêm']).toEqual([
    'Chưa đọc được, Tiền thuế: 12,,3',
    'Phân bổ Nguyên giá tài sản 100 vào dòng hạch toán 1, TK 211',
    'Phân bổ Phí phân bổ 5 vào dòng hạch toán không còn trên phiếu'
  ])
  expect(rows(result, 'assets')).toEqual([{ 'Mã tài sản': 'TS01', 'TK tài sản': '211', 'Số lượng': '1', 'Giá trị biến động': '100', 'Dòng hạch toán': '1' }])
})

test('phiếu kiểu cũ vẫn đọc được, trường lạ không bị bỏ và không lộ tên khóa', () => {
  const result = view({
    header: { maSoThue: '', tenDonVi: 'Khách lẻ', nhaCungCap: '77', hachToanNgoaiTe: false, ghiChuRieng: 'giao buổi sáng' },
    partner: 'Khách lẻ', currency: 'VND', lyDoKhac: 'bù trừ',
    entries: [{ dongChungTu: 1, tkNo: '111', tkCo: '131', soTien: 500, debit: '111', credit: '131', amount: 500, dienGiai: 'Thu tiền', soTienQuyDoi: '500' }],
    invoiceOut: [{ id: 9, soHoaDon: '5', tienHang: 500, maNhom: '11111111-2222-3333-4444-555555555555' }]
  })
  expect(info(result)).toEqual(['Đối tác: Khách lẻ', 'Nhà cung cấp: 77', 'Thông tin khác: giao buổi sáng', 'Thông tin khác: bù trừ'])
  // The old screen's own copies of debit, credit and amount are not repeated.
  expect(result.entries[0]).toMatchObject({ debit: '111', credit: '131', amount: '500', memo: 'Thu tiền', notes: ['Thông tin khác: 500'] })
  expect(rows(result, 'invoiceOut')).toEqual([{ 'Số hóa đơn': '5', 'Tiền hàng': '500', 'thêm': ['Nhóm vật tư: đã chọn theo danh mục'] }])
  expect(JSON.stringify(result.info)).not.toMatch(/lyDoKhac|ghiChuRieng/)
})

test('ngoại tệ hiện tiền tệ, tỷ giá và tổng theo nguyên tệ; tên đối tác theo danh mục', () => {
  const names = id => id === '12' ? 'Công ty Mua (DT1)' : ''
  const result = view({
    currency: 'USD', rate: '25000', header: { khachHang: '12' },
    entries: [{ debit: '1122', credit: '131', amount: '10.5' }, { debit: '1122', credit: '131', amount: '0.25' }],
    invoice: { series: 'AA', number: '7', gross: '10.75', currency: 'USD' }
  }, names)
  expect(info(result)).toEqual(['Đối tác: Công ty Mua (DT1)', 'Tiền tệ: USD', 'Tỷ giá (VND/USD): 25.000', 'Hóa đơn nhập từ tệp: AA, 7, 10,75, USD'])
  expect(result.total).toBe('10,75')
})

test('phân bổ ngoại tệ: người duyệt thấy tiền quy đổi VND của từng phần', () => {
  const result = view({
    currency: 'USD', rate: '25000',
    entries: [{ lineId: 'e1', debit: '152', credit: '331', amount: '10.5' }],
    stockIn: [{ maVatTu: 'VT01', allocations: [{ entryId: 'e1', role: 'fee', amount: '10.5', baseAmount: '262500' }] }]
  })
  expect(rows(result, 'stockIn')[0]['thêm']).toEqual(['Phân bổ Phí phân bổ 10,5 vào dòng hạch toán 1, quy đổi 262.500 VND'])
})

test('tổng hạch toán: không cộng được thì để trống', () => {
  expect(voucherTotal([{ amount: '1' }, { amount: 2 }])).toBe('3')
  expect(voucherTotal([{ amount: '' }, { amount: '1.5' }])).toBe('1,5')
  expect(voucherTotal([{ amount: 'abc' }])).toBe('')
  expect(voucherTotal(undefined)).toBe('0')
})
