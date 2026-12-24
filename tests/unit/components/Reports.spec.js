import { shallowMount } from '@vue/test-utils'
import Reports from '@/views/portal/Reports'
import forms from '@/views/portal/report-forms.json'
import { parseReportNumber, recalculateReportLines, detectReportMismatches } from '@/views/portal/report-values'
import { voucherContext } from '@/views/portal/voucher-session'
import { readWork, saveWork } from '@/views/portal/work'
import request from '@/utils/request'

jest.mock('@/utils/request', () => ({ get: jest.fn() }))
jest.mock('@/views/portal/work', () => ({ dateToday: () => '2026-01-01', readWork: jest.fn(), saveWork: jest.fn(), saveFailure: () => 'Lỗi' }))
jest.mock('@/views/portal/voucher-session', () => ({ voucherContext: jest.fn(), registerWorkGuard: jest.fn(), releaseWorkGuard: jest.fn() }))

function lines(key, values, method) {
  return (method === 'indirect' ? forms.indirect : forms.forms[key].rows).map(([code, label]) => ({ code, label, value: values[code] || '', source: 'Nhập tay' }))
}
function calculate(key, values, method) {
  const rows = lines(key, values, method)
  recalculateReportLines(key, rows, method)
  return Object.fromEntries(rows.map(r => [r.code, r.value]))
}
test('B02, phân cách và đối chiếu bản cũ', () => {
  expect(Number.isNaN(parseReportNumber('1.23,4'))).toBe(true)
  expect(parseReportNumber('-1.234,50').toFixed()).toBe('-1234.5')
  const rows = lines('dnn-b02', { '01': '1000', '23': '999' })
  recalculateReportLines('dnn-b02', rows)
  rows.find(r => r.code === '10').value = '1.000'
  expect(detectReportMismatches('dnn-b02', rows)).toEqual([])
  rows.find(r => r.code === '01').value = '0'
  expect(detectReportMismatches('dnn-b02', rows).map(r => r.code)).toContain('10')
  recalculateReportLines('dnn-b02', rows)
  for (const code of ['10', '20', '30', '50', '60']) expect(rows.find(r => r.code === code).value).toBe('0')
  for (const f of ['hn', 'dn']) expect(calculate(f + '-b02', { '21': '3', '22': '5', '23': '1', '24': '20', '27': '4', '52': '2' })['60']).toBe(f === 'hn' ? '9' : '5')
})
test('B03 direct và indirect', () => {
  for (const f of ['dn', 'hn', 'dnn']) {
    const values = { '01': '2', '09': '3', '25': '5', '27': '7', '35': '1', '60': '2' }
    expect(calculate(f + '-b03', values, 'direct')['70']).toBe(f === 'dnn' ? '10' : '17')
    expect(calculate(f + '-b03', values, 'indirect')['70']).toBe('20')
  }
})
test('B01 không cộng lặp', () => {
  const values = { '411a': '5', '411b': '3', '420': '7', '429': '4', '311': '1', '234': '-2', '261': '5', '279': '8' }
  expect(calculate('dn-b01', values)).toMatchObject({ '440': '16', '280': '3' })
  expect(calculate('hn-b01', values)).toMatchObject({ '440': '20', '280': '6' })
  expect(calculate('dnn-b01a', { '124': '4', '320': '7', '417': '3' })).toMatchObject({ '200': '4', '500': '10' })
  expect(calculate('dnn-b01b', { '215': '4', '427': '7', '517': '3' })).toMatchObject({ '300': '4', '600': '10' })
})
test('01/GTGT giữ bảng kê và khấu trừ dương', () => {
  const rows = lines('tax-vat', { '34': '50', '35': '5', '25': '20', '42': '2' })
  const row = c => rows.find(r => r.code === c)
  row('34').source = row('35').source = 'Bảng kê hóa đơn'
  recalculateReportLines('tax-vat', rows)
  expect(['34', '35', '41', '43'].map(c => row(c).value)).toEqual(['50', '5', '15', '13'])
  expect(detectReportMismatches('tax-vat', rows)).toEqual([])
  row('32a').value = '12'
  row('31').value = '1'
  recalculateReportLines('tax-vat', rows)
  expect(['34', '35', '41', '43'].map(c => row(c).value)).toEqual(['12', '1', '19', '17'])
})
const flush = () => new Promise(resolve => setTimeout(resolve, 0))
async function mount(propsData = {}) {
  const wrapper = shallowMount(Reports, { propsData, stubs: { 'router-link': true, 'el-dialog': { template: '<div><slot/></div>' }}, mocks: { $route: { query: {}, fullPath: '/reports' }, $message: { success: jest.fn() }}})
  await flush()
  return wrapper
}
beforeEach(() => {
  voucherContext.mockReturnValue({ mst: 'a', owner: 'u', year: '2026' })
  request.get.mockResolvedValue({ mst: 'a', from: '2026-01-01', to: '2026-12-31', rows: [] })
  readWork.mockResolvedValue([])
  global.crypto = { randomUUID: () => 'id' }
})

