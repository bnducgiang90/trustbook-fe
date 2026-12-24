// UI spec section 11.5: keep the public TrustBook pages free of the "AI look".
// Scans copy, templates and styles of the public site for banned characters, words, colours and effects.
const fs = require('fs')
const path = require('path')

const root = path.resolve(__dirname, '../..')
const files = [
  ...fs.readdirSync(path.join(root, 'src/views/commerce/site')).map(name => 'src/views/commerce/site/' + name),
  ...fs.readdirSync(path.join(root, 'src/views/commerce/billing')).map(name => 'src/views/commerce/billing/' + name),
  'src/views/commerce/Landing.vue',
  'src/views/commerce/Home.vue',
  'src/views/commerce/Solutions.vue',
  'src/views/commerce/Contact.vue',
  'src/views/commerce/Contract.vue',
  'src/views/commerce/Legal.vue'
].filter(file => /\.(vue|js|scss)$/.test(file))

const read = file => fs.readFileSync(path.join(root, file), 'utf8')
const banned = fs.readFileSync(path.join(__dirname, 'site-copy-banned.txt'), 'utf8')
  .split(/\r?\n/).map(line => line.trim().toLowerCase()).filter(line => line && !line.startsWith('#'))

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

const FORBIDDEN_HEX = ['#6366F1', '#7C3AED', '#8B5CF6', '#5B3FC4', '#2563EB', '#3B82F6', '#10B981', '#F8FAFC', '#F5F8FC', '#E2E8F0',
  // Tinted notice and chip fills (PO feedback 07/12: read as AI-made). Notices use a ruled box and a run-in heading.
  '#FFF1E8', '#F7C9B0', '#F1F2F4']

// The portal app also uses the tb- prefix in global CSS (src/styles/portal.scss etc.).
// The root theme marker is shared. Component selectors must remain scoped to their own layouts.
test('class của trang công khai không trùng class toàn cục của portal', () => {
  const classes = text => new Set((text.match(/\.tb-[A-Za-z0-9_-]+/g) || []))
  const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) return entry.name === 'commerce' ? [] : walk(full)
    return /\.(scss|vue|css)$/.test(entry.name) ? [full] : []
  })
  const portal = new Set([...walk(path.join(root, 'src/styles')), ...walk(path.join(root, 'src/views'))]
    .flatMap(file => [...classes(fs.readFileSync(file, 'utf8'))]))
  const site = new Set(files.flatMap(file => [...classes(read(file))]))
  expect([...site].filter(name => name !== '.tb-dark' && portal.has(name))).toEqual([])
})

describe.each(files)('%s', file => {
  const text = read(file)
  test('không dùng ký tự gạch dài, mũi tên, chấm giữa, ngoặc cong, emoji', () => {
    // © and ® are Extended_Pictographic in Unicode but are ordinary legal marks, so they are allowed.
    const found = text.match(/[—–−→·“”]|(?![©®])\p{Extended_Pictographic}/gu)
    expect(found).toBeNull()
  })
  test('không dùng gradient hay bóng đổ mờ', () => {
    expect(text).not.toMatch(/(linear|radial|conic)-gradient\(/)
    const shadows = text.match(/box-shadow:\s*[^;"]+/g) || []
    for (const shadow of shadows) {
      // Allowed: none, or offsets with zero blur. Blur is the third length.
      const lengths = shadow.replace('box-shadow:', '').trim().split(/\s+/)
      expect(shadow === 'box-shadow: none' || lengths[2] === '0' || lengths[2] === '0px').toBe(true)
    }
  })
  test('không dùng màu vùng tím hoặc màu trong danh sách cấm', () => {
    for (const hex of text.match(/#[0-9A-Fa-f]{6}\b/g) || []) {
      expect(FORBIDDEN_HEX).not.toContain(hex.toUpperCase())
      const { h, s } = hueAndSaturation(hex)
      expect(h >= 240 && h <= 300 && s > 0.3 ? hex : null).toBeNull()
    }
  })
  test('không dùng từ sáo rỗng', () => {
    const lower = text.toLowerCase()
    expect(banned.filter(word => lower.includes(word))).toEqual([])
  })
})
