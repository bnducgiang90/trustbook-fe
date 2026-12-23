<template>
  <main class="tb-page">
    <header class="tb-heading">
      <div><h1>{{ spec.title }}</h1><p v-if="context"><strong class="tb-mst">MST {{ context }}</strong></p></div>
      <div class="tb-actions">
        <router-link v-if="view==='entries' && reference" class="tb-secondary" :to="sourceDocument(reference)">Xem chứng từ gốc</router-link>
        <router-link v-if="view==='documents'" class="tb-secondary" to="/portal/voucher-reviews">Duyệt chứng từ</router-link>
        <router-link v-if="view==='documents'" class="tb-secondary" to="/portal/drafts">Chứng từ nháp</router-link>
        <button v-if="view === 'reconciliation'" class="tb-secondary" :disabled="loading || !!error || exporting" @click="archive">Lưu kết quả đối chiếu</button>
        <el-dropdown v-if="actions.length" trigger="click" @command="navigate">
          <el-button type="primary">{{ view === 'documents' ? 'Nhập chứng từ' : 'Quản lý' }} <i class="el-icon-arrow-down" /></el-button>
          <el-dropdown-menu slot="dropdown"><el-dropdown-item v-for="action in actions" :key="action[1]" :command="action[1]">{{ action[0] }}</el-dropdown-item></el-dropdown-menu>
        </el-dropdown>
        <el-button :loading="exporting" :disabled="loading || !!error || !total" icon="el-icon-download" @click="download">Xuất CSV</el-button>
      </div>
    </header>
    <opening-warning v-if="['trial','balance'].includes(view)" />
    <section class="tb-panel">
      <form class="tb-filters" @submit.prevent="apply">
        <label v-if="view === 'entries'" class="tb-document-filter" for="entry-document">Chứng từ
          <document-filter :value="reference" :from="applied.from" :to="applied.to" @change="setReference" />
        </label>
        <label class="tb-keyword-filter">Tìm kiếm<input v-model="term" type="search" maxlength="250" :placeholder="view === 'entries' ? 'Nhập ký hiệu, tài khoản hoặc đối tượng' : 'Nhập mã, tên hoặc nội dung'"></label>
        <template v-if="spec.period && (view !== 'entries' || !reference)">
          <label>Từ ngày<input ref="from" v-model="start" type="date" required></label>
          <label>Đến ngày<input v-model="end" type="date" :min="start" required></label>
        </template>
        <el-button type="primary" native-type="submit" :disabled="loading"><i class="el-icon-search" aria-hidden="true" /> Tìm kiếm</el-button>
        <button v-if="reference" type="button" class="tb-secondary" @click="setReference('')">{{ ['entries','documents'].includes(view) ? 'Bỏ lọc chứng từ' : 'Bỏ lọc tài khoản ' + reference }}</button>
      </form>
      <p v-if="view==='items'" class="tb-source">Cột Tồn là số còn lại của các kho bạn được xem. Dấu - cho biết vật tư chưa có số tồn đầu năm.</p>
      <p v-if="view==='trial'" class="tb-source">Số dư được tính từ ngày nhập số dư của đơn vị. Dấu - cho biết chưa đủ dữ liệu đầu kỳ.</p>
      <p v-if="view==='inventory'" class="tb-source">Tồn đầu lấy theo năm trên thẻ vật tư và phát sinh nhập, xuất trước kỳ. Dấu - cho biết thiếu số đầu năm. <router-link class="tb-link" to="/portal/stock-cost">Mở màn Tính giá vốn</router-link></p>
      <p v-if="view==='inventory' && hasProvisionalInventory" class="tb-notice" role="status" data-testid="inventory-provisional-notice">
        Báo cáo Nhập - Xuất - Tồn đang có dòng dùng <strong>Giá tạm</strong> hoặc chưa chốt giá vốn chính thức. Vào <router-link class="tb-link" to="/portal/stock-cost">Tính giá vốn</router-link> để tính và đối soát trước khi khóa kỳ.
      </p>
      <p v-if="error" class="tb-notice" role="alert">{{ error }} <button @click="load">Thử lại</button></p>
      <template v-else>
        <p v-if="!loading && !rows.length" class="tb-notice">{{ applied.search || reference ? 'Không tìm thấy kết quả theo bộ lọc.' : 'Chưa có dữ liệu trong kỳ hoặc đơn vị này.' }}
          <button v-if="applied.search || reference" type="button" @click="clearFilters">Xóa lọc</button>
          <button v-else-if="spec.period" type="button" @click="$refs.from.focus()">Đổi kỳ</button></p>
        <el-table v-loading="loading" :border="fields.length >= 5 || fields.some(isNumericColumn)" :data="rows" :empty-text="loading ? 'Đang tải…' : '-'">
          <el-table-column v-for="field in fields" :key="field" :label="columnLabel(view, field)" :align="isNumericColumn(field) ? 'right' : 'left'" :min-width="['description','name','supplier_name','partner','address','partner_name','object_name','debit_object_name','credit_object_name'].includes(field) ? 210 : 120">
            <template slot-scope="{ row, $index }"><a v-if="amountLink(row,field)" class="tb-link" :href="$router.resolve(amountLink(row,field)).href" @click.left.exact.prevent="followAmount(row,field,$index)">{{ display(field,row[field]) }}</a><status-text v-else-if="field==='status'" :text="display(field,row[field])" /><template v-else>{{ display(field,rowValue(field,row)) }}</template><span v-if="['inbox','unlisted'].includes(view) && ['net','tax','gross'].includes(field) && row[field] != null && row[field] !== ''"> ({{ row.currency || 'chưa rõ đơn vị' }})</span></template>
          </el-table-column>
          <el-table-column label="Thao tác" width="84" align="center" fixed="right"><template slot-scope="{ row, $index }"><row-action icon="el-icon-view" label="Chi tiết" :data-detail="$index" @click="open(row,$index)" /></template></el-table-column>
        </el-table>
        <table-pager :page="page" :page-size="25" :total="total" @change="changePage" />
      </template>
    </section>
    <el-dialog custom-class="tb-detail-dialog" :title="spec.title" :visible.sync="showDetail" width="min(700px, 94vw)">
      <table v-if="detail && detail.invoice_lines && JSON.parse(detail.invoice_lines).length" class="tb-grid">
        <thead><tr><th>Hàng hóa</th><th>ĐVT</th><th>Số lượng</th><th>Đơn giá</th><th>Thành tiền</th><th>Thuế suất</th></tr></thead>
        <tbody><tr v-for="(line,i) in JSON.parse(detail.invoice_lines)" :key="i"><td>{{ line.code }} {{ line.name }}</td><td>{{ line.unit }}</td><td>{{ line.quantity }}</td><td>{{ line.price }}</td><td>{{ line.net }}</td><td>{{ line.taxRate }}</td></tr></tbody>
      </table>
      <dl v-if="detail" class="tb-dl"><template v-for="field in fields"><dt :key="field">{{ columnLabel(view, field, detail) }}</dt><dd :key="field+'-v'">{{ display(field,rowValue(field,detail)) }}</dd></template></dl>
      <div class="tb-actions">
        <router-link v-if="detail && detail.document_id && view==='entries'" class="tb-secondary" :to="sourceDocument(detail.document_id)">Xem chứng từ gốc</router-link>
        <router-link v-else-if="detail && detail.document_id" class="tb-secondary" :to="{ path: '/portal/entries', query: { ref: detail.document_id, ...period } }">Xem hạch toán của chứng từ</router-link>
        <router-link v-if="detail && view==='documents' && /^TBV\d+$/.test(String(detail.document_id || ''))" class="tb-secondary" :to="{ path: '/portal/voucher-reviews', query: { header: detail.document_id } }">Xem nhật ký thao tác</router-link>
        <router-link v-if="detail && ['balance','trial','debts','reconciliation'].includes(view)" class="tb-secondary" :to="{ path: '/portal/ledger', query: { ref: detail.account, from: applied.from || start, to: applied.to || end } }">Mở sổ tài khoản {{ detail.account }}</router-link>
        <router-link v-if="view === 'vat' && detail" class="tb-secondary" :to="{ path: '/portal/invoices', query: { search: detail.kind, from: start, to: end } }">Xem hóa đơn trong kỳ</router-link>
        <button v-if="['inbox','unlisted'].includes(view) && detail" class="tb-primary" :disabled="preparing" @click="draftInvoice">Mở chứng từ nháp từ hóa đơn</button>
      </div>
    </el-dialog>
  </main>
