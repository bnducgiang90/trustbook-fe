// Catalog management screens on the persistent local environment: shared page frame, the one partner catalog with the old
// customer and supplier paths, account chosen from the chart of accounts, warehouse add button. Creates one synthetic partner.
const assert = require('node:assert/strict')
const { randomUUID } = require('node:crypto')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { chromium } = require('playwright-core')

// Run by run-portal.py (--suite catalogs) the address, unit and password come from the environment; by hand they
// are the persistent local environment's.
const base = process.env.E2E_BASE_URL || 'http://127.0.0.1:9538'
const mst = process.env.E2E_MST || '9900000001'
const password = process.env.E2E_PASSWORD || fs.readFileSync(path.join(process.env.LOCALAPPDATA || os.homedir(), 'TrustBook', 'uat-5433', 'tai-khoan-uat.txt'), 'utf8')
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
      ['dm-doi-tac', 'Đối tác', 'Thêm đối tác', null],
      ['dm-tai-san', 'Tài sản cố định', 'Thêm tài sản', 'Danh sách tài sản và chi phí trả trước'],
      ['dm-chiphi-tratruoc', 'Chi phí trả trước', 'Thêm chi phí trả trước', 'Danh sách tài sản và chi phí trả trước'],
      ['dm-vatu-hanghoa', 'Vật tư hàng hóa', 'Thêm vật tư', 'Danh sách vật tư hàng hóa']
    ]) {
      await page.goto(base + '/#/' + route)
      await page.getByRole('heading', { level: 1, name: title, exact: true }).waitFor()
      await page.getByText('MST ' + mst).first().waitFor()
      if (back) await page.getByRole('link', { name: back }).waitFor()
      await page.getByRole('button', { name: add }).waitFor()
      await page.getByText(/^\d+ kết quả$/).first().waitFor()
      assert.equal(await page.locator('.el-tag').count(), 0, route + ' has no tinted status chips')
      if (shots) await page.screenshot({ path: path.join(shots, route + '.png') })
    }

    // The old customer and supplier paths open the partner catalog with their role filter.
    for (const [route, role, label] of [['dm-khach-hang', 'customer', 'Khách hàng'], ['dm-nha-cung-cap', 'supplier', 'Nhà cung cấp']]) {
      await page.goto(base + '/#/' + route)
      await page.waitForURL(u => u.hash.startsWith('#/dm-doi-tac') && u.hash.includes('role=' + role))
      await page.getByRole('heading', { level: 1, name: 'Đối tác', exact: true }).waitFor()
      assert.equal(await page.getByRole('button', { name: label, exact: true }).getAttribute('aria-pressed'), 'true', route)
    }

    // Partner: the form is on the page, not in a dialog; labels speak plainly, amounts have no spinners.
    const name = 'Đối tác thử danh mục ' + randomUUID().slice(0, 6)
    await page.goto(base + '/#/dm-doi-tac')
    await page.getByRole('button', { name: 'Thêm đối tác' }).click()
    const form = page.getByRole('form', { name: 'Thêm đối tác' })
    assert.equal(await page.getByRole('dialog').count(), 0)
    assert.equal(await form.locator('.el-input-number__increase').count(), 0)
    await form.getByLabel('Mã số thuế').fill('0101234567')
    await form.getByLabel('Tên đối tác').fill(name)
    await form.getByLabel('Địa chỉ', { exact: true }).fill('Phố thử')
    if (shots) await form.screenshot({ path: path.join(shots, 'form-doi-tac.png') })
    await form.getByRole('button', { name: 'Lưu', exact: true }).click()
    await page.getByText('Đã thêm đối tác ' + name).waitFor()
    await page.getByRole('searchbox').fill(name)
    await page.getByRole('button', { name: 'Tìm kiếm', exact: true }).click()
    await page.getByRole('cell', { name }).waitFor()

    // Item: the account is chosen from the chart of accounts.
    await page.goto(base + '/#/dm-vatu-hanghoa')
    await page.getByRole('button', { name: 'Thêm vật tư' }).click()
    const item = page.getByRole('dialog', { name: 'Thêm mới vật tư' })
    await item.locator('.account-select input').click()
    await item.locator('.account-select input').fill('11')
    const option = page.locator('.el-select-dropdown__item:visible').filter({ hasText: /^11/ }).first()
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
    console.log('PASS catalogs: four screens share the frame, old customer and supplier paths open the partner catalog, partner saved on the page and found, account chosen from the chart, warehouse add button', name)
  } finally { await browser.close() }
})().catch(error => { console.error(error); process.exit(1) })
