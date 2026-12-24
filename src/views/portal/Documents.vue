<template>
  <main class="tb-page documents">
    <header class="tb-heading">
      <div><h1>{{ title }}</h1><p v-if="mst"><strong class="tb-mst">MST {{ mst }}</strong></p></div>
      <div class="tb-actions">
        <router-link class="tb-secondary" to="/portal/voucher-reviews">Duyệt chứng từ</router-link>
        <router-link class="tb-secondary" to="/portal/drafts">Chứng từ nháp</router-link>
        <router-link v-if="current" class="tb-primary" data-testid="create" :to="entryRoute(current)">Tạo chứng từ</router-link>
        <el-dropdown v-else trigger="click" @command="create">
          <el-button type="primary" data-testid="create">Tạo chứng từ <i class="el-icon-arrow-down" /></el-button>
          <el-dropdown-menu slot="dropdown"><el-dropdown-item v-for="item in kinds" :key="item.kind" :command="item">{{ item.menu_name }}</el-dropdown-item></el-dropdown-menu>
        </el-dropdown>
        <el-button :loading="exporting" :disabled="loading || !!error || !total" icon="el-icon-download" @click="download">Xuất CSV</el-button>
      </div>
    </header>

    <div class="tb-stats">
      <div v-for="stat in stats" :key="stat.label" class="tb-stat"><span>{{ stat.label }}</span><strong>{{ stat.value }}</strong></div>
    </div>

    <section class="tb-panel">
      <form class="tb-filters" @submit.prevent="apply">
        <label>Từ ngày<input ref="from" v-model="form.from" type="date" required></label>
        <label>Đến ngày<input v-model="form.to" type="date" :min="form.from" required></label>
        <label class="tb-keyword-filter">Tìm kiếm<input v-model="form.search" type="search" maxlength="250" placeholder="Số, nội dung hoặc đối tác"></label>
        <label>Duyệt<select v-model="form.approval">
          <option value="">Tất cả</option>
          <option v-for="(label, key) in approvals" :key="key" :value="key">{{ label }}</option>
        </select></label>
        <label>Ghi sổ<select v-model="form.posting">
          <option value="">Tất cả</option>
          <option v-for="(label, key) in postings" :key="key" :value="key">{{ label }}</option>
        </select></label>
        <label class="documents-check"><input v-model="form.pendingInvoice" type="checkbox"> Hóa đơn chờ phát hành</label>
        <el-button type="primary" native-type="submit" :disabled="loading"><i class="el-icon-search" aria-hidden="true" /> Tìm kiếm</el-button>
        <button v-if="filtered" type="button" class="tb-secondary" @click="clearFilters">Xóa lọc</button>
      </form>

      <p v-if="error" class="tb-notice" role="alert">{{ error }} <button type="button" @click="load">Thử lại</button></p>
      <template v-else>
        <p v-if="!loading && !rows.length" class="tb-notice">
          {{ filtered ? 'Không tìm thấy chứng từ theo bộ lọc.' : 'Chưa có chứng từ trong kỳ này.' }}
          <button v-if="filtered" type="button" @click="clearFilters">Xóa lọc</button>
          <button v-else type="button" @click="$refs.from.focus()">Đổi kỳ</button>
        </p>
        <el-table v-loading="loading" border :data="rows" :empty-text="loading ? 'Đang tải…' : '-'">
          <el-table-column label="Số và nội dung" min-width="220">
            <template slot-scope="{ row }">
              <router-link class="tb-link documents-number tb-nowrap" :to="openRoute(row)">{{ row.number || 'Chưa cấp số' }}</router-link>
              <span class="documents-line">{{ row.title }}</span>
              <small v-if="row.book_number" class="documents-line documents-muted">STT ghi sổ {{ row.book_number }}</small>
            </template>
          </el-table-column>
          <el-table-column label="Nghiệp vụ và đối tác" min-width="200">
            <template slot-scope="{ row }">
              <span class="documents-line">{{ kindName(row.kind) }}</span>
              <small class="documents-line documents-muted">{{ row.partner || '-' }}</small>
            </template>
          </el-table-column>
          <el-table-column label="Ngày" width="112"><template slot-scope="{ row }"><span class="tb-nowrap">{{ day(row.date) }}</span></template></el-table-column>
          <el-table-column label="Số tiền (VND)" align="right" min-width="130"><template slot-scope="{ row }">{{ money(row.amount) }}</template></el-table-column>
          <el-table-column label="Duyệt" width="112"><template slot-scope="{ row }"><status-text :text="approvals[row.approval] || '-'" /></template></el-table-column>
          <el-table-column label="Ghi sổ" min-width="130">
            <template slot-scope="{ row }">
              <status-text :text="postings[row.posting] || '-'" />
              <status-text v-if="row.invoice_status === 'pending'" tag="small" class="documents-line" text="Chờ phát hành" />
            </template>
          </el-table-column>
          <el-table-column label="Thao tác" width="84" align="center" fixed="right">
            <template slot-scope="{ row }"><row-action icon="el-icon-view" :label="'Mở ' + (row.number || row.title)" :to="openRoute(row)" /></template>
          </el-table-column>
        </el-table>
        <table-pager :page="page" :page-size="25" :total="total" @change="changePage" />
      </template>
    </section>
  </main>
