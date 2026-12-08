import { hiddenText, refreshTitle, installOverflowTitles } from '@/utils/overflow-title'

// jsdom has no layout: give elements the sizes a browser would measure.
function sized(el, scrollWidth, clientWidth) {
  Object.defineProperty(el, 'scrollWidth', { configurable: true, value: scrollWidth })
  Object.defineProperty(el, 'clientWidth', { configurable: true, value: clientWidth })
  return el
}

describe('overflow titles', () => {
  beforeAll(() => { HTMLCanvasElement.prototype.getContext = () => null })
  afterEach(() => { document.body.innerHTML = '' })

  it('gives a cut-off field its full value and keeps the field hint', () => {
    const input = sized(document.createElement('input'), 400, 120)
    input.value = 'Bộ Chỉ Huy Quân Sự Tỉnh Hà Nam'
    input.title = 'F2 để tra cứu'
    document.body.appendChild(input)
    refreshTitle(input)
    expect(input.title).toBe('Bộ Chỉ Huy Quân Sự Tỉnh Hà Nam\nF2 để tra cứu')
    // Value shortened so it fits: the hint comes back alone.
    sized(input, 120, 120)
    input.value = 'Ngắn'
    refreshTitle(input)
    expect(input.title).toBe('F2 để tra cứu')
  })

  it('leaves fields that fit, and password fields, alone', () => {
    const fits = sized(document.createElement('input'), 100, 120)
    fits.value = 'VND'
    refreshTitle(fits)
    expect(fits.hasAttribute('title')).toBe(false)
    const secret = sized(document.createElement('input'), 400, 120)
    secret.type = 'password'
    secret.value = 'mat-khau-rat-dai-khong-duoc-hien'
    expect(hiddenText(secret)).toBe('')
    refreshTitle(secret)
    expect(secret.hasAttribute('title')).toBe(false)
  })

  it('reads the hidden text of a cut-off label', () => {
    const span = sized(document.createElement('span'), 300, 100)
    span.style.textOverflow = 'ellipsis'
    span.textContent = 'Ngân hàng TMCP Công Thương Việt Nam'
    expect(hiddenText(span)).toBe('Ngân hàng TMCP Công Thương Việt Nam')
  })

  it('updates on hover and focus once installed', () => {
    const stop = installOverflowTitles(document)
    const input = sized(document.createElement('input'), 400, 120)
    input.value = 'Công ty kiểm thử dịch vụ kế toán Quảng Ninh'
    document.body.appendChild(input)
    input.dispatchEvent(new Event('focusin', { bubbles: true }))
    expect(input.title).toBe('Công ty kiểm thử dịch vụ kế toán Quảng Ninh')
    stop()
  })
})
