// Draws the mail logo (BrandMark with wordmark, 2x) to klktaccouting-v2/src/main/resources/mail/logo.png.
// Uses only local fonts from @fontsource; no image is downloaded.
const fs = require('node:fs')
const path = require('node:path')
const { chromium } = require('playwright-core')
const FE = path.resolve(__dirname, '../..')
const out = path.resolve(FE, '../klktaccouting-v2/src/main/resources/mail/logo.png')
const font = w => 'data:font/woff2;base64,' + fs.readFileSync(path.join(FE, `node_modules/@fontsource/be-vietnam-pro/files/be-vietnam-pro-latin-${w}-normal.woff2`)).toString('base64')
const html = `<!doctype html><html><head><style>
@font-face{font-family:BV;font-weight:500;src:url(${font(500)}) format('woff2')}
@font-face{font-family:BV;font-weight:700;src:url(${font(700)}) format('woff2')}
html,body{margin:0;background:#fff}
#mark{display:inline-flex;align-items:center;gap:10px;color:#1B2E6E;padding:1px 2px;height:32px;box-sizing:border-box}
svg{flex:none;display:block}
.w{font-family:BV;font-weight:700;font-size:19px;letter-spacing:-0.02em;line-height:1;white-space:nowrap}
.c{font-weight:500}
</style></head><body><div id="mark">
<svg width="30" height="30" viewBox="0 0 40 40">
<path d="M3 0H30L40 10V37a3 3 0 0 1-3 3H3a3 3 0 0 1-3-3V3a3 3 0 0 1 3-3z" fill="#1B2E6E"/>
<path d="M30 0V7a3 3 0 0 0 3 3h7z" fill="#EF5A24"/>
<path d="M9 14h14M9 19.5h20M9 25h10" stroke="#FFFFFF" stroke-width="2.6"/>
<path d="M9 30.5h22M9 34h22" stroke="#EF5A24" stroke-width="1.8"/>
</svg><span class="w">TrustBook <span class="c">Cloud</span></span></div></body></html>`
;(async () => {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const page = await browser.newPage({ deviceScaleFactor: 2 })
    await page.setContent(html)
    await page.evaluate(() => document.fonts.ready)
    await page.locator('#mark').screenshot({ path: out })
    console.log('Wrote', out)
  } finally { await browser.close() }
})()
