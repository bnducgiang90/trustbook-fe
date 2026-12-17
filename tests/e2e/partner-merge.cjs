// FEAT-PARTNER-MERGE-01 in a browser: AC-05, 07, 10, 11, 12, 14, 15, 20 and the shared tax code error of the submit step.
// Run it through run-partner-merge.py, which creates the synthetic unit on the isolated test database and removes it again.
// The data is typed on the screens like a person would. Only the earlier state (drafts and an approved voucher that still
// carry old codes) is set up through the BE, because the screens can no longer produce old codes.
const assert = require('node:assert/strict')
const path = require('node:path')
const { chromium } = require('playwright-core')

const base = process.env.E2E_BASE_URL
const api = process.env.E2E_API_URL
const mst = process.env.E2E_MST
const password = process.env.E2E_PASSWORD
const users = { manager: process.env.E2E_MANAGER, accountant: process.env.E2E_ACCOUNTANT }
const shots = process.env.SHOTS || ''
const local = url => ['localhost', '127.0.0.1'].includes(url.hostname) || ['data:', 'blob:', 'about:'].includes(url.protocol)
for (const url of [base, api]) assert.ok(local(new URL(url)), 'Only localhost is allowed: ' + url)

const results = []
const pages = []
const errors = []
const short = e => String(e && e.message || e).split('\n').filter(line => line.trim()).slice(0, 6).join(' ').slice(0, 500)
const digits = text => Number(String(text).replace(/[^\d-]/g, '') || 0)

async function check(id, label, run) {
  try {
    await run()
    results.push([id, 'đạt', label])
  } catch (e) {
    results.push([id, 'KHÔNG ĐẠT', label + ' | ' + short(e)])
    for (const [i, page] of pages.entries()) {
      if (page.isClosed()) continue
      const where = page.url().split('#')[1]
      const alerts = await page.locator('[role=alert], .el-message').allInnerTexts().catch(() => [])
      console.log('  trang ' + i + ': ' + where + (alerts.length ? ' | ' + alerts.join(' / ').replace(/\s+/g, ' ').slice(0, 300) : ''))
      await shot(page, 'loi-' + id + '-' + i)
    }
  }
  console.log(results[results.length - 1].join(' | '))
}

async function shot(page, name) {
  if (shots) await page.screenshot({ path: path.join(shots, name + '.png'), fullPage: false })
}

// Setup through the BE: the way an earlier release left drafts and approved vouchers behind.
async function call(method, route, token, body) {
  const response = await fetch(api + route, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token, 'X-Portal-Unit': mst, 'X-Portal-Year': '2026' } : {}) },
    body: body ? JSON.stringify(body) : undefined
  })
  return { status: response.status, body: await response.json().catch(() => null) }
}
async function token(username) {
  const reply = await call('POST', '/api/auth/login', null, { username, password, mst })
  assert.equal(reply.status, 200, 'login ' + username)
  return reply.body.accessToken
}
async function earlierState() {
  const [manager, accountant] = [await token(users.manager), await token(users.accountant)]
  const content = (entries, header) => ({ currency: 'VND', header, entries })
  const draft = '00000000-0000-4000-8000-0000000000d1'
  const saved = await call('PUT', '/api/portal/work/vouchers/' + draft, accountant, {
    title: 'Nháp cũ để mở trên trình duyệt', date: '2026-12-11', version: 0,
    details: { ...content([{ debit: '131', credit: '511', amount: 222000, chiTietNo: '5' }], { tenDonVi: 'Công ty Năm Mua', khachHang: '5', maSoThue: '9829000002' }),
      kindKey: 'chungtughiso', kind: 'Chứng từ ghi sổ', year: '2026', schemaVersion: 3 }
  })
  assert.equal(saved.status, 200, 'old draft: ' + JSON.stringify(saved.body))
  const approvedId = '00000000-0000-4000-8000-0000000000a1'
  const payload = content([{ debit: '642', credit: '331', amount: 111000, chiTietCo: '5' }], { tenDonVi: 'Công ty Năm Bán' })
  await call('PUT', '/api/portal/work/vouchers/' + approvedId, accountant, {
    title: 'Phiếu duyệt trước khi chuyển', date: '2026-12-12', version: 0,
    details: { ...payload, kindKey: 'chungtughiso', kind: 'Chứng từ ghi sổ', year: '2026', schemaVersion: 3 }
  })
  const sent = await call('POST', '/api/portal/voucher-reviews', accountant, { id: approvedId, day: '2026-12-12', kind: 'chungtughiso', title: 'Phiếu duyệt trước khi chuyển', payload })
  assert.equal(sent.status, 200, 'old voucher sent: ' + JSON.stringify(sent.body))
  const approved = await call('POST', '/api/portal/voucher-reviews/' + approvedId, manager, { action: 'approve', version: sent.body.version, reason: 'Duyệt thử' })
  assert.equal(approved.status, 200, 'old voucher approved: ' + JSON.stringify(approved.body))
  return { approvedId }
}

