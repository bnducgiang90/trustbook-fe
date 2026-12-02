const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const { chromium } = require('playwright-core')

function required(name) {
  if (!process.env[name]) throw new Error('Missing ' + name)
  return process.env[name]
}

// Use a separate, read-only SQL connection for the expected rows and balances.
function readExpected(mst) {
  const query = `
    SELECT json_build_object(
      'count', (SELECT count(*) FROM public.tbldmtaikhoan WHERE mst=:'mst'),
      'years', (SELECT json_agg(namtc ORDER BY namtc) FROM public.tbldmnamtaichinh WHERE mst=:'mst'),
      'code', a.sohieutk, 'name', a.ten_tk, 'parent', p.sohieutk, 'parentName', p.ten_tk,
      'debit', a.du_no_dau_ky::text, 'credit', a.du_co_dau_ky::text, 'status', a.trang_thai,
      'objects', (SELECT json_agg(json_build_array(d.ma_chitiet, d.ten_chitiet,
                       d.du_no_dau_ky::text, d.du_co_dau_ky::text) ORDER BY d.ma_chitiet)
                    FROM public.tbldmtaikhoan_chitiet d WHERE d.mst=a.mst AND d.sohieutk=a.sohieutk))
    FROM public.tbldmtaikhoan a JOIN public.tbldmtaikhoan p ON p.mst=a.mst AND p.sohieutk=a.sohieutk_cha
    WHERE a.mst=:'mst' AND EXISTS (SELECT FROM public.tbldmtaikhoan_chitiet d WHERE d.mst=a.mst AND d.sohieutk=a.sohieutk)
    ORDER BY a.sohieutk LIMIT 1;
  `
  const output = execFileSync(process.env.PSQL || 'psql', ['-XAtw', '-v', 'ON_ERROR_STOP=1', '-v', 'mst=' + mst], {
    input: query, encoding: 'utf8', env: { ...process.env, PGCLIENTENCODING: 'UTF8', PGOPTIONS: '-c default_transaction_read_only=on' }
  }).trim()
  assert.ok(output, 'Fixture needs a child account with a parent and object details')
  return JSON.parse(output)
}

function amount(value) {
  if (value === null) return '-'
  const [integer, fraction = ''] = value.split('.')
  const decimals = fraction.replace(/0+$/, '')
  const sign = integer.startsWith('-') ? '-' : ''
  return sign + BigInt(integer.replace(/^-/, '')).toLocaleString('vi-VN') + (decimals ? ',' + decimals : '') + ' ₫'
}

