// Multi-target voucher allocations, F-06 Largest Remainder rounding, and reconciliation preview (FEAT-BA-1712 · B4R3).
// Client-side checks aid the operator and never replace server-side portal_v2.voucher_check_v1.
import Big from 'big.js'
import { parseAmount, lineAmount, populated, moneyText, sections, ledgerDetails, headerFields } from './voucher-fields'

// Canonical 11 allocation roles shared with BE portal_v2.voucher_check (QA-06).
export const ALLOCATION_ROLES = Object.freeze([
  { value: 'goods', label: 'Tiền hàng' },
  { value: 'tax_deductible', label: 'Thuế khấu trừ' },
  { value: 'tax_non_deductible', label: 'Thuế không khấu trừ' },
  { value: 'tax_allocated', label: 'Thuế phân bổ' },
  { value: 'tax_output', label: 'Thuế đầu ra' },
  { value: 'fee', label: 'Phí phân bổ' },
  { value: 'payment', label: 'Thanh toán / công nợ' },
  { value: 'cogs', label: 'Giá vốn' },
  { value: 'asset_cost', label: 'Nguyên giá tài sản' },
  { value: 'asset_decrease', label: 'Giảm tài sản' },
  { value: 'asset_depreciation', label: 'Khấu hao tài sản' }
])

export const ALLOCATION_ROLE_KEYS = new Set(ALLOCATION_ROLES.map(r => r.value))

