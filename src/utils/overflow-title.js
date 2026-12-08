// Shows the full value of a field whose text does not fit (a long partner name in a narrow box, a cut-off
// label ending in "..."): when the pointer rests on it or focus enters it, its title becomes the full text.
// Fields that fit keep their own title. Password fields are never touched.
const SKIP = new Set(['password', 'hidden', 'checkbox', 'radio', 'file', 'range', 'color', 'button', 'submit', 'reset', 'image'])
let canvas

function textWidth(el, text) {
  canvas = canvas || document.createElement('canvas')
  const ctx = canvas.getContext && canvas.getContext('2d')
  if (!ctx) return 0
  const style = getComputedStyle(el)
  ctx.font = [style.fontStyle, style.fontWeight, style.fontSize, style.fontFamily].join(' ')
  return ctx.measureText(text).width
}

function innerWidth(el) {
  const style = getComputedStyle(el)
  return el.clientWidth - parseFloat(style.paddingLeft || 0) - parseFloat(style.paddingRight || 0)
}

// The full text of el when it is cut off, otherwise ''.
export function hiddenText(el) {
  if (!el || el.nodeType !== 1) return ''
  const tag = el.tagName
  if (tag === 'INPUT') {
    if (SKIP.has((el.type || 'text').toLowerCase())) return ''
    const value = el.value || ''
    return value && (el.scrollWidth > el.clientWidth || textWidth(el, value) > innerWidth(el)) ? value : ''
  }
  if (tag === 'TEXTAREA') {
    const value = el.value || ''
    return value && (el.scrollHeight > el.clientHeight || el.scrollWidth > el.clientWidth) ? value : ''
  }
  if (tag === 'SELECT') {
    const option = el.options[el.selectedIndex]
    const text = option ? option.text.trim() : ''
    // The arrow of a native select takes about 24px.
    return text && textWidth(el, text) > innerWidth(el) - 24 ? text : ''
  }
  const style = getComputedStyle(el)
  if (style.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth) return (el.textContent || '').trim()
  return ''
}

export function refreshTitle(el) {
  if (!el || el.nodeType !== 1 || el.closest('[data-no-overflow-title]')) return
  const full = hiddenText(el)
  const own = el.hasAttribute('data-own-title') ? el.getAttribute('data-own-title') : null
  if (full) {
    if (own === null) el.setAttribute('data-own-title', el.getAttribute('title') || '')
    const hint = el.getAttribute('data-own-title')
    el.setAttribute('title', hint && hint !== full ? full + '\n' + hint : full)
  } else if (own !== null) {
    // The text fits again: give the field back its own title.
    if (own) el.setAttribute('title', own)
    else el.removeAttribute('title')
    el.removeAttribute('data-own-title')
  }
}

export function installOverflowTitles(root = document) {
  const handler = (e) => refreshTitle(e.target)
  root.addEventListener('mouseover', handler, true)
  root.addEventListener('focusin', handler, true)
  return () => {
    root.removeEventListener('mouseover', handler, true)
    root.removeEventListener('focusin', handler, true)
  }
}
