import { incomeStatement,financialPosition,directCashFlow,reportLineLabel } from '@/views/portal/report-values'
import { csvCell, displayValue } from '@/views/portal/catalog'
import { invoiceFromXml } from '@/views/portal/invoice-xml'
import forms from '@/views/portal/report-forms.json'

test('kết quả kinh doanh DNN dùng số thập phân đúng và trừ chi phí', () => {
  const rows = [{ account:'511', debit:'0', credit:'9007199254740993.25' }, { account:'632', debit:'1.15', credit:'0' }]
  const result = incomeStatement(rows,'dnn')
  expect(result['60']).toBe('9007199254740992.1')
  expect(displayValue('amount',result['60'])).toBe('9.007.199.254.740.992,1')
  expect(incomeStatement(rows,'dn')['50']).toBeUndefined()
})

test('mỗi bộ biểu mẫu từ prototype đều có mã định danh riêng', () => {
  expect(Object.keys(forms.forms)).toHaveLength(21)
  expect(Object.entries(forms.forms).every(([key,form]) => key === form.key && (form.rows.length || form.kind === 'trial'))).toBe(true)
})

test('số cuối kỳ chỉ cộng tài khoản lá và để trống nếu thiếu mốc số dư', () => {
  const accounts=[{account:'211',closing:'100'},{account:'2111',parent:'211',closing:'100'},{account:'2141',closing:null}]
  expect(financialPosition(accounts,'dnn-b01a')).toEqual({'151':'100'})
  expect(directCashFlow([{opposite:'334',debit:'0',credit:'31.75'}])).toEqual({'03':'-31.75'})
})

test('ô CSV giữ nguyên dấu thập phân và thoát ký tự trong nội dung', () => {
  expect(csvCell('-123.45')).toBe('"-123.45"')
  expect(csvCell('=SUM(1)')).toBe('"\'=SUM(1)"')
  expect(csvCell('Hàng "A"')).toBe('"Hàng ""A"""')
})

test('đọc XML hóa đơn có namespace, đối chiếu MST và giữ độ chính xác tổng tiền', () => {
  const xml = '<HDon xmlns="urn:invoice"><DLHDon><TTChung><SHDon>001</SHDon><DVTTe>VND</DVTTe></TTChung><NBan><MST>SELL</MST><Ten>Seller</Ten></NBan><NMua><MST>BUY</MST></NMua><TToan><TgTTTBSo>9007199254740993.50</TgTTTBSo></TToan></DLHDon></HDon>'
  expect(invoiceFromXml(xml,'BUY')).toMatchObject({number:'001',partner:'Seller',gross:'9007199254740993.50',tax:null})
  expect(() => invoiceFromXml(xml,'OTHER')).toThrow('MST')
  expect(() => invoiceFromXml('<!DOCTYPE HDon>'+xml,'BUY')).toThrow('XML')
})

test('đơn vị theo từng chỉ tiêu khi lập và chia sẻ báo cáo', () => {
  const label = (form, code, name) => reportLineLabel(form, { code, label: name })
  expect(label('tax-pitfinal', '37', 'Số cá nhân')).toBe('Số cá nhân (người)')
  expect(label('tax-pitfinal', '38', 'Số thuế')).toBe('Số thuế (VND)')
  expect(label('tax-resource', '5', 'Thuế suất (%)')).toBe('Thuế suất (%)')
  expect(label('dn-b02', '70', 'Lãi cơ bản trên cổ phiếu')).toBe('Lãi cơ bản trên cổ phiếu (VND/cổ phiếu)')
  expect(label('dn-b09', 'I', 'Thông tin chung')).toBe('Thông tin chung')
})