function newUuid() {
  if (typeof crypto !== 'undefined' && crypto && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return 'line-' + Math.random().toString(36).slice(2) + '-' + Date.now().toString(36)
}

function toBig(value) {
  if (value instanceof Big) return value
  const text = String(value == null ? '' : value).trim()
  if (!text) return null
  try {
    return new Big(text)
  } catch {
    return null
  }
}

function decimalPlaces(bigVal) {
  const str = bigVal.toFixed()
  const idx = str.indexOf('.')
  return idx < 0 ? 0 : str.length - idx - 1
}

/**
 * F-06 (CT08, R3-11/R3-12): Largest Remainder allocation.
 * 1. HALF_UP total to currency scale, extract sign and absolute smallest-unit integer N.
 * 2. Scale all non-negative bases to a common exact integer scale.
 * 3. Compute exact quotient and remainder of N * intBase / intTotalBase.
 * 4. Distribute remaining smallest units by:
 *    - remainder descending
 *    - basis descending
 *    - stable id binary descending (UTF-16 code unit order, never locale or row position)
 * 5. Restore sign. Total 0 yields 0 for every valid target. Non-zero total with 0 basis or invalid basis throws.
 */
export function allocateLargestRemainder(totalInput, targets, scale = 0) {
  const totalBig = toBig(totalInput)
  if (!totalBig) {
    const err = new Error('Tổng số tiền phân bổ không hợp lệ.')
    err.code = 'invalid_allocation_total'
    throw err
  }
  const safeScale = Number.isInteger(scale) && scale >= 0 ? scale : 0
  const roundedTotal = totalBig.round(safeScale, Big.roundHalfUp)
  const list = Array.isArray(targets) ? targets : []
  if (!list.length) {
    if (roundedTotal.eq(0)) return []
    const err = new Error('Không có dòng đích hợp lệ để phân bổ.')
    err.code = 'zero_allocation_basis'
    throw err
  }

  const parsed = list.map((item, index) => {
    const id = String(item && item.id != null ? item.id : '')
    const base = toBig(item && item.base)
    if (!base || base.lt(0)) {
      const err = new Error('Cơ sở phân bổ không hợp lệ hoặc âm.')
      err.code = 'invalid_allocation_basis'
      throw err
    }
    return { index, id, base }
  })

  if (roundedTotal.eq(0)) {
    return parsed.map(item => ({ id: item.id, amount: '0' }))
  }

  const totalBase = parsed.reduce((acc, item) => acc.plus(item.base), new Big(0))
  if (totalBase.lte(0)) {
    const err = new Error('Tổng cơ sở phân bổ bằng 0, không thể phân bổ số tiền khác 0.')
    err.code = 'zero_allocation_basis'
    throw err
  }

  const sign = roundedTotal.lt(0) ? -1 : 1
  const unitFactor = new Big(10).pow(safeScale)
  const totalUnits = roundedTotal.abs().times(unitFactor).round(0, Big.roundHalfUp)

  const maxDp = parsed.reduce((max, item) => Math.max(max, decimalPlaces(item.base)), 0)
  const baseFactor = new Big(10).pow(maxDp)
  const intTotalBase = totalBase.times(baseFactor).round(0, Big.roundHalfUp)

  const items = parsed.map(item => {
    const intBase = item.base.times(baseFactor).round(0, Big.roundHalfUp)
    const numerator = totalUnits.times(intBase)
    const remainder = numerator.mod(intTotalBase)
    const quotient = numerator.minus(remainder).div(intTotalBase)
    return { ...item, intBase, quotient, remainder }
  })

  const distributed = items.reduce((acc, item) => acc.plus(item.quotient), new Big(0))
  const leftover = Number(totalUnits.minus(distributed).toFixed(0))

  const ranked = items.slice().sort((a, b) => {
    const remCmp = b.remainder.cmp(a.remainder)
    if (remCmp !== 0) return remCmp
    const baseCmp = b.intBase.cmp(a.intBase)
    if (baseCmp !== 0) return baseCmp
    if (b.id > a.id) return 1
    if (b.id < a.id) return -1
    return 0
  })

  for (let i = 0; i < leftover && i < ranked.length; i++) {
    ranked[i].quotient = ranked[i].quotient.plus(1)
  }

  return items.map(item => {
    const signedUnits = sign < 0 && !item.quotient.eq(0) ? item.quotient.times(-1) : item.quotient
    return {
      id: item.id,
      amount: signedUnits.div(unitFactor).toFixed()
    }
  })
}

export function ensureLineId(row) {
  if (!row) return ''
  const id = row.lineId || row.key || newUuid()
  if (!row.lineId) row.lineId = id
  if (!row.key) row.key = id
  return id
}

export function normalizeAllocation(item) {
  if (!item || typeof item !== 'object') return null
  return {
    entryId: String(item.entryId || '').trim(),
    role: String(item.role || 'goods').trim(),
    side: String(item.side || '').trim(),
    account: String(item.account || '').trim(),
    subjectId: String(item.subjectId || '').trim(),
    currency: String(item.currency || 'VND').trim().toUpperCase(),
    amount: item.amount == null ? '' : String(item.amount).trim(),
    baseAmount: item.baseAmount == null ? '' : String(item.baseAmount).trim()
  }
}

/**
 * Reorder entries while keeping stable lineId intact; updates legacy dongHachToan/entry row numbers if mapped.
 */
export function moveEntryRow(data, fromIndex, toIndex) {
  const entries = data && data.entries
  if (!Array.isArray(entries) || fromIndex === toIndex) return false
  if (fromIndex < 0 || toIndex < 0 || fromIndex >= entries.length || toIndex >= entries.length) return false
  const [moved] = entries.splice(fromIndex, 1)
  entries.splice(toIndex, 0, moved)
  syncLegacyLineNumbers(data)
  return true
}

export function syncLegacyLineNumbers(data) {
  if (!data || !Array.isArray(data.entries)) return
  const indexById = new Map()
  let num = 0
  for (const row of data.entries) {
    if (!populated(row)) continue
    num++
    if (row.lineId) indexById.set(row.lineId, String(num))
  }
  for (const [tab, key] of [['stockIn', 'dongHachToan'], ['stockOut', 'dongHachToan'], ['assets', 'entry']]) {
    for (const row of data[tab] || []) {
      const allocs = Array.isArray(row.allocations) ? row.allocations : []
      if (allocs.length === 1 && indexById.has(allocs[0].entryId)) {
        row[key] = indexById.get(allocs[0].entryId)
      }
    }
  }
}

/**
 * Split one source line into two lines while preserving allocation totals per role via F-06 Largest Remainder.
 */
export function splitSourceLine(lines, index, firstWeight, secondWeight, scale = 0) {
  if (!Array.isArray(lines) || index < 0 || index >= lines.length) return null
  const source = lines[index]
  const idA = ensureLineId(source)
  const idB = newUuid()
  const copyA = JSON.parse(JSON.stringify(source))
  const copyB = JSON.parse(JSON.stringify(source))
  copyA.lineId = idA
  copyA.key = source.key || idA
  copyB.lineId = idB
  copyB.key = idB

  const allocs = Array.isArray(source.allocations) ? source.allocations : []
  if (allocs.length) {
    copyA.allocations = []
    copyB.allocations = []
    for (const alloc of allocs) {
      const parts = allocateLargestRemainder(alloc.amount || '0', [
        { id: idA, base: firstWeight },
        { id: idB, base: secondWeight }
      ], scale)
      const baseParts = alloc.baseAmount
        ? allocateLargestRemainder(alloc.baseAmount, [
          { id: idA, base: firstWeight },
          { id: idB, base: secondWeight }
        ], 0)
        : null
      copyA.allocations.push({
        ...alloc,
        amount: parts[0].amount,
        baseAmount: baseParts ? baseParts[0].amount : alloc.baseAmount
      })
      copyB.allocations.push({
        ...alloc,
        amount: parts[1].amount,
        baseAmount: baseParts ? baseParts[1].amount : alloc.baseAmount
      })
    }
  }
  lines.splice(index, 1, copyA, copyB)
  return [copyA, copyB]
}

/**
 * Merge multiple source lines into the first selected line, summing allocations per (entryId, role, side, account, subjectId, currency).
 */
export function mergeSourceLines(lines, indices, scale = 0) {
  if (!Array.isArray(lines) || !Array.isArray(indices) || indices.length < 2) return null
  const sorted = Array.from(new Set(indices)).filter(i => i >= 0 && i < lines.length).sort((a, b) => a - b)
  if (sorted.length < 2) return null
  const target = JSON.parse(JSON.stringify(lines[sorted[0]]))
  ensureLineId(target)
  const grouped = new Map()
  for (const i of sorted) {
    for (const raw of lines[i].allocations || []) {
      const alloc = normalizeAllocation(raw)
      if (!alloc || !alloc.entryId) continue
      const key = [alloc.entryId, alloc.role, alloc.side, alloc.account, alloc.subjectId, alloc.currency].join('|')
      const prev = grouped.get(key)
      const amt = toBig(alloc.amount) || new Big(0)
      const base = toBig(alloc.baseAmount) || new Big(0)
      if (!prev) {
        grouped.set(key, { ...alloc, _amount: amt, _base: base, _hasBase: Boolean(alloc.baseAmount) })
      } else {
        prev._amount = prev._amount.plus(amt)
        prev._base = prev._base.plus(base)
        prev._hasBase = prev._hasBase || Boolean(alloc.baseAmount)
      }
    }
  }
  target.allocations = Array.from(grouped.values()).map(item => ({
    entryId: item.entryId,
    role: item.role,
    side: item.side,
    account: item.account,
    subjectId: item.subjectId,
    currency: item.currency,
    amount: item._amount.round(scale, Big.roundHalfUp).toFixed(),
    baseAmount: item._hasBase ? item._base.round(0, Big.roundHalfUp).toFixed() : ''
  }))
  for (let idx = sorted.length - 1; idx >= 1; idx--) {
    lines.splice(sorted[idx], 1)
  }
  lines.splice(sorted[0], 1, target)
  return target
}

function sourceLineExpected(tab, row, role, scale) {
  const read = key => {
    const parsed = parseAmount(row[key], scale)
    return parsed === null ? null : new Big(parsed)
  }
  if (tab === 'stockIn') {
    if (role === 'tax_non_deductible' || role === 'tax_allocated') return toBig(row.thueKhongKhauTru)
    return read('thanhToan') || read('thanhTien')
  }
  if (tab === 'stockOut') {
    if (role === 'cogs') return read('thanhTien')
    return read('thanhTienBan') || read('thanhToan') || read('thanhTien')
  }
  if (tab === 'invoiceIn' || tab === 'invoiceOut') {
    if (['tax_deductible', 'tax_non_deductible', 'tax_allocated', 'tax_output'].includes(role)) return read('tienThue')
    if (role === 'payment') return read('tongTien')
    return read('tienHang')
  }
  if (tab === 'assets') {
    if (['asset_cost', 'asset_decrease', 'asset_depreciation'].includes(role)) return read('value')
    return read('value')
  }
  return null
}

/**
 * Reconciles allocations on all detail tabs against both source lines and target entries.
 * Never lets +1/-1 discrepancies cancel across lines (CT02).
 * Two tabs describing the same target entry reconcile independently, never double-counted.
 */
export function reconcileAllocations(data, scale = 0, rateValue = null) {
  const issues = []
  if (!data) return issues
  const currency = String(data.currency || 'VND').trim().toUpperCase() || 'VND'
  const entriesById = new Map()
  ;(data.entries || []).forEach((row, index) => {
    if (!populated(row)) return
    const id = row.lineId || row.key
    if (!id) return
    const parsed = lineAmount(row, scale)
    const amt = parsed === null ? null : new Big(parsed)
    const base = amt && rateValue && currency !== 'VND'
      ? amt.times(new Big(rateValue)).round(0, Big.roundHalfUp)
      : amt
    entriesById.set(id, { row, index, amount: amt, baseAmount: base })
  })

  const detailTabs = ['stockIn', 'stockOut', 'invoiceIn', 'invoiceOut', 'assets']
  for (const tab of detailTabs) {
    const rows = data[tab] || []
    // Per-tab target sums grouped by (entryId, role) so two tabs never double-count the same entry.
    const targetSums = new Map()

    rows.forEach((row, rowIndex) => {
      if (!populated(row)) return
      const allocs = Array.isArray(row.allocations) ? row.allocations : []
      if (!allocs.length) return
      const seenKeys = new Set()
      const byRole = new Map()

      for (const raw of allocs) {
        const alloc = normalizeAllocation(raw)
        if (!alloc) continue
        if (!ALLOCATION_ROLE_KEYS.has(alloc.role)) {
          issues.push({
            code: 'invalid_allocation_role',
            severity: 'error',
            tab,
            row: rowIndex + 1,
            rowIndex,
            field: 'allocations',
            entryId: alloc.entryId,
            currency: alloc.currency || currency,
            expected: '',
            actual: alloc.role,
            delta: '',
            message: 'Vai trò phân bổ không hợp lệ: ' + alloc.role
          })
          continue
        }
        if (!alloc.entryId || !entriesById.has(alloc.entryId)) {
          issues.push({
            code: 'orphan_allocation',
            severity: 'error',
            tab,
            row: rowIndex + 1,
            rowIndex,
            field: 'allocations',
            entryId: alloc.entryId,
            currency: alloc.currency || currency,
            expected: '',
            actual: alloc.amount,
            delta: '',
            message: 'Phân bổ trỏ tới dòng hạch toán không tồn tại hoặc đã bị xóa.'
          })
          continue
        }
        const dupKey = alloc.role + '|' + alloc.entryId
        if (seenKeys.has(dupKey)) {
          issues.push({
            code: 'duplicate_allocation',
            severity: 'error',
            tab,
            row: rowIndex + 1,
            rowIndex,
            field: 'allocations',
            entryId: alloc.entryId,
            currency: alloc.currency || currency,
            expected: '',
            actual: alloc.amount,
            delta: '',
            message: 'Trùng phân bổ cùng vai trò cho một dòng hạch toán.'
          })
          continue
        }
        seenKeys.add(dupKey)

        const amt = toBig(alloc.amount)
        if (!amt) {
          issues.push({
            code: 'invalid_allocation_amount',
            severity: 'error',
            tab,
            row: rowIndex + 1,
            rowIndex,
            field: 'allocations',
            entryId: alloc.entryId,
            currency: alloc.currency || currency,
            expected: '',
            actual: alloc.amount,
            delta: '',
            message: 'Số tiền phân bổ không hợp lệ.'
          })
          continue
        }
        const prevRole = byRole.get(alloc.role) || { amount: new Big(0), base: new Big(0), hasBase: false }
        prevRole.amount = prevRole.amount.plus(amt)
        if (alloc.baseAmount) {
          const baseVal = toBig(alloc.baseAmount)
          if (baseVal) {
            prevRole.base = prevRole.base.plus(baseVal)
            prevRole.hasBase = true
          }
        }
        byRole.set(alloc.role, prevRole)

        const targetKey = alloc.entryId + '|' + alloc.role
        const prevTarget = targetSums.get(targetKey) || { entryId: alloc.entryId, role: alloc.role, amount: new Big(0), base: new Big(0), hasBase: false, firstRowIndex: rowIndex }
        prevTarget.amount = prevTarget.amount.plus(amt)
        if (alloc.baseAmount) {
          const baseVal = toBig(alloc.baseAmount)
          if (baseVal) {
            prevTarget.base = prevTarget.base.plus(baseVal)
            prevTarget.hasBase = true
          }
        }
        targetSums.set(targetKey, prevTarget)
      }

      // Check source-line totals per role independently (no +1/-1 cancellation across lines).
      for (const [role, sum] of byRole.entries()) {
        const expected = sourceLineExpected(tab, row, role, scale)
        if (expected === null) continue
        const delta = sum.amount.minus(expected)
        if (!delta.eq(0)) {
          issues.push({
            code: 'source_allocation_mismatch',
            severity: 'error',
            tab,
            row: rowIndex + 1,
            rowIndex,
            field: 'allocations',
            entryId: '',
            role,
            currency,
            expected: expected.toFixed(),
            actual: sum.amount.toFixed(),
            delta: delta.toFixed(),
            message: 'Tổng phân bổ vai trò ' + role + ' (' + moneyText(sum.amount.toFixed()) + ') lệch so với dòng nguồn (' + moneyText(expected.toFixed()) + '), chênh lệch ' + moneyText(delta.toFixed()) + '.'
          })
        }
      }
    })

    // Check target-entry totals per (entryId, role) within this tab.
    for (const item of targetSums.values()) {
      const target = entriesById.get(item.entryId)
      if (!target || target.amount === null) continue
      const delta = item.amount.minus(target.amount)
      if (!delta.eq(0)) {
        issues.push({
          code: 'target_allocation_mismatch',
          severity: 'error',
          tab: 'entries',
          sourceTab: tab,
          row: target.index + 1,
          rowIndex: target.index,
          field: 'amount',
          entryId: item.entryId,
          role: item.role,
          currency,
          expected: target.amount.toFixed(),
          actual: item.amount.toFixed(),
          delta: delta.toFixed(),
          message: 'Dòng hạch toán ' + (target.index + 1) + ' lệch phân bổ từ ' + tab + ': thực tế ' + moneyText(item.amount.toFixed()) + ', kỳ vọng ' + moneyText(target.amount.toFixed()) + ', chênh lệch ' + moneyText(delta.toFixed()) + '.'
        })
      }
      if (item.hasBase && target.baseAmount !== null && currency !== 'VND') {
        const baseDelta = item.base.minus(target.baseAmount)
        if (!baseDelta.eq(0)) {
          issues.push({
            code: 'target_base_allocation_mismatch',
            severity: 'error',
            tab: 'entries',
            sourceTab: tab,
            row: target.index + 1,
            rowIndex: target.index,
            field: 'amount',
            entryId: item.entryId,
            role: item.role,
            currency: 'VND',
            expected: target.baseAmount.toFixed(),
            actual: item.base.toFixed(),
            delta: baseDelta.toFixed(),
            message: 'Dòng hạch toán ' + (target.index + 1) + ' lệch tiền quy đổi VND: thực tế ' + moneyText(item.base.toFixed()) + ', kỳ vọng ' + moneyText(target.baseAmount.toFixed()) + ', chênh lệch ' + moneyText(baseDelta.toFixed()) + '.'
          })
        }
      }
    }
  }
  return issues
}

const FIELD_LABELS = Object.values(sections).reduce((all, [, fields]) => all.concat(fields), [])
  .concat(ledgerDetails, headerFields, [['baseAmount', 'Số tiền quy đổi']])
const fieldLabel = key => (FIELD_LABELS.find(f => f[0] === key) || [])[1]
const roleLabel = key => (ALLOCATION_ROLES.find(r => r.value === key) || {}).label
const ROLE_WORDS = new RegExp('\\b(' + ALLOCATION_ROLES.map(r => r.value).join('|') + ')\\b', 'g')

/** A server sentence with the words of the screen instead of tab, field, role and line keys. */
export function plainMessage(message) {
  return String(message || '')
    .replace(/TAB (entries|stockIn|stockOut|invoiceIn|invoiceOut|assets)\b/g, (_, tab) => sections[tab][0])
    .replace(/ ↔ /g, ' và ')
    // "Hạch toán dòng 2 (line id, vế debit)": the line number already says which line.
    .replace(/(Hạch toán dòng \d+) \([^()]*?(?:, vế (debit|credit))?\)(?= ·)/g,
      (_, at, side) => side ? at + ' (vế ' + (side === 'debit' ? 'Nợ' : 'Có') + ')' : at)
    .replace(ROLE_WORDS, roleLabel)
    .replace(/\b[a-z]+[A-Z][A-Za-z]*\b/g, key => fieldLabel(key) || key)
}

/**
 * Formats a server-returned B4R3 issue object into a clear Vietnamese label with expected/actual/delta.
 */
export function formatServerIssue(issue, sectionLabels = {}) {
  if (!issue) return ''
  const tabName = issue.tab === 'header' ? 'Đầu phiếu' : (sectionLabels[issue.tab] || issue.tab || 'Chứng từ')
  const rowText = issue.row || issue.line ? ' · Dòng ' + (issue.row || issue.line) : ''
  const label = fieldLabel(issue.field) || roleLabel(issue.field)
  const fieldText = label ? ' · ' + label : ''
  const baseMsg = plainMessage(issue.message || 'Dữ liệu chưa khớp đối chiếu.')
  // A sentence that already names its place is not given a second one.
  const placed = [' dòng ', ' · ', ' và '].some(next => baseMsg.startsWith(tabName + next))
  const parts = [placed ? baseMsg : tabName + rowText + fieldText + ': ' + baseMsg]
  if (issue.expected != null && issue.actual != null) {
    const unit = issue.currency ? ' ' + issue.currency : ''
    const delta = issue.delta != null ? ', chênh lệch ' + moneyText(issue.delta) + unit : ''
    parts.push('(Kỳ vọng ' + moneyText(issue.expected) + unit + ', thực tế ' + moneyText(issue.actual) + unit + delta + ')')
  }
  return parts.join(' ')
}
