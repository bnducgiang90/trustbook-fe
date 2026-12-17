// AC-16: the front end of release 1 (commit 01c8956, the two old screens) against the new BE.
// Serve that front end on the FE port first (a detached worktree of 01c8956 with this repo's node_modules), then run
// `python tests/e2e/run-partner-merge.py --phase1`. Add, edit, stop using and use again, for a customer and a supplier.
// The part of AC-16 about the application role being refused on the two old tables is checked on UAT, not here.
const assert = require('node:assert/strict')
const { chromium } = require('playwright-core')

const base = process.env.E2E_BASE_URL
const mst = process.env.E2E_MST
const password = process.env.E2E_PASSWORD
const username = process.env.E2E_MANAGER
const local = url => ['localhost', '127.0.0.1'].includes(url.hostname) || ['data:', 'blob:', 'about:'].includes(url.protocol)
assert.ok(local(new URL(base)), 'Only localhost is allowed')

const results = []
async function check(id, label, run) {
  try {
    await run()
    results.push([id, 'đạt', label])
  } catch (e) {
    results.push([id, 'KHÔNG ĐẠT', label + ' | ' + String(e.message).split('\n')[0]])
  }
  console.log(results[results.length - 1].join(' | '))
}

async function main() {
  const browser = await chromium.launch({ channel: process.env.E2E_BROWSER_CHANNEL || 'chrome', headless: true })
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'vi-VN' })
    await context.route(() => true, route => local(new URL(route.request().url())) ? route.continue() : route.abort())
    const page = await context.newPage()
    page.setDefaultTimeout(15000)
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    await page.goto(base + '/#/login')
    await page.locator('input[name=mst]').fill(mst)
    await Promise.all([page.waitForResponse(r => r.url().endsWith('/api/auth/years')), page.locator('input[name=mst]').press('Tab')])
    const year = page.getByPlaceholder('Chọn năm tài chính')
    if (await year.count() && !(await year.inputValue())) {
      await year.click()
      await page.locator('.el-select-dropdown__item:visible').filter({ hasText: '2026' }).first().click()
    }
    await page.locator('input[name=username]').fill(username)
    await page.locator('input[name=password]').fill(password)
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click()
    await page.waitForURL(u => !u.hash.startsWith('#/login'))

    for (const [route, noun, add, tax] of [['dm-khach-hang', 'khách hàng', 'Thêm khách hàng', '9829000020'], ['dm-nha-cung-cap', 'nhà cung cấp', 'Thêm nhà cung cấp', '9829000021']]) {
      const name = 'FE Đợt 1 ' + noun
      const find = async() => {
        await page.getByRole('searchbox').fill(name)
        await page.getByRole('button', { name: 'Tìm kiếm', exact: true }).click()
        return page.getByRole('row').filter({ hasText: name }).first()
      }
      await check('AC-16 ' + noun, 'thêm, sửa, ngừng dùng và dùng lại ' + noun + ' bằng FE Đợt 1', async() => {
        await page.goto(base + '/#/' + route)
        await page.getByRole('button', { name: add }).click()
        const form = page.getByRole('dialog', { name: /Thêm mới/ })
        await form.locator('.el-form-item').filter({ hasText: 'MST đối tác' }).locator('input').fill(tax)
        await form.locator('.el-form-item').filter({ hasText: 'Tên đối tác' }).locator('input').fill(name)
        await form.locator('.el-form-item').filter({ hasText: 'Địa chỉ' }).first().locator('input').fill('7 Lò Đúc')
        await form.getByRole('button', { name: 'Thêm mới' }).click()
        await page.getByText('Thêm mới thành công').waitFor()
        let row = await find()
        await row.waitFor()
        await row.getByRole('button', { name: 'Sửa', exact: true }).click()
        const edit = page.getByRole('dialog', { name: /Chỉnh sửa/ })
        await edit.locator('.el-form-item').filter({ hasText: 'Điện thoại' }).locator('input').fill('0900000000')
        await edit.getByRole('button', { name: 'Cập nhật' }).click()
        await page.getByText('Cập nhật thành công').waitFor()
        row = await find()
        await row.waitFor()
        assert.ok((await row.innerText()).includes('0900000000'), 'the edit is saved')
        await row.getByRole('button', { name: 'Ngừng sử dụng', exact: true }).click()
        await page.locator('.el-message-box__btns .el-button--primary').click()
        await page.getByText(/Hủy kích hoạt .* thành công/).waitFor()
        row = await find()
        await row.getByRole('button', { name: 'Kích hoạt', exact: true }).click()
        await page.locator('.el-message-box__btns .el-button--primary').click()
        await page.getByText(/Kích hoạt .* thành công/).waitFor()
      })
    }
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
    console.log('\n' + results.map(r => r.join(' | ')).join('\n'))
    // eslint-disable-next-line require-atomic-updates
    if (results.some(r => r[1] !== 'đạt')) process.exitCode = 1
  }
}

main().catch(e => { console.error(e); process.exitCode = 1 })