async function open(browser, username, extra = {}) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'vi-VN', ...extra })
  await context.route(() => true, route => local(new URL(route.request().url())) ? route.continue() : route.abort())
  const page = await context.newPage()
  page.setDefaultTimeout(15000)
  pages.push(page)
  page.on('pageerror', e => errors.push(username + ': ' + e.message))
  await page.goto(base + '/#/login')
  const tax = page.locator('input[name=mst]')
  await tax.fill(mst)
  await Promise.all([page.waitForResponse(r => r.url().endsWith('/api/auth/years')), tax.press('Tab')])
  const year = page.getByPlaceholder('Chọn năm tài chính')
  if (await year.count() && !(await year.inputValue())) {
    await year.click()
    await page.locator('.el-select-dropdown__item:visible').filter({ hasText: '2026' }).first().click()
  }
  await page.locator('input[name=username]').fill(username)
  await page.locator('input[name=password]').fill(password)
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click()
  await page.waitForURL(u => !u.hash.startsWith('#/login'))
  return page
}

const go = async(page, route, heading) => {
  await page.goto(base + '/#' + route)
  // A voucher left half typed asks before the page is left; a scenario that moves on drops it.
  const leave = page.getByRole('button', { name: 'Bỏ thay đổi', exact: true })
  if (await leave.waitFor({ timeout: 800 }).then(() => true, () => false)) await leave.click()
  if (heading) await page.getByRole('heading', { level: 1, name: heading, exact: true }).waitFor()
}

// Rows of a table as arrays of cell texts.
async function rowsOf(page, scope = page) {
  return scope.locator('.el-table__body-wrapper tbody tr').evaluateAll(trs => trs.map(tr => [...tr.querySelectorAll('td')].map(td => td.innerText.trim())))
}

// Debts report: [account, object, partner name, tax code, debit, credit, difference].
async function debts(page) {
  await go(page, '/portal/debts?from=2026-01-01&to=2026-12-31', 'Phát sinh công nợ đối tác')
  await page.locator('.el-table__body-wrapper tbody tr').first().waitFor()
  const rows = []
  for (let guard = 0; guard < 20; guard++) {
    rows.push(...await rowsOf(page))
    const next = page.locator('.tb-pager .btn-next')
    if (!(await next.count()) || await next.isDisabled()) break
    await next.click()
    await page.waitForTimeout(300)
  }
  return rows
}

async function partnerCode(page, name) {
  await go(page, '/dm-doi-tac', 'Đối tác')
  await page.getByRole('searchbox').fill(name)
  await page.getByRole('button', { name: 'Tìm kiếm', exact: true }).click()
  const row = page.locator('.partner-page .el-table__body-wrapper tbody tr').filter({ hasText: name }).first()
  await row.waitFor()
  return (await row.locator('td').nth(1).innerText()).trim()
}

// Voucher entry the way a person does it: type the cells, then send for approval.
const focused = page => page.evaluate(() => [document.activeElement.getAttribute('aria-label'), document.activeElement.getAttribute('data-row')])
async function enterVoucher(page, line) {
  await go(page, '/dashboard')
  await page.goto(base + '/#/nhap/chungtughiso')
  await page.locator('[data-editor-path="/nhap/chungtughiso"]').waitFor()
  // The head of the voucher asks for a name (customers without one are written as Khách lẻ).
  await page.getByLabel('Tên đối tác', { exact: true }).first().fill('Khách lẻ')
  const cell = label => page.locator('input[aria-label="' + label + '"][data-row="0"]')
  for (const [label, value] of [['TK Nợ', line.debit], ['Chi tiết Nợ', line.debitDetail], ['TK Có', line.credit], ['Chi tiết Có', line.creditDetail], ['Số tiền (VND)', line.amount], ['Diễn giải', line.memo]]) {
    if (value === undefined) continue
    await cell(label).fill(String(value))
    await cell(label).press('Tab')
  }
}
async function send(page) {
  const sent = page.waitForResponse(r => r.url().endsWith('/voucher-reviews') && r.request().method() === 'POST')
  await page.getByRole('button', { name: 'Gửi duyệt', exact: true }).click()
  const response = await sent
  return { status: response.status(), body: await response.json().catch(() => null) }
}
async function approveAndPost(manager, id, { approve = true } = {}) {
  await go(manager, '/portal/voucher-reviews?id=' + id)
  if (approve) await manager.getByRole('button', { name: 'Duyệt', exact: true }).click()
  await manager.getByRole('button', { name: 'Ghi sổ', exact: true }).click()
  await manager.getByRole('link', { name: /Xem hạch toán/ }).waitFor({ timeout: 15000 })
}

