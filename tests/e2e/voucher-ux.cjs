const assert = require('node:assert/strict')
const { chromium } = require('playwright-core')

function checkTransactionFields(form) {
  const labels = Array.from(form.querySelectorAll('label'))
  const issues = []
  for (const label of labels) {
    const input = label.querySelector('input, select')
    const { left, right } = input.getBoundingClientRect()
    const bounds = label.getBoundingClientRect()
    if (left < bounds.left - 1 || right > bounds.right + 1) issues.push(label.textContent.trim())
  }
  return { fields: labels.length, issues }
}

async function main() {
  const { E2E_BASE_URL: base, E2E_MST: mst, E2E_USERNAME: username, E2E_PASSWORD: password } = process.env
  assert.equal(process.env.E2E_PORTAL_FIXTURE, 'isolated')
  assert.equal(new URL(base).hostname, '127.0.0.1')
  const browser = await chromium.launch({ channel: 'chrome' })
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 } })
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  let step = 'login'
  try {
    const field = (name, p = page) => p.getByLabel(name, { exact: true }).first()
    const btn = (name, p = page) => p.getByRole('button', { name, exact: true }).first()
    const keySave = async (p = page, retry = false) => {
      const response = p.waitForResponse(
        (r) =>
          r.request().method() === 'PUT' &&
          r.url().includes('/work/vouchers/') &&
          (!retry || r.status() !== 409)
      )
      await p.keyboard.press('Control+s')
      assert.equal((await response).status(), 200)
      await p.locator('[role=status]').filter({ hasText: 'Đã lưu' }).waitFor()
    }
    const go = async (url, p = page) => {
      await p.goto(base + '/#' + url)
      if (url.startsWith('/nhap/') || url.startsWith('/portal/drafts'))
        await p.locator('[data-editor-path="' + url.split('?')[0] + '"]').waitFor()
    }
    await go('/dashboard')
    await page.locator('input[name=mst]').fill(mst)
    await Promise.all([
      page.waitForResponse((r) => r.url().endsWith('/auth/years')),
      page.locator('input[name=mst]').press('Tab')
    ])
    await page.locator('input[name=username]').fill(username)
    await page.locator('input[name=password]').fill(password)
    await btn('Đăng nhập').click()
    await page.locator('.tb-stat').first().waitFor()

    const types = [
      'phieuchitienmat',
      'phieuthutienmat',
      'phieunhapvattucongcu',
      'banhangthutiensau',
      'chungtunganhang',
      'chungtughiso',
      'chungtuluuchuyennoibo'
    ]
    const titles = [
      'Phiếu chi tiền mặt',
      'Phiếu thu tiền mặt',
      'Nhập vật tư - công cụ',
      'Bán hàng thu tiền sau',
      'Chứng từ ngân hàng',
      'Chứng từ ghi sổ',
      'Lưu chuyển nội bộ'
    ]
    for (const kind of types) {
      step = 'form ' + kind
      await go('/nhap/' + kind)
      await page
        .locator('main h1')
        .filter({ hasText: titles[types.indexOf(kind)] })
        .waitFor()
      if (kind === 'phieuthutienmat') {
        const summary = page.getByText('Thông tin giao dịch', { exact: true })
        await summary.click()
        for (const width of [1920, 1600, 1366, 1280, 1024, 768, 390]) {
          await page.setViewportSize({ width, height: 768 })
          const result = await page.locator('.transaction-info[open] .tb-form').evaluate(checkTransactionFields)
          assert.equal(result.fields, 12)
          assert.deepEqual(result.issues, [], 'Transaction fields crossing their column at ' + width)
        }
        await page.setViewportSize({ width: 1366, height: 768 })
        await summary.click()
      }
      await field('Nội dung').fill('UX ' + kind)
      await field('Ngày chứng từ').fill('01022026')
      await field('TK Nợ').focus()
      await page.keyboard.press('F2')
      await field('Tìm theo mã hoặc tên').fill('111')
      await page.keyboard.press('Enter')
      await page.waitForFunction(() => document.activeElement.getAttribute('aria-label') === 'TK Có')
      assert.equal(await field('TK Nợ').inputValue(), '111')
      await page.keyboard.press('Space')
      await field('Tìm theo mã hoặc tên').waitFor()
      await page.waitForFunction(() => document.activeElement.type === 'search')
      await page.keyboard.press('Escape')
      await page.getByRole('listbox').waitFor({ state: 'detached' })
      await page.waitForFunction(() => document.activeElement.getAttribute('aria-label') === 'TK Có')
      await field('TK Có').fill('123')
      await page.keyboard.press('Enter')
      await page.keyboard.type('1.234')
      await page.keyboard.press('Enter')
      await page.keyboard.type('A B')
      await page.keyboard.press('Enter')
      await page.waitForFunction(() => document.activeElement.dataset.row === '1')
      await page.keyboard.type('111')
      const tabs = page.locator('.section-tabs button')
      const names = await tabs.allTextContents()
      for (const name of names.slice(1)) {
        await btn(name).click()
        const rows = page.locator('input[data-row="0"]')
        await rows.first().fill('123')
        await btn('Thêm dòng').click()
        assert.equal(
          await page
            .locator('input[data-row="1"]')
            .first()
            .evaluate((e) => e === document.activeElement),
          true
        )
        await page.keyboard.type('111')
      }
      await keySave()
      await go('/portal/drafts')
      await page.getByRole('heading', { name: 'Chứng từ nháp', exact: true }).waitFor()
      await btn('UX ' + kind).click()
      assert.equal(await field('Ngày chứng từ').inputValue(), '01/02/2026')
      assert.equal(await field('Số tiền (VND)').inputValue(), '1.234')
      assert.equal(await field('Diễn giải').inputValue(), 'A B')
      assert.equal(await page.locator('input[data-row="1"]').first().inputValue(), '111')
      for (const name of names.slice(1)) {
        await btn(name).click()
        assert.equal(await page.locator('input[data-row="0"]').first().inputValue(), '123')
        assert.equal(await page.locator('input[data-row="1"]').first().inputValue(), '111')
      }
    }
    step = 'navigation guard'
    await go('/nhap/phieuchitienmat')
    await field('Nội dung').fill('UX gián đoạn')
    await field('Số tiền (VND)').fill('12,,3')
    await page.getByRole('link', { name: 'Sổ chứng từ', exact: true }).last().click()
    await btn('Ở lại').click()
    assert.equal(await field('Số tiền (VND)').inputValue(), '12,,3')
    await page.getByRole('link', { name: 'Sổ chứng từ', exact: true }).last().click()
    await btn('Lưu nháp và tiếp tục').click()
    await page.getByRole('heading', { name: 'Sổ chứng từ', exact: true }).waitFor()
    await go('/portal/drafts')
    await btn('UX gián đoạn').click()
    assert.equal(await field('Số tiền (VND)').inputValue(), '12,,3')

    step = 'lost reply and concurrent writes'
    await field('Nội dung').fill('UX retry')
    const endpoint = '**/api/portal/work/vouchers/*'
    await page.route(
      endpoint,
      async (route) => {
        await route.fetch()
        await route.abort('failed')
      },
      { times: 1 }
    )
    await page.keyboard.press('Control+s')
    await page.getByRole('alert').filter({ hasText: 'Chưa lưu được' }).waitFor()
    await keySave(page, true)
    assert.equal(await page.getByRole('button', { name: 'UX retry', exact: true }).count(), 1)
    const second = await context.newPage()
    await go('/portal/drafts', second)
    await btn('UX retry', second).click()
    await field('Nội dung').fill('UX tab 1')
    await keySave()
    await field('Nội dung', second).fill('UX tab 2')
    await second.keyboard.press('Control+s')
    await btn('Lưu thành bản nháp khác', second).click()
    await second.locator('[role=status]').filter({ hasText: 'Đã lưu' }).waitFor()
    await second.close()
    await page.reload()
    await btn('UX tab 1').waitFor()
    await btn('UX tab 2').waitFor()
    step = 'expired session and edits during save'
    await btn('UX tab 1').click()
    await field('Nội dung').fill('UX xác thực')
    await page.route(endpoint, (r) => r.fulfill({ status: 401, json: {} }), { times: 1 })
    await page.keyboard.press('Control+s')
    const login = page.getByRole('dialog', { name: 'Đăng nhập lại để lưu bản nháp' })
    await login.getByLabel('Tên đăng nhập').fill(username)
    await login.getByLabel('Mật khẩu').fill(password)
    await login.getByRole('button', { name: 'Đăng nhập lại', exact: true }).click()
    await page.locator('[role=status]').filter({ hasText: 'Đã lưu' }).waitFor()
    await field('Nội dung').fill('UX trước khi gửi')
    let release
    const gate = new Promise((resolve) => {
      release = resolve
    })
    await page.route(
      endpoint,
      async (r) => {
        const response = await r.fetch()
        await gate
        await r.fulfill({ response })
      },
      { times: 1 }
    )
    await page.keyboard.press('Control+s')
    await page.locator('[role=status]').filter({ hasText: 'Đang lưu' }).waitFor()
    await field('Nội dung').fill('UX thay đổi trong lúc lưu')
    release()
    await page.locator('[role=status]').filter({ hasText: 'Có thay đổi' }).waitFor()
    await keySave()
    await page.reload()
    await btn('UX thay đổi trong lúc lưu').waitFor()
    step = 'mobile'
    await page.setViewportSize({ width: 390, height: 844 })
    await btn('UX thay đổi trong lúc lưu').click()
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
    step = 'batch and performance'
    await require('./voucher-benchmark.cjs')(page, base)
    assert.deepEqual(errors, [])
    console.log(
      'PASS UX: 7 voucher types and detail tabs, keyboard lookup and focus, incomplete draft, navigation guard, lost response, concurrent tabs, mobile'
    )
  } catch (e) {
    console.error(
      'UX step:',
      step,
      'route:',
      new URL(page.url()).hash,
      'screen:',
      (await page.locator('main').last().innerText()).slice(0, 550),
      'focus:',
      await page.evaluate(() => [
        document.activeElement.tagName,
        document.activeElement.dataset.row,
        document.activeElement.dataset.cell,
        document.activeElement.getAttribute('aria-label'),
        document.querySelectorAll('[role=listbox]').length
      ])
    )
    throw e
  } finally {
    await browser.close()
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