function accountDetailContrast(dialog) {
  function luminance(color) {
    const channels = color.match(/[\d.]+/g).slice(0, 3).map(value => Number(value) / 255)
    const [r, g, b] = channels.map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const background = luminance(getComputedStyle(dialog).backgroundColor)
  return ['.detail h3', '.detail dt', '.detail .link'].map(selector => {
    const foreground = luminance(getComputedStyle(dialog.querySelector(selector)).color)
    return (Math.max(background, foreground) + 0.05) / (Math.min(background, foreground) + 0.05)
  })
}

async function main() {
  const base = new URL(process.env.E2E_BASE_URL || 'http://localhost:9528')
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(base.hostname), 'Use a local v2 instance')
  const mst = required('E2E_MST')
  const username = required('E2E_USERNAME')
  const password = required('E2E_PASSWORD')
  const expected = readExpected(mst)
  assert.ok(expected.years && expected.years.length, 'Fixture needs a fiscal year')
  const browser = await chromium.launch({ channel: process.env.E2E_BROWSER || 'chrome' })
  try {
    const page = await browser.newPage()
    page.setDefaultTimeout(12000)
    const errors = []
    page.on('pageerror', error => errors.push(error.name))
    await page.goto(new URL('/#/dm-tai-khoan', base).href)
    const mstInput = page.locator('input[name=mst]')
    const year = page.getByPlaceholder('Chọn năm tài chính')
    async function selectUnit(code) {
      await mstInput.fill(code)
      const fetched = page.waitForResponse(r => r.url().endsWith('/api/auth/years') && r.request().method() === 'POST')
      await mstInput.press('Tab')
      assert.equal((await fetched).status(), 200)
    }
    async function login() {
      await page.locator('input[name=username]').fill(username)
      await page.locator('input[name=password]').fill(password)
      const response = page.waitForResponse(r => r.url().endsWith('/api/auth/login') && r.request().method() === 'POST')
      await page.getByRole('button', { name: 'Đăng nhập' }).click()
      return response
    }
    if (process.env.E2E_OTHER_MST) {
      await selectUnit(process.env.E2E_OTHER_MST)
      assert.equal((await login()).status(), 403)
      await page.getByText('Mã số thuế đã chọn không khớp với đơn vị của tài khoản.').waitFor()
    }
    await selectUnit(mst)
    await year.click()
    const fiscalYear = String(expected.years[0])
    await page.locator('.el-select-dropdown__item:visible').filter({ hasText: fiscalYear }).first().click()
    await page.route('**/api/dm/accounts', route => route.abort('failed'), { times: 1 })
    const session = await login()
    assert.equal(session.status(), 200)
    assert.equal(String(session.request().postDataJSON().financialYear), fiscalYear)
    assert.equal(session.request().postDataJSON().mst, mst)
    const listError = page.locator('.catalog .notice[role=alert]')
    await listError.filter({ hasText: 'Không tải được danh mục tài khoản.' }).waitFor()
    await listError.getByRole('button', { name: 'Thử lại' }).click()
    await page.getByText('Mã số thuế ' + mst, { exact: true }).waitFor()
    await page.getByText(expected.count + ' tài khoản', { exact: true }).waitFor()
    if (expected.count > 20) {
      await page.locator('.btn-next').click()
      await page.locator('.el-pager .active').filter({ hasText: /^2$/ }).waitFor()
    }
    const search = page.getByPlaceholder('Tìm theo số hiệu hoặc tên tài khoản')
    await search.fill('no-match-e2e')
    await page.getByText('Không tìm thấy tài khoản').waitFor()
    await search.fill(expected.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd'))
    const accountButton = page.getByRole('button', { name: expected.code, exact: true }).and(page.locator('button.number'))
    await accountButton.waitFor()
    await search.fill(expected.code)
    await page.route(url => url.pathname.endsWith('/api/dm/accounts/details'), route => route.abort('failed'), { times: 1 })
    await accountButton.click()
    const dialog = page.getByRole('dialog')
    await dialog.getByText(expected.code + ' · ' + expected.name, { exact: true }).waitFor()
    const status = { 0: 'Ngừng sử dụng', 1: 'Hoạt động' }[expected.status] || 'Chưa xác định'
    await dialog.getByText(status + ' · MST ' + mst, { exact: true }).waitFor()
    await dialog.getByRole('alert').getByRole('button', { name: 'Thử lại' }).click()
    for (const [label, value] of [['Dư Nợ (VND)', expected.debit], ['Dư Có (VND)', expected.credit]]) {
      const shown = await dialog.locator('dt').filter({ hasText: label }).locator('xpath=following-sibling::dd[1]').innerText()
      assert.equal(shown, amount(value))
    }
    for (const [code, name, debit, credit] of expected.objects) {
      const cells = dialog.locator('tbody tr').filter({ has: page.getByText(code, { exact: true }) }).locator('td .cell')
      await cells.first().waitFor()
      assert.deepEqual(await cells.allTextContents(), [code, name, amount(debit), amount(credit)])
    }
    assert.equal(await dialog.locator('tbody tr').count(), expected.objects.length)
    await dialog.getByRole('button', { name: expected.parent + ' · ' + expected.parentName, exact: true }).click()
    await dialog.getByRole('button', { name: expected.code + ' · ' + expected.name, exact: true }).click()
    await dialog.getByText(expected.code + ' · ' + expected.name, { exact: true }).waitFor()
    await page.keyboard.press('Escape')
    for (const dark of [false, true]) {
      if (dark) await page.getByRole('button', { name: 'Đổi giao diện sáng tối' }).click()
      await accountButton.click()
      await dialog.locator('.detail .link').first().waitFor()
      const ratios = await dialog.evaluate(accountDetailContrast)
      assert.ok(ratios.every(value => value >= 4.5), 'Account detail text contrast: ' + ratios.join(', '))
      await page.keyboard.press('Escape')
      await dialog.waitFor({ state: 'hidden' })
    }
    await page.getByRole('button', { name: 'Đổi giao diện sáng tối' }).click()
    const legacySearch = () => page.waitForResponse(r => r.url().endsWith('/dm/search') && r.request().method() === 'POST')
    const [initial] = await Promise.all([legacySearch(), page.getByRole('link', { name: 'Quản lý tài khoản' }).click()])
    assert.equal(initial.status(), 200)
    assert.equal(Number((await initial.json()).data.total), expected.count)
    await page.getByText('Thêm mới', { exact: true }).first().waitFor()
    const legacyInput = page.getByPlaceholder('Nhập số hiệu hoặc tên tài khoản để tìm kiếm')
    await legacyInput.fill(expected.code)
    const [filtered] = await Promise.all([legacySearch(), legacyInput.press('Enter')])
    assert.equal(Number((await filtered.json()).data.total), 1)
    const legacyRow = page.locator('.taikhoan-container tbody tr:visible').filter({ has: page.getByText(expected.code, { exact: true }) })
    await legacyRow.getByText(expected.name, { exact: true }).waitFor()
    const sidebar = page.locator('.sidebar-container')
    const catalogLink = sidebar.getByText('Danh mục tài khoản', { exact: true })
    if (!await catalogLink.isVisible()) await sidebar.getByText('Quản lý danh mục', { exact: true }).click()
    await catalogLink.click()
    await page.getByText(expected.count + ' tài khoản', { exact: true }).waitFor()
    await page.reload()
    await page.getByText(expected.count + ' tài khoản', { exact: true }).waitFor()
    assert.deepEqual(errors, [])
    console.log('PASS Chrome → Vue → Spring Boot → PostgreSQL. Accounts:', expected.count, 'verified object rows:', expected.objects.length)
  } finally {
    await browser.close()
  }
}

main().catch(error => { console.error(error.message); process.exitCode = 1 })
