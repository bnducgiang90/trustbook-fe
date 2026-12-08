// Portal restyle (approved 2026-12-07): the logged-in app follows the same "Mực xanh, dấu son" identity
// as the public site. Guards the shell, theme and restyled screens against the UI spec 11.5 effects and colours.
const fs = require('fs')
const path = require('path')

const root = path.resolve(__dirname, '../..')
const read = file => fs.readFileSync(path.join(root, file), 'utf8')

const FORBIDDEN_HEX = ['#6366F1', '#7C3AED', '#8B5CF6', '#5B3FC4', '#2563EB', '#3B82F6', '#10B981', '#F8FAFC', '#F5F8FC', '#E2E8F0',
  // Old portal teal and the Element UI default blue, replaced by the brand ink.
  '#0F766E', '#409EFF', '#304156', '#1F2D3D',
  // Tinted notice fills (PO feedback 07/12: read as AI-made).
  '#FFF1E8', '#F7C9B0']

function hueAndSaturation(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
  const max = Math.max(r, g, b); const min = Math.min(r, g, b); const d = max - min
  if (d === 0) return { h: 0, s: 0 }
  const l = (max + min) / 2
  const s = d / (1 - Math.abs(2 * l - 1))
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  h = (h * 60 + 360) % 360
  return { h, s }
}

const styled = [
  'src/styles/portal.scss',
  'src/styles/variables.scss',
  'src/styles/element-variables.scss',
  'src/layout/components/Sidebar/Logo.vue',
  'src/layout/components/Navbar.vue',
  'src/views/login/index.vue',
  'src/views/error-page/404.vue',
  'src/views/error-page/401.vue',
  'src/views/error-page/error-page.scss',
  'src/views/nhapchungtu/index.vue',
  'src/components/TablePopup/index.vue',
  'src/views/portal/OpeningWarning.vue',
  'src/components/GlobalLoading.vue',
  'src/layout/components/SubscriptionBanner.vue',
  'src/views/purchases/purchase.scss',
  'src/views/danhmucchung/dm-taikhoan/index.vue',
  'src/views/commerce/ops/MailTemplates.vue',
  'src/views/portal/Drafts.vue',
  'src/components/CatalogPage.vue',
  'src/components/AccountSelect.vue',
  'src/views/portal/VoucherLookup.vue',
  'src/views/commerce/Service.vue',
  'src/views/commerce/OrderPrint.vue',
  'src/views/commerce/service/tab.css',
  'src/views/commerce/service/ServiceHeader.vue',
  'src/views/commerce/service/NoticeBell.vue',
  'src/views/commerce/service/PlanStatus.vue',
  'src/views/commerce/service/ServiceTabs.vue',
  'src/views/commerce/service/CheckoutForm.vue',
  'src/views/commerce/service/OrderSummary.vue',
  'src/views/commerce/service/PendingPayment.vue',
  'src/views/commerce/service/ClaimDialog.vue',
  'src/views/commerce/service/OrderTimeline.vue',
  'src/views/commerce/service/OrderHistory.vue',
  'src/views/commerce/service/OrderDetail.vue',
  'src/views/commerce/service/PaymentFaq.vue',
  'src/views/commerce/service/StartSteps.vue',
  'src/views/commerce/service/UnitsTab.vue',
  'src/views/commerce/service/MembersTab.vue',
  'src/views/commerce/service/SupportTab.vue',
  'src/views/commerce/service/format.js',
  'src/views/commerce/ops/PaymentsTab.vue',
  'src/views/commerce/ops/RecordPaymentDialog.vue',
  'src/views/commerce/ops/ReviewPaymentDialog.vue',
  'src/views/commerce/ops/BankAccounts.vue',
  'src/views/commerce/ops/OrderMailLog.vue'
]

// Screens whose copy was rewritten in this pass; the remaining portal copy keeps its separators for now.
const copy = [...styled.filter(f => /commerce\/(service|ops|Service|OrderPrint)/.test(f)), 'src/views/commerce/Account.vue', 'src/views/portal/VoucherLookup.vue', 'src/views/portal/voucher-assist.js', 'src/components/CatalogPage.vue', 'src/components/AccountSelect.vue', 'src/layout/components/Sidebar/Logo.vue', 'src/views/login/index.vue', 'src/views/login/LedgerTrace.vue', 'src/views/error-page/404.vue', 'src/views/error-page/401.vue']

test('màu chủ đạo của portal là Mực xanh', () => {
  expect(read('src/styles/element-variables.scss')).toMatch(/\$--color-primary:\s*#1B2E6E/i)
  expect(read('src/styles/variables.scss')).toMatch(/\$menuBg:\s*#13235A/i)
  expect(read('src/styles/portal.scss')).toMatch(/--tb-seal:\s*#EF5A24/i)
})

describe.each(styled)('%s', file => {
  const text = read(file)
  test('không dùng gradient hay bóng đổ mờ', () => {
    expect(text).not.toMatch(/(linear|radial|conic)-gradient\(/)
    for (const shadow of text.match(/box-shadow:\s*[^;"}]+/g) || []) {
      // Allowed: none, or rules drawn with zero blur (inset borders, focus rings).
      const layers = shadow.replace(/box-shadow:\s*/, '').replace(/!important/, '').split(/,(?![^(]*\))/)
      for (const layer of layers) {
        // Blur is the third length; colours (hex, rgba(), var()) are not lengths.
        const lengths = layer.trim().split(/\s+/).filter(token => /^-?\d*\.?\d+(px|rem|em)?$/.test(token))
        expect(layer.trim() === 'none' || /^var\(/.test(layer.trim()) || ['0', '0px', undefined].includes(lengths[2]) ? null : shadow).toBeNull()
      }
    }
  })
  test('không dùng màu vùng tím hoặc màu cũ', () => {
    for (const hex of text.match(/#[0-9A-Fa-f]{6}\b/g) || []) {
      expect(FORBIDDEN_HEX).not.toContain(hex.toUpperCase())
      const { h, s } = hueAndSaturation(hex)
      expect(h >= 240 && h <= 300 && s > 0.3 ? hex : null).toBeNull()
    }
  })
})

describe.each(copy)('%s', file => {
  test('không dùng gạch dài, mũi tên, chấm giữa, ngoặc cong, emoji', () => {
    expect(read(file).match(/[—–−→·“”]|(?![©®])\p{Extended_Pictographic}/gu)).toBeNull()
  })
})

// Outline buttons must keep readable text on hover: a filled hover rule of .svc-btn would otherwise paint
// the dark background under the dark label (PO feedback 07/12 on "Thanh toán qua cổng").
describe.each(styled.filter(f => /commerce\/(service|Service)/.test(f)))('%s', file => {
  test('nút viền có kiểu riêng khi rê chuột', () => {
    const text = read(file)
    if (/\.svc-btn:hover/.test(text) && /\.svc-btn--ghost \{/.test(text)) expect(text).toMatch(/\.svc-btn--ghost:hover/)
  })
})
