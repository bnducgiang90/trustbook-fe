<template>
  <span class="catalog-transfer">
    <button v-if="canImport" type="button" class="tb-secondary" @click="openImport"><i class="el-icon-upload2" aria-hidden="true" /> Nhập từ Excel</button>
    <button type="button" class="tb-secondary" :disabled="exporting" @click="exportFile"><i class="el-icon-download" aria-hidden="true" /> Xuất Excel</button>
    <button v-if="canImport && copyGroup" type="button" class="tb-secondary" @click="openCopy">Chép từ đơn vị khác</button>

    <el-dialog :visible.sync="importing" :title="'Nhập ' + (spec ? spec.title.toLowerCase() : 'danh mục') + ' từ Excel'" width="920px" append-to-body custom-class="tb-dialog" @closed="reset">
      <div v-if="spec" class="catalog-import">
        <ol class="catalog-import__steps">
          <li>Tải <button type="button" class="tb-link" @click="template">tệp mẫu</button>, điền từ dòng thứ hai. Giữ nguyên dòng tiêu đề.</li>
          <li>Chọn tệp .xlsx, tối đa {{ spec.maxRows }} dòng và 2 MB.</li>
          <li>Xem trước, sửa các dòng báo lỗi trong tệp rồi chọn lại tệp.</li>
        </ol>
        <div class="catalog-import__file">
          <span>Tệp Excel</span>
          <label class="tb-secondary catalog-import__pick">Chọn tệp<input ref="file" class="catalog-import__input" type="file" accept=".xlsx,.xls" @change="readFile"></label>
          <span class="catalog-import__name">{{ chosen || 'Chưa chọn tệp' }}</span>
        </div>
        <p v-if="fileError" class="tb-notice" role="alert">{{ fileError }}</p>
        <template v-if="rows.length">
          <fieldset v-if="!fixedMode" class="catalog-import__mode"><legend>Cách ghi khi trùng mã</legend>
            <label><input v-model="mode" type="radio" value="add" @change="preview"> Chỉ thêm dòng mới</label>
            <label><input v-model="mode" type="radio" value="update" @change="preview"> Thêm mới và cập nhật dòng trùng mã</label>
            <small>Khi cập nhật, ô để trống giữ nguyên giá trị đang có.</small>
          </fieldset>
          <p class="catalog-import__summary" role="status" data-testid="import-summary">{{ summary }}</p>
          <el-table :data="shown" max-height="320" size="mini" :row-class-name="rowClass" border>
            <el-table-column label="Dòng" width="64"><template slot-scope="{row}">{{ row._line }}</template></el-table-column>
            <el-table-column v-for="c in spec.columns" :key="c.field" :label="c.label" min-width="130">
              <template slot-scope="{row}">{{ row[c.field] }}</template>
            </el-table-column>
            <el-table-column label="Lỗi" min-width="240" fixed="right"><template slot-scope="{row}"><span class="catalog-import__error">{{ problems[row._line] }}</span></template></el-table-column>
          </el-table>
          <p v-if="rows.length > shown.length" class="tb-help">Đang hiện {{ shown.length }} trên {{ rows.length }} dòng. Dòng lỗi luôn được hiện trước.</p>
        </template>
      </div>
      <span slot="footer">
        <button type="button" class="tb-secondary" @click="importing = false">Đóng</button>
        <button type="button" class="tb-primary" :disabled="!ready || busy" @click="commit">Nhập {{ rows.length || '' }} dòng</button>
      </span>
    </el-dialog>

    <el-dialog :visible.sync="copying" title="Chép từ đơn vị khác" width="480px" append-to-body custom-class="tb-dialog">
      <form class="tb-editor" @submit.prevent="copy">
        <p class="tb-help">Chỉ thêm các dòng đơn vị này chưa có. Số dư đầu kỳ không được chép.</p>
        <label>Đơn vị nguồn<select v-model="source" required><option disabled value="">Chọn đơn vị bạn là quản trị</option>
          <option v-for="u in sources" :key="u.mst" :value="u.mst">{{ u.name }} ({{ u.mst }})</option></select></label>
        <p v-if="!sources.length" class="tb-help">Bạn chưa là quản trị của đơn vị nào khác.</p>
        <button class="tb-primary" :disabled="busy || !source">Chép {{ groups[copyGroup] }}</button>
      </form>
    </el-dialog>
  </span>
