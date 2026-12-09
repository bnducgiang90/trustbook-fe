// This scenario creates working papers, internal shares, schedules and XML inbox records.
// Run only with the disposable database and the synthetic fixture described in the spec.
const assert = require('node:assert/strict')
const { chromium } = require('playwright-core')

// Count rendered lines for each word, including words with Vietnamese diacritics.
function splitWords(element) {
  const words = []
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const text = walker.currentNode
    for (const match of text.textContent.matchAll(/[\p{L}\p{M}\d]+/gu)) {
      const range = document.createRange()
      range.setStart(text, match.index)
      range.setEnd(text, match.index + match[0].length)
      if (new Set([...range.getClientRects()].map(rect => rect.top)).size > 1) words.push(match[0])
    }
  }
  return words
}

async function checkPartnerDetail(page) {
  const originalSize = page.viewportSize()
  const supplier = 'Công ty kiểm thử dịch vụ kế toán Quảng Ninh'
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 })
    const header = page.locator('.el-table__header-wrapper th .cell').filter({ hasText: /^Tên hồ sơ NCC$/ })
    await page.getByRole('button', { name: 'Chi tiết', exact: true }).last().click()
    const dialog = page.getByRole('dialog')
    const name = dialog.locator('dd').filter({ hasText: supplier }).first()
    await name.waitFor()
    assert.deepEqual(await header.evaluate(splitWords), [])
    assert.deepEqual(await name.evaluate(splitWords), [])
    const fits = await dialog.evaluate(el => {
      const address = [...el.querySelectorAll('dt')].find(dt => dt.textContent === 'Địa chỉ').nextElementSibling
      return address.textContent.length === 120 && address.scrollWidth <= address.clientWidth &&
        el.getBoundingClientRect().right <= innerWidth && el.scrollWidth <= el.clientWidth
    })
    assert.ok(fits, 'A long identifier must fit inside the dialog at ' + width)
    await page.keyboard.press('Escape')
    await dialog.waitFor({ state: 'hidden' })
  }
  await page.setViewportSize(originalSize)
}

async function checkSupplierGrid(page, base) {
  await page.goto(base + '/#/dm-nha-cung-cap')
  const grid = page.locator('.nhacungcap-container')
  const pager = grid.getByRole('navigation', { name: 'Phân trang' })
  await pager.getByText('11 kết quả').waitFor()
  const supplier = grid.locator('.el-table__body-wrapper tr').filter({ hasText: 'Nhà cung cấp thử' }).first()
  const headers = await grid.locator('.el-table__header-wrapper th .cell').allTextContents()
  for (const [label, amount] of [['Dư nợ (VND)', '0'], ['Dư có (VND)', '1.234.567']]) {
    const index = headers.indexOf(label)
    assert.ok(index >= 0, label)
    assert.equal(await supplier.locator('td').nth(index).innerText(), amount)
  }
  const row = grid.locator('.el-table__body-wrapper tr').first()
  await Promise.all([
    page.waitForResponse(r => r.url().endsWith('/dm/search') && r.request().postDataJSON().page === 2),
    pager.locator('.btn-next').click()
  ])
  await grid.locator('.el-table__body-wrapper tr').nth(1).waitFor({ state: 'detached' })
  await row.locator('td').first().getByText('11', { exact: true }).waitFor()
  assert.equal(await grid.locator('.el-table__body-wrapper tr').count(), 1)
  const name = await row.locator('td').nth(4).innerText()
  const originalSize = page.viewportSize()
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 })
    const body = grid.locator('.el-table__body-wrapper')
    await body.evaluate(el => { el.scrollLeft = el.scrollWidth })
    await page.waitForFunction(() => {
      const header = document.querySelector('.nhacungcap-container .el-table__header-wrapper')
      const body = document.querySelector('.nhacungcap-container .el-table__body-wrapper')
      return body.scrollLeft > 0 && header.scrollLeft === body.scrollLeft
    })
    assert.ok(await body.evaluate(el => el.scrollHeight <= el.clientHeight + 1))
    assert.ok(await pager.evaluate(el => el.getBoundingClientRect().right <= innerWidth))
    await body.evaluate(el => { el.scrollLeft = 0 })
    await row.getByRole('button', { name: 'Chi tiết', exact: true }).press('Enter')
    const dialog = page.getByRole('dialog', { name: 'Chi tiết nhà cung cấp' })
    await dialog.getByText(name.trim(), { exact: true }).waitFor()
    await dialog.getByRole('button', { name: 'Đóng' }).click()
    await dialog.waitFor({ state: 'hidden' })
  }
  await page.setViewportSize(originalSize)
  await pager.locator('.btn-prev').click()
  await row.locator('td').first().getByText('1', { exact: true }).waitFor()
}

