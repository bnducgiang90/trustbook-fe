// Browser scenario for bank transfers (spec R7, acceptance T5, T8, T17): a new buyer orders and sees the QR,
// reports the transfer with a receipt; account_e2e records it from the report with a statement image;
// commerce_reviewer views the image and approves; the buyer sees the paid seal and the timeline up to "Gói có hiệu lực".
const assert = require('node:assert/strict')
const { randomUUID } = require('node:crypto')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { chromium } = require('playwright-core')
const { waitMail, otp } = require('./uat-mail.cjs')

const WEB = 'http://127.0.0.1:9538'
const root = path.join(process.env.LOCALAPPDATA || os.homedir(), 'TrustBook', 'uat-5433')
const password = fs.readFileSync(path.join(root, 'tai-khoan-uat.txt'), 'utf8').split('Mật khẩu thử chung: ')[1].trim()
const shots = process.env.SHOTS || ''
// 1x1 PNG with a random tail, so every run uploads a new file.
const png = () => Buffer.concat([Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c6360000000020001e221bc330000000049454e44ae426082', 'hex'), Buffer.from(randomUUID())])

async function api(method, url, body) {
  const res = await fetch(WEB + '/api' + url, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) })
  if (!res.ok) throw new Error(method + ' ' + url + ' ' + res.status)
}
const noScroll = page => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
// The portal scrolls inside its main area, so each step saves the block it is about.
const shot = async(page, name, selector = '.app-main') => { if (shots) await page.locator(selector).first().screenshot({ path: path.join(shots, name) }) }