test.each([
  ['1250000000', '1.250.000.000'],
  ['-1250000000.25', '-1.250.000.000,25'],
  ['-1.234,50', '-1.234,5']
])('hiển thị %s thành %s ngoài lúc nhập và giữ nguyên dữ liệu lưu', async(raw, formatted) => {
  const wrapper = await mount()
  const vm = wrapper.vm
  await vm.prepare()
  const amount = () => wrapper.findAll('tbody tr').wrappers.find(row => row.find('td').text() === '01').find('input')
  amount().setValue(raw)
  await flush()

  const payloads = []
  for (let i = 0; i < 2; i++) {
    saveWork.mockImplementationOnce(async(category, sheet) => {
      expect(category).toBe('reports')
      payloads.push(JSON.parse(JSON.stringify(sheet.details)))
      return sheet
    })
  }
  await vm.save()
  const beforeFocus = amount().element.value
  amount().trigger('focus')
  await flush()
  expect(amount().element.value).toBe(raw)
  amount().trigger('blur')
  await flush()
  const afterBlur = amount().element.value
  expect(vm.dirty).toBe(false)
  await vm.save()
  expect(payloads[0].lines.find(row => row.code === '01').value).toBe(raw)
  expect(payloads[1]).toEqual(payloads[0])
  expect([beforeFocus, afterBlur]).toEqual([formatted, formatted])
  wrapper.destroy()
})
test('4 bộ lọc, ở lại, lưu lỗi, quay về, đổi đơn vị, bỏ sửa', async() => {
  const w = await mount()
  const vm = w.vm
  vm.selected = 'dn-b03'
  await vm.prepare()
  expect(vm.dirty).toBe(false)
  const input = w.find('tbody input:not([disabled]):not([readonly])')
  input.setValue('987654')
  await flush()
  const controls = w.findAll('.tb-form select,.tb-form input')
  const change = i => {
    controls.at(i).element.value = ['dnn-b02', '2026-02-02', '2026-11-11', 'indirect'][i]
    controls.at(i).trigger('change')
  }
  const click = async(label, wrapper = w) => { wrapper.findAll('button').wrappers.find(b => b.text() === label).trigger('click'); await flush() }
  for (let i = 0; i < 4; i++) {
    const old = controls.at(i).element.value
    change(i)
    await flush()
    expect(w.find('tbody input:not([disabled]):not([readonly])').element.value).toBe('987.654')
    await click('Ở lại')
    expect(controls.at(i).element.value).toBe(old)
  }
  saveWork.mockRejectedValueOnce(new Error())
  change(0)
  await flush()
  await click('Lưu rồi chuyển')
  expect(vm.selected).toBe('dn-b03')
  Reports.beforeRouteLeave.call(vm, vm.sourceLink, vm.$route, jest.fn())
  w.destroy()
  const reopened = await mount()
  expect(reopened.vm.dirty).toBe(true)
  expect(JSON.stringify(reopened.vm.sheet)).toContain('987654')
  voucherContext.mockReturnValue({ mst: 'b' })
  expect(await reopened.vm.save()).toBe(false)
  reopened.find('.tb-form select').setValue('dnn-b02')
  await flush()
  await click('Bỏ thay đổi', reopened)
  expect(reopened.vm.sheet).toBeNull()
  reopened.destroy()
})
test('lưu rồi chuyển khi tải lại lỗi', async() => {
  const w = await mount()
  await w.vm.prepare()
  w.vm.sheet.details.lines.find(r => r.code === '23').value = '987654'
  saveWork.mockImplementationOnce(async(_, s) => s)
  readWork.mockRejectedValueOnce(new Error())
  const pending = w.vm.prepare()
  await flush()
  await w.vm.resolveLeave('save')
  await pending
  expect(JSON.stringify(w.vm.records)).toContain('987654')
  w.destroy()
})

