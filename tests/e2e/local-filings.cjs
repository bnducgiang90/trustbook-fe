const assert = require('node:assert/strict')
const {chromium} = require('playwright-core')
const {login,base} = require('./local-voucher.cjs')
async function selectBook(page,mst) {
  await page.goto(base+'/#/portal/units')
  const row=page.locator('.el-table__body-wrapper tr').filter({hasText:mst})
  await row.getByRole('button',{name:'Áp dụng'}).click()
  await page.waitForURL(u=>u.hash.includes('/dashboard'))
}
async function file(page,mst,form,start,end,expected) {
  await page.goto(base+'/#/portal/tax-reports?form='+form)
  const panel=page.locator('main.tb-page')
  await panel.getByText('MST '+mst,{exact:true}).waitFor()
  await panel.getByLabel('Từ ngày').fill(start)
  await panel.getByLabel('Đến ngày').fill(end)
  await panel.getByRole('button',{name:'Lập bản làm việc'}).click()
  for(const [label,value] of expected) {
    const field=panel.getByLabel(label,{exact:true})
    await field.waitFor()
    assert.equal(await field.inputValue(),value)
    assert.equal(await field.getAttribute('readonly'),'readonly')
  }
  await panel.getByLabel('Tiến độ hồ sơ').selectOption('ready')
  const write=page.waitForResponse(r=>r.url().includes('/portal/work/reports/') && r.request().method()==='PUT')
  await panel.getByRole('button',{name:'Lưu bản làm việc'}).click()
  const res=await write; assert.equal(res.status(),200,await res.text())
  const record=await res.json()
  await page.reload()
  await panel.getByLabel('Ngày trong kỳ').fill(start)
  await panel.locator('.tb-filters select').last().selectOption('ready')
  await panel.getByRole('button',{name:record.title,exact:true}).first().click()
  assert.equal(await panel.getByLabel('Tiến độ hồ sơ').inputValue(),'ready')
  return record.id
}
async function main() {
  const browser=await chromium.launch({channel:'chrome'})
  try {
    const {page}=await login(browser,'account_e2e')
    await page.goto(base+'/#/portal/reports?form=dnn-b02')
    await page.getByLabel('Từ ngày').fill('2026-12-01')
    await page.getByLabel('Đến ngày').fill('2026-12-31')
    await page.getByRole('button',{name:'Lập bản làm việc'}).click()
    const cost=page.locator('.tb-grid tbody tr').filter({has:page.locator('td:first-child',{hasText:/^24$/})}).locator('input')
    assert.equal(await cost.inputValue(),'100000')
    assert.ok(await cost.evaluate(el=>el.readOnly))
    const write=page.waitForResponse(r=>r.url().includes('/portal/work/reports/') && r.request().method()==='PUT')
    await page.getByRole('button',{name:'Lưu bản làm việc'}).click()
    assert.equal((await write).status(),200)
    await selectBook(page,'9900001011')
    const h=await file(page,'9900001011','tax-household','2026-11-01','2026-11-30',[
      ['Thu ghi nhận trong sổ hộ (VND)','1000000'],['Chi ghi nhận trong sổ hộ (VND)','150000']])
    await selectBook(page,'9900001014')
    const a=await file(page,'9900001014','tax-vat','2026-11-01','2026-11-30',[])
    const headers={'X-TrustBook-Session':'1','X-Portal-Unit':'9900001014','X-Portal-Year':'2026'}
    const report=(await (await page.request.get(base+'/api/portal/work/reports',{headers})).json()).find(r=>r.id===a)
    const values=JSON.parse(report.payload).lines
    assert.equal(Number(values.find(l=>l.code==='23').value),20000000)
    assert.equal(Number(values.find(l=>l.code==='24').value),2000000)
    const expiry=new Date(Date.now()+86400000*7).toISOString().slice(0,10)
    const issue=await page.request.post(base+'/api/portal/shares',{headers,data:{reportId:a,recipientEmail:'client-a@example.test',validUntil:expiry}})
    assert.equal(issue.status(),200,await issue.text())
    console.log('PASS hộ thu 1000000 chi 150000, tra hồ sơ',h,'; đại lý VAT 20000000 + 2000000, tra hồ sơ',a,'; bàn giao', (await issue.json()).id)
  } finally {await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
