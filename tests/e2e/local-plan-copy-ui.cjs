// Plan descriptions in the database (PO 2026-12-07): edit in the operations console, publish by a second person,
// and see the text on the public pricing page. The previous text is restored through the same flow at the end.
const assert = require('assert')
const fs = require('fs')
const path = require('path')
const { chromium } = require('playwright-core')
const root = path.join(process.env.LOCALAPPDATA, 'TrustBook', 'uat-5433')
const password = fs.readFileSync(path.join(root, 'tai-khoan-uat.txt'), 'utf8').split('Mật khẩu thử chung: ')[1].trim()
const WEB = 'http://127.0.0.1:9538'
const shots = process.argv[2]
const NEW_DESC = 'Ghi thu chi, mua bán hằng ngày và biết hộ còn bao nhiêu tiền mặt, tiền gửi.'

;(async() => {
  const browser = await chromium.launch({ channel: 'chrome' })
  const errors = []
  try {
    async function open(username) {
      const page = await (await browser.newContext({ viewport: { width: 1366, height: 900 } })).newPage()
      page.on('pageerror', e => errors.push(e.message))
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
      await page.goto(WEB + '/#/van-hanh')
      await page.getByRole('tab', { name: 'Mô tả gói' }).click()
      await page.getByTestId('ops-plan-copy').locator('.copy-state').waitFor()
      return page
    }
    // A proposal left by an interrupted run would block this one: the approver rejects it.
    const api = async(method, url, token, body) => (await fetch(WEB + '/api' + url, { method, body: body && JSON.stringify(body),
      headers: { 'Content-Type': 'application/json', 'X-Portal-Year': '2026', ...(token ? { Authorization: 'Bearer ' + token } : {}) } })).json()
    const reviewer0 = (await api('POST', '/auth/login', null, { username: 'commerce_reviewer', password, financialYear: 2026 })).accessToken
    const open0 = (await api('GET', '/commerce/ops/plan-copy', reviewer0)).proposed
    if (open0) await api('POST', '/commerce/ops/plan-copy/' + open0.version + '/decide', reviewer0,
      { approve: false, note: 'Dọn sau lần chạy kiểm thử dở' })
    const before = await (await fetch(WEB + '/api/commerce/plan-copy')).json()
    const original = before.content.plans[0].desc

    // First operator edits the Mini card and proposes.
    const author = await open('account_e2e')
    const mini = author.locator('.copy-plan').filter({ hasText: 'Mini' })
    await mini.getByLabel('Mô tả').fill(NEW_DESC)
    await author.getByRole('button', { name: 'Xem trước bản đang soạn' }).click()
    await author.locator('.copy-preview .tb-compare').waitFor()
    await author.getByLabel('Lý do thay đổi').fill('Nói rõ tiền mặt và tiền gửi')
    await author.getByRole('button', { name: 'Gửi đề xuất' }).click()
    await author.getByText('Chờ người khác duyệt').waitFor()
    assert.equal(await author.getByRole('button', { name: 'Xuất bản' }).count(), 0, 'the proposer cannot publish')
    if (shots) await author.screenshot({ path: path.join(shots, 'plan-copy-author.png'), fullPage: true })

    // Second operator publishes.
    const approver = await open('commerce_reviewer')
    await approver.locator('.copy-proposal').getByText('Nói rõ tiền mặt và tiền gửi').waitFor()
    await approver.getByRole('button', { name: 'Xuất bản' }).click()
    await approver.getByText('Đã xuất bản').waitFor()

    // The public pricing page shows the new text.
    const site = await (await browser.newContext({ viewport: { width: 1366, height: 900 } })).newPage()
    site.on('pageerror', e => errors.push(e.message))
    await site.goto(WEB + '/#/goi-dich-vu')
    await site.getByText(NEW_DESC).waitFor()
    if (shots) await site.locator('.tb-plan').first().screenshot({ path: path.join(shots, 'plan-copy-site.png') })

    // Restore through the same two-person flow.
    await author.reload()
    await author.getByRole('tab', { name: 'Mô tả gói' }).click()
    await author.locator('.copy-plan').filter({ hasText: 'Mini' }).getByLabel('Mô tả').fill(original)
    await author.getByLabel('Lý do thay đổi').fill('Trả lại mô tả trước kiểm thử')
    await author.getByRole('button', { name: 'Gửi đề xuất' }).click()
    await author.getByText('Chờ người khác duyệt').waitFor()
    await approver.reload()
    await approver.getByRole('tab', { name: 'Mô tả gói' }).click()
    await approver.getByRole('button', { name: 'Xuất bản' }).click()
    await approver.getByText('Đã xuất bản').waitFor()
    const after = await (await fetch(WEB + '/api/commerce/plan-copy')).json()
    assert.deepEqual(after.content, before.content)
    assert.deepEqual(errors, [])
    console.log('PASS mô tả gói trên giao diện: soạn, xem trước, gửi đề xuất, người đề xuất không xuất bản được, người duyệt xuất bản, trang Bảng giá đổi chữ, trả lại bản cũ')
  } finally { await browser.close() }
})().catch(error => { console.error(error); process.exit(1) })
