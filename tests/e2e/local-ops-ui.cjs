// BA spec G12: the operations console renders for an operator and stays closed to other accounts.
const assert = require('assert')
const fs = require('fs')
const path = require('path')
const { chromium } = require('playwright-core')
const root = path.join(process.env.LOCALAPPDATA, 'TrustBook', 'uat-5433')
const password = fs.readFileSync(path.join(root, 'tai-khoan-uat.txt'), 'utf8').split('Mật khẩu thử chung: ')[1].trim()
const WEB = 'http://127.0.0.1:9538'
const shot = process.argv[2]

;(async() => {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    async function open(username, mst) {
      const page = await (await browser.newContext({ viewport: { width: 1366, height: 768 } })).newPage()
      await page.goto(WEB + '/#/login')
      await page.locator('input[name=mst]').fill(mst)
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
      return page
    }
    const ops = await open('commerce_reviewer', '9900000001')
    await ops.getByTestId('ops-overview').waitFor()
    assert.equal(await ops.locator('[data-queue]').count(), 5)
    await ops.getByText('Vận hành TrustBook').first().waitFor()
    await ops.getByTestId('ops-receipts').locator('tbody tr').first().waitFor()
    if (shot) await ops.screenshot({ path: shot, fullPage: false })
    await ops.locator('[data-queue="requests"]').click()
    await ops.getByTestId('ops-requests').waitFor()
    await ops.getByRole('tab', { name: 'Nhật ký' }).click()
    await ops.getByTestId('ops-log').locator('tbody tr').first().waitFor()
    await ops.locator('.identity').last().click()
    await ops.getByText('Vận hành', { exact: true }).waitFor()

    const other = await open('client-a@example.test', '9900001014')
    await other.getByText('Tài khoản không có quyền vận hành.').waitFor()
    assert.equal(await other.locator('[data-queue]').count(), 0)
    console.log('PASS ops console renders five queues, tabs and log for an operator, refused for a client account')
  } finally { await browser.close() }
})().catch(error => { console.error(error); process.exit(1) })
