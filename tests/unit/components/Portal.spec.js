import { incomeStatement,financialPosition,directCashFlow,reportLineLabel } from '@/views/portal/report-values'
import { csvCell, displayValue } from '@/views/portal/catalog'
import { invoiceFromXml } from '@/views/portal/invoice-xml'
import forms from '@/views/portal/report-forms.json'

test('bảng cổng kế toán giữ nguyên năm, số hóa đơn, số thứ tự và mã', () => {
  expect(displayValue('year', 2026)).toBe('2026')
  expect(displayValue('code', '0001234')).toBe('0001234')
  expect(displayValue('book_number', 12345)).toBe('12345')
  expect(displayValue('series', '001')).toBe('001')
  expect(displayValue('invoices', 12345)).toBe('12.345')
})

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

test('mẫu B01-DN và B02-DN khớp mã số Phụ lục IV Thông tư 99', () => {
  const codes = key => forms.forms[key].rows.map(row => row[0])
  for (const key of Object.keys(forms.forms)) expect(new Set(codes(key)).size).toBe(codes(key).length)
  const b01 = codes('dn-b01')
  expect(b01.slice(b01.indexOf('400'))).toEqual(['400','411','411a','411b','412','413','414','415','416','417','418','419','420','420a','420b','440'])
  expect(forms.forms['dn-b01'].rows.find(row => row[0] === '440')[1]).toContain('440 = 300 + 400')
  expect(codes('hn-b01').slice(-3)).toEqual(['420b','429','440'])
  for (const code of ['124','125','126','136','137','142','151','161','162','216','238','242','266','271','313','319','337']) expect(b01).toContain(code)
  expect(forms.forms['dn-b01'].rows.find(row => row[0] === '162')[1]).toContain('Thuế GTGT được khấu trừ')
  expect(codes('dn-b02')).toEqual(['01','02','10','11','20','21','22','23','24','25','26','30','31','32','40','50','51','52','60','70','71'])
  expect(forms.forms['dn-b02'].rows.find(row => row[0] === '30')[1]).toContain('30 = 20 + 21 + 22 - (23 + 25 + 26)')
  const position = financialPosition([{account:'1331',closing:'7'},{account:'1111',closing:'5'}],'dn-b01')
  expect(position).toEqual({'111':'5','162':'7'})
  for (const code of Object.keys(position)) expect(b01).toContain(code)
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