</template>
<script>
import { dayRange } from '@/utils/day-range'
import TablePager from '@/components/TablePager'
import request from '@/utils/request'
import { views, columnLabel, isNumericColumn, displayValue, rowValue, csvCell, itemRow } from './catalog'
import { dateToday, saveWork } from './work'
import { delegatedUnit } from '@/utils/work-unit'
import { voucherContext } from './voucher-session'
import { buildExportPackage, isTrialWatermarkRequired } from '@/utils/trial-watermark'
import DocumentFilter from './DocumentFilter'
import OpeningWarning from './OpeningWarning'
import RowAction from '@/components/RowAction'
import StatusText from '@/components/StatusText'

const lastRowByView = new Map()
export default {
  name: 'PortalTable',
  components: { StatusText, RowAction, TablePager, DocumentFilter, OpeningWarning },
  props: { view: { type: String, required: true }},
  data() {
    return { page: 1, total: 0, rows: [], loading: true, error: '', term: '', start: '', end: '',
      context: '', applied: {}, period: {}, activeRequest: 0, exporting: false, preparing: false, showDetail: false, detail: null }
  },
  computed: {
    spec() { return views[this.view] },
    actions() { return (this.spec.actions || []).filter(action => !delegatedUnit() || action[1].startsWith('/portal/') || this.view === 'documents') },
    fields() {
      const base = this.spec.columns.split(' ')
      if (this.view === 'inventory' && this.rows.some(r => r.opening_amount != null || r.incoming_amount != null || r.outgoing_amount != null || r.closing_amount != null || r.unit_cost != null || r.cost_status != null || r.provisional != null)) {
        return [...base, 'opening_amount', 'incoming_amount', 'outgoing_amount', 'closing_amount', 'unit_cost', 'cost_status']
      }
      return base
    },
    hasProvisionalInventory() {
      return this.view === 'inventory' && this.rows.some(r => r.provisional === true || r.cost_status === 'provisional')
    },
    reference() { return this.$route.query.ref || '' }
  },
  watch: { '$route.fullPath': { immediate: true, handler() {
    if (this.$route.meta.portal !== this.view) return
    this.term = this.$route.query.search || ''
    this.start = this.$route.query.from || ''
    this.end = this.$route.query.to || ''
    this.showDetail = false
    this.page = Math.max(1, parseInt(this.$route.query.page, 10) || 1)
    this.applied = { search: this.term, from: this.start || undefined, to: this.end || undefined, ref: this.reference }
    this.load()
  } }},
  beforeDestroy() { this.activeRequest++ },
  methods: {
    display: displayValue,
    columnLabel, isNumericColumn, rowValue,
    navigate(path) { this.$router.push(path) },
    open(row, index) {
      this.detail = row; this.showDetail = true
      this.remember(row, index)
    },
    sourceDocument(ref) { return { path: '/portal/documents', query: { ref, ...this.period }} },
    followAmount(row, field, index) {
      this.remember(row, index)
      this.$router.push(this.amountLink(row, field))
    },
    amountLink(row, field) {
      if (!['debit', 'credit'].includes(field) || row[field] == null || Number(row[field]) === 0) return
      if (this.view === 'income' && row.account) return { path: '/portal/ledger', query: { ref: row.account + '*', ...this.period }}
      if (['trial', 'balance', 'reconciliation'].includes(this.view) && row.account) { return { path: '/portal/ledger', query: { ref: row.account, ...this.period }} }
      if (this.view === 'ledger' && row.document_id) { return { path: '/portal/entries', query: { ref: row.document_id, ...this.period }} }
    },
    remember(row, index) {
      const position = { route: this.$route.fullPath, scope: JSON.stringify(voucherContext()), index, id: row.document_id }
      lastRowByView.set(this.view, position)
      window.history.replaceState({ ...window.history.state, portalRow: position }, '')
    },
    clearFilters() { this.term = ''; this.updateQuery(1, '') },
    async draftInvoice() {
      this.preparing = true
      try {
        const { seller, series, form, code } = this.detail
        const draft = await request.post('/portal/inbox/draft', { seller, series, form, number: code }, { localErrors: true })
        this.$router.push({ path: '/portal/drafts', query: { id: draft.id }})
      } catch { this.$message.error('Chưa mở được chứng từ nháp.') } finally { this.preparing = false }
    },
    async archive() {
      this.exporting = true
      try {
        let page = 1
        let data
        const lines = []
        do {
          data = await request.get('/portal/reconciliation', { params: { ...this.applied, size: 500, page }, localErrors: true })
          for (const r of data.rows) if (r.status === 'Chênh lệch') lines.push([r.account, r.debit, r.entry_debit, r.credit, r.entry_credit].join(' · '))
          page++
        } while ((page - 1) * 500 < data.total)
        await saveWork('reconciliations', { id: crypto.randomUUID(), version: 0, date: dateToday(), title: 'Đối chiếu ' + dayRange(data.from, data.to),
          details: { note: data.total + ' tài khoản · ' + lines.length + ' chênh lệch', lines, search: this.applied.search }})
        this.$message.success('Đã lưu vào lịch sử đối chiếu')
      } catch { this.$message.error('Chưa lưu được kết quả đối chiếu.') } finally { this.exporting = false }
    },
    setReference(ref) { this.updateQuery(1, ref, this.applied) },
    changePage(value) { this.updateQuery(value, this.reference, this.applied) },
    apply() { this.updateQuery(1, this.reference) },
    updateQuery(page, ref, filters = { search: this.term.trim(), from: this.start, to: this.end }) {
      const query = {}
      if (filters.search)query.search = filters.search
      if (this.spec.period && filters.from)query.from = filters.from
      if (this.spec.period && filters.to)query.to = filters.to
      if (ref)query.ref = ref
      if (page > 1)query.page = String(page)
      const target = { path: this.$route.path, query }
      if (this.$router.resolve(target).route.fullPath === this.$route.fullPath) this.load()
      else this.$router.replace(target)
    },
    async load() {
      const id = ++this.activeRequest
      this.loading = true
      this.error = ''
      try {
        const data = await this.fetchPage(this.view, this.applied, this.page)
        if (id !== this.activeRequest) return
        this.rows = data.rows
        this.total = data.total
        this.context = data.mst
        this.start = data.from
        this.end = data.to
        this.period = { from: data.from, to: data.to }
        const back = [(window.history.state || {}).portalRow, lastRowByView.get(this.view)].find(position =>
          position && position.route === this.$route.fullPath && position.scope === JSON.stringify(voucherContext()))
        if (back) {
          const index = back.id && (!this.rows[back.index] || this.rows[back.index].document_id !== back.id) ? this.rows.findIndex(row => row.document_id === back.id) : back.index
          this.$nextTick(() => {
            const selector = '[data-detail="' + index + '"]'
            const button = this.$el.querySelector('.el-table__fixed-right ' + selector) || this.$el.querySelector(selector)
            if (button)button.focus()
          })
        }
      } catch {
        if (id === this.activeRequest) this.error = 'Không tải được dữ liệu.'
      } finally {
        if (id === this.activeRequest) this.loading = false
      }
    },
    async fetchPage(view, filters, page, size) {
      if (view !== 'items') return request.get('/portal/' + view, { params: { ...filters, size, page }, localErrors: true })
      // Item cards have their own endpoint: q and size (100 at most) in, {total, page, size, items} out.
      const { mst, year } = voucherContext()
      const params = { q: filters.search, page, size: size || 25 }
      // The stock of an earlier working year runs to its last day, not to today.
      if (year && Number(year) < new Date().getFullYear()) params.date = year + '-12-31'
      const data = await request.get('/portal/items', { params, localErrors: true })
      return { mst, total: data.total, rows: data.items.map(itemRow) }
    },
    async download() {
      this.exporting = true
      const view = this.view
      const filters = { ...this.applied }
      const size = view === 'items' ? 100 : 500
      const fields = this.fields
      const lines = [fields.map(field => csvCell(columnLabel(view, field))).join(',')]
      try {
        let page = 1
        let result
        do {
          result = await this.fetchPage(view, filters, page, size)
          for (const row of result.rows) lines.push(fields.map(field => csvCell(field === 'deductible' && row[field] ? displayValue(field, row[field]) : rowValue(field, row))).join(','))
          page++
        } while ((page - 1) * size < result.total)
        const pkg = await buildExportPackage({
          baseName: [view, result.mst, result.from, result.to].filter(Boolean).join('-'),
          csvContent: lines.join('\r\n'),
          isTrial: isTrialWatermarkRequired(),
          meta: { mst: result.mst, period: [result.from, result.to].filter(Boolean).join(' - ') }
        })
        if (pkg.watermarked && this.$message && this.$message.info) this.$message.info(pkg.notice)
        const url = URL.createObjectURL(pkg.blob)
        const anchor = document.createElement('a')
        anchor.href = url
        anchor.download = pkg.downloadName
        anchor.click()
        setTimeout(() => URL.revokeObjectURL(url), 1000)
      } catch { this.$message.error('Xuất dữ liệu thất bại. Vui lòng thử lại.') } finally { this.exporting = false }
    }
  }
}
</script>