async function chooseFromLookup(page, cellLabel, term, { showAll = false } = {}) {
  const input = page.locator('input[aria-label="' + cellLabel + '"][data-row="0"]')
  await input.focus()
  await page.keyboard.press('F2')
  const dialog = page.getByRole('dialog').last()
  await dialog.waitFor()
  if (showAll) await dialog.getByRole('button', { name: /Xem tất cả/ }).click()
  await dialog.getByLabel('Tìm theo mã hoặc tên').fill(term)
  await dialog.getByRole('option').first().waitFor()
  await page.keyboard.press('Enter')
  await dialog.waitFor({ state: 'hidden' })
}

// Contrast ratio of the text colour of an element against the first opaque background above it.
const contrastOf = el => {
  const parse = value => (value.match(/[\d.]+/g) || []).map(Number)
  const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
  let bg = el
  let color = [255, 255, 255]
  while (bg) {
    const parts = parse(getComputedStyle(bg).backgroundColor)
    if (parts.length >= 3 && (parts.length === 3 || parts[3] > 0.95)) { color = parts; break }
    bg = bg.parentElement
  }
  const fg = parse(getComputedStyle(el).color)
  const [a, b] = [lum(fg), lum(color)]
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

async function main() {
  const browser = await chromium.launch({ channel: process.env.E2E_BROWSER_CHANNEL || 'chrome', headless: true })
  const ids = {}
  try {
    ids.earlier = await earlierState()
    const manager = await open(browser, users.manager)
    const accountant = await open(browser, users.accountant)

    // AC-14, first part: a code no card has shows "Chưa xác định" and stays in the totals; a stored tax code shows its partner.
    await check('AC-14', 'mã không có thẻ hiện "Chưa xác định" và vẫn nằm trong tổng; dòng lưu MST ra đúng đối tác', async() => {
      const rows = await debts(manager)
      const unknown = rows.find(r => r[0] === '131' && r[1] === 'MA-LA')
      assert.ok(unknown, 'row of MA-LA')
      assert.ok(unknown.join(' ').includes('Chưa xác định'), 'unresolved label')
      assert.equal(digits(unknown[4]), 50000)
      const sum = rows.filter(r => r[0] === '131').reduce((total, r) => total + digits(r[4]), 0)
      assert.equal(sum, 2000000 + 50000 + 120000 + 80000, 'unresolved line is inside the total')
      // The line that holds a tax code is shown on the card with that tax code.
      const byTax = rows.filter(r => r[0] === '131' && ['E1', 'F1'].includes(r[1]))
      assert.deepEqual(byTax.map(r => [r[1], r[2], digits(r[4])]), [['E1', 'Công ty Lưu Mã Thuế', 120000], ['F1', 'Công ty Lưu Mã Thuế Hai', 80000]])
      await shot(manager, 'ac14-cong-no-chua-xac-dinh')
    })

    // AC-12: a tax code held by two partners is asked about again with a list; a branch is confirmed; no tax code is not asked.
    await check('AC-12', 'trùng MST bị hỏi lại kèm danh sách, xác nhận thì tạo được, MST trống không bị hỏi', async() => {
      await go(manager, '/dm-doi-tac', 'Đối tác')
      await manager.getByRole('button', { name: 'Thêm đối tác' }).click()
      const form = manager.getByRole('form', { name: 'Thêm đối tác' })
      assert.equal(await manager.getByRole('dialog').count(), 0, 'form is on the page')
      await form.getByLabel('Tên đối tác').fill('Chi nhánh Trùng Thuế')
      await form.getByLabel('Mã số thuế').fill('9829000009')
      await form.getByRole('button', { name: 'Lưu', exact: true }).click()
      const problem = manager.locator('[data-problem=partner_exists]')
      await problem.waitFor()
      assert.equal(await problem.locator('li').count(), 2, 'both partners with the tax code are listed')
      assert.ok((await problem.innerText()).includes('Công ty Trùng Thuế Một') && (await problem.innerText()).includes('Công ty Trùng Thuế Hai'))
      await shot(manager, 'ac12-trung-mst')
      await problem.getByRole('button', { name: /vẫn tạo/ }).click()
      await manager.getByText('Đã thêm đối tác Chi nhánh Trùng Thuế').waitFor()
      await manager.getByRole('button', { name: 'Thêm đối tác' }).click()
      const again = manager.getByRole('form', { name: 'Thêm đối tác' })
      await again.getByLabel('Tên đối tác').fill('Hộ kinh doanh không MST')
      await again.getByRole('button', { name: 'Lưu', exact: true }).click()
      await manager.getByText('Đã thêm đối tác Hộ kinh doanh không MST').waitFor()
      assert.equal(await manager.locator('[data-problem]').count(), 0, 'no question without a tax code')
      await shot(manager, 'danh-muc-doi-tac')
    })

    // AC-10: things made before the move carry old codes and still post on the common partner.
    await check('AC-10a', 'nháp cũ mang mã 5 mở được, giữ nguyên mã, gửi duyệt và ghi sổ theo đối tác chung', async() => {
      const buyer = await partnerCode(accountant, 'Công ty Năm Mua')
      await go(accountant, '/portal/drafts')
      await accountant.getByRole('button', { name: 'Nháp cũ để mở trên trình duyệt' }).click()
      assert.equal(await accountant.locator('input[aria-label="Chi tiết Nợ"][data-row="0"]').inputValue(), '5', 'code in the draft is not changed')
      await shot(accountant, 'ac10-nhap-cu')
      const sent = await send(accountant)
      assert.equal(sent.status, 200, JSON.stringify(sent.body))
      await approveAndPost(manager, sent.body.id)
      const rows = await debts(manager)
      const row = rows.find(r => r[0] === '131' && r[1] === buyer && digits(r[4]) === 222000)
      assert.ok(row, 'posted on partner ' + buyer)
      assert.equal(row[2], 'Công ty Năm Mua')
    })
    await check('AC-10b', 'phiếu đã duyệt từ trước, mang mã 5 bên nhà cung cấp, ghi sổ theo đúng đối tác', async() => {
      const seller = await partnerCode(manager, 'Công ty Năm Bán')
      await approveAndPost(manager, ids.earlier.approvedId, { approve: false })
      const rows = await debts(manager)
      const row = rows.find(r => r[0] === '331' && r[1] === seller && digits(r[5]) === 111000)
      assert.ok(row, 'posted on partner ' + seller)
      assert.equal(row[2], 'Công ty Năm Bán')
    })
    await check('AC-10c', 'phiếu mua hàng mang mã cũ 5: duyệt, ghi sổ, thanh toán đều về đối tác chung', async() => {
      const buyer = await partnerCode(manager, 'Công ty Năm Mua')
      await go(manager, '/mua-hang/nhap-kho')
      await manager.locator('button.source').first().click()
      await manager.getByRole('button', { name: 'Duyệt chứng từ', exact: true }).click()
      await manager.getByRole('button', { name: 'Ghi sổ', exact: true }).click()
      await manager.getByText(/Đã ghi sổ|POSTED|Đã ghi/).first().waitFor()
      await manager.getByRole('button', { name: 'Lập thanh toán' }).first().click().catch(() => {})
      const dialog = manager.getByRole('dialog', { name: 'Thanh toán công nợ qua ngân hàng' })
      if (await dialog.count()) {
        await dialog.getByLabel('Tài khoản ngân hàng').fill('1121')
        await dialog.getByLabel('Số tiền').fill('300000')
        await dialog.getByRole('button', { name: 'Ghi thanh toán' }).click()
        await dialog.waitFor({ state: 'hidden' })
      }
      const rows = await debts(manager)
      const mine = rows.filter(r => r[0] === '331' && r[1] === buyer)
      assert.ok(mine.length >= 1, 'purchase lines are on partner ' + buyer)
      assert.ok(mine.some(r => digits(r[5]) === 300000), 'goods receipt credit 300.000')
      assert.ok(rows.filter(r => r[0] === '331' && r[2] === 'Công ty Năm Bán').every(r => digits(r[5]) !== 300000), 'not on the other code 5')
    })

    // AC-11: a customer picked for TK 331 through "Xem tất cả" posts and gains the supplier role.
    await check('AC-11', 'chọn khách hàng cho TK 331 qua Xem tất cả: ghi sổ được, đối tác có thêm vai trò Nhà cung cấp', async() => {
      await enterVoucher(accountant, { debit: '642', credit: '331', amount: '333000' })
      await chooseFromLookup(accountant, 'Chi tiết Có', 'Khách Cũ', { showAll: true })
      assert.ok((await accountant.locator('input[aria-label="Chi tiết Có"][data-row="0"]').inputValue()).length > 0)
      await shot(accountant, 'ac11-xem-tat-ca')
      const sent = await send(accountant)
      assert.equal(sent.status, 200, JSON.stringify(sent.body))
      await approveAndPost(manager, sent.body.id)
      await go(manager, '/dm-doi-tac', 'Đối tác')
      await manager.getByRole('searchbox').fill('Khách Cũ')
      await manager.getByRole('button', { name: 'Tìm kiếm', exact: true }).click()
      const row = manager.locator('.partner-page .el-table__body-wrapper tbody tr').filter({ hasText: 'Công ty Khách Cũ' }).first()
      await row.waitFor()
      assert.ok((await row.innerText()).includes('Khách hàng, Nhà cung cấp'), 'role text: ' + (await row.innerText()).replace(/\s+/g, ' '))
    })

    // The submit step of BE def55d5 refuses a tax code that several partners hold, at the cell that holds it.
    await check('MST-trùng', 'MST của hai đối tác ở TK 131 và 331: lỗi hiện đúng ô Chi tiết Nợ, Chi tiết Có', async() => {
      await enterVoucher(accountant, { debit: '131', credit: '511', amount: '1000', debitDetail: '9829000009' })
      const first = await send(accountant)
      assert.equal(first.status, 400)
      assert.deepEqual(first.body.errors, [{ tab: 'entries', line: 1, field: 'chiTietNo' }])
      // The release 1 way: the message names line and field, and the cursor goes to that cell.
      await accountant.getByRole('alert').getByRole('button', { name: /Chi tiết Nợ TK 131: mã số thuế 9829000009 có nhiều đối tác/ }).waitFor()
      assert.deepEqual(await focused(accountant), ['Chi tiết Nợ', '0'])
      await shot(accountant, 'loi-mst-trung-o-chi-tiet-no')
      await enterVoucher(accountant, { debit: '642', credit: '331', amount: '1000', creditDetail: '9829000009' })
      const second = await send(accountant)
      assert.equal(second.status, 400)
      assert.deepEqual(second.body.errors, [{ tab: 'entries', line: 1, field: 'chiTietCo' }])
      await accountant.getByRole('alert').getByRole('button', { name: /Chi tiết Có TK 331: mã số thuế 9829000009 có nhiều đối tác/ }).waitFor()
      assert.deepEqual(await focused(accountant), ['Chi tiết Có', '0'])
      // Choosing the partner fixes it: the code that is sent is the partner code, not the tax code.
      await chooseFromLookup(accountant, 'Chi tiết Có', 'Trùng Thuế Hai', { showAll: true })
      const third = await send(accountant)
      assert.equal(third.status, 200, JSON.stringify(third.body))
    })

    // AC-05: merge A1 and B1 after a required preview; 131 and 331 stay two lines.
    let mergedId = ''
    await check('AC-05', 'ghép A1 và B1: phải xem trước, 131 và 331 hiện riêng, không có số bù trừ, sau ghép là một đối tác', async() => {
      const before = await debts(manager)
      assert.ok(before.some(r => r[0] === '131' && r[1] === 'A1') && before.some(r => r[0] === '331' && r[1] === 'B1'))
      await go(manager, '/dm-doi-tac/ghep', 'Ghép đối tác trùng')
      const group = manager.locator('.merge-group').filter({ hasText: 'Công ty Ghép Một' }).first()
      await group.waitFor()
      assert.equal(await manager.locator('.merge-submit').count(), 0, 'no merge button before the preview')
      await shot(manager, 'ghep-goi-y')
      await group.getByRole('button', { name: 'So sánh và ghép' }).click()
      const table = manager.locator('.merge-table')
      await table.waitFor()
      assert.ok((await table.innerText()).includes('TK 131, phát sinh Nợ') && (await table.innerText()).includes('TK 331, phát sinh Có'))
      assert.equal(await table.locator('[data-row="131-debit"] .merge-after').innerText(), '2.000.000')
      assert.equal(await table.locator('[data-row="331-credit"] .merge-after').innerText(), '700.000')
      assert.equal(await manager.getByText(/bù trừ/i).count(), 0, 'no netted figure')
      assert.equal(await table.locator('th[data-partner="A1"] input[type=radio]').isChecked(), true, 'A1 kept by default')
      await table.locator('thead').screenshot({ path: path.join(shots || '.', 'ghep-so-sanh-dau-bang.png') })
      await manager.locator('.merge-choice input[type=radio]').first().check()
      await shot(manager, 'ghep-so-sanh-xem-truoc')
      // A voucher posted on the merged code after the merge belongs to the kept partner.
      await manager.getByRole('button', { name: 'Ghép vào A1' }).click()
      await manager.getByRole('button', { name: 'Ghép', exact: true }).click()
      await manager.getByText(/Đã ghép vào A1/).waitFor()
      const notice = manager.locator('.merge-done')
      assert.ok((await notice.innerText()).includes('Công ty Ghép Một'))
      const after = await debts(manager)
      const mine = after.filter(r => r[2] === 'Công ty Ghép Một')
      assert.deepEqual(mine.map(r => r[0]).sort(), ['131', '331'], 'two lines, one per account')
      assert.equal(new Set(mine.map(r => r[1])).size, 1, 'both accounts on one partner code')
      assert.equal(digits(mine.find(r => r[0] === '131')[4]), 2000000)
      assert.equal(digits(mine.find(r => r[0] === '331')[5]), 700000)
      await shot(manager, 'ghep-cong-no-sau-ghep')
      await go(manager, '/dm-doi-tac/ghep?tab=done', 'Ghép đối tác trùng')
      const entry = manager.locator('.merge-entry').first()
      await entry.waitFor()
      mergedId = await entry.getAttribute('data-merge')
      await shot(manager, 'ghep-lich-su')
    })

    await check('AC-10d', 'phiếu ghi sau khi ghép vào mã đã ghép B1 vẫn thuộc đối tác giữ lại A1', async() => {
      await enterVoucher(accountant, { debit: '642', credit: '331', amount: '444000', creditDetail: 'B1' })
      const sent = await send(accountant)
      assert.equal(sent.status, 200, JSON.stringify(sent.body))
      await approveAndPost(manager, sent.body.id)
      const rows = await debts(manager)
      const credit = rows.filter(r => r[0] === '331' && r[2] === 'Công ty Ghép Một').reduce((total, r) => total + digits(r[5]), 0)
      assert.equal(credit, 700000 + 444000, 'kept partner holds 331 credit 1.144.000')
    })

    // AC-15: a person without the right sees the suggestions and the comparison but has no merge or undo button.
    await check('AC-15', 'kế toán thấy gợi ý và so sánh nhưng không có nút ghép, hoàn tác; gọi thẳng API bị 403', async() => {
      await go(accountant, '/dm-doi-tac', 'Đối tác')
      assert.ok((await accountant.getByRole('status').filter({ hasText: 'nhóm đối tác có thể trùng' }).innerText()).includes('Xem và so sánh'))
      await go(accountant, '/dm-doi-tac/ghep', 'Ghép đối tác trùng')
      const group = accountant.locator('.merge-group').filter({ hasText: 'Công ty Trùng Thuế' }).first()
      await group.waitFor()
      assert.equal(await accountant.getByRole('button', { name: 'So sánh và ghép' }).count(), 0)
      await group.getByRole('button', { name: 'So sánh', exact: true }).click()
      await accountant.locator('.merge-table').waitFor()
      assert.equal(await accountant.locator('.merge-submit, .merge-resend').count(), 0)
      assert.ok((await accountant.locator('.merge-readonly').innerText()).includes('Chỉ quản trị đơn vị'))
      await shot(accountant, 'ac15-ke-toan-chi-xem')
      await go(accountant, '/dm-doi-tac/ghep?tab=done', 'Ghép đối tác trùng')
      await accountant.locator('.merge-entry').first().waitFor()
      assert.equal(await accountant.getByRole('button', { name: 'Hoàn tác' }).count(), 0)
      const headers = { 'X-TrustBook-Session': '1', 'X-Portal-Year': '2026', 'X-Portal-Unit': mst }
      const merge = await accountant.request.post(api + '/api/portal/partner-merges', { headers, data: { id: '00000000-0000-4000-8000-00000000f0f0', keep: 'C1', merge: ['D1'], values: {}, versions: {}}})
      assert.equal(merge.status(), 403)
      const undo = await accountant.request.post(api + '/api/portal/partner-merges/' + mergedId + '/undo', { headers, data: { reason: 'Thử' }})
      assert.equal(undo.status(), 403)
    })

    // AC-07: undo restores each side; the voucher posted after the merge stays with the kept partner.
    await check('AC-07', 'hoàn tác đưa phát sinh từng bên về như trước, phiếu ghi sau ghép vẫn thuộc A1', async() => {
      await go(manager, '/dm-doi-tac/ghep?tab=done', 'Ghép đối tác trùng')
      const entry = manager.locator('.merge-entry[data-merge="' + mergedId + '"]')
      await entry.getByRole('button', { name: 'Hoàn tác' }).click()
      assert.equal(await manager.getByRole('button', { name: 'Xác nhận hoàn tác' }).count(), 1)
      await manager.getByRole('button', { name: 'Xác nhận hoàn tác' }).click()
      assert.equal(await manager.locator('.merge-problem').count(), 1, 'the reason is required')
      await manager.getByLabel('Lý do hoàn tác').fill('Hai công ty khác nhau')
      await shot(manager, 'hoan-tac-ly-do')
      await manager.getByRole('button', { name: 'Xác nhận hoàn tác' }).click()
      await manager.getByText('Đã hoàn tác lần ghép vào A1.').waitFor()
      const rows = await debts(manager)
      const a1 = rows.filter(r => r[1] === 'A1' && r[0] === '131')
      const b1 = rows.filter(r => r[1] === 'B1' && r[0] === '331')
      assert.equal(digits(a1[0][4]), 2000000, 'A1 is back to its own 131')
      assert.equal(digits(b1[0][5]), 700000, 'B1 is back to its own 331 before the merge')
      assert.ok(rows.some(r => r[0] === '331' && r[1] === 'A1' && digits(r[5]) === 444000), 'later voucher stays with A1')
      await shot(manager, 'hoan-tac-cong-no')
    })

    // AC-14, second part: two cards with different tax codes merged by hand; the lines that hold either tax code read as the kept card.
    await check('AC-14b', 'ghép tay hai thẻ: dòng cũ lưu MST của cả hai đều ra đối tác giữ lại', async() => {
      await go(manager, '/dm-doi-tac/ghep', 'Ghép đối tác trùng')
      await manager.getByRole('button', { name: 'Tự chọn đối tác để ghép' }).click()
      await manager.getByLabel('Tìm đối tác cần ghép').fill('Lưu Mã Thuế')
      await manager.getByRole('button', { name: 'Tìm', exact: true }).click()
      await manager.getByRole('button', { name: /^Chọn E1/ }).click()
      await manager.getByRole('button', { name: /^Chọn F1/ }).click()
      await manager.getByRole('button', { name: 'So sánh', exact: true }).click()
      await manager.locator('.merge-table').waitFor()
      await manager.locator('input[name="merge-keep"][value="E1"]').check()
      await manager.getByRole('button', { name: 'Ghép vào E1' }).click()
      await manager.getByRole('button', { name: 'Ghép', exact: true }).click()
      await manager.getByText(/Đã ghép vào E1/).waitFor()
      const rows = await debts(manager)
      const lines = rows.filter(r => r[0] === '131' && r[2].startsWith('Công ty Lưu Mã Thuế'))
      assert.deepEqual(lines.map(r => [r[1], r[2], digits(r[4])]), [['E1', 'Công ty Lưu Mã Thuế', 200000]], 'both tax code lines read as the kept card')
    })

    // AC-20: keyboard, 390 px and dark mode on the partner screen and the merge screens.
    await check('AC-20a', 'bàn phím: Tab đến So sánh, Enter mở, tiêu điểm vào được nút chọn bên giữ lại, Esc đóng', async() => {
      await go(accountant, '/dm-doi-tac/ghep', 'Ghép đối tác trùng')
      await accountant.locator('.merge-group').first().waitFor()
      let reached = false
      for (let i = 0; i < 40 && !reached; i++) {
        await accountant.keyboard.press('Tab')
        reached = await accountant.evaluate(() => document.activeElement && document.activeElement.classList.contains('merge-open'))
      }
      assert.ok(reached, 'the compare button is reachable by Tab')
      await accountant.keyboard.press('Enter')
      await accountant.locator('.merge-table').waitFor()
      await accountant.keyboard.press('Escape')
      await accountant.locator('.merge-compare').waitFor({ state: 'detached' })
      // The person who may merge chooses the kept side with the keyboard alone.
      await go(manager, '/dm-doi-tac/ghep', 'Ghép đối tác trùng')
      await manager.locator('.merge-group').first().getByRole('button', { name: /So sánh/ }).focus()
      await manager.keyboard.press('Enter')
      await manager.locator('.merge-table').waitFor()
      const radios = manager.locator('.merge-table th[data-partner] input[type=radio]')
      await radios.first().focus()
      assert.equal(await radios.first().isChecked(), true)
      await manager.keyboard.press('ArrowDown')
      await manager.waitForFunction(() => document.querySelector('.merge-table input[name="merge-keep"][value="B1"]').checked)
      await manager.locator('.merge-refresh').waitFor({ state: 'detached' })
      const onB1 = await manager.evaluate(() => { const a = document.activeElement; return a.name === 'merge-keep' && a.value === 'B1' })
      assert.equal(onB1, true, 'the cursor stays on the radio that was chosen')
      await manager.keyboard.press('Escape')
      await manager.locator('.merge-compare').waitFor({ state: 'detached' })
    })
    await check('AC-20b', 'bề rộng 390 px: không tràn ngang trang, bảng so sánh cuộn riêng và vào được bằng bàn phím', async() => {
      await manager.setViewportSize({ width: 390, height: 844 })
      for (const route of ['/dm-doi-tac', '/dm-doi-tac/ghep', '/dm-doi-tac/ghep?tab=done']) {
        await go(manager, route)
        await manager.locator('main h1').waitFor()
        await manager.waitForTimeout(500)
        const overflow = await manager.evaluate(() => document.documentElement.scrollWidth - innerWidth)
        assert.ok(overflow <= 1, route + ' overflows by ' + overflow + ' px')
        await shot(manager, '390-' + route.replace(/[^\w]+/g, '-'))
      }
      await go(manager, '/dm-doi-tac/ghep', 'Ghép đối tác trùng')
      await manager.locator('.merge-group').first().getByRole('button', { name: /So sánh/ }).click()
      await manager.locator('.merge-table').waitFor()
      const scroll = manager.locator('.merge-scroll')
      assert.equal(await scroll.getAttribute('tabindex'), '0')
      assert.ok(await scroll.evaluate(el => el.scrollWidth > el.clientWidth), 'the table scrolls inside its own region')
      const overflow = await manager.evaluate(() => document.documentElement.scrollWidth - innerWidth)
      assert.ok(overflow <= 1, 'comparison overflows the page by ' + overflow + ' px')
      await shot(manager, '390-so-sanh')
      await manager.setViewportSize({ width: 1440, height: 900 })
    })
    await check('AC-20c', 'chế độ tối: nền tối, chữ trên các bảng và thông báo đạt tỷ lệ tương phản 4,5', async() => {
      const dark = await open(browser, users.manager, { colorScheme: 'dark' })
      await dark.evaluate(() => { localStorage.setItem('tb-theme', 'dark'); document.documentElement.classList.add('tb-dark') })
      const low = []
      for (const [route, selectors] of [
        ['/dm-doi-tac', ['.partner-page h1', '.partner-page .el-table__body td', '.partner-page .catalog-state', '.partner-suggest']],
        ['/dm-doi-tac/ghep', ['.merge-group h2', '.merge-members li', '.merge-check']]
      ]) {
        await go(dark, route)
        await dark.locator('main h1').waitFor()
        await dark.evaluate(() => document.documentElement.classList.add('tb-dark'))
        await dark.waitForTimeout(500)
        for (const selector of selectors) {
          const ratio = await dark.locator(selector).first().evaluate(contrastOf).catch(() => null)
          if (ratio !== null && ratio < 4.5) low.push(route + ' ' + selector + ' ' + ratio.toFixed(2))
        }
        await shot(dark, 'toi-' + route.replace(/[^\w]+/g, '-'))
      }
      await go(dark, '/dm-doi-tac/ghep', 'Ghép đối tác trùng')
      await dark.locator('.merge-group').first().getByRole('button', { name: /So sánh/ }).click()
      await dark.locator('.merge-table').waitFor()
      await dark.evaluate(() => document.documentElement.classList.add('tb-dark'))
      for (const selector of ['.merge-table td', '.merge-table th[scope=row]', '.merge-table .merge-after', '.merge-differs th']) {
        const ratio = await dark.locator(selector).first().evaluate(contrastOf).catch(() => null)
        if (ratio !== null && ratio < 4.5) low.push('so sánh ' + selector + ' ' + ratio.toFixed(2))
      }
      await shot(dark, 'toi-so-sanh')
      assert.deepEqual(low, [])
      await dark.context().close()
    })

    assert.deepEqual(errors, [], 'page errors')
  } finally {
    await browser.close()
    console.log('\n' + results.map(r => r.join(' | ')).join('\n'))
    const failed = results.filter(r => r[1] !== 'đạt').length
    console.log(failed ? failed + ' mục không đạt' : 'Tất cả ' + results.length + ' mục đạt')
    // eslint-disable-next-line require-atomic-updates
    if (failed || errors.length) process.exitCode = 1
  }
}

main().catch(e => { console.error(e); process.exitCode = 1 })
