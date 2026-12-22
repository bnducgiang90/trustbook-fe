// P08 Trial Watermark & Export packaging (FEAT-BA-1712 · DT13, R3-19).
// - Print/PDF: watermark on every printed page during [T, E) and [E, A).
// - Excel: watermark notice on every worksheet.
// - CSV: keeps CSV content compatible inside a ZIP archive with watermarked name and BAN-DUNG-THU.txt manifest.
import JSZip from 'jszip'
import XLSX from 'xlsx'

export const WATERMARK_LABEL = 'Bản dùng thử - TrustBook Cloud'
const TRIAL_STATE_KEY = 'tb-trial-watermark-state'

export function setCurrentTrialFlag(isTrial) {
  try {
    sessionStorage.setItem(TRIAL_STATE_KEY, isTrial ? '1' : '0')
  } catch { /* ignore */ }
}

export function isCurrentTrial() {
  try {
    return sessionStorage.getItem(TRIAL_STATE_KEY) === '1'
  } catch {
    return false
  }
}

export function isTrialWatermarkRequired(status) {
  if (status && typeof status.trial === 'boolean') return status.trial
  return isCurrentTrial()
}

export function applyPrintWatermark(enabled) {
  if (typeof document === 'undefined' || !document.body) return
  if (enabled) {
    document.body.classList.add('tb-trial-watermark')
    document.body.setAttribute('data-trial-watermark', WATERMARK_LABEL)
  } else {
    document.body.classList.remove('tb-trial-watermark')
    document.body.removeAttribute('data-trial-watermark')
  }
}

/**
 * Packages local CSV export per P08:
 * - Paid: direct CSV file.
 * - Trial ([T, E) or [E, A)): ZIP archive with compatible CSV file + BAN-DUNG-THU.txt manifest.
 */
export async function buildExportPackage({ baseName, csvContent, isTrial = false, meta = {}}) {
  const safeBase = String(baseName || 'du-lieu').replace(/\.csv$/i, '')
  const utf8Csv = '\ufeff' + String(csvContent || '')
  if (!isTrial) {
    return {
      watermarked: false,
      format: 'csv',
      downloadName: safeBase + '.csv',
      notice: 'Định dạng tải xuống: CSV.',
      blob: new Blob([utf8Csv], { type: 'text/csv;charset=utf-8' })
    }
  }
  const zip = new JSZip()
  const csvName = safeBase + '.csv'
  const manifestLines = [
    WATERMARK_LABEL,
    'Trạng thái: Tệp xuất từ không gian dùng thử (P08).',
    meta.mst ? 'MST: ' + meta.mst : '',
    meta.period ? 'Kỳ dữ liệu: ' + meta.period : '',
    'Thời điểm xuất: ' + new Date().toISOString(),
    'Tệp dữ liệu tương thích: ' + csvName
  ].filter(Boolean)
  zip.file(csvName, utf8Csv)
  zip.file('BAN-DUNG-THU.txt', manifestLines.join('\r\n') + '\r\n')
  const blob = await zip.generateAsync({ type: 'blob' })
  return {
    watermarked: true,
    format: 'zip',
    downloadName: safeBase + '-ban-dung-thu.zip',
    notice: 'Bản dùng thử: dữ liệu CSV tương thích được đóng gói trong tệp ZIP kèm tệp thông tin Bản dùng thử.',
    manifest: manifestLines.join('\n'),
    blob
  }
}

/**
 * Inserts a real banner cell ("Bản dùng thử - TrustBook Cloud") at row 1 (A1) of a SheetJS worksheet,
 * shifting existing cells/merges/rows down by 1 so the mark is serialized into the worksheet XML
 * and readable by Excel, SheetJS, and openpyxl (QA-UAT-79-02 / P08).
 * Idempotent: skips if cell A1 already carries a trial watermark.
 */
function prependWatermarkRow(sheet, label = WATERMARK_LABEL) {
  const existingA1 = sheet && sheet.A1 && sheet.A1.v != null ? String(sheet.A1.v) : ''
  if (existingA1.includes('Bản dùng thử')) return sheet

  const cellKeyPattern = /^[A-Z]+\d+$/
  const shiftedCells = {}
  let maxCol = 0
  let maxRow = 0
  let hasCells = false

  if (sheet['!ref']) {
    const refRange = XLSX.utils.decode_range(sheet['!ref'])
    maxCol = Math.max(maxCol, refRange.e.c)
    maxRow = Math.max(maxRow, refRange.e.r)
  }

  for (const key of Object.keys(sheet)) {
    if (!cellKeyPattern.test(key)) continue
    const addr = XLSX.utils.decode_cell(key)
    const nextAddr = { r: addr.r + 1, c: addr.c }
    shiftedCells[XLSX.utils.encode_cell(nextAddr)] = sheet[key]
    if (addr.c > maxCol) maxCol = addr.c
    if (addr.r > maxRow) maxRow = addr.r
    hasCells = true
    delete sheet[key]
  }

  Object.assign(sheet, shiftedCells)
  sheet.A1 = { t: 's', v: label }
  sheet['!ref'] = XLSX.utils.encode_range({
    s: { r: 0, c: 0 },
    e: { r: hasCells || sheet['!ref'] ? maxRow + 1 : 0, c: maxCol }
  })

  if (Array.isArray(sheet['!rows'])) {
    sheet['!rows'] = [{}, ...sheet['!rows']]
  }
  const existingMerges = Array.isArray(sheet['!merges'])
    ? sheet['!merges'].map(m => ({
      s: { r: m.s.r + 1, c: m.s.c },
      e: { r: m.e.r + 1, c: m.e.c }
    }))
    : []
  if (maxCol > 0) {
    sheet['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: maxCol }}, ...existingMerges]
  } else if (existingMerges.length) {
    sheet['!merges'] = existingMerges
  }
  return sheet
}

/**
 * Marks every sheet in an xlsx workbook with the trial watermark notice (P08).
 * Writes a real banner cell on row 1 of every sheet (visible in Excel and worksheet XML)
 * in addition to metadata properties; leaves paid workbooks untouched.
 */
export function watermarkWorkbookSheets(workbook, isTrial = false) {
  if (!isTrial || !workbook || !Array.isArray(workbook.SheetNames)) return workbook
  for (const name of workbook.SheetNames) {
    const sheet = workbook.Sheets && workbook.Sheets[name]
    if (!sheet) continue
    prependWatermarkRow(sheet, WATERMARK_LABEL)
    sheet['!watermark'] = WATERMARK_LABEL
    if (!sheet['!headerFooter']) {
      sheet['!headerFooter'] = { oddHeader: '&C' + WATERMARK_LABEL, oddFooter: '&C' + WATERMARK_LABEL }
    }
  }
  return workbook
}
