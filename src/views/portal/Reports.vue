<template>
  <main class="tb-page">
    <header class="tb-heading"><div><h1>{{ tax ? 'Báo cáo thuế' : 'Báo cáo tài chính' }}</h1><p><template v-if="scope"><strong class="tb-mst">MST {{ scope }}</strong> · </template>Bản làm việc</p></div></header>
    <section class="tb-panel tb-form"><label>Biểu mẫu<select v-model="selected" @change="newSheet"><option v-for="form in options" :key="form.key" :value="form.key">{{ form.code }} · {{ form.title }} ({{ form.family.toUpperCase() }})</option></select></label>
      <label>Từ ngày<input v-model="start" type="date" @change="newSheet"></label><label>Đến ngày<input v-model="end" type="date" :min="start" @change="newSheet"></label>
      <label v-if="template.kind==='cash'">Phương pháp<select v-model="cashMethod" @change="newSheet"><option value="direct">Trực tiếp</option><option value="indirect">Gián tiếp</option></select></label>
      <router-link v-if="template.kind==='trial'" class="tb-secondary" :to="sourceLink">Mở bảng cân đối tài khoản</router-link>
      <button v-if="template.kind!=='trial'" class="tb-primary" :disabled="busy" @click="prepare">Lập bản làm việc</button>
    </section>
    <p v-if="error" role="alert" class="tb-notice">{{ error }}</p>
    <section v-if="sheet" class="tb-panel">
      <div class="tb-section"><div><h2>{{ sheet.title }}</h2><p>{{ sheet.details.from }} - {{ sheet.details.to }} · {{ template.code }}</p></div>
        <div class="tb-actions"><router-link class="tb-secondary" :to="sourceLink">Đối chiếu nguồn</router-link><button class="tb-secondary" @click="printSheet">In / PDF</button><button class="tb-primary" :disabled="busy" @click="save">Lưu bản làm việc</button></div></div>
      <table class="tb-grid"><thead><tr><th>Mã</th><th>Chỉ tiêu</th><th :class="{ numeric: template.kind !== 'notes' }">Giá trị</th><th>Nguồn</th></tr></thead><tbody>
        <tr v-for="(line,i) in sheet.details.lines" :key="i"><td>{{ line.code }}</td><td>{{ reportLineLabel(sheet.details.form, line) }}</td><td :class="{ numeric: reportLineUnit(sheet.details.form, line) }">
          <textarea v-if="template.kind==='notes'" v-model="line.value" :aria-label="reportLineLabel(sheet.details.form, line)" @input="line.source='Nhập tay'" />
          <input v-else v-model="line.value" :aria-label="reportLineLabel(sheet.details.form, line)" :placeholder="line.source === 'Tiêu đề' ? '' : 'Chưa có số liệu'" :disabled="line.source === 'Tiêu đề'" @input="line.source='Nhập tay'">
          <span class="tb-print-value">{{line.value}}</span>
        </td><td><router-link v-if="mappedAccount(line)" class="tb-link" :to="{path:'/portal/trial',query:{ref:mappedAccount(line),from:sheet.details.from,to:sheet.details.to}}">{{ line.source }}</router-link><template v-else>{{ line.source }}</template> <button v-if="template.kind!=='notes' && line.source!=='Tiêu đề'" type="button" class="tb-link" @click="selectSource(line)">Lấy từ sổ</button></td></tr>
      </tbody></table>
    </section>
    <el-dialog title="Lấy chỉ tiêu từ sổ tài khoản" :visible.sync="mapping" width="min(520px,94vw)">
      <form class="tb-editor" @submit.prevent="mapLine"><label>Số hiệu tài khoản<input v-model.trim="account" required maxlength="50"></label>
        <label>Giá trị (VND)<select v-model="metric"><option value="opening">Đầu kỳ · Nợ − Có</option><option value="debit">Phát sinh Nợ</option><option value="credit">Phát sinh Có</option><option value="closing">Cuối kỳ · Nợ − Có</option></select></label>
        <label><span><input v-model="reverse" type="checkbox"> Đảo dấu</span></label>
        <button class="tb-primary" :disabled="busy">Áp dụng cho chỉ tiêu</button></form>
    </el-dialog>
    <section class="tb-panel"><div class="tb-section"><h2>Bản đã lưu của tôi</h2><button @click="reload">Tải lại</button></div>
      <p v-if="!saved.length" class="tb-notice">Chưa có bản làm việc đã lưu.</p>
      <div v-for="item in saved" :key="item.id" class="tb-listrow"><button class="tb-link" @click="open(item)">{{ item.title }}</button><span>{{ item.details.from }} - {{ item.details.to }}</span></div>
    </section>
  </main>
