// Catalog management screens on the persistent local environment: shared page frame, unit MST filled in forms,
// account chosen from the chart of accounts, warehouse add button. Creates one synthetic customer.
const assert = require('node:assert/strict')
const { randomUUID } = require('node:crypto')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { chromium } = require('playwright-core')

const base = 'http://127.0.0.1:9538'
const mst = '9900000001'
const password = fs.readFileSync(path.join(process.env.LOCALAPPDATA || os.homedir(), 'TrustBook', 'uat-5433', 'tai-khoan-uat.txt'), 'utf8')
  .split('Mật khẩu thử chung: ')[1].trim()
const shots = process.env.SHOTS || ''

;(async() => {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    page.setDefaultTimeout(15000)
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    await page.goto(base + '/#/login')
    await page.locator('input[name=mst]').fill(mst)
    const years = page.waitForResponse(r => r.url().endsWith('/api/auth/years'))
    await page.locator('input[name=mst]').press('Tab')
    await years
    await page.getByPlaceholder('Chọn năm tài chính').click()
    await page.locator('.el-select-dropdown__item:visible').filter({ hasText: '2026' }).first().click()
    await page.locator('input[name=username]').fill('account_e2e')
    await page.locator('input[name=password]').fill(password)
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click()
    await page.waitForURL(u => !u.hash.startsWith('#/login'))

    for (const [route, title, add, back] of [
      ['dm-khach-hang', 'Khách hàng', 'Thêm khách hàng', 'Danh sách đối tác'],
      ['dm-nha-cung-cap', 'Nhà cung cấp', 'Thêm nhà cung cấp', 'Danh sách đối tác'],
      ['dm-tai-san', 'Tài sản cố định', 'Thêm tài sản', 'Danh sách tài sản và chi phí trả trước'],
      ['dm-chiphi-tratruoc', 'Chi phí trả trước', 'Thêm chi phí trả trước', 'Danh sách tài sản và chi phí trả trước'],
      ['dm-vatu-hanghoa', 'Vật tư hàng hóa', 'Thêm vật tư', 'Danh sách vật tư hàng hóa']
    ]) {
      await page.goto(base + '/#/' + route)
      await page.getByRole('heading', { level: 1, name: title, exact: true }).waitFor()
      await page.getByText('MST ' + mst).first().waitFor()
      await page.getByRole('link', { name: back }).waitFor()
      await page.getByRole('button', { name: add }).waitFor()
      await page.getByText(/^\d+ kết quả$/).first().waitFor()
      assert.equal(await page.locator('.el-tag').count(), 0, route + ' has no tinted status chips')
      if (shots) await page.screenshot({ path: path.join(shots, route + '.png') })
    }

    // Customer: the unit MST is filled and locked, labels speak plainly, amounts have no spinners.
    const name = 'Khách thử danh mục ' + randomUUID().slice(0, 6)
    await page.goto(base + '/#/dm-khach-hang')
    await page.getByRole('button', { name: 'Thêm khách hàng' }).click()
    const form = page.getByRole('dialog', { name: 'Thêm mới khách hàng' })
    const unitMst = form.locator('.el-form-item').filter({ hasText: 'MST đơn vị' }).locator('input')
    assert.equal(await unitMst.inputValue(), mst)
    assert.equal(await unitMst.isDisabled(), true)
    assert.equal(await form.locator('.el-input-number__increase').count(), 0)
    await form.locator('.el-form-item').filter({ hasText: 'MST đối tác' }).locator('input').fill('0101234567')
    await form.locator('.el-form-item').filter({ hasText: 'Tên đối tác' }).locator('input').fill(name)
    await form.locator('.el-form-item').filter({ hasText: 'Địa chỉ' }).first().locator('input').fill('Phố thử')
    if (shots) await form.screenshot({ path: path.join(shots, 'form-khach-hang.png') })
    await form.getByRole('button', { name: 'Thêm mới' }).click()
    await page.getByText('Thêm mới thành công').waitFor()
    await page.getByRole('searchbox').fill(name)
    await page.getByRole('button', { name: 'Tìm kiếm', exact: true }).click()
    await page.getByRole('cell', { name }).waitFor()

    // Item: the account is chosen from the chart of accounts.
    await page.goto(base + '/#/dm-vatu-hanghoa')
    await page.getByRole('button', { name: 'Thêm vật tư' }).click()
    const item = page.getByRole('dialog', { name: 'Thêm mới vật tư' })
    await item.locator('.account-select input').click()
    await item.locator('.account-select input').fill('15')
    const option = page.locator('.el-select-dropdown__item:visible').filter({ hasText: /^15/ }).first()
    await option.waitFor()
    const chosen = (await option.locator('.account-select__code').innerText()).trim()
    await option.click()
    assert.match(await item.locator('.account-select input').inputValue(), new RegExp('^' + chosen + ' '))
    if (shots) await item.screenshot({ path: path.join(shots, 'form-vat-tu.png') })
    await item.getByRole('button', { name: 'Hủy' }).click()

    // Warehouses: add button on the toolbar, no permanent "+" row.
    await page.goto(base + '/#/dm-kho-hang')
    await page.getByRole('button', { name: 'Thêm kho' }).click()
    await page.locator('.khohang-list-container .account-select:visible').first().waitFor()
    if (shots) await page.screenshot({ path: path.join(shots, 'dm-kho-hang.png') })
    assert.deepEqual(errors, [])
    console.log('PASS catalogs: five screens share the frame, unit MST locked in the form, customer saved and found, account chosen from the chart, warehouse add button', name)
  } finally { await browser.close() }
})().catch(error => { console.error(error); process.exit(1) })
