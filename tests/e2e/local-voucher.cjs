// Exercise the persistent synthetic Basic book in December, apart from the November reference balances.
const { chromium } = require('playwright-core')
const { randomUUID } = require('node:crypto')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const base = 'http://127.0.0.1:9538'
const mst = '9900000001'
const invoice = 'U' + randomUUID().slice(0,8)
const title = 'UAT hóa đơn ' + invoice
const password = fs.readFileSync(path.join(process.env.LOCALAPPDATA,'TrustBook/uat-5433/tai-khoan-uat.txt'),'utf8').split('Mật khẩu thử chung: ')[1].trim()
async function login(browser, username) {
  const page = await browser.newPage()
  await page.goto(base+'/#/login')
  const tax = page.locator('input[name=mst]')
  await tax.fill(mst)
  await Promise.all([page.waitForResponse(r=>r.url().endsWith('/api/auth/years')), tax.press('Tab')])
  await page.getByPlaceholder('Chọn năm tài chính').click()
  await page.locator('.el-select-dropdown__item:visible').filter({hasText:'2026'}).first().click()
  await page.locator('input[name=username]').fill(username)
  await page.locator('input[name=password]').fill(password)
  const auth = page.waitForResponse(r=>r.url().endsWith('/api/auth/login'))
  await page.getByRole('button',{name:'Đăng nhập',exact:true}).click()
  assert.equal((await (await auth).json()).accessToken,undefined)
  const cookie=(await page.context().cookies()).find(c=>c.name==='TrustBookSession')
  assert.ok(cookie && cookie.httpOnly && cookie.sameSite==='Strict')
  await page.waitForURL(u=>!u.hash.startsWith('#/login'))
  return { page, headers:{ 'X-TrustBook-Session':'1','X-Portal-Year':'2026' } }
}
async function main(){
  const browser=await chromium.launch({channel:'chrome'})
  try {
    const {page,headers}=await login(browser,'account_e2e')
    const book=await login(browser,'commerce_reviewer')
    await page.goto(base+'/#/portal/receive')
    const xml='<HDon><DLHDon><TTChung><KHMSHDon>1</KHMSHDon><KHHDon>U26</KHHDon><SHDon>'+invoice+'</SHDon><NLap>2026-12-06</NLap><DVTTe>VND</DVTTe></TTChung><NBan><MST>9900007777</MST><Ten>NCC thử</Ten></NBan><NMua><MST>'+mst+'</MST></NMua><DSHHDVu><HHDVu><MHHDVu>U01</MHHDVu><THHDVu>Dịch vụ thử</THHDVu><SLuong>1</SLuong><DGia>10000</DGia><ThTien>10000</ThTien></HHDVu></DSHHDVu><TToan><TgTCThue>10000</TgTCThue><TgTThue>1000</TgTThue><TgTTTBSo>11000</TgTTTBSo></TToan></DLHDon></HDon>'
    await page.locator('input[type=file]').setInputFiles({name:invoice+'.xml',mimeType:'application/xml',buffer:Buffer.from(xml)})
    await page.getByRole('button',{name:'Nhận hóa đơn'}).click()
    await page.getByText(invoice+'.xml · Đã nhận').waitFor()
    await page.goto(base+'/#/portal/inbox?from=2026-12-01&to=2026-12-31&search='+invoice)
    await page.getByRole('button',{name:'Chi tiết',exact:true}).first().click()
    await page.getByText('U01 Dịch vụ thử').waitFor()
    await page.getByRole('button',{name:'Mở chứng từ nháp từ hóa đơn'}).click()
    await page.getByLabel('Nội dung',{exact:true}).fill(title)
    await page.getByLabel('TK Nợ',{exact:true}).fill('100')
    await page.getByLabel('TK Có',{exact:true}).fill('101')
    async function submit(){
      const response=page.waitForResponse(r=>r.url().endsWith('/voucher-reviews') && r.request().method()==='POST')
      await page.getByRole('button',{name:'Gửi duyệt',exact:true}).click()
      const sent=await response
      assert.equal(sent.status(),200,await sent.text())
      return (await sent.json()).id
    }
    const id=await submit()
    const queue=base+'/#/portal/voucher-reviews?id='+id
    const api=base+'/api/portal/voucher-reviews/'+id
    const self=await page.request.post(api,{headers,data:{action:'approve',version:1}})
    assert.equal(self.status(),403)
    await book.page.goto(queue)
    await book.page.getByLabel('Lý do trả lại').fill('Bổ sung diễn giải')
    await book.page.getByRole('button',{name:'Trả lại',exact:true}).click()
    await book.page.getByText(/Bổ sung diễn giải/).last().waitFor()
    await page.reload()
    await page.getByRole('link',{name:'Sửa bản nháp'}).click()
    await page.getByLabel('Diễn giải',{exact:true}).fill('Đã đối chiếu hóa đơn')
    assert.equal(await submit(),id)
    await book.page.reload()
    await book.page.getByRole('button',{name:'Duyệt',exact:true}).click()
    await book.page.getByRole('button',{name:'Ghi sổ',exact:true}).click()
    const ledger=book.page.getByRole('link',{name:/Xem hạch toán TBV/})
    await ledger.waitFor({timeout:10000})
    const header=(await ledger.innerText()).split(' ').pop()
    await ledger.click()
    await book.page.locator('.el-table__body-wrapper').getByText('100',{exact:true}).first().waitFor()
    const retry=await book.page.request.post(api,{headers:book.headers,data:{action:'post',version:4}})
    assert.equal((await retry.json()).header_id,header)
    const read=async (view,params)=> (await page.request.get(base+'/api/portal/'+view,{headers,params:{from:'2026-12-01',to:'2026-12-31',...params}})).json()
    const posted=await read('entries',{ref:header})
    assert.equal(posted.total,1); assert.equal(Number(posted.rows[0].amount),11000)
    assert.equal((await read('unlisted',{search:invoice})).total,0)
    assert.equal((await read('invoices',{search:invoice})).total,1)
    console.log('PASS qn_acc 5433 XML → nháp → trả lại → gửi lại → duyệt → ghi sổ → truy chứng từ; hóa đơn',invoice,'phiếu',header,'11000 VND')
  } finally { await browser.close() }
}
module.exports = {login,base}
if (require.main === module) main().catch(e=>{console.error(e);process.exitCode=1})