</template>
<script>
import source from './report-forms.json'
import request from '@/utils/request'
import { dateToday, readWork, saveWork, saveFailure } from './work'
import { reportLineLabel, reportLineUnit, incomeStatement, financialPosition, directCashFlow } from './report-values'
import { voucherContext, registerWorkGuard, releaseWorkGuard } from './voucher-session'

let sourceReturn = null
export default {
  name: 'ReportForms',
  props: { tax: Boolean },
  data() { return { selected: '', start: '', end: '', scope: '', records: [], sheet: null, busy: false, error: '', revision: 0,
    mapping:false, mappedLine:null, account:'', metric:'closing', reverse:false, cashMethod:'direct' } },
  computed: {
    options() { return Object.values(source.forms).filter(form => (form.family === 'tax') === this.tax) },
    template() { return source.forms[this.selected] || this.options[0] },
    saved() { return this.records.filter(item => this.options.some(f => f.key === item.details.form)) },
    sourceView() { return ({ vat: 'vat', income: 'income', cash: 'cashflow', balance: 'trial', trial: 'trial' })[this.template.kind] || (this.tax ? 'invoices' : 'ledger') },
    sourceLink() { return { path: '/portal/' + this.sourceView, query: { from: this.start, to: this.end } } }
  },
  async created() {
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
        this.open(sourceReturn.sheet)
        sourceReturn = null
        return
      }
      const saved=this.saved.find(item=>item.id===this.$route.query.id)
      if(saved) this.open(saved)
    } catch { this.error = 'Không tải được thông tin kỳ hoặc các bản đã lưu.' }
  },
  beforeDestroy() { releaseWorkGuard(this.confirmLeave) },
  beforeRouteLeave(to, from, next) {
    sourceReturn = this.sheet && [this.sourceLink.path,'/portal/trial'].includes(to.path)
      ? {route:from.fullPath, context:JSON.stringify(voucherContext()), sheet:this.sheet} : null
    next()
  },
  methods: {
    async confirmLeave(nextQuery) {
      if (this.busy) return false
      if (nextQuery) nextQuery.form = this.selected
      if (!this.sheet) return true
      const saved = this.records.find(item => item.id === this.sheet.id)
      if (saved && JSON.stringify(saved.details) === JSON.stringify(this.sheet.details)) return true
      try {
        await this.$confirm('Bản báo cáo có thay đổi chưa lưu. Bạn muốn rời màn hình này?', 'Báo cáo chưa lưu',
          { confirmButtonText:'Bỏ thay đổi', cancelButtonText:'Ở lại', type:'warning' })
        return true
      } catch { return false }
    },
    reportLineLabel, reportLineUnit,
    mappedAccount(line) {
      const match = /^TK (.+?) · (Đầu kỳ|Nợ|Có|Cuối kỳ)( · đảo dấu)?$/.exec(line.source)
      return match && match[1]
    },
    selectSource(line) { this.mappedLine=line; this.account=''; this.reverse=false; this.mapping=true },
    async mapLine() {
      this.busy=true
      try {
        const result=await request.get('/portal/trial',{params:{ref:this.account,from:this.sheet.details.from,to:this.sheet.details.to},localErrors:true})
        const row=result.rows.find(r=>r.account===this.account)
        if (!row || row[this.metric]==null) { this.$message.error('Chưa có giá trị đã chọn cho tài khoản trong kỳ.'); return }
        let value=String(row[this.metric])
        if(this.reverse && !/^0(?:\.0*)?$/.test(value)) value=value.startsWith('-')?value.slice(1):'-'+value
        this.mappedLine.value=value
        this.mappedLine.source='TK '+row.account+' · '+({opening:'Đầu kỳ',debit:'Nợ',credit:'Có',closing:'Cuối kỳ'})[this.metric]+(this.reverse?' · đảo dấu':'')
        this.mapping=false
      } catch {this.$message.error('Không lấy được số liệu sổ.')} finally {this.busy=false}
    },
    async reload() {
      try { this.records = await readWork('reports') } catch { this.error = 'Không tải được danh sách bản đã lưu.' }
    },
    newSheet() { this.revision++; this.busy = false; this.sheet = null; this.error = '' },
    async prepare() {
      if (!this.start || !this.end || this.end < this.start) { this.error = 'Chọn lại khoảng ngày.'; return }
      const id = ++this.revision
      this.busy = true
      this.error = ''
      const form = this.template
      try {
        let amounts = {}
        let name = ''
        if (form.kind === 'income' && form.family !== 'hn') {
          const result = await request.get('/portal/income', { params: { from: this.start, to: this.end, size: 25 }, localErrors: true })
          amounts = incomeStatement(result.rows,form.family)
          name = 'Phát sinh theo TK'
        } else if (form.kind === 'balance' && form.family !== 'hn') {
          const rows=[]
          let page=1
          let result
          do {
            result=await request.get('/portal/trial',{params:{from:this.start,to:this.end,page,size:500},localErrors:true})
            rows.push(...result.rows)
            page++
          } while(rows.length<result.total && result.rows.length)
          amounts=financialPosition(rows,form.key)
          name='Dư cuối kỳ theo sổ'
        } else if (form.kind === 'cash' && form.family !== 'hn' && this.cashMethod === 'direct') {
          const result=await request.get('/portal/cashflow',{params:{from:this.start,to:this.end,size:500},localErrors:true})
          amounts=directCashFlow(result.rows)
          name='Phát sinh tiền theo TK đối ứng'
        } else if (form.kind === 'vat') {
          const result = await request.get('/portal/vat', { params: { from: this.start, to: this.end }, localErrors: true })
          for (const row of result.rows) {
            if (row.kind === 'Mua vào') { amounts['23'] = row.net; amounts['24'] = row.tax }
            if (row.kind === 'Bán ra') { amounts['34'] = row.net; amounts['35'] = row.tax }
          }
          name = 'Bảng kê hóa đơn'
        }
        if (id !== this.revision) return
        this.sheet = { id: crypto.randomUUID(), title: form.code + ' · ' + form.title, date: dateToday(), version: 0,
          details: { form: form.key, from: this.start, to: this.end, method:this.cashMethod,
            lines: (form.kind==='cash' && this.cashMethod==='indirect' ? source.indirect : form.rows).map(([code,label]) => ({
            code, label, value: amounts[code] == null ? '' : amounts[code], source: amounts[code] != null ? name : (['I','II','III','_'].includes(code) && form.kind === 'cash' ? 'Tiêu đề' : 'Chưa nhập')
          })) } }
      } catch { this.error = 'Không lấy được số liệu nguồn.' } finally { if (id === this.revision) this.busy = false }
    },
    open(item) {
      this.newSheet()
      this.selected = item.details.form
      this.start = item.details.from
      this.end = item.details.to
      this.cashMethod = item.details.method || 'direct'
      this.sheet = JSON.parse(JSON.stringify(item))
    },
    async save() {
      this.busy = true
      try {
        this.sheet = await saveWork('reports', this.sheet)
        this.$message.success('Đã lưu bản làm việc')
        await this.reload()
      } catch (e) { this.error = saveFailure(e) } finally { this.busy = false }
    },
    printSheet() { window.print() }
  }
}
</script>