</template>
<script>
import XLSX from 'xlsx'
import request from '@/utils/request'
import { selectedUnit } from '@/utils/work-unit'
import { isTrialWatermarkRequired, watermarkWorkbookSheets, WATERMARK_LABEL } from '@/utils/trial-watermark'
import { parseTrialError } from '@/views/commerce/trial/trial-policy'

const base = process.env.VUE_APP_KLKT_APP_BASE_API || ''
const GROUPS = { accounts: 'hệ thống tài khoản', partners: 'khách hàng và nhà cung cấp', materials: 'kho, nhóm hàng và vật tư' }

/** A cell as the server expects it: dates as yyyy-mm-dd in local time, numbers as numbers, text trimmed. */
export function cell(value) {
  if (value instanceof Date) {
    const pad = n => String(n).padStart(2, '0')
    return value.getFullYear() + '-' + pad(value.getMonth() + 1) + '-' + pad(value.getDate())
  }
  if (typeof value === 'string') return value.trim()
  return value
}

/** Maps the header row to fields by label or field name; returns rows of objects with their sheet line. */
export function rowsFromSheet(matrix, columns) {
  const [header = [], ...body] = matrix
  const norm = text => String(text || '').trim().toLowerCase().replace(/\s+/g, ' ')
  const index = {}
  header.forEach((title, i) => {
    const column = columns.find(c => norm(c.label) === norm(title) || c.field === String(title || '').trim())
    if (column && index[column.field] === undefined) index[column.field] = i
  })
  const missing = columns.filter(c => c.required && index[c.field] === undefined).map(c => c.label)
  const rows = []
  body.forEach((line, i) => {
    if (!line || line.every(v => v === '' || v === null || v === undefined)) return
    const row = { _line: i + 2 }
    for (const c of columns) row[c.field] = index[c.field] === undefined ? '' : cell(line[index[c.field]])
    rows.push(row)
  })
  return { rows, missing }
}

