<template>
  <main class="tb-page">
    <header class="tb-heading"><div><h1>{{ tax ? 'Báo cáo thuế' : 'Báo cáo tài chính' }}</h1><p><template v-if="scope"><strong class="tb-mst">MST {{ scope }}</strong> · </template>Bản làm việc</p></div></header>
    <opening-warning v-if="!tax" />
    <section class="tb-panel tb-form"><label>Biểu mẫu<select :value="selected" :disabled="busy" @change="onFilterChange('selected', $event)"><option v-for="form in options" :key="form.key" :value="form.key">{{ form.code }} · {{ form.title }} ({{ form.family.toUpperCase() }})</option></select></label>
      <label>Từ ngày<input :value="start" :disabled="busy" type="date" @change="onFilterChange('start', $event)"></label><label>Đến ngày<input :value="end" :disabled="busy" type="date" :min="start" @change="onFilterChange('end', $event)"></label>
      <label v-if="template.kind==='cash'">Phương pháp<select :value="cashMethod" :disabled="busy" @change="onFilterChange('cashMethod', $event)"><option value="direct">Trực tiếp</option><option value="indirect">Gián tiếp</option></select></label>
      <router-link v-if="template.kind==='trial'" class="tb-secondary" :to="sourceLink">Mở bảng cân đối tài khoản</router-link>
      <button v-if="template.kind!=='trial'" class="tb-primary" :disabled="busy" @click="prepare">Lập bản làm việc</button>
    </section>
    <p v-if="error" role="alert" class="tb-notice">{{ error }}</p>
    <el-dialog title="Báo cáo chưa lưu" :visible="!!pendingLeave" width="min(540px,94vw)" @close="resolveLeave('stay')">
      <p>Bạn muốn lưu các thay đổi trước khi chuyển?</p>
      <div class="tb-actions">
        <button @click="resolveLeave('stay')">Ở lại</button>
        <button @click="resolveLeave('discard')">Bỏ thay đổi</button>
        <button class="tb-primary" @click="resolveLeave('save')">Lưu rồi chuyển</button>
      </div>
    </el-dialog>
    <section v-if="mismatches.length" class="tb-panel" role="alert">
      <h3>Bản đã lưu có chênh lệch công thức</h3>
      <table class="tb-grid"><thead><tr><th>Mã</th><th>Chỉ tiêu</th><th class="numeric">Giá trị đã lưu</th><th class="numeric">Kết quả tính lại</th></tr></thead>
        <tbody><tr v-for="row in mismatches" :key="row.code"><td class="tb-nowrap">{{ row.code }}</td><td>{{ row.label }}</td><td class="numeric">{{ row.value }}</td><td class="numeric">{{ row.expected }}</td></tr></tbody>
      </table>
      <button class="tb-primary" :disabled="busy" @click="recalculate">Áp dụng kết quả tính lại</button>
    </section>
    <p v-for="warning in warnings" :key="warning" class="tb-notice" role="alert">{{ warning }}</p>
    <section v-if="sheet" class="tb-panel">
      <div class="tb-section"><div><h2>{{ sheet.title }}</h2><p>{{ dayRange(sheet.details.from, sheet.details.to) }} · {{ sheetTemplate.code }}</p></div>
        <div class="tb-actions"><router-link class="tb-secondary" :to="sourceLink">Đối chiếu nguồn</router-link><button class="tb-secondary" @click="printSheet">In / PDF</button><button class="tb-primary" :disabled="busy" @click="save">Lưu bản làm việc</button></div></div>
      <label v-if="tax">Tiến độ hồ sơ<select v-model="sheet.details.filingState" :disabled="busy"><option value="draft">Đang lập</option><option value="checked">Đã rà soát</option><option value="ready">Sẵn sàng bàn giao</option></select></label>
      <table class="tb-grid"><thead><tr><th>Mã</th><th>Chỉ tiêu</th><th :class="{ numeric: sheetTemplate.kind !== 'notes' }">Giá trị</th><th>Nguồn</th></tr></thead><tbody>
        <tr v-for="(line,i) in sheet.details.lines" :key="i"><td>{{ line.code }}</td><td>{{ reportLineLabel(sheet.details.form, line) }}</td><td :class="{ numeric: reportLineUnit(sheet.details.form, line) }">
          <textarea v-if="sheetTemplate.kind==='notes'" v-model="line.value" :readonly="busy" :aria-label="reportLineLabel(sheet.details.form, line)" @input="editLine(line)" />
          <input
            v-else
            :value="displayAmount(line)"
            :aria-label="reportLineLabel(sheet.details.form, line)"
            :placeholder="line.source === 'Tiêu đề' ? '' : 'Chưa có số liệu'"
            :readonly="busy || isFormula(line)"
            :disabled="line.source === 'Tiêu đề'"
            @focus="activeAmount = line"
            @blur="activeAmount = null"
            @input="line.value = $event.target.value; editLine(line)"
          >
          <span class="tb-print-value">{{ line.value }}</span>
        </td><td><template v-if="isFormula(line)">Công thức</template><router-link v-else-if="mappedAccount(line)" class="tb-link" :to="{path:'/portal/trial',query:{ref:mappedAccount(line),from:sheet.details.from,to:sheet.details.to}}">{{ line.source }}</router-link><router-link v-else-if="!['Chưa nhập','Nhập tay','Tiêu đề'].includes(line.source)" class="tb-link" :to="sourceLink">{{ line.source }}</router-link><template v-else>{{ line.source }}</template> <row-action v-if="sheetTemplate.kind!=='notes' && !isFormula(line) && line.source!=='Tiêu đề'" icon="el-icon-download" label="Lấy từ sổ" @click="selectSource(line)" /></td></tr>
      </tbody></table>
    </section>
    <el-dialog title="Lấy chỉ tiêu từ sổ tài khoản" :visible.sync="mapping" width="min(520px,94vw)">
      <form class="tb-editor" @submit.prevent="mapLine"><label>Số hiệu tài khoản<input v-model.trim="account" required maxlength="50"></label>
        <label>Giá trị (VND)<select v-model="metric"><option value="opening">Đầu kỳ · Nợ − Có</option><option value="debit">Phát sinh Nợ</option><option value="credit">Phát sinh Có</option><option value="closing">Cuối kỳ · Nợ − Có</option></select></label>
        <label><span><input v-model="reverse" type="checkbox"> Đảo dấu</span></label>
        <button class="tb-primary" :disabled="busy">Áp dụng cho chỉ tiêu</button></form>
    </el-dialog>
    <section class="tb-panel"><div class="tb-section"><h2>{{ tax ? 'Tra cứu hồ sơ kê khai của tôi' : 'Bản đã lưu của tôi' }}</h2><button class="tb-secondary" @click="reload">Tải lại</button></div>
      <div v-if="tax" class="tb-filters"><label>Biểu mẫu<select v-model="filterForm"><option value="">Tất cả</option><option v-for="f in options" :key="f.key" :value="f.key">{{ f.code }}</option></select></label>
        <label>Ngày trong kỳ<input v-model="filterDate" type="date"></label><label>Tiến độ<select v-model="filterState"><option value="">Tất cả</option><option value="draft">Đang lập</option><option value="checked">Đã rà soát</option><option value="ready">Sẵn sàng bàn giao</option></select></label></div>
      <p v-if="!filingResults.length" class="tb-notice">Chưa có bản làm việc đã lưu.</p>
      <div v-for="item in filingResults" :key="item.id" class="tb-listrow"><button class="tb-link" @click="open(item)">{{ item.title }}</button><span>{{ dayRange(item.details.from, item.details.to) }}</span></div>
    </section>
  </main>