async function checkOtherCatalogs(page, base, mst) {
  for (const path of ['/dm-khach-hang', '/dm-vatu-hanghoa', '/dm-tai-san', '/dm-chiphi-tratruoc', '/dm-tai-khoan/quan-ly', '/dm-kho-hang']) {
    const [result] = await Promise.all([
      page.waitForResponse(r => r.url().endsWith('/dm/search') && r.request().method() === 'POST'),
      page.goto(base + '/#' + path)
    ])
    assert.equal(result.request().postDataJSON().pageSize, 10, path)
    const payload = await result.json()
    assert.equal(payload.error_code, '000', path)
    await page.getByRole('navigation', { name: 'Phân trang' }).first().getByText(payload.data.total + ' kết quả').waitFor()
    await page.locator('.el-table__header-wrapper').first().getByText('Thao tác', { exact: true }).waitFor({ state: 'attached' })
  }
  await page.goto(base + '/#/dm-others')
  const main = page.locator('.categories-container')
  const chooser = main.getByPlaceholder('Chọn một danh mục')
  async function selectCatalog(label) {
    await chooser.click()
    await page.locator('.el-select-dropdown:visible .el-select-dropdown__item').filter({ hasText: label }).click()
  }
  await selectCatalog('Hình thức thanh toán')
  await main.getByText('Thanh toán thử', { exact: true }).first().waitFor()
  await selectCatalog('Thuế suất bán ra')
  await main.getByText('Mức thuế thử', { exact: true }).first().waitFor()
  const action = name => main.locator('.catalog-row-actions').first().getByRole('button', { name, exact: true })
  await action('Chi tiết').click()
  const dialog = page.getByRole('dialog')
  const rate = dialog.locator('dt').filter({ hasText: 'Thuế suất' }).locator('xpath=following-sibling::dd[1]')
  assert.equal((await rate.innerText()).trim(), '0')
  await dialog.getByRole('button', { name: 'Đóng', exact: true }).click()

  await selectCatalog('Ngoại tệ')
  await main.getByText('Không có dữ liệu', { exact: true }).first().waitFor()
  await main.getByRole('button', { name: /Thêm mới/ }).click()
  const formInput = label => dialog.locator('.el-form-item').filter({
    has: page.locator('label').filter({ hasText: label })
  }).locator('input')
  assert.equal(await formInput('Mã số thuế').inputValue(), mst)
  assert.ok(await formInput('Mã số thuế').isDisabled())
  await formInput('Mã ngoại tệ').fill('EUR')
  await formInput('Tên ngoại tệ').fill('Euro thử')
  await dialog.locator('.el-switch').click()
  await dialog.getByRole('button', { name: 'Lưu', exact: true }).click()
  await main.getByText('Euro thử', { exact: true }).first().waitFor()
  const search = main.getByPlaceholder(/Nhập thông tin tìm kiếm/)
  await search.fill('không khớp')
  await search.press('Enter')
  await main.getByText('Không có dữ liệu', { exact: true }).first().waitFor()
  await search.fill('EUR')
  await main.getByRole('button', { name: /Tìm kiếm/ }).click()
  await action('Sửa').click()
  assert.ok(await formInput('Mã ngoại tệ').isDisabled())
  await formInput('Tên ngoại tệ').fill('Tên đã sửa')
  await dialog.getByRole('button', { name: 'Lưu', exact: true }).click()
  await main.getByText('Tên đã sửa', { exact: true }).first().waitFor()
  await action('Chi tiết').click()
  await dialog.getByText('Có', { exact: true }).waitFor()
  await dialog.getByRole('button', { name: 'Đóng', exact: true }).click()
  await action('Xóa').click()
  await page.locator('.el-message-box').getByRole('button', { name: 'Xóa', exact: true }).click()
  await main.getByText('Không có dữ liệu', { exact: true }).first().waitFor()
}

async function checkChartPalette(page) {
  const chart = page.locator('.tb-chart')
  await chart.waitFor()
  await chart.locator('summary').click()
  const firstMonth = chart.locator('tbody tr').first()
  assert.deepEqual(await firstMonth.locator('th,td').allTextContents(), ['05/2026', '1.000', '0'])
  await chart.locator('summary').click()
  const theme = page.getByRole('button', { name: 'Đổi giao diện sáng tối' })
  for (let i = 0; i < 2; i++) {
    for (const view of ['Thanh ngang', 'Cột đứng']) {
      await chart.getByRole('button', { name: view }).click()
      await chart.locator(view === 'Thanh ngang' ? '.month-row' : '.period').first().waitFor()
      const series = await chart.evaluate(element => {
        function luminance(rgb) {
          const [r, g, b] = rgb.match(/\d+/g).slice(0, 3).map(Number).map(channel => {
            const value = channel / 255
            return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
          })
          return 0.2126 * r + 0.7152 * g + 0.0722 * b
        }
        const panel = luminance(getComputedStyle(element.closest('.tb-panel')).backgroundColor)
        return ['revenue', 'cost'].map(name => {
          const bar = getComputedStyle(element.querySelector('.bar.' + name + ', .column.' + name)).backgroundColor
          const legend = getComputedStyle(element.querySelector('.chart-key .' + name), '::before').backgroundColor
          const fill = luminance(bar)
          return { bar, legend, contrast: (Math.max(panel, fill) + 0.05) / (Math.min(panel, fill) + 0.05) }
        })
      })
      assert.notEqual(series[0].bar, series[1].bar)
      for (const item of series) {
        assert.equal(item.bar, item.legend)
        assert.ok(item.contrast >= 3, 'Chart series must be visible against the panel')
      }
    }
    await theme.click()
  }
}