;(async() => {
  const email = 'payui-' + randomUUID().slice(0, 8) + '@example.test'
  await api('POST', '/commerce/registration/code', { email })
  const code = otp(waitMail(email, { template: 'E01' }).body)
  await api('POST', '/commerce/registration/confirm', { email, code, name: 'Khách thử thanh toán', password, terms: true })
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const buyer = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage()
    buyer.setDefaultTimeout(20000)
    await buyer.goto(WEB + '/#/tai-khoan-dich-vu?plan=Basic&months=6')
    await buyer.getByLabel('Email', { exact: true }).fill(email)
    await buyer.getByLabel('Mật khẩu', { exact: true }).fill(password)
    await buyer.getByRole('button', { name: 'Đăng nhập để mua gói' }).click()
    await buyer.getByLabel('Tên không gian mới').fill('Công ty thử chuyển khoản')
    await buyer.getByRole('button', { name: 'Tạo không gian' }).click()
    // R2.1: three numbered blocks, the chosen cycle comes from the pricing link.
    assert.equal(await buyer.getByRole('radio', { name: /^6 tháng/ }).isChecked(), true)
    await buyer.getByRole('radio', { name: 'Doanh nghiệp' }).check()
    await buyer.getByLabel('MST bên mua', { exact: true }).fill('0000000001')
    await buyer.getByRole('button', { name: 'Tra cứu MST bên mua' }).click()
    await buyer.getByText('Đã tra cứu. Bạn có thể chỉnh sửa.').waitFor()
    await buyer.getByLabel('Email hóa đơn').fill(email)
    await buyer.getByLabel('Số điện thoại liên hệ').fill('0900000000')
    await buyer.getByRole('checkbox', { name: /Tôi có quyền đặt hàng/ }).check()
    await shot(buyer, '1-dat-goi.png', '.svc-checkout')
    await buyer.getByRole('button', { name: 'Đồng ý và tạo đơn' }).click()
    const qr = buyer.getByRole('img', { name: /^Mã QR chuyển khoản đơn TB\d{6}$/ })
    await qr.waitFor()
    assert.ok(await qr.evaluate(img => img.complete && img.naturalWidth > 100), 'QR image loaded')
    const transfer = (await qr.getAttribute('alt')).match(/TB\d{6}/)[0]
    await shot(buyer, '2-cho-thanh-toan.png', '.svc-pay')
    // T17: a phone shows QR and transfer details without horizontal scrolling; copy buttons are 44 px high.
    await buyer.setViewportSize({ width: 390, height: 844 })
    assert.ok(await noScroll(buyer), 'no horizontal scroll at 390 px')
    const copy = await buyer.locator('.tb-copy').first().boundingBox()
    assert.ok(copy.height >= 44, 'copy button height ' + copy.height)
    await shot(buyer, '3-dien-thoai.png', '.svc-pay')
    await buyer.setViewportSize({ width: 1280, height: 900 })
    // T5: report the transfer with a receipt image.
    await buyer.getByRole('button', { name: 'Tôi đã chuyển khoản' }).click()
    const dialog = buyer.getByRole('dialog', { name: /Báo đã chuyển khoản/ })
    await dialog.getByLabel('Ngân hàng chuyển (không bắt buộc)').fill('Vietcombank')
    await dialog.locator('input[type=file]').setInputFiles({ name: 'bien-lai.png', mimeType: 'image/png', buffer: png() })
    await dialog.getByRole('button', { name: 'Gửi thông tin' }).click()
    await buyer.getByRole('heading', { name: 'Đang xác nhận thanh toán' }).waitFor()
    await shot(buyer, '4-dang-xac-nhan.png', '.svc-pay')
    waitMail(email, { template: 'E08' })

    async function operator(username) {
      const page = await (await browser.newContext({ viewport: { width: 1366, height: 900 } })).newPage()
      page.setDefaultTimeout(20000)
      await page.goto(WEB + '/#/login')
      await page.locator('input[name=mst]').fill('9900000001')
      const years = page.waitForResponse(r => r.url().endsWith('/api/auth/years'))
      await page.locator('input[name=mst]').press('Tab')
      await years
      await page.getByPlaceholder('Chọn năm tài chính').click()
      await page.locator('.el-select-dropdown__item:visible').filter({ hasText: '2026' }).first().click()
      await page.locator('input[name=username]').fill(username)
      await page.locator('input[name=password]').fill(password)
      await page.getByRole('button', { name: 'Đăng nhập' }).click()
      await page.locator('.navbar').waitFor()
      await page.goto(WEB + '/#/van-hanh?tab=payments')
      await page.getByTestId('ops-payments').waitFor()
      return page
    }
    // R4.3: the recorder starts from the buyer's report, attaches the statement image.
    const recorder = await operator('account_e2e')
    const claimRow = recorder.getByTestId('ops-claims').locator('tr').filter({ hasText: transfer })
    await claimRow.getByRole('button', { name: 'Ghi nhận' }).click()
    const form = recorder.getByTestId('ops-record')
    await form.getByText('Khách thử thanh toán').or(form.getByText('Công ty Minh An UAT')).first().waitFor()
    await form.getByLabel('Mã giao dịch ngân hàng').fill('FT' + randomUUID().slice(0, 8).toUpperCase())
    await form.getByLabel('Nội dung chuyển khoản trên sao kê').fill('CT DEN ' + transfer)
    await form.locator('input[type=file]').setInputFiles({ name: 'sao-ke.png', mimeType: 'image/png', buffer: png() })
    await shot(recorder, '5-ghi-nhan.png', '.el-dialog:visible')
    await form.getByRole('button', { name: 'Lưu ghi nhận' }).click()
    await recorder.getByTestId('ops-entries').locator('tr').filter({ hasText: transfer }).getByText('Chờ người khác duyệt').waitFor()
    // T8: the second person views the statement image in the dialog and approves.
    const reviewer = await operator('commerce_reviewer')
    await reviewer.getByTestId('ops-entries').locator('tr').filter({ hasText: transfer }).getByRole('button', { name: 'Xem và duyệt' }).click()
    const review = reviewer.getByTestId('ops-review')
    const image = review.locator('img.rev-img')
    await image.waitFor()
    assert.ok(await image.evaluate(img => img.complete && img.naturalWidth >= 1), 'statement image shown')
    await shot(reviewer, '6-duyet.png', '.el-dialog:visible')
    await review.getByRole('button', { name: 'Duyệt' }).click()
    await reviewer.getByText('Đã duyệt. Đơn đã thanh toán đủ.').waitFor()
    // The buyer reloads: paid seal and the timeline up to "Gói có hiệu lực".
    for (let i = 0; i < 30; i++) {
      await buyer.reload()
      await buyer.getByRole('tab', { name: 'Đơn hàng và thanh toán' }).waitFor()
      if (await buyer.getByText(/^Kỳ dịch vụ /).count()) break
      await buyer.waitForTimeout(1000)
    }
    await buyer.getByText('ĐÃ THANH TOÁN').first().waitFor()
    const done = await buyer.locator('.svc-latest .svc-time li.is-done').allInnerTexts()
    assert.ok(done.some(t => t.includes('Gói có hiệu lực')), 'timeline reaches active plan: ' + done.join(' | '))
    await shot(buyer, '7-da-thanh-toan.png', '.svc-latest')
    // R2.8: a buyer without an accounting unit opens the print pages (receipt and accepted contract), not the service page.
    for (const [name, heading] of [['In biên nhận', 'Biên nhận thanh toán'], ['Xem và lưu hợp đồng (PDF)', 'Hợp đồng dịch vụ TrustBook']]) {
      const [doc] = await Promise.all([buyer.context().waitForEvent('page'), buyer.locator('.svc-latest').getByRole('link', { name }).click()])
      await doc.getByRole('heading', { name: heading }).waitFor()
      if (heading.startsWith('Hợp đồng')) await doc.getByText('Xác nhận chấp thuận').waitFor()
      await doc.close()
    }
    await buyer.setViewportSize({ width: 390, height: 844 })
    assert.ok(await noScroll(buyer), 'no horizontal scroll at 390 px after payment')
    console.log('PASS T5 T8 T17: QR shown, transfer reported with receipt, recorded from the report, image reviewed and approved, paid seal and timeline, 390 px', transfer)
  } finally { await browser.close() }
})().catch(error => { console.error(error); process.exit(1) })
