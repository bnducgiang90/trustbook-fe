// Voucher entry helpers on the persistent local environment: amount shorthand, derived stock and invoice columns,
// Ctrl+D, suggestions on a new line, the frozen remove column, the undo strip and the lookup pager.
// Nothing is saved: the draft is left without Ctrl+S.
const assert = require('node:assert/strict')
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
    const page = await browser.newPage({ viewport: { width: 1366, height: 900 } })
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
    await page.goto(base + '/#/nhap/phieuchitienmat')
    await page.locator('[data-editor-path="/nhap/phieuchitienmat"]').waitFor()
    const cell = (row, label) => page.locator('input[data-row="' + row + '"][aria-label^="' + label + '"]')

    await page.getByLabel('Ngày chứng từ', { exact: true }).fill('05/12/2026')
    await page.getByLabel('Nội dung', { exact: true }).fill('Mua hàng thử nhập nhanh')
    // Ledger: shorthand amounts and expressions.
    await cell(0, 'TK Nợ').fill('156')
    await cell(0, 'TK Có').fill('111')
    await cell(0, 'Số tiền').fill('2tr')
    await cell(0, 'Số tiền').press('Tab')
    assert.equal(await cell(0, 'Số tiền').inputValue(), '2.000.000')
    await page.getByRole('button', { name: 'Thêm dòng' }).click()
    // The new line suggests the memo of the voucher but stays empty until typed into.
    assert.equal(await cell(1, 'Diễn giải').getAttribute('placeholder'), 'Mua hàng thử nhập nhanh')
    assert.equal(await cell(1, 'Diễn giải').inputValue(), '')
    await cell(1, 'TK Nợ').fill('1331')
    await cell(1, 'TK Nợ').press('Tab')
    assert.equal(await cell(1, 'Diễn giải').inputValue(), 'Mua hàng thử nhập nhanh')
    await cell(1, 'TK Có').focus()
    await page.keyboard.press('Control+d')
    assert.equal(await cell(1, 'TK Có').inputValue(), '111')
    await cell(1, 'Số tiền').fill('=2.000.000*10/100')
    await cell(1, 'Số tiền').press('Tab')
    assert.equal(await cell(1, 'Số tiền').inputValue(), '200.000')
    await page.locator('tfoot').getByText('2.200.000').waitFor()

    // Stock: Thành tiền and Thanh toán are derived; a typed value is kept.
    await page.getByRole('button', { name: 'Nhập vật tư', exact: true }).click()
    await cell(0, 'TK nhập').fill('156')
    await cell(0, 'Số lượng').first().fill('4')
    await cell(0, 'Đơn giá').fill('500k')
    await cell(0, 'Đơn giá').press('Tab')
    assert.equal(await cell(0, 'Thành tiền').inputValue(), '2.000.000')
    assert.equal(await cell(0, 'Thanh toán').inputValue(), '2.000.000')
    assert.match(await cell(0, 'Thành tiền').getAttribute('class'), /auto-cell/)
    // The remove column stays at the right edge while the wide table scrolls.
    const scroller = page.locator('.grid-scroll')
    await scroller.evaluate(el => { el.scrollLeft = 0 })
    const right0 = await page.locator('tbody .row-action').first().boundingBox()
    await scroller.evaluate(el => { el.scrollLeft = el.scrollWidth })
    const right1 = await page.locator('tbody .row-action').first().boundingBox()
    assert.ok(Math.abs(right0.x - right1.x) < 2, 'remove column frozen: ' + right0.x + ' ' + right1.x)
    if (shots) await page.locator('.entry-panel').screenshot({ path: path.join(shots, 'phieu-nhap-vat-tu.png') })

    // Invoice: tax and total derived, the new line offers the voucher date.
    await page.getByRole('button', { name: 'Hóa đơn mua vào', exact: true }).click()
    await cell(0, 'TK thuế đầu vào').fill('1331')
    await cell(0, 'Tiền hàng').fill('2tr')
    await cell(0, 'Thuế suất').fill('10%')
    await cell(0, 'Thuế suất').press('Tab')
    assert.equal(await cell(0, 'Tiền thuế').inputValue(), '200.000')
    assert.equal(await cell(0, 'Tổng tiền').inputValue(), '2.200.000')
    await page.getByRole('button', { name: 'Thêm dòng' }).click()
    assert.equal(await cell(1, 'Ngày hóa đơn').getAttribute('placeholder'), '05/12/2026')
    // Ledger 2.200.000 = goods 2.000.000 + VAT 200.000: no gap note.
    assert.equal(await page.locator('.gap-note').count(), 0)

    // Remove and undo.
    await page.getByRole('button', { name: 'Bỏ dòng 2' }).click()
    await page.getByText('Đã bỏ dòng 2.').waitFor()
    await page.getByRole('button', { name: 'Hoàn tác bỏ dòng' }).click()
    assert.equal(await page.locator('tbody tr').count(), 2)

    // Transaction details: the customer field has a lookup button; choosing a partner fills MST, name, address.
    await page.getByText('Thông tin giao dịch', { exact: true }).click()
    await page.getByRole('button', { name: 'Tra cứu Khách hàng' }).click()
    const partners = page.getByRole('dialog', { name: 'Tra cứu đối tác' })
    const first = partners.getByRole('option').first()
    await first.waitFor()
    const chosen = (await first.locator('span').innerText()).trim()
    await first.click()
    // Customer keeps the partner's catalog id (ma_dv), the name goes to Tên đối tác.
    assert.match(await page.getByLabel('Khách hàng', { exact: true }).inputValue(), /\S/)
    assert.equal(await page.getByLabel('Nhà cung cấp', { exact: true }).inputValue(), '')
    assert.equal(await page.getByLabel('Tên đối tác', { exact: true }).inputValue(), chosen)
    await page.getByText('Đã điền theo đối tác ' + chosen).waitFor()
    const methods = await page.getByLabel('Hình thức thanh toán', { exact: true }).locator('option').allTextContents()
    assert.deepEqual(methods.slice(0, 3), ['Chưa chọn', 'Tiền mặt', 'Chuyển khoản'])
    await page.getByLabel('Hình thức thanh toán', { exact: true }).selectOption('CK')
    for (const name of ['Tra cứu Nhà cung cấp', 'Tra cứu MST đối tác', 'Tra cứu Tên đối tác']) assert.equal(await page.getByRole('button', { name }).count(), 1)
    // Bank: chosen from the list of banks by short name, the full name is kept and can be edited to add a branch.
    await page.getByLabel('Ngân hàng', { exact: true }).fill('')
    await page.getByRole('button', { name: 'Tra cứu Ngân hàng' }).click()
    const bankDialog = page.getByRole('dialog', { name: 'Tra cứu ngân hàng' })
    await bankDialog.getByLabel('Tìm theo mã hoặc tên').fill('vietin')
    await bankDialog.getByRole('option', { name: /VietinBank/ }).click()
    assert.equal(await page.getByLabel('Ngân hàng', { exact: true }).inputValue(), 'Ngân hàng TMCP Công Thương Việt Nam')
    if (shots) await page.locator('.transaction-info').screenshot({ path: path.join(shots, 'thong-tin-giao-dich.png') })

    // Lookup pager.
    await page.getByRole('button', { name: 'Tra cứu đối tác' }).click()
    const dialog = page.getByRole('dialog', { name: 'Tra cứu đối tác' })
    await dialog.getByText(/kết quả/).waitFor()
    const pager = dialog.getByRole('navigation', { name: 'Trang kết quả tra cứu' })
    if (await pager.count()) {
      assert.equal(await pager.getByRole('button', { name: 'Trang trước' }).isDisabled(), true)
      await pager.getByRole('button', { name: 'Trang sau' }).click()
      await pager.getByText(/^41 đến /).waitFor()
      if (shots) await dialog.screenshot({ path: path.join(shots, 'tra-cuu-doi-tac.png') })
    }
    await page.keyboard.press('Escape')
    assert.deepEqual(errors, [])
    console.log('PASS voucher helpers: 2tr and =expression, suggestions applied on first edit, Ctrl+D, derived stock and invoice columns, totals row, frozen remove column, undo strip, partner lookup fills transaction details, payment method list, bank list, lookup pager')
  } finally { await browser.close() }
})().catch(error => { console.error(error); process.exit(1) })