async function checkDraftActions(page) {
  const originalSize = page.viewportSize()
  const theme = page.getByRole('button', { name: 'Đổi giao diện sáng tối' })
  const actions = page.locator('.tb-dashboard-heading .tb-actions a')
  await actions.first().waitFor()
  for (const width of [originalSize.width, 390]) {
    await page.setViewportSize({ width, height: originalSize.height })
    for (let i = 0; i < 2; i++) {
      const cards = page.locator('.tb-stats .tb-stat')
      await cards.first().waitFor()
      const panelBorder = await page.locator('.tb-panel').first().evaluate(panel => getComputedStyle(panel).borderTopColor)
      const cardBorders = await cards.evaluateAll(items => items.map(item => getComputedStyle(item).borderTopColor))
      assert.ok(cardBorders.length > 1 && cardBorders.every(color => color === panelBorder),
        'Dashboard metrics share the neutral panel border in each theme')
      const metrics = await actions.evaluateAll(links => links.map(link => {
        const rect = link.getBoundingClientRect()
        const style = getComputedStyle(link)
        return { height: rect.height, fits: rect.left >= 0 && rect.right <= innerWidth,
          border: style.borderTopStyle, padding: style.paddingInlineStart }
      }))
      assert.equal(metrics.length, 2)
      assert.ok(metrics[0].height >= 36 && metrics.every(m => m.fits && m.border === 'solid'))
      assert.equal(metrics[1].height, metrics[0].height)
      assert.equal(metrics[1].padding, metrics[0].padding)
      await theme.click()
    }
  }
  await page.setViewportSize(originalSize)
  await page.getByRole('link', { name: 'Tiếp tục bản nháp' }).click()
  await page.waitForURL(/#\/portal\/drafts$/)
  await page.goBack()
  await page.locator('.tb-stat').first().waitFor()
}

async function main() {
  const { E2E_BASE_URL: base, E2E_MST: mst, E2E_USERNAME: username, E2E_PASSWORD: password } = process.env
  assert.equal(process.env.E2E_PORTAL_FIXTURE, 'isolated')
  assert.equal(new URL(base).hostname, '127.0.0.1')
  const browser = await chromium.launch({ channel: 'chrome' })
  let page
  const errors = []
  try {
    page = await browser.newPage()
    page.setDefaultTimeout(10000)
    page.on('pageerror', e => errors.push(e.message))
    page.on('response', r => { if (r.url().includes('/api/portal') && r.status() >= 400) errors.push(new URL(r.url()).pathname + ' ' + r.status()) })
    const visit = async path => {
      await page.goto(base + '/#' + path)
      await page.locator('main h1').waitFor()
    }
    await page.goto(base + '/#/dashboard')
    await page.locator('input[name=mst]').fill(mst)
    await Promise.all([page.waitForResponse(r => r.url().endsWith('/auth/years')), page.locator('input[name=mst]').press('Tab')])
    await page.locator('input[name=username]').fill(username)
    await page.locator('input[name=password]').fill(password)
    await page.getByRole('button',{name:'Đăng nhập'}).click()
    await page.locator('.tb-stat').first().waitFor()
    await page.getByText('Phiếu kiểm thử portal', { exact:true }).waitFor()
    assert.equal(await page.locator('.tb-stat strong').first().textContent(),'1')
    await require('./work-year.cjs')(page, base)
    await checkChartPalette(page)
    if(process.env.E2E_SCREEN_DIR) await page.screenshot({path:require('node:path').join(process.env.E2E_SCREEN_DIR,'dashboard.png')})
    assert.equal(await page.getByRole('button',{name:'Ngôn ngữ menu'}).count(),0)
    await checkSupplierGrid(page, base)
    await checkOtherCatalogs(page, base, mst)
    await visit('/portal/documents')
    await page.getByText('Phiếu kiểm thử portal',{exact:true}).first().waitFor()
    await page.getByLabel('Tìm kiếm',{exact:true}).fill('Phiếu kiểm thử')
    await Promise.all([page.waitForResponse(r=>new URL(r.url()).pathname==='/api/portal/documents' && new URL(r.url()).searchParams.get('search')==='Phiếu kiểm thử'),
      page.getByRole('button',{name:'Tìm kiếm',exact:true}).click()])
    await page.getByText('Phiếu kiểm thử portal',{exact:true}).first().waitFor()
    await page.getByRole('button',{name:'Chi tiết',exact:true}).last().click()
    await page.getByRole('link',{name:'Xem hạch toán của chứng từ'}).click()
    await page.getByRole('heading',{name:'Chi tiết hạch toán'}).waitFor()
    await page.getByText('1.000',{exact:true}).first().waitFor()
    const picker = page.locator('#entry-document')
    await page.waitForFunction(() => document.querySelector('#entry-document')?.value.includes('Phiếu kiểm thử portal'))
    const term = page.getByRole('searchbox', {name:'Tìm kiếm'})
    await term.fill('511')
    await term.press('Enter')
    await page.waitForURL(/search=511/)
    const cleared = page.waitForResponse(r => {
      const url = new URL(r.url())
      return url.pathname === '/api/portal/entries' && !url.searchParams.get('ref') && url.searchParams.get('search') === '511'
    })
    await page.getByRole('button',{name:'Bỏ lọc chứng từ'}).click()
    assert.equal((await (await cleared).json()).total, 1)
    await page.waitForFunction(() => !location.hash.includes('ref='))
    await page.getByText('1.000',{exact:true}).first().waitFor()
    assert.equal(await term.inputValue(), '511')
    assert.equal(await picker.getAttribute('placeholder'), 'Tất cả chứng từ')
    await picker.click()
    await picker.fill('Phiếu kiểm thử')
    await page.locator('.el-select-dropdown:visible .el-select-dropdown__item').filter({hasText:'Phiếu kiểm thử portal'}).click()
    await page.waitForURL(/ref=DOC1/)
    await page.getByText('1.000',{exact:true}).first().waitFor()
    await page.goBack()
    await page.getByRole('heading',{name:'Sổ chứng từ',exact:true}).waitFor()
    assert.equal(await page.getByLabel('Tìm kiếm',{exact:true}).inputValue(),'Phiếu kiểm thử')
    await page.waitForFunction(()=>document.activeElement.hasAttribute('data-detail'))
    await visit('/portal/trial?from=2026-05-01&to=2026-05-31')
    const cashAccount = page.locator('.el-table__body-wrapper tr').filter({has:page.getByText('111',{exact:true})})
    await cashAccount.getByRole('link',{name:'1.000',exact:true}).click()
    await page.waitForURL(/ledger.*ref=111/)
    await page.locator('.el-table__body-wrapper a[href*="/entries?ref=DOC1"]').filter({hasText:'1.000'}).click()
    await page.waitForURL(/entries.*ref=DOC1/)
    await page.getByRole('link',{name:'Xem chứng từ gốc',exact:true}).click()
    await page.getByText('Phiếu kiểm thử portal',{exact:true}).first().waitFor()
    assert.ok(page.url().includes('/documents?ref=DOC1'))
    await page.goBack()
    await page.goBack()
    await page.waitForURL(/ledger.*to=2026-05-31/)
    await page.waitForFunction(()=>document.activeElement.hasAttribute('data-detail'))
    await visit('/portal/drafts')
    await page.getByRole('button',{name:'Lập chứng từ nháp'}).click()
    await page.getByLabel('Nội dung',{exact:true}).fill('Bản nháp kiểm thử')
    await page.getByLabel('TK Nợ',{exact:true}).fill('111')
    await page.getByLabel('TK Có',{exact:true}).fill('123')
    await page.getByLabel('Tiền tệ',{exact:true}).fill('USD')
    await page.getByLabel('Số tiền (USD)',{exact:true}).fill('123,45')
    await page.getByRole('button',{name:'Lưu nháp',exact:true}).click()
    await page.getByText('Đã lưu chứng từ nháp').waitFor()
    await page.reload()
    await page.getByRole('button',{name:'Bản nháp kiểm thử'}).click()
    assert.equal(await page.getByLabel('Số tiền (USD)',{exact:true}).inputValue(),'123,45')
    const expectedViews=['partners','assets','warehouses','items','stock','inventory','assetmoves','allocations','invoices','ledger','balance','trial','income','cashflow','vat','debts','reconciliation','rates','banks','inbox']
    for (const view of expectedViews) {
      const fetched=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/portal/'+view)
      await visit('/portal/'+view)
      assert.equal((await fetched).status(),200,view)
      await page.locator('.tb-pager').waitFor()
      if (view === 'partners') await checkPartnerDetail(page)
    }
    await visit('/portal/reconciliation')
    await page.getByRole('button',{name:'Lưu kết quả đối chiếu'}).click()
    await page.getByText('Đã lưu vào lịch sử đối chiếu').waitFor()
    await visit('/portal/reconciliations')
    await page.getByText(/tài khoản · 0 chênh lệch/).waitFor()
    await visit('/portal/reports')
    await page.getByRole('button',{name:'Lập bản làm việc'}).click()
    const revenue = page.locator('.tb-grid tr').filter({has:page.getByRole('cell',{name:'01',exact:true})}).locator('input')
    await revenue.waitFor()
    assert.equal(await revenue.inputValue(),'1000')
    const salesLine = page.locator('.tb-grid tr').filter({has:page.getByRole('cell',{name:'01',exact:true})})
    await salesLine.getByRole('button',{name:'Lấy từ sổ'}).click()
    const sourceDialog = page.getByRole('dialog',{name:'Lấy chỉ tiêu từ sổ tài khoản'})
    await sourceDialog.getByLabel('Số hiệu tài khoản').fill('511')
    await sourceDialog.getByLabel('Giá trị (VND)').selectOption('credit')
    await sourceDialog.getByRole('button',{name:'Áp dụng cho chỉ tiêu'}).click()
    await salesLine.getByRole('link',{name:'TK 511 · Có'}).click()
    await page.getByRole('heading',{name:'Bảng cân đối tài khoản',exact:true}).waitFor()
    await page.goBack()
    await salesLine.getByRole('link',{name:'TK 511 · Có'}).waitFor()
    assert.equal(await revenue.inputValue(),'1000')
    await page.getByRole('button',{name:'Lưu bản làm việc'}).click()
    await page.getByText('Đã lưu bản làm việc').waitFor()
    await visit('/portal/share')
    await page.getByRole('heading',{name:'Xuất báo cáo & chia sẻ', exact:true}).waitFor()
    const savedReports=page.locator('main select')
    await savedReports.locator('option:not([disabled])').first().waitFor({state:'attached'})
    await savedReports.selectOption({index:1})
    assert.ok(await savedReports.inputValue(),'Report snapshot has a persisted ID')
    await page.getByRole('button',{name:'Tạo liên kết nội bộ'}).click()
    await page.locator('.tb-listrow a').first().click()
    await page.getByRole('cell',{name:'1000',exact:true}).first().waitFor()
    await visit('/portal/schedules')
    await page.getByRole('button',{name:'Thêm lịch'}).click()
    await page.getByRole('dialog').getByLabel('Tên',{exact:true}).fill('Hạn E2E')
    await page.getByRole('button',{name:'Lưu',exact:true}).click()
    await page.getByText('Hạn E2E',{exact:true}).waitFor()
    await visit('/portal/receive')
    const xml='<HDon><DLHDon><TTChung><KHMSHDon>1</KHMSHDon><KHHDon>C26TEST</KHHDon><SHDon>77</SHDon><NLap>2026-05-02</NLap><DVTTe>VND</DVTTe></TTChung><NDHDon><NBan><MST>9900000002</MST><Ten>XML fixture</Ten></NBan><NMua><MST>'+mst+'</MST></NMua><TToan><TgTCThue>1000</TgTCThue><TgTThue>100</TgTThue><TgTTTBSo>1100</TgTTTBSo></TToan></NDHDon></DLHDon></HDon>'
    await page.locator('input[type=file]').setInputFiles({name:'fixture.xml',mimeType:'application/xml',buffer:Buffer.from(xml)})
    await page.getByRole('button',{name:'Nhận hóa đơn',exact:true}).click()
    await page.getByText('fixture.xml · Đã nhận',{exact:true}).waitFor()
    await page.getByRole('button',{name:'Nhận hóa đơn',exact:true}).click()
    await page.getByText('fixture.xml · Đã có trong hộp thư',{exact:true}).waitFor()
    await visit('/portal/inbox')
    await page.getByText('XML fixture',{exact:true}).first().waitFor()
    const downloading=page.waitForEvent('download')
    await page.getByRole('button',{name:'Xuất CSV'}).click()
    assert.match((await downloading).suggestedFilename(),/^inbox-/)
    await page.getByRole('button',{name:'Chi tiết',exact:true}).last().click()
    await page.getByRole('button',{name:'Mở chứng từ nháp từ hóa đơn'}).click()
    await page.locator('form .tb-source').filter({hasText:'C26TEST'}).waitFor()
    assert.equal(await page.getByLabel('Số tiền (VND)',{exact:true}).inputValue(),'1.100')
    await visit('/portal/connections')
    await page.getByLabel('Tên kết nối').fill('Đầu nhận kiểm thử')
    await page.getByRole('button',{name:'Tạo khóa tiếp nhận'}).click()
    const generated=page.getByLabel('Khóa tiếp nhận',{exact:true})
    await generated.waitFor()
    const connectionKey=await generated.inputValue()
    const pushed=await page.request.post(base+'/api/integrations/invoices',{
      headers:{Authorization:'Bearer '+connectionKey},
      data:{seller:'9900000002',buyer:mst,form:'1',series:'C26TEST',number:'78',date:'2026-05-03',currency:'USD',partner:'API fixture',gross:'2500'}
    })
    assert.equal(pushed.status(),200)
    assert.equal((await pushed.json()).created,true)
    await page.keyboard.press('Escape')
    await page.reload()
    await page.getByText('Đầu nhận kiểm thử',{exact:true}).waitFor()
    await page.getByRole('button',{name:'Thu hồi',exact:true}).click()
    await page.locator('.el-message-box__btns .el-button--primary').click()
    await page.getByText('Đã thu hồi',{exact:true}).waitFor()
    await visit('/portal/inbox')
    const invoiceRows = page.locator('.el-table__body-wrapper tbody tr')
    await invoiceRows.filter({ hasText: 'API fixture' }).getByText('2.500 (USD)', { exact: true }).waitFor()
    await invoiceRows.filter({ hasText: 'XML fixture' }).getByText('1.100 (VND)', { exact: true }).waitFor()
    await visit('/portal/units')
    await page.getByRole('button',{name:'Đang làm việc'}).waitFor()
    await page.getByLabel('Loại hình').selectOption('agency')
    await page.getByRole('button',{name:'Lưu cấu hình'}).click()
    await page.getByText('Đã lưu loại hình đơn vị').waitFor()
    await visit('/dashboard')
    await page.getByRole('link',{name:'Đơn vị phụ trách'}).waitFor()
    await visit('/portal/people')
    await page.getByText(username,{exact:true}).waitFor()
    await page.getByRole('button',{name:'Tạo người dùng'}).click()
    const modal=page.getByRole('dialog')
    await modal.getByLabel('Họ tên').fill('Kế toán E2E')
    await modal.getByLabel('Tên đăng nhập').fill('portal_member_e2e')
    await modal.getByLabel('Email').fill('portal-member@example.invalid')
    const memberPassword = require('node:crypto').randomBytes(18).toString('hex')
    await modal.getByLabel(/Mật khẩu/).fill(memberPassword)
    await modal.getByRole('button',{name:'Lưu',exact:true}).click()
    await page.getByText('portal_member_e2e',{exact:true}).waitFor()
    // Run alone, the fixture unit has no voucher workflow row, like a unit from the older system: the first assignment enrolls it.
    const memberRow=page.locator('.el-table__body-wrapper tr').filter({hasText:'portal_member_e2e'})
    await memberRow.getByText('Chưa phân công',{exact:true}).waitFor()
    const assign=page.getByTestId('people-assign')
    await assign.getByLabel('Người dùng').selectOption('portal_member_e2e')
    await assign.getByLabel('Phân công').selectOption({label:'Người lập'})
    await assign.getByRole('button',{name:'Lưu phân công'}).click()
    await memberRow.getByText('Người lập',{exact:true}).waitFor()
    await page.getByTestId('people-review-start').waitFor({state:'detached'})
    const may=page.getByTestId('people-periods').locator('li[data-month="2026-05"]')
    await may.getByText('Chưa mở',{exact:true}).waitFor()
    await may.getByRole('button',{name:'Mở kỳ'}).click()
    await may.getByText('Đang mở',{exact:true}).waitFor()
    await may.getByRole('button',{name:'Khóa kỳ'}).click()
    await page.locator('.el-message-box').getByRole('button',{name:'Khóa kỳ'}).click()
    await may.getByText('Đã khóa',{exact:true}).waitFor()
    await visit('/portal/units')
    await page.getByRole('button',{name:'Tạo đơn vị'}).click()
    await modal.getByLabel('Tên đơn vị').fill('Đơn vị mới E2E')
    await modal.getByLabel('Mã số thuế').fill('9900000009')
    await modal.getByLabel('Email').fill('unit@example.invalid')
    await modal.getByLabel('Năm tài chính').fill('2026')
    await modal.getByRole('button',{name:'Lưu',exact:true}).click()
    const unitRow=page.locator('.el-table__body-wrapper tr').filter({hasText:'9900000009'})
    await unitRow.getByRole('button',{name:'Áp dụng'}).click()
    await page.locator('.tb-dashboard-heading .tb-mst').filter({hasText:'MST 9900000009'}).waitFor()
    assert.match(await page.locator('.tb-dashboard-heading .tb-period').textContent(),/^Kỳ \d{2}\/\d{2}\/\d{4} đến \d{2}\/\d{2}\/\d{4}$/)
    assert.equal(await page.locator('.tb-stat strong').first().textContent(),'0')
    await visit('/portal/inbox')
    await page.getByText('0 kết quả',{exact:true}).waitFor()
    await visit('/portal/drafts?new=1')
    await page.getByLabel('Nội dung',{exact:true}).fill('Bản nháp chỉ ở đơn vị mới')
    await page.keyboard.press('Control+s')
    await page.locator('[role=status]').filter({hasText:'Đã lưu'}).waitFor()
    const headers={'X-TrustBook-Session':'1'}
    const monthBoard = '/api/portal/access/workload?month=2026-05'
    const assigned = { ...headers, 'X-Portal-Unit':'9900000009' }
    const memberName = 'portal_member_e2e'
    const login = await page.request.post(base+'/api/auth/login',{data:{username:memberName,password:memberPassword,mst,financialYear:2026}})
    assert.equal(login.status(),200)
    const member = {Authorization:'Bearer '+(await login.json()).accessToken}
    const board = async (actor) => {
      const result = await page.request.get(base+monthBoard,{headers:actor})
      assert.equal(result.status(),200)
      return result.json()
    }
    assert.deepEqual((await board(member)).map(r=>r.mst),[mst])
    assert.equal((await page.request.put(base+'/api/portal/access/people',{headers:assigned,data:{username:memberName,role:'accountant'}})).status(),200)
    assert.ok((await board(member)).some(r=>r.mst==='9900000009'))
    const delegated = {...member,'X-Portal-Unit':'9900000009'}
    assert.equal((await page.request.get(base+'/api/portal/documents',{headers:delegated})).status(),200)
    assert.equal((await page.request.delete(base+'/api/portal/access/people',{headers:assigned,params:{username:memberName}})).status(),200)
    assert.deepEqual((await board(member)).map(r=>r.mst),[mst])
    assert.equal((await page.request.get(base+'/api/portal/documents',{headers:delegated})).status(),403)
    assert.equal((await board(headers)).find(r=>r.mst===mst).unlisted,2)
    // Operators give a unit its first manager: only to the unit's own users or people already granted, with evidence in the log.
    // Spec P4: staff work needs a staff role (legal for unit admins) and the 12-hour pass from the mailed code.
    const staffPass=require('node:crypto').randomBytes(18).toString('hex')
    require('node:child_process').execFileSync(process.env.PSQL,['-Xqw','-v','ON_ERROR_STOP=1','-c',
      `insert into commerce.staff(user_id,name,roles,added_by) select u_id,'QA',array['legal'],'e2e' from public.k_users where username='account_e2e' on conflict (user_id) do update set roles=array['legal'];
       insert into commerce.staff_pass(digest,user_id,expires) select encode(sha256(convert_to('${staffPass}','UTF8')),'hex'),u_id,now()+interval '1 hour' from public.k_users where username='account_e2e'`])
    const ops=base+'/api/commerce/ops/unit-admins'
    const unpassed=await page.request.get(ops,{headers,params:{mst}})
    assert.equal(unpassed.status(),403)
    assert.equal((await unpassed.json()).message,'staff_code')
    const staff={...headers,'X-Staff-Pass':staffPass}
    assert.equal((await page.request.get(ops,{headers:staff,params:{mst:'9900000077'}})).status(),404)
    const before=await (await page.request.get(ops,{headers:staff,params:{mst}})).json()
    assert.equal(before.users.find(u=>u.username===memberName).role,null)
    assert.equal((await page.request.post(ops,{headers:staff,data:{mst,username:memberName,evidence:'ngắn'}})).status(),400)
    assert.equal((await page.request.post(ops,{headers:staff,data:{mst:'9900000002',username:memberName,evidence:'Yêu cầu của đơn vị qua email'}})).status(),400)
    assert.equal((await page.request.post(ops,{headers:staff,data:{mst,username:'account_e2e',evidence:'Tự cấp cho chính mình'}})).status(),400)
    assert.equal((await page.request.post(ops,{headers:staff,data:{mst,username:memberName,evidence:'Yêu cầu của đơn vị qua email'}})).status(),200)
    assert.equal((await (await page.request.get(ops,{headers:staff,params:{mst}})).json()).users.find(u=>u.username===memberName).role,'manager')
    const logged=await (await page.request.get(base+'/api/commerce/ops/log',{headers:staff})).json()
    assert.ok(logged.some(r=>r.action==='unit.manager' && r.ref===mst))
    // Revoking the role a home user was given leaves them an accountant of their own unit.
    assert.equal((await page.request.delete(base+'/api/portal/access/people',{headers,params:{username:memberName}})).status(),200)
    assert.equal((await (await page.request.get(ops,{headers:staff,params:{mst}})).json()).users.find(u=>u.username===memberName).role,null)
    const people=await (await page.request.get(base+'/api/portal/access/people',{headers})).json()
    assert.equal(people.find(u=>u.username===memberName).reviewer,false)
    // Match one invoice and leave a same-number invoice with a different form pending.
    const pushFixture = require('node:child_process').execFileSync
    pushFixture(process.env.PSQL,['-Xqw','-v','ON_ERROR_STOP=1','-c',`insert into public.tblchungtu_dtl_hoadon
      (id,mst,hdr_id,mst_nguoi_muaban,mau_hoadon,kyhieu_hoadon,so_hoadon,ngay_hoadon)
      values ('MATCH','9900000001','DOC1','9900000002','1','C26TEST','77','2026-05-02'),
             ('OTHER-FORM','9900000001','DOC1','9900000002','2','C26TEST','78','2026-05-03')`])
    const homeBoard = (await board(headers)).find(r=>r.mst===mst)
    assert.equal(homeBoard.unlisted,1)
    assert.ok(homeBoard.drafts>=1)
    assert.equal(homeBoard.differences,0)
    pushFixture(process.env.PSQL,['-Xqw','-v','ON_ERROR_STOP=1','-c',`insert into public.tblgiaodich_taikhoan(mst,hdr_id,ngay_ct,sohieutk,so_tien_no)
      values ('9900000001','DOC1','2026-05-02','111',1)`])
    assert.equal((await board(headers)).find(r=>r.mst===mst).differences,1)
    await visit('/portal/units')
    await page.getByLabel('Tháng làm việc').fill('2026-05')
    await page.getByRole('button',{name:'Hóa đơn chưa có trong bảng kê · '+mst}).click()
    await page.getByText('1 kết quả',{exact:true}).waitFor()
    await page.getByText('API fixture',{exact:true}).first().waitFor()
    assert.ok(page.url().includes('from=2026-05-01'))
    await visit('/portal/units')
    await page.getByLabel('Tháng làm việc').fill('2026-05')
    await page.getByRole('button',{name:'Nháp của tôi · '+mst}).click()
    await page.getByRole('button',{name:/Hóa đơn C26TEST/}).waitFor()
    await visit('/portal/units')
    await page.getByLabel('Tháng làm việc').fill('2026-05')
    await page.getByRole('button',{name:'Tài khoản lệch · '+mst}).click()
    await page.getByText('1 kết quả',{exact:true}).waitFor()
    await page.getByText('Chênh lệch',{exact:true}).first().waitFor()
    for(const [unit,expected] of [[mst,false],['9900000009',true]]){
      const r=await page.request.get(base+'/api/portal/work/vouchers',{headers:{...headers,'X-Portal-Unit':unit}})
      assert.equal(r.status(),200)
      assert.equal((await r.json()).some(v=>v.title==='Bản nháp chỉ ở đơn vị mới'),expected)
    }
    await visit('/portal/invoices?from=2026-05-01&to=2026-05-31')
    const invoiceTable = page.locator('main .el-table')
    await invoiceTable.locator('.el-table__body-wrapper').getByText('C26TEST', { exact: true }).first().waitFor()
    const themeToggle = page.getByRole('button', { name: 'Đổi giao diện sáng tối' })
    for (let i = 0; i < 2; i++) {
      for (const context of ['.navbar .tb-mst', '.tb-heading .tb-mst']) {
        const badge = page.locator(context)
        assert.equal(await badge.textContent(), 'MST ' + mst)
        assert.ok(await badge.evaluate(el => Number(getComputedStyle(el).fontWeight) >= 700))
      }
      const styles = await invoiceTable.evaluate(el => {
        const headers = [...el.querySelectorAll('.el-table__header-wrapper th')]
        const cells = el.querySelector('.el-table__body-wrapper tbody tr').cells
        return headers.slice(5, 9).map((th, index) =>
          [getComputedStyle(th).textAlign, getComputedStyle(cells[index + 5]).textAlign,
            getComputedStyle(cells[index + 5]).borderRightWidth])
      })
      assert.deepEqual(styles, [['left','left','1px'], ...Array(3).fill(['right','right','1px'])])
      await themeToggle.click()
    }
    await visit('/dashboard')
    await checkDraftActions(page)
    await page.setViewportSize({width:390,height:844})
    await visit('/dashboard')
    await page.locator('.tb-stat').first().waitFor()
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'Dashboard fits the mobile viewport')
    if(process.env.E2E_SCREEN_DIR) await page.screenshot({path:require('node:path').join(process.env.E2E_SCREEN_DIR,'mobile.png')})
    assert.deepEqual(errors,[])
    console.log('PASS portal browser: 20 table views, drafts, reconciliation, reports, sharing, schedules, XML, integration API, CSV, users, unit switch and mobile')
  } catch (error) {
    console.error('Fixture screen:',page.url(),(await page.locator('main').innerText().catch(()=>'' )).slice(0,700),errors)
    throw error
  } finally { await browser.close() }
}
main().catch(e=>{ console.error(e.message); process.exitCode=1 })