// Spec R6.7 to R6.9: Excel import with a checked preview, export in the same layout, copy from another unit.
export default {
  name: 'CatalogTransfer',
  props: {
    catalog: { type: String, required: true },
    canImport: { type: Boolean, default: true },
    copyGroup: { type: String, default: '' },
    // Spec P10: the same import frame for opening balances, under another API and always updating the rows it names.
    api: { type: String, default: '/dm/' },
    fixedMode: { type: String, default: '' }
  },
  data() {
    return { spec: null, importing: false, copying: false, exporting: false, busy: false, rows: [], issues: [], counts: null,
      mode: this.fixedMode || 'add', fileError: '', chosen: '', sources: [], source: '', groups: GROUPS }
  },
  computed: {
    problems() {
      const out = {}
      for (const issue of this.issues) out[issue.row] = (out[issue.row] ? out[issue.row] + ' ' : '') + issue.message
      return out
    },
    shown() {
      const bad = this.rows.filter(r => this.problems[r._line])
      return [...bad, ...this.rows.filter(r => !this.problems[r._line])].slice(0, 200)
    },
    ready() { return this.rows.length > 0 && this.counts && !this.issues.length },
    summary() {
      if (!this.counts) return 'Đang kiểm tra tệp...'
      if (this.issues.length) return this.rows.length + ' dòng, ' + Object.keys(this.problems).length + ' dòng lỗi. Sửa tệp rồi chọn lại, chưa dòng nào được ghi.'
      if (this.fixedMode) return this.rows.length + ' dòng hợp lệ, ' + this.counts.updated + ' dòng sẽ được ghi.'
      const same = this.mode === 'update' ? this.counts.updated + ' dòng trùng mã sẽ được cập nhật' : this.counts.skipped + ' dòng trùng mã sẽ bỏ qua'
      return this.rows.length + ' dòng hợp lệ: ' + this.counts.added + ' dòng thêm mới, ' + same + '.'
    }
  },
  methods: {
    url(path) { return base + this.api + path },
    problem(e, fallback) { return (e && e.response && e.response.data && e.response.data.message) || fallback },
    async loadSpec() {
      if (!this.spec) this.spec = await request.get(this.url(this.catalog + '/columns'), { localErrors: true })
      return this.spec
    },
    async openImport() {
      try { await this.loadSpec(); this.importing = true } catch (e) { this.$message.error('Chưa tải được cấu trúc tệp nhập.') }
    },
    reset() { this.rows = []; this.issues = []; this.counts = null; this.fileError = ''; this.chosen = ''; this.mode = this.fixedMode || 'add'; if (this.$refs.file) this.$refs.file.value = '' },
    fileName(kind, isTrial = false) {
      const day = new Date().toISOString().slice(0, 10).replace(/-/g, '')
      return this.catalog + '-' + (selectedUnit() || 'don-vi') + '-' + kind + '-' + day + (isTrial ? '-ban-dung-thu' : '') + '.xlsx'
    },
    write(rows, kind, isTrial = false) {
      const header = this.spec.columns.map(c => c.label)
      const body = rows.map(r => this.spec.columns.map(c => r[c.field] === null || r[c.field] === undefined ? '' : r[c.field]))
      const sheet = XLSX.utils.aoa_to_sheet([header, ...body])
      sheet['!cols'] = this.spec.columns.map(c => ({ wch: Math.max(12, c.label.length + 2) }))
      const book = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(book, sheet, 'Danh mục')
      if (isTrial) {
        const noticeSheet = XLSX.utils.aoa_to_sheet([[WATERMARK_LABEL], ['Tệp xuất từ không gian dùng thử (P08).']])
        XLSX.utils.book_append_sheet(book, noticeSheet, 'Ban dung thu')
        watermarkWorkbookSheets(book, true)
      }
      XLSX.writeFile(book, this.fileName(kind, isTrial))
      return book
    },
    template() { this.write([this.spec.example], 'mau', false) },
    async exportFile() {
      this.exporting = true
      try {
        await this.loadSpec()
        const data = await request.get(this.url(this.catalog + '/export'), { localErrors: true, timeout: 60000 })
        const isTrial = isTrialWatermarkRequired(data)
        if (isTrial && this.$message && this.$message.info) {
          this.$message.info('Bản dùng thử: tệp Excel được gắn dấu Bản dùng thử trên từng sheet.')
        }
        this.write(data.rows, 'xuat', isTrial)
      } catch (e) {
        const parsed = parseTrialError(e, '')
        this.$message.error(parsed.code ? parsed.message : 'Chưa xuất được danh mục.')
      } finally { this.exporting = false }
    },
    readFile(event) {
      const file = event.target.files && event.target.files[0]
      this.rows = []; this.issues = []; this.counts = null; this.fileError = ''
      this.chosen = file ? file.name : ''
      if (!file) return
      if (file.size > 2 * 1024 * 1024) { this.fileError = 'Tệp lớn hơn 2 MB. Chia tệp thành nhiều phần rồi nhập lần lượt.'; return }
      const reader = new FileReader()
      reader.onload = () => {
        try {
          const book = XLSX.read(new Uint8Array(reader.result), { type: 'array', cellDates: true })
          const sheet = book.Sheets[book.SheetNames[0]]
          const matrix = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true, defval: '' })
          const { rows, missing } = rowsFromSheet(matrix, this.spec.columns)
          if (missing.length) { this.fileError = 'Tệp thiếu cột: ' + missing.join(', ') + '. Dùng tệp mẫu để có đúng tiêu đề.'; return }
          if (!rows.length) { this.fileError = 'Tệp chưa có dòng dữ liệu nào.'; return }
          if (rows.length > this.spec.maxRows) { this.fileError = 'Tệp có ' + rows.length + ' dòng, mỗi lần nhập tối đa ' + this.spec.maxRows + ' dòng.'; return }
          this.rows = rows
          this.preview()
        } catch (e) { this.fileError = 'Không đọc được tệp. Lưu lại dưới dạng .xlsx rồi thử lại.' }
      }
      reader.readAsArrayBuffer(file)
    },
    payload(dryRun) {
      return { mode: this.mode, dryRun, rows: this.rows.map(r => { const rest = { ...r }; delete rest._line; return rest }) }
    },
    async send(dryRun) {
      try {
        return await request.post(this.url(this.catalog + '/import'), this.payload(dryRun), { localErrors: true, timeout: 120000 })
      } catch (e) {
        if (e.response && e.response.status === 422) return e.response.data
        throw e
      }
    },
    async preview() {
      this.counts = null; this.issues = []
      this.busy = true
      try {
        const result = await this.send(true)
        this.issues = result.issues || []
        this.counts = result
      } catch (e) { this.fileError = this.problem(e, 'Chưa kiểm tra được tệp. Thử lại.') } finally { this.busy = false }
    },
    async commit() {
      this.busy = true
      try {
        const result = await this.send(false)
        if (result.issues && result.issues.length) { this.issues = result.issues; this.counts = result; return }
        this.$message.success('Đã nhập: ' + result.added + ' dòng thêm mới, ' + result.updated + ' dòng cập nhật, ' + result.skipped + ' dòng bỏ qua.')
        this.importing = false
        this.$emit('done')
      } catch (e) { this.$message.error(this.problem(e, 'Chưa nhập được. Không dòng nào được ghi.')) } finally { this.busy = false }
    },
    async openCopy() {
      this.copying = true
      this.source = ''
      try { this.sources = await request.get(this.url('copy-sources'), { localErrors: true }) } catch (e) { this.sources = [] }
    },
    async copy() {
      this.busy = true
      try {
        const counts = await request.post(this.url('copy'), { from: this.source, group: this.copyGroup }, { localErrors: true, timeout: 60000 })
        const added = Object.values(counts).reduce((sum, n) => sum + Number(n || 0), 0)
        this.$message.success(added ? 'Đã chép ' + added + ' dòng mới.' : 'Đơn vị này đã có đủ các dòng của đơn vị nguồn.')
        this.copying = false
        this.$emit('done')
      } catch (e) { this.$message.error(this.problem(e, 'Chưa chép được danh mục.')) } finally { this.busy = false }
    },
    rowClass({ row }) { return this.problems[row._line] ? 'catalog-import__bad' : '' }
  }
}
</script>
<style scoped>
.catalog-transfer { display: inline-flex; flex-wrap: wrap; gap: 8px; }
.catalog-import__steps { margin: 0 0 12px; padding-left: 20px; line-height: 1.7; }
.catalog-import__file { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; margin-bottom: 12px; }
.catalog-import__file > span:first-child { flex-basis: 100%; font-weight: 600; }
.catalog-import__pick { position: relative; cursor: pointer; }
.catalog-import__pick:focus-within { outline: 2px solid #1B2E6E; outline-offset: 2px; }
.catalog-import__input { position: absolute; width: 1px; height: 1px; opacity: 0; overflow: hidden; }
.catalog-import__name { color: #4B5563; overflow-wrap: anywhere; }
.catalog-import__mode { border: 0; padding: 0; margin: 12px 0; display: flex; flex-wrap: wrap; gap: 8px 20px; align-items: center; }
.catalog-import__mode legend { font-weight: 600; margin-bottom: 6px; width: 100%; }
.catalog-import__mode label { display: flex; align-items: center; gap: 6px; }
.catalog-import__mode small { width: 100%; color: var(--tb-muted); }
.catalog-import__summary { margin: 8px 0; font-weight: 600; }
.catalog-import__error { color: var(--tb-seal-text); }
::v-deep .catalog-import__bad td:first-child { box-shadow: inset 3px 0 0 var(--tb-seal); font-weight: 700; }
</style>
