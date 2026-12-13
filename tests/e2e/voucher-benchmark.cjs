const assert = require('node:assert/strict')
const { randomUUID } = require('node:crypto')

// Run in the isolated fixture after functional checks, with a signed-in Chrome page.
module.exports = async function benchmark(page, base) {
  assert.equal(process.env.E2E_PORTAL_FIXTURE, 'isolated')
  assert.equal(new URL(base).hostname, '127.0.0.1')
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto(base + '/#/nhap/phieuchitienmat')
  await page.waitForFunction(() => document.activeElement.getAttribute('placeholder') === 'dd/mm/yyyy')
  const key = page.keyboard
  const batchStarted = performance.now()
  for (let i = 0; i < 10; i++) {
    await key.press('Enter')
    await key.type('Batch ' + i)
    await key.press('Enter')
    assert.equal(await page.getByLabel('Tiền tệ', {exact:true}).evaluate(el=>el===document.activeElement), true)
    await key.press('Enter')
    assert.equal(await page.getByLabel('Nhà cung cấp', {exact:true}).evaluate(el=>el===document.activeElement), true)
    await key.press('Enter')
    assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('aria-label')),'TK Nợ')
    for (let line = 0; line < 3; line++) {
      for (const value of ['111', '123', '1.250', 'Line ' + line]) {
        await key.type(value)
        await key.press('Enter')
      }
    }
    const put = page.waitForResponse(
      (r) => r.request().method() === 'PUT' && r.url().includes('/work/vouchers/')
    )
    await key.press('Control+Enter')
    assert.equal((await put).status(), 200)
    await page.waitForFunction(() => document.activeElement.getAttribute('placeholder') === 'dd/mm/yyyy')
  }
  const elapsed = ((performance.now() - batchStarted) / 1000).toFixed(1)
  const headers = { 'X-TrustBook-Session':'1' }
  const list = await page.request.get(base + '/api/portal/work/vouchers', { headers })
  assert.equal(list.status(), 200)
  const batch = (await list.json()).filter((r) => /^Batch \d+$/.test(r.title))
  assert.equal(batch.length, 10)
  for (const row of batch) {
    const lines = JSON.parse(row.payload).entries.filter((r) => r.amount)
    assert.equal(lines.length, 3)
    assert.ok(lines.every((r) => r.amount === '1250' && r.debit === '111' && r.credit === '123'))
  }
  const id = randomUUID()
  const large = await page.request.put(base + '/api/portal/work/vouchers/' + id, {
    headers,
    data: {
      version: 0,
      date: '2026-06-01',
      title: 'UX 100 dòng',
      details: {
        kind: 'Phiếu chi tiền mặt',
        currency: 'VND',
        entries: Array.from({ length: 100 }, (_, i) => ({
          debit: '111',
          credit: '123',
          amount: '1250',
          memo: 'Dòng ' + i
        }))
      }
    }
  })
  assert.equal(large.status(), 200)
  // A synthetic catalog isolates client-side filtering and rendering from network/SQL latency.
  await page.route('**/dm/accounts', (r) =>
    r.fulfill({
      json: {
        items: Array.from({ length: 10000 }, (_, i) => ({
          sohieutk: String(10000 + i),
          ten_tk: 'Tài khoản mẫu ' + i
        }))
      }
    })
  )
  await page.goto(base + '/#/portal/drafts?id=' + id)
  await page.locator('[data-row="99"][data-cell="0"]').waitFor({ state: 'attached' })
  const focusTimes = await page.evaluate(async () => {
    const timings = []
    const painted = () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)))
    for (let i = 0; i < 30; i++) {
      const cell = document.querySelector('[data-row="' + i + '"][data-cell="0"]')
      cell.focus()
      const start = performance.now()
      cell.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
      await painted()
      if (document.activeElement.dataset.cell !== '2' || document.activeElement.getAttribute('aria-label') !== 'TK Có') throw Error('Wrong cell')
      timings.push(performance.now() - start)
    }
    return timings
  })
  await page.locator('[data-row="0"][data-cell="0"]').press('F2')
  const search = page.getByRole('searchbox')
  await search.waitFor()
  await page.getByText('10000 kết quả', { exact: true }).waitFor()
  const searchTimes = await search.evaluate(async (el) => {
    const timings = []
    for (let i = 0; i < 30; i++) {
      const term = String(10000 + i)
      const start = performance.now()
      el.value = term
      el.dispatchEvent(new Event('input', { bubbles: true }))
      await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)))
      if (document.querySelector('[role=option] b').textContent !== term) throw Error('Wrong match')
      timings.push(performance.now() - start)
    }
    return timings
  })
  const p95 = (s) => Math.round(s.slice().sort((a, b) => a - b)[Math.ceil(s.length * 0.95) - 1])
  console.log(
    'BENCH 10 vouchers x 3 lines keyboard-only in', elapsed, 's, stored amounts verified. Chrome',
    page.context().browser().version(),
    '1366x768, 100 lines / synthetic 10000 cached accounts, 30 samples; p95 focus',
    p95(focusTimes),
    'ms; p95 search',
    p95(searchTimes),
    'ms'
  )
}