test('lấy từ sổ và mở lại bản cũ chỉ sửa khi áp dụng', async() => {
  const w = await mount()
  const vm = w.vm
  request.get.mockResolvedValueOnce({ rows: [{ account: '511', credit: '1000', debit: '0' }] })
  await vm.prepare()
  const line = c => vm.sheet.details.lines.find(r => r.code === c)
  expect(line('10').value).toBe('1000')
  vm.selectSource(line('01'))
  w.setData({ account: '111', metric: 'credit' })

  request.get.mockResolvedValueOnce({ rows: [{ account: '111', credit: '0' }] })
  await vm.mapLine()
  expect(line('10').value).toBe('0')
  const old = JSON.parse(JSON.stringify(vm.sheet))
  old.details.lines.find(r => r.code === '10').value = '1.000'
  vm.newSheet()
  await vm.open(old)
  expect(vm.dirty).toBe(false)
  expect(line('10').value).toBe('1.000')
  expect(w.text()).toContain('Áp dụng kết quả tính lại')
  vm.recalculate()
  expect(vm.dirty).toBe(true)
  expect(line('10').value).toBe('0')
  const event = { preventDefault: jest.fn() }
  vm.beforeUnload(event)
  expect(event.preventDefault).toHaveBeenCalled()
  for (const hook of [Reports.beforeRouteLeave, Reports.beforeRouteUpdate]) {
    const next = jest.fn()
    const pending = hook.call(vm, { path: '/other', query: {}}, vm.$route, next)
    await vm.resolveLeave('stay')
    await pending
    expect(next).toHaveBeenCalledWith(false)
    expect(vm.dirty).toBe(true)
  }
  w.destroy()
})

test('bỏ thay đổi chỉ hỏi một lần khi rời báo cáo', async() => {
  const w = await mount()
  const vm = w.vm
  await vm.prepare()
  vm.sheet.details.lines.find(r => r.code === '23').value = '987654'
  expect(vm.dirty).toBe(true)
  const leaving = vm.confirmLeave()
  await vm.resolveLeave('discard')
  expect(await leaving).toBe(true)
  expect(vm.dirty).toBe(false)
  expect(vm.baseline).toBe(JSON.stringify(vm.sheet.details))
  const event = { preventDefault: jest.fn() }
  vm.beforeUnload(event)
  expect(event.preventDefault).not.toHaveBeenCalled()
  const next = jest.fn()
  await Reports.beforeRouteLeave.call(vm, { path: '/login' }, vm.$route, next)
  expect(next).toHaveBeenCalled()
  expect(vm.pendingLeave).toBeNull()
  w.destroy()
})

test.each(['34', '35'])('01/GTGT giữ %s nhập tay và lấy từ sổ khi trống chi tiết', async code => {
  const w = await mount()
  w.setProps({ tax: true })
  w.setData({ selected: 'tax-vat' })
  request.get.mockResolvedValueOnce({ rows: [{ kind: 'Bán ra', net: '100', tax: '10' }] })
  const vm = w.vm
  await vm.prepare()
  const row = c => vm.sheet.details.lines.find(r => r.code === c)
  const line = row(code)
  line.value = '75'
  vm.editLine(line)
  expect(line).toMatchObject({ value: '75', source: 'Nhập tay' })
  expect(vm.isFormula(line)).toBe(false)
  vm.selectSource(line)
  w.setData({ account: '111', metric: 'credit' })
  request.get.mockResolvedValueOnce({ rows: [{ account: '111', credit: '86' }] })
  await vm.mapLine()
  expect(line).toMatchObject({ value: '86', source: 'TK 111 · Có' })
  expect(detectReportMismatches('tax-vat', vm.sheet.details.lines)).toEqual([])
  const detail = row(code === '34' ? '29' : '31')
  detail.value = '0'
  vm.editLine(detail)
  expect(line).toMatchObject({ value: '0', source: 'Công thức' })
  expect(vm.isFormula(line)).toBe(true)
  w.destroy()
})

test('tờ khai lấy [25] từ thuế được khấu trừ, [24] giữ toàn bộ thuế mua vào', async() => {
  request.get.mockImplementation(async path => path === '/portal/vat'
    ? { rows: [{ kind: 'Mua vào', net: '3000000', tax: '300000', deductible_tax: '200000' }, { kind: 'Bán ra', net: '5000000', tax: '500000' }] }
    : { mst: 'a', from: '2026-01-01', to: '2026-12-31', rows: [] })
  const w = await mount({ tax: true })
  const vm = w.vm
  vm.selected = 'tax-vat'
  await vm.prepare()
  const value = code => vm.sheet.details.lines.find(line => line.code === code).value
  expect([value('24'), value('25'), value('36')]).toEqual(['300000', '200000', '300000'])
  w.destroy()
})
