const assert = require('node:assert/strict')
const { chromium } = require('playwright-core')

async function run() {
  const env = process.env
  const base = env.E2E_BASE_URL
  assert.equal(new URL(base).hostname, '127.0.0.1')
  assert.equal(env.E2E_PORTAL_FIXTURE, 'isolated')
  const browser = await chromium.launch({ channel: env.E2E_BROWSER || 'chrome' })
  try {
    const page = await browser.newPage()
    page.setDefaultTimeout(12000)
    const errors = []
    page.on('pageerror', err => errors.push(err.message))
    await page.goto(base + '/#/goi-dich-vu')
    const prices = { Mini:149000, Basic:499000, Pro:1999000, Partner:1499000 }
    for (const [months, multiplier] of [[1,1],[12,10.8],[6,5.7]]) {
      await page.getByRole('radio', { name: new RegExp('^' + months + ' tháng') }).click()
      for (const [plan, monthly] of Object.entries(prices)) {
        const card = page.locator(`article[data-plan="${plan}"]`)
        await card.getByRole('link', { name: 'Đăng ký ' + plan }).waitFor()
        assert.equal(Number((await card.getByTestId('plan-total').innerText()).replace(/\D/g,'')), Math.round(monthly*multiplier))
      }
    }
    await page.getByRole('link',{name:'Đăng ký Basic'}).click()
    await page.getByRole('link',{name:'Đăng nhập bằng tài khoản kế toán'}).click()
    const mst = page.locator('input[name=mst]')
    await mst.fill(env.E2E_MST)
    await Promise.all([page.waitForResponse(r=>r.url().endsWith('/api/auth/years')),mst.press('Tab')])
    await page.getByPlaceholder('Chọn năm tài chính').click()
    await page.locator('.el-select-dropdown__item:visible').filter({hasText:'2026'}).first().click()
    await page.locator('input[name=username]').fill(env.E2E_USERNAME)
    await page.locator('input[name=password]').fill(env.E2E_PASSWORD)
    await page.getByRole('button',{name:'Đăng nhập',exact:true}).click()
    await page.getByLabel('Tên không gian mới').fill('SME UAT')
    await page.getByRole('button',{name:'Tạo không gian'}).click()
    await page.getByRole('radio',{name:'Doanh nghiệp'}).check()
    await page.getByLabel('MST bên mua',{exact:true}).fill('0101234567')
    // The lookup button sits on the same line as the tax code field.
    const taxBox=await page.getByLabel('MST bên mua',{exact:true}).boundingBox()
    const lookupBox=await page.getByRole('button',{name:'Tra cứu MST bên mua'}).boundingBox()
    assert.ok(Math.abs(taxBox.y-lookupBox.y)<=1 && Math.abs(taxBox.height-lookupBox.height)<=1,JSON.stringify({taxBox,lookupBox}))
    await page.getByLabel('Bên mua',{exact:true}).fill('Công ty kiểm thử')
    assert.equal(await page.getByRole('radio',{name:/^6 tháng/}).isChecked(),true)
    await page.getByLabel('Địa chỉ',{exact:true}).fill('Địa chỉ thử')
    await page.getByLabel('Email hóa đơn').fill('finance@example.test')
    await page.getByLabel('Số điện thoại liên hệ').fill('0900000000')
    const submit = page.getByRole('button',{name:'Đồng ý và tạo đơn'})
    assert.ok(await submit.isDisabled())
    await page.getByRole('checkbox').check()
    await submit.click()
    const order = page.locator('article[data-order-id]').filter({hasText:'Chờ thanh toán'})
    await order.waitFor()
    const code = (await order.innerText()).match(/TB\d{6}/)[0]
    const orderId = await order.getAttribute('data-order-id')
    const at = new Date().toISOString()
    async function settle(ref, amount, memo) {
      const result = await page.request.post(base+'/api/commerce/settlements',{
        headers:{'X-Settlement-Key':env.TRUSTBOOK_SETTLEMENT_KEY},
        data:{source:'test-bank', reference:ref, amount, memo, sourceAt:at}
      })
      assert.equal(result.status(),200)
      return (await result.json()).state
    }
    assert.equal(await settle('A',2844300,code+'X'),'review')
    assert.equal(await settle('B',2854300,code),'review')
    assert.equal(await settle('C',2834300,code.toLowerCase()),'allocated')
    await page.getByRole('button',{name:'Kiểm tra trạng thái'}).click()
    await page.getByText(/Chuyển 10.000/).waitFor()
    assert.equal(await settle('C',2834300,code.toLowerCase()),'allocated')
    const sql=statement=>require('node:child_process').execFileSync(env.PSQL,['-XAtqw','-v','ON_ERROR_STOP=1','-c',statement],
      {env,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim()
    assert.match(orderId,/^[a-f0-9-]{36}$/)
    assert.equal(sql('select current_database()'),'postgres')
    sql(`alter table commerce.orders add constraint test_activation check (id<>'${orderId}' or period_start is null)`)
    assert.equal(await settle('D',10000,'TT '+code),'allocated')
    await page.reload()
    await page.getByText(/Đã nhận thanh toán, đang khởi tạo/).waitFor()
    assert.equal(sql(`select state||'|'||(period_start is null) from commerce.orders where id='${orderId}'`),'paid|true')
    sql('alter table commerce.orders drop constraint test_activation')
    for(let i=0;i<32 && !sql(`select period_start from commerce.orders where id='${orderId}'`);i++)await page.waitForTimeout(400)
    assert.equal(sql(`select count(*) from commerce.orders where id='${orderId}' and period_start>=paid_at`),'1')
    console.log('PASS settled once, provisioning failure retained payment, background retry enabled one period')
    assert.equal(await settle('D',10000,'TT '+code),'allocated')
    await page.reload()
    await page.getByText(/^Kỳ dịch vụ /).first().waitFor()
    const invoiceHeaders={'X-Invoice-Key':env.TRUSTBOOK_INVOICE_KEY}
    const feed=await page.request.get(base+'/api/commerce/invoice-feed',{headers:invoiceHeaders})
    assert.ok((await feed.json()).some(o=>o.id===orderId && o.total===2844300))
    for(const state of ['error','issued','issued']){
      const result=await page.request.put(base+'/api/commerce/invoice-feed/'+orderId,{headers:invoiceHeaders,
        data:{state,reference:'HD-UAT-1',issuedAt:at,lookupUrl:'https://invoice.example.test/uat-1'}})
      assert.equal(result.status(),200)
    }
    await page.getByRole('button',{name:'Kiểm tra trạng thái'}).click()
    await page.getByRole('link',{name:'Tra cứu hóa đơn'}).waitFor()
    assert.equal(await page.locator('article[data-order-id]:visible').count(),1)
    await page.getByRole('tab',{name:'Đơn vị kế toán'}).click()
    await page.getByLabel('Đơn vị đang quản trị').selectOption(env.E2E_MST)
    await page.getByLabel('Ngày mở sổ').fill('2026-01-01')
    await page.getByRole('button',{name:'Gắn đơn vị vào gói'}).click()
    await page.getByRole('button',{name:/^Vào sổ /}).click()
    await page.waitForURL('**/#/dashboard')
    assert.deepEqual(errors,[])
    console.log('PASS: 12 quotes, login intent, consent, checkout, bank reconciliation, replay, subscription, unit and dashboard')
    await require('./commerce-books.cjs')(page.request,base,env)
    await require('./commerce-plans.cjs')(page,base,env)
    await require('./commerce-email.cjs')(browser,base,env)
  } finally { await browser.close() }
}
run().catch(err=>{console.error(err);process.exitCode=1})
