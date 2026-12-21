import { partnerRole, yearItems, resolvePaymentCode, isoDate, parseAmount, voucherSections, fold } from '@/views/portal/voucher-fields'
import { newDraft, editDraft, sameWrite, storedDraft } from '@/views/portal/voucher-draft'
import { vouchers } from '@/views/portal/catalog'
import { unpack } from '@/views/portal/work'

jest.mock('@/utils/request', () => ({}))

describe('Nhập chứng từ', () => {
  beforeAll(() => {
    Object.defineProperty(window, 'crypto', { configurable: true, value: { randomUUID: () => 'line-test' }})
  })
  test.each([undefined, 1, 2, 3, 4])('stockOut migration for version %s', schemaVersion => {
    const draft = newDraft(vouchers[3][0], '2026')
    expect(draft.details.schemaVersion).toBe(4)
    expect(draft.details.supportsAllocations).toBe(true)
    const saved = storedDraft(draft, '2026')
    expect(saved.details.schemaVersion).toBe(4)
    expect(saved.details.supportsAllocations).toBe(true)
    saved.details.schemaVersion = schemaVersion
    saved.details.stockOut = [{ donGiaBan: '10' }, { donGiaBan: '8', thanhTienBan: '16' }, { donGiaBan: '9', donGiaVon: '4' }]
    const rows = editDraft(saved).details.stockOut
    expect(rows[0].donGiaBan).toBe(schemaVersion >= 3 ? '10' : undefined)
    expect(rows[0].donGiaVon).toBe(schemaVersion >= 3 ? undefined : '10')
    expect(rows[1].donGiaBan).toBe('8')
    expect(rows[2].donGiaVon).toBe('4')
    expect(saved.details.stockOut[0].donGiaBan).toBe('10')
  })
  test.each([
    ['1.234', 0, '1234'],
    ['1.234,50', 2, '1234.5'],
    ['1234,5', 2, '1234.5'],
    ['1234,50', 0, null],
    ['1,23.50', 2, null],
    ['1,,2', 2, null],
    ['0', 0, '0'],
    ['90.071.992.547.409.931', 0, '90071992547409931']
  ])('số %s với %i chữ số lẻ', (text, scale, result) => expect(parseAmount(text, scale)).toBe(result))
  test('mặc định, nháp tiền mặt và vật tư theo năm', () => {
    expect(partnerRole(vouchers[4][0])).toBe('both')
    expect(newDraft(vouchers[2][0], '2026').details.header.hinhThucTT).toBe('CK')
    expect(resolvePaymentCode('CK', [{ code: 'ck' }])).toBe('ck')
    const draft = newDraft(vouchers[1][0], '2026')
    draft.details.partner = 'Cũ'
    draft.details.header.hinhThucTT = 'CK'
    expect(editDraft(draft).details.header.tenDonVi).toBe('Cũ')
    // SPEC 1.4, D5: cash vouchers default to cash but the chosen method is kept.
    expect(newDraft(vouchers[1][0], '2026').details.header.hinhThucTT).toBe('TM')
    expect(storedDraft(draft, '2026').details.header.hinhThucTT).toBe('CK')
    expect(storedDraft(draft, '2026').details.kindKey).toBe('phieuchitienmat')
    const rows = [{ code: 'a', year: 2025 }, { code: 'a', year: 2026 }, { code: 'a', year: 2026 }, { code: 'b', year: 2025 }]
    expect(yearItems(rows, '2026')).toEqual([rows[1]])
    expect(yearItems(rows, '2027')).toHaveLength(2)
  })
  test('ngày Việt Nam và năm nhuận', () => {
    expect(isoDate('29022024')).toBe('2024-02-29')
    expect(isoDate('29/02/2026')).toBe(null)
  })
  test('mỗi phiếu có hạch toán và các tab nghiệp vụ', () => {
    expect(vouchers).toHaveLength(11)
    expect(voucherSections(vouchers[7][0])).toEqual(['entries', 'assets', 'invoiceIn'])
    expect(voucherSections(vouchers[8][0])).toEqual(['entries', 'assets', 'invoiceOut'])
    expect(voucherSections(vouchers[9][0])).toEqual(['entries', 'assets'])
    expect(voucherSections(vouchers[10][0])).toEqual(['entries', 'stockOut', 'invoiceOut'])
    expect(voucherSections(vouchers[1][0])).toEqual(['entries', 'stockIn', 'invoiceIn'])
    expect(voucherSections(vouchers[6][0])).toEqual(['entries', 'stockIn', 'stockOut'])
    expect(fold('Đầu tư')).toBe('dau tu')
  })
  test('mở phiếu vật tư đã lưu trước khi đổi dấu gạch trong tên loại phiếu', () => {
    const oldKind = 'Nhập vật tư \u2013 công cụ'
    const title = 'Kho A \u2014 Kho B'
    const draft = unpack({ title, payload: JSON.stringify({ kind: oldKind, inputTitle: title }) }, 'vouchers')
    expect(draft.title).toBe(title)
    expect(draft.details.kind).toBe('Nhập vật tư - công cụ')
    expect(voucherSections(draft.details.kind)).toEqual(['entries', 'stockIn', 'invoiceIn'])
  })
  test('số tiền lẻ của nháp VND cũ vẫn giữ nguyên khi bổ sung diễn giải', () => {
    const editor = editDraft({ id: 'old', version: 1, title: 'Cũ', date: '2026-06-01',
      details: { kind: vouchers[0][0], entries: [{ amount: '123.45' }] }})
    editor.title = 'Đã bổ sung'
    expect(storedDraft(editor, '2026').details.entries[0].amount).toBe('123.45')
  })
  test('mở nháp cũ, giữ nguồn hóa đơn và bản nhập dở khi lưu lại', () => {
    const item = {
      id: 'id',
      version: 1,
      date: '2026-02-01',
      title: 'Hóa đơn',
      details: {
        invoice: { series: 'A', currency: 'USD' },
        kind: vouchers[1][0],
        entries: [{ amount: '1234.50' }]
      }
    }
    const draft = editDraft(item)
    expect(draft.details.entries[0].amount).toBe('1.234,5')
    draft.date = '31/02/2026'
    draft.details.entries[0].amount = '12,,3'
    const stored = storedDraft(draft, '2026')
    expect(stored.details.entries[0].amount).toBe('')
    expect(editDraft(stored).details.entries[0].amount).toBe('12,,3')
    expect(editDraft(stored).date).toBe('31/02/2026')
    expect(stored.details.invoice.series).toBe('A')
    expect(sameWrite(stored, { ...stored, version: 2 })).toBe(true)
  })

  test('QA-UAT-79-03: lọc bỏ dòng rỗng chỉ có key/lineId ở TAB ẩn nhưng bảo toàn 100% dữ liệu TAB cũ', () => {
    // Fresh Phiếu thu tiền mặt (allows stockOut, invoiceOut; hides stockIn, invoiceIn, assets)
    const pt = newDraft(vouchers[0][0], '2026')
    pt.title = 'Thu tiền khách lẻ'
    const storedPt = storedDraft(pt, '2026')
    expect(storedPt.details.entries).toEqual([])
    expect(storedPt.details.stockIn).toEqual([])
    expect(storedPt.details.invoiceIn).toEqual([])
    expect(storedPt.details.assets).toEqual([])
    expect(storedPt.details.stockOut).toEqual([])
    expect(storedPt.details.invoiceOut).toEqual([])

    // Re-open saved draft and re-save: UI blank placeholder rows must still be stripped to []
    const reopened = editDraft(storedPt)
    expect(reopened.details.stockIn).toHaveLength(1)
    const resaved = storedDraft(reopened, '2026')
    expect(resaved.details.stockIn).toEqual([])
    expect(resaved.details.invoiceIn).toEqual([])
    expect(resaved.details.assets).toEqual([])

    // Legacy hidden tab data on Phiếu thu tiền mặt MUST be 100% preserved
    const withLegacy = editDraft({
      id: 'legacy-pt-1',
      version: 2,
      title: 'Phiếu thu cũ có nhập kho',
      date: '2026-03-10',
      details: {
        kind: vouchers[0][0],
        entries: [{ lineId: 'e1', debit: '111', credit: '511', amount: '250000' }],
        stockIn: [{ lineId: 'legacy-si-1', maKhoNhap: 'K1', maVatTu: 'VT01', soLuong: '2', thanhTien: '200000' }],
        invoiceIn: [],
        assets: []
      }
    })
    const storedLegacy = storedDraft(withLegacy, '2026')
    expect(storedLegacy.details.entries).toHaveLength(1)
    expect(storedLegacy.details.entries[0]).toMatchObject({ lineId: 'e1', debit: '111', credit: '511', amount: '250000' })
    expect(storedLegacy.details.stockIn).toHaveLength(1)
    expect(storedLegacy.details.stockIn[0]).toMatchObject({ lineId: 'legacy-si-1', maKhoNhap: 'K1', maVatTu: 'VT01', soLuong: '2', thanhTien: '200000' })
    expect(storedLegacy.details.invoiceIn).toEqual([])
    expect(storedLegacy.details.assets).toEqual([])
  })
})