</template>
<script>
import { dayRange } from '@/utils/day-range'
import source from './report-forms.json'
const householdForm = { key: 'tax-household', code: 'Hộ kinh doanh', title: 'Bảng làm việc kê khai thuế hộ', family: 'tax', kind: 'household',
  rows: [['THU', 'Thu ghi nhận trong sổ hộ'], ['CHI', 'Chi ghi nhận trong sổ hộ'], ['DT', 'Doanh thu tính thuế đã rà soát'], ['GTGT', 'Thuế GTGT theo hồ sơ'], ['TNCN', 'Thuế TNCN theo hồ sơ']] }
import request from '@/utils/request'
import OpeningWarning from './OpeningWarning'
import { dateToday, readWork, saveWork, saveFailure } from './work'
import { parseReportNumber, detectReportMismatches, recalculateReportLines, reportLineLabel, reportLineUnit, incomeStatement, financialPosition, directCashFlow } from './report-values'
import { voucherContext, registerWorkGuard, releaseWorkGuard } from './voucher-session'
import { applyPrintWatermark, isTrialWatermarkRequired } from '@/utils/trial-watermark'
import RowAction from '@/components/RowAction'
import { moneyText } from './voucher-fields'

let sourceReturn = null
function clearSourceReturn() { sourceReturn = null }
export default {
  name: 'ReportForms',
  components: { RowAction, OpeningWarning },
  props: { tax: Boolean },
  data() {
    return { selected: '', start: '', end: '', scope: '', records: [], sheet: null, busy: false, error: '', revision: 0,
      baseline: '', context: voucherContext(), pendingLeave: null, mismatches: [], activeAmount: null,
      filterForm: '', filterDate: '', filterState: '', mapping: false, mappedLine: null, account: '', metric: 'closing', reverse: false, cashMethod: 'direct' }
  },
  computed: {
    options() { return Object.values(source.forms).concat(householdForm).filter(form => (form.family === 'tax') === this.tax) },
    template() { return this.options.find(f => f.key === this.selected) || this.options[0] },
    sheetTemplate() { return this.sheet && this.options.find(f => f.key === this.sheet.details.form) || this.template },
    dirty() { return !!this.sheet && this.baseline !== this.sheetSignature(this.sheet) },
    formulas() {
      if (!this.sheet) return new Map()
      const { form, lines, method } = this.sheet.details
      return recalculateReportLines(form, lines.map(row => ({ ...row })), method)
    },
    warnings() {
      if (!this.sheet || this.sheet.details.form !== 'tax-vat') return []
      const value = code => parseReportNumber((this.sheet.details.lines.find(r => r.code === code) || {}).value)
      return [['40b', '40a'], ['42', '41']].filter(([a, b]) => value(a) && value(a).gt(value(b) || 0)).map(([a, b]) => '[' + a + '] vượt [' + b + ']')
    },
    filingResults() {
      return this.saved.filter(item =>
        (!this.filterForm || item.details.form === this.filterForm) &&
        (!this.filterDate || item.details.from <= this.filterDate && item.details.to >= this.filterDate) &&
        (!this.filterState || (item.details.filingState || 'draft') === this.filterState))
    },
    saved() { return this.records.filter(item => this.options.some(f => f.key === item.details.form)) },
    sourceView() { return ({ vat: 'vat', income: 'income', cash: 'cashflow', balance: 'trial', trial: 'trial' })[this.template.kind] || (this.tax ? 'invoices' : 'ledger') },
    sourceLink() { if (this.template.kind === 'household') return { path: '/portal/thu-chi/' + this.scope, query: { day: this.start }}; return { path: '/portal/' + this.sourceView, query: { from: this.start, to: this.end }} }
  },
  async created() {
    window.addEventListener('beforeunload', this.beforeUnload)
    if (sourceReturn && sourceReturn.context !== JSON.stringify(this.context)) sourceReturn = null
    registerWorkGuard(this.confirmLeave)
    const form = this.options.find(option => option.key === this.$route.query.form)
    this.selected = form ? form.key : (this.tax ? 'tax-vat' : 'dnn-b02')
    try {
      const data = await request.get('/portal/units', { localErrors: true })
      this.scope = data.mst
      this.start = data.from
      this.end = data.to
      await this.reload()
      if (sourceReturn && sourceReturn.route === this.$route.fullPath &&
          sourceReturn.context === JSON.stringify(voucherContext())) {
        this.open(sourceReturn.sheet, { baseline: sourceReturn.baseline })
        clearSourceReturn()
        return
      }
      const saved = this.saved.find(item => item.id === this.$route.query.id)
      if (saved) this.open(saved)
    } catch { this.error = 'Không tải được thông tin kỳ hoặc các bản đã lưu.' }
  },
  beforeDestroy() {
    window.removeEventListener('beforeunload', this.beforeUnload)
    releaseWorkGuard(this.confirmLeave)
  },
  async beforeRouteLeave(to, from, next) {
    sourceReturn = null
    if (!this.busy && this.sheet && [this.sourceLink.path, '/portal/trial'].includes(to.path) && this.sameContext()) {
      sourceReturn = { route: from.fullPath, context: JSON.stringify(this.context), sheet: this.sheet, baseline: this.baseline }
      return next()
    }
    next(await this.confirmLeave() ? undefined : false)
  },
  async beforeRouteUpdate(to, from, next) {
    if (!await this.confirmLeave()) return next(false)
    this.newSheet()
    const item = this.saved.find(r => r.id === to.query.id)
    if (item) await this.open(item)
    else if (this.options.some(f => f.key === to.query.form)) this.selected = to.query.form
    next()
  },
  methods: {
    dayRange,
    sheetSignature(sheet) { return JSON.stringify(sheet.details) },
    sameContext() {
      if (JSON.stringify(this.context) === JSON.stringify(voucherContext())) return true
      clearSourceReturn()
      return false
    },
    beforeUnload(event) {
      if (this.dirty) { event.preventDefault(); event.returnValue = '' }
    },
    async confirmLeave(nextQuery) {
      if (this.busy || this.pendingLeave) return false
      if (nextQuery) nextQuery.form = this.selected
      if (!this.dirty) return true
      return new Promise(resolve => { this.pendingLeave = resolve })
    },
    async resolveLeave(action) {
      const resolve = this.pendingLeave
      if (!resolve) return
      this.pendingLeave = null
      if (action === 'discard' && this.sheet) this.baseline = this.sheetSignature(this.sheet)
      resolve(action === 'discard' || (action === 'save' && await this.save()))
    },
    async onFilterChange(field, event) {
      const value = event.target.value
      event.target.value = this[field]
      if (value === this[field] || !await this.confirmLeave()) return
      this.newSheet()
      this[field] = value
    },
    isFormula(line) {
      return this.formulas.has(String(line.code)) ||
        (this.sheet.details.form === 'tax-vat' && ['27', '28'].includes(String(line.code)))
    },
    displayAmount(line) {
      if (this.tax || line === this.activeAmount || !reportLineUnit(this.sheet.details.form, line)) return line.value
      const amount = parseReportNumber(line.value)
      return amount ? moneyText(amount.toFixed()) : line.value
    },
    editLine(line) {
      line.source = 'Nhập tay'
      this.refreshFormulas()
    },
    refreshFormulas() {
      if (!this.mismatches.length) return this.recalculate()
      const { form, lines, method } = this.sheet.details
      this.mismatches = detectReportMismatches(form, lines, method)
    },
    recalculate() {
      const { form, lines, method } = this.sheet.details
      recalculateReportLines(form, lines, method)
      this.mismatches = []
    },
    reportLineLabel, reportLineUnit,
    mappedAccount(line) {
      const match = /^TK (.+?) · (Đầu kỳ|Nợ|Có|Cuối kỳ)( · đảo dấu)?$/.exec(line.source)
      return match && match[1]
    },
    selectSource(line) { this.mappedLine = line; this.account = ''; this.reverse = false; this.mapping = true },
    async mapLine() {
      this.busy = true
      try {
        const result = await request.get('/portal/trial', { params: { ref: this.account, from: this.sheet.details.from, to: this.sheet.details.to }, localErrors: true })
        const row = result.rows.find(r => r.account === this.account)
        if (!row || row[this.metric] == null) { this.$message.error('Chưa có giá trị đã chọn cho tài khoản trong kỳ.'); return }
        let value = String(row[this.metric])
        if (this.reverse && !/^0(?:\.0*)?$/.test(value)) value = value.startsWith('-') ? value.slice(1) : '-' + value
        this.mappedLine.value = value
        this.mappedLine.source = 'TK ' + row.account + ' · ' + ({ opening: 'Đầu kỳ', debit: 'Nợ', credit: 'Có', closing: 'Cuối kỳ' })[this.metric] + (this.reverse ? ' · đảo dấu' : '')
        this.refreshFormulas()
        this.mapping = false
      } catch { this.$message.error('Không lấy được số liệu sổ.') } finally { this.busy = false }
    },
    async reload() {
      try { this.records = await readWork('reports') } catch { this.error = 'Không tải được danh sách bản đã lưu.' }
    },
    newSheet() { this.mismatches = []; this.revision++; this.busy = false; this.sheet = null; this.error = '' },
    async prepare() {
      if (!this.start || !this.end || this.end < this.start) { this.error = 'Chọn lại khoảng ngày.'; return }
      if (!await this.confirmLeave() || !this.sameContext()) return
      const id = ++this.revision
      this.busy = true
      this.error = ''
      const form = this.template
      try {
        let amounts = {}
        let name = ''
        if (form.kind === 'household') {
          const from = new Date(this.start + 'T00:00:00Z'); const to = new Date(this.end + 'T00:00:00Z')
          if (to.getUTCFullYear() !== from.getUTCFullYear()) throw new Error('Chọn kỳ trong cùng năm.')
          const totals = { THU: window.BigInt(0), CHI: window.BigInt(0) }
          for (let month = from.getUTCMonth(); month <= to.getUTCMonth(); month++) {
            const period = this.start.slice(0, 4) + '-' + String(month + 1).padStart(2, '0')
            const rows = await request.get('/commerce/cash/' + this.scope, { params: { month: period }, localErrors: true })
            for (const row of rows) {
              if (row.day >= this.start && row.day <= this.end) { totals[row.direction === 'receipt' ? 'THU' : 'CHI'] += window.BigInt(row.amount) }
            }
          }
          amounts = { THU: String(totals.THU), CHI: String(totals.CHI) }
          name = 'Sổ thu chi của hộ'
        } else if (form.kind === 'income' && form.family !== 'hn') {
          const result = await request.get('/portal/income', { params: { from: this.start, to: this.end, size: 25 }, localErrors: true })
          amounts = incomeStatement(result.rows, form.family)
          name = 'Phát sinh theo TK'
        } else if (form.kind === 'balance' && form.family !== 'hn') {
          const rows = []
          let page = 1
          let result
          do {
            result = await request.get('/portal/trial', { params: { from: this.start, to: this.end, page, size: 500 }, localErrors: true })
            rows.push(...result.rows)
            page++
          } while (rows.length < result.total && result.rows.length)
          amounts = financialPosition(rows, form.key)
          name = 'Dư cuối kỳ theo sổ'
        } else if (form.kind === 'cash' && form.family !== 'hn' && this.cashMethod === 'direct') {
          const result = await request.get('/portal/cashflow', { params: { from: this.start, to: this.end, size: 500 }, localErrors: true })
          amounts = directCashFlow(result.rows)
          name = 'Phát sinh tiền theo TK đối ứng'
        } else if (form.kind === 'vat') {
          const result = await request.get('/portal/vat', { params: { from: this.start, to: this.end }, localErrors: true })
          for (const row of result.rows) {
            // [25] takes only the deductible tax, [24] all the tax on purchases (SPEC G7).
            if (row.kind === 'Mua vào') { amounts['23'] = row.net; amounts['24'] = row.tax; amounts['25'] = row.deductible_tax }
            if (row.kind === 'Bán ra') { amounts['34'] = row.net; amounts['35'] = row.tax }
          }
          name = 'Bảng kê hóa đơn'
        }
        if (id !== this.revision || !this.sameContext()) return
        this.sheet = { id: crypto.randomUUID(), title: form.code + ' · ' + form.title, date: dateToday(), version: 0,
          details: { filingState: 'draft', form: form.key, from: this.start, to: this.end, method: this.cashMethod,
            lines: (form.kind === 'cash' && this.cashMethod === 'indirect' ? source.indirect : form.rows).map(([code, label]) => ({
              code, label, value: amounts[code] == null ? '' : amounts[code], source: amounts[code] != null ? name : (['I', 'II', 'III', '_'].includes(code) && form.kind === 'cash' ? 'Tiêu đề' : 'Chưa nhập')
            })) }}
        this.recalculate()
        this.baseline = this.sheetSignature(this.sheet)
      } catch { this.error = 'Không lấy được số liệu nguồn. Kiểm tra kỳ và loại hình đơn vị.' } finally { if (id === this.revision) this.busy = false }
    },
    async open(item, options = {}) {
      if (this.sheet && !await this.confirmLeave()) return
      if (!this.sameContext()) return
      this.newSheet()
      this.selected = item.details.form
      this.start = item.details.from
      this.end = item.details.to
      this.cashMethod = item.details.method || 'direct'
      this.sheet = JSON.parse(JSON.stringify(item))
      if (this.tax && !this.sheet.details.filingState) this.$set(this.sheet.details, 'filingState', 'draft')
      const { form, lines, method } = this.sheet.details
      this.mismatches = detectReportMismatches(form, lines, method)
      this.baseline = options.baseline || this.sheetSignature(this.sheet)
    },
    async save() {
      if (this.busy || !this.sheet) return false
      if (!this.sameContext()) { this.error = 'Đơn vị hoặc năm làm việc đã thay đổi. Mở lại báo cáo.'; return false }
      this.busy = true
      try {
        const saved = await saveWork('reports', this.sheet)
        if (!this.sameContext()) { this.error = 'Ngữ cảnh làm việc đã thay đổi.'; return false }
        this.sheet = JSON.parse(JSON.stringify(saved))
        this.baseline = this.sheetSignature(saved)
        this.records = [saved, ...this.records.filter(r => r.id !== saved.id)]
        this.$message.success('Đã lưu bản làm việc')
        try { await this.reload() } catch { this.error = 'Không tải được danh sách bản đã lưu.' }
        return true
      } catch (e) { this.error = saveFailure(e); return false } finally { this.busy = false }
    },
    printSheet() {
      applyPrintWatermark(isTrialWatermarkRequired())
      window.print()
    }
  }
}
</script>