</template>
<script>
import TablePager from '@/components/TablePager'
import RowAction from '@/components/RowAction'
import StatusText from '@/components/StatusText'
import request from '@/utils/request'
import { day } from '@/utils/day-range'
import { csvCell, displayValue } from './catalog'
import { voucherContext } from './voucher-session'
import { buildExportPackage, isTrialWatermarkRequired } from '@/utils/trial-watermark'

const approvals = { draft: 'Bản nháp', pending: 'Chờ duyệt', approved: 'Đã duyệt', returned: 'Bị trả lại' }
const postings = { posted: 'Đã ghi sổ', unposted: 'Chưa ghi sổ' }
const FILTERS = ['search', 'from', 'to', 'approval', 'posting', 'invoice']
const blankForm = () => ({ from: '', to: '', search: '', approval: '', posting: '', pendingInvoice: false })

export default {
  name: 'VoucherDocuments',
  components: { TablePager, RowAction, StatusText },
  data() {
    return { approvals, postings, form: blankForm(), applied: {}, page: 1, total: 0, rows: [], mst: '', loading: true, error: '', exporting: false, activeRequest: 0 }
  },
  computed: {
    kinds() { return this.$store.getters['vouchers/kinds'] },
    kind() { return this.$route.params.kind || '' },
    current() { return this.kinds.find(item => item.kind === this.kind) },
    title() { return this.current ? this.current.menu_name : 'Tất cả chứng từ' },
    filtered() { return Object.keys(this.applied).some(key => !['from', 'to'].includes(key)) },
    stats() {
      const row = this.$store.state.vouchers.counts[this.kind || 'all'] || {}
      return [['Tổng', row.total], ['Bản nháp', row.draft], ['Chờ duyệt', row.pending], ['Đã ghi sổ', row.posted]]
        .map(([label, value]) => ({ label, value: value === undefined ? '-' : value }))
    }
  },
  watch: {
    '$route.fullPath': {
      immediate: true,
      handler() {
        if (this.$route.meta.portal !== 'documents') return
        if (this.kind && !this.current) { this.$router.replace({ path: '/portal/documents', query: this.$route.query }); return }
        const query = this.$route.query
        this.applied = [...FILTERS, 'ref'].reduce((all, key) => query[key] ? { ...all, [key]: query[key] } : all, {})
        this.page = Math.max(1, parseInt(query.page, 10) || 1)
        this.form = { from: query.from || '', to: query.to || '', search: query.search || '', approval: query.approval || '', posting: query.posting || '', pendingInvoice: query.invoice === 'pending' }
        // Menu counts accept the same filters as the list, except the link to one voucher.
        const filter = { ...this.applied }
        delete filter.ref
        this.$store.dispatch('vouchers/setListFilter', filter)
        this.load()
      }
    }
  },
  created() {
    this.$store.dispatch('vouchers/loadKinds')
  },
  beforeDestroy() {
    this.activeRequest++
    // Another kind of the list keeps the filter; leaving the screen returns the menu to the whole year.
    if (!this.$route.path.startsWith('/portal/documents')) this.$store.dispatch('vouchers/setListFilter', null)
  },
  methods: {
    day,
    money(value) { return displayValue('amount', value) },
    kindName(kind) {
      const item = this.kinds.find(entry => entry.kind === kind)
      return item ? item.menu_name : 'Chứng từ khác'
    },
    entryRoute(item) {
      // The purchase screen keeps its own unit selector, so it is told which unit this list shows.
      return item.kind === 'purchase.receipt'
        ? { path: item.entry_path, query: { mst: voucherContext().mst }}
        : { path: item.entry_path }
    },
    create(item) { this.$router.push(this.entryRoute(item)) },
    openRoute(row) {
      if (row.source === 'work' || (row.source === 'review' && row.approval === 'returned' && row.mine)) return { path: '/portal/drafts', query: { id: row.id }}
      if (row.source === 'review') return { path: '/portal/voucher-reviews', query: { id: row.review_id }}
      if (row.source === 'receipt') return { path: '/mua-hang/nhap-kho', query: { mst: voucherContext().mst }}
      return { path: '/portal/entries', query: { ref: row.document_id, from: row.date, to: row.date }}
    },
    apply() {
      const { from, to, search, approval, posting, pendingInvoice } = this.form
      const query = { from, to, search: search.trim(), approval, posting, invoice: pendingInvoice ? 'pending' : '', ref: this.applied.ref }
      this.go(1, query)
    },
    clearFilters() { this.go(1, {}) },
    changePage(page) { this.go(page, this.applied) },
    go(page, filters) {
      const query = Object.keys(filters).reduce((all, key) => filters[key] ? { ...all, [key]: filters[key] } : all, {})
      if (page > 1) query.page = String(page)
      const target = { path: this.$route.path, query }
      if (this.$router.resolve(target).route.fullPath === this.$route.fullPath) {
        this.$store.dispatch('vouchers/loadCounts')
        this.load()
      } else this.$router.replace(target)
    },
    params() { return { ...this.applied, kind: this.kind || undefined } },
    async load() {
      const id = ++this.activeRequest
      this.loading = true
      this.error = ''
      try {
        const data = await request.get('/portal/voucher_list', { params: { ...this.params(), page: this.page, size: 25 }, localErrors: true })
        if (id !== this.activeRequest) return
        this.rows = data.rows
        this.total = data.total
        this.mst = data.mst
        this.form.from = data.from
        this.form.to = data.to
      } catch {
        if (id === this.activeRequest) this.error = 'Không tải được danh sách chứng từ.'
      } finally {
        if (id === this.activeRequest) this.loading = false
      }
    },
    async download() {
      this.exporting = true
      const params = { ...this.params(), size: 500 }
      const lines = [['Số chứng từ', 'STT ghi sổ', 'Ngày', 'Nội dung', 'Nghiệp vụ', 'Đối tác', 'Số tiền (VND)', 'Duyệt', 'Ghi sổ', 'Hóa đơn'].map(csvCell).join(',')]
      try {
        let page = 1
        let data
        do {
          data = await request.get('/portal/voucher_list', { params: { ...params, page }, localErrors: true })
          for (const row of data.rows) {
            lines.push([row.number, row.book_number, row.date, row.title, this.kindName(row.kind), row.partner, row.amount,
              approvals[row.approval], postings[row.posting], row.invoice_status === 'pending' ? 'Chờ phát hành' : ''].map(csvCell).join(','))
          }
          page++
        } while ((page - 1) * params.size < data.total)
        const pkg = await buildExportPackage({
          baseName: ['chung-tu', data.mst, data.from, data.to].filter(Boolean).join('-'),
          csvContent: lines.join('\r\n'),
          isTrial: isTrialWatermarkRequired(),
          meta: { mst: data.mst, period: [data.from, data.to].filter(Boolean).join(' - ') }
        })
        if (pkg.watermarked && this.$message && this.$message.info) this.$message.info(pkg.notice)
        const url = URL.createObjectURL(pkg.blob)
        const anchor = document.createElement('a')
        anchor.href = url
        anchor.download = pkg.downloadName
        anchor.click()
        setTimeout(() => URL.revokeObjectURL(url), 1000)
      } catch {
        this.$message.error('Xuất dữ liệu thất bại. Vui lòng thử lại.')
      } finally {
        this.exporting = false
      }
    }
  }
}
</script>
<style scoped>
.documents-line { display: block; overflow-wrap: anywhere; }
.documents-muted { color: var(--tb-muted); }
.documents-number { display: block; padding: 0; font-variant-numeric: tabular-nums; }
.documents-check { display: flex !important; flex-direction: row; align-items: center; gap: 8px; min-height: 40px; }
.tb-filters .documents-check input { min-height: 0; }
.documents .tb-actions a.tb-primary { text-decoration: none; }
</style>
