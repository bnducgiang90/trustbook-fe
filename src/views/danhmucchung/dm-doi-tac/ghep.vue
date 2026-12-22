<template>
  <catalog-page
    class="merge-page"
    title="Ghép đối tác trùng"
    subtitle="Xem gợi ý, so sánh, ghép và hoàn tác"
    back="/dm-doi-tac"
    back-label="Đối tác"
    placeholder="Nhập tên, MST hoặc mã đối tác"
    :query.sync="searchQuery"
    @search="handleSearch"
  >
    <div class="merge-bar">
      <div class="tb-tabbar" role="group" aria-label="Nội dung cần xem">
        <button v-for="t in tabs" :key="t[0]" type="button" :aria-pressed="String(tab === t[0])" :data-tab="t[0]" @click="setTab(t[0])">{{ t[1] }}</button>
      </div>
      <button v-if="tab === 'suggested'" type="button" class="tb-secondary merge-pick-open" :aria-expanded="String(picking)" @click="togglePicker">Tự chọn đối tác để ghép</button>
    </div>

    <p v-if="notice" class="tb-notice merge-done" role="status">{{ notice }}</p>

    <merge-compare
      v-if="selection"
      ref="compare"
      :key="selection.key"
      :partners="selection.partners"
      @merged="merged"
      @stale="stale"
      @close="closeCompare"
    />

    <section v-if="picking && tab === 'suggested'" class="merge-picker" aria-label="Tự chọn đối tác">
      <form role="search" @submit.prevent="pickSearch">
        <label>Tìm đối tác cần ghép
          <input ref="pickInput" v-model="pickQuery" type="search" maxlength="250" placeholder="Tên, MST hoặc mã">
        </label>
        <button type="submit" class="tb-secondary">Tìm</button>
      </form>
      <p v-if="pickError" role="alert" class="merge-pick-error">{{ pickError }}</p>
      <ul v-if="pickRows.length" class="merge-members">
        <li v-for="row in pickRows" :key="row.id">
          <span><b>{{ row.id }}</b> {{ row.name }}<small>{{ describe(row) }}</small></span>
          <button type="button" class="tb-link" :disabled="isPicked(row.id) || picked.length >= max" :aria-label="'Chọn ' + row.id + ', ' + row.name" @click="pick(row)">{{ isPicked(row.id) ? 'Đã chọn' : 'Chọn' }}</button>
        </li>
      </ul>
      <p v-else-if="pickSearched" class="tb-help">Không tìm thấy đối tác.</p>
      <p v-if="pickTotal > pickRows.length" class="tb-help">Đang hiện {{ pickRows.length }} trong {{ pickTotal }}. Nhập thêm chữ để thu hẹp.</p>
      <div class="merge-picked" aria-live="polite">
        <p>Đã chọn {{ picked.length }} đối tác, cần từ 2 đến {{ max }}.</p>
        <button v-for="row in picked" :key="row.id" type="button" class="tb-secondary" :aria-label="'Bỏ chọn ' + row.id" @click="unpick(row.id)">{{ row.id }}, {{ row.name }} <i class="el-icon-close" aria-hidden="true" /></button>
        <button type="button" class="tb-primary merge-compare-picked" :disabled="picked.length < 2" @click="compare(picked)">So sánh</button>
      </div>
    </section>

    <p v-if="error" class="tb-notice" role="alert">{{ error }} <button type="button" class="tb-link merge-reload" @click="fetchRows">Tải lại</button></p>
    <p v-if="loading" class="tb-help merge-loading" role="status">Đang tải</p>

    <template v-if="tab === 'suggested'">
      <p v-if="!rows.length && !loading && !error" class="tb-help merge-empty">Không có đối tác nào được gợi ý ghép.</p>
      <article v-for="group in rows" :key="group.key" class="merge-group" :data-group="group.key">
        <header>
          <h2>{{ group.reason === 'tax_code' ? 'Cùng mã số thuế' : 'Trùng tên' }}<span v-if="group.needs_check" class="merge-check">Cần kiểm tra</span></h2>
          <button type="button" class="tb-secondary merge-open" @click="compare(group.partners.slice(0, max))">{{ mayMerge ? 'So sánh và ghép' : 'So sánh' }}</button>
        </header>
        <ul class="merge-members">
          <li v-for="p in group.partners" :key="p.id">
            <span><b>{{ p.id }}</b> {{ p.name }}<small>{{ describe(p) }}</small></span>
          </li>
        </ul>
        <p v-if="group.partners.length > max" class="tb-help">Mỗi lần ghép tối đa {{ max }} đối tác. Ghép xong, phần còn lại vẫn được gợi ý.</p>
      </article>
    </template>
    <merge-history v-else :rows="rows" :loading="loading" @undone="undone" @stale="fetchRows" />

    <table-pager :page="page" :page-size="size" :total="total" @change="changePage" />
  </catalog-page>
</template>

<script>
import TablePager from '@/components/TablePager'
import CatalogPage from '@/components/CatalogPage'
import { registerWorkGuard, releaseWorkGuard } from '@/views/portal/voucher-session'
import MergeCompare from './MergeCompare'
import MergeHistory from './MergeHistory'
import { errorText, roleText, searchPartners } from './partner'
import { MAX_PARTNERS, listMerges, statusText } from './merge'

export default {
  name: 'PartnerMerge',
  components: { CatalogPage, TablePager, MergeCompare, MergeHistory },
  data() {
    return {
      tabs: [['suggested', 'Gợi ý trùng'], ['done', 'Lịch sử ghép']],
      max: MAX_PARTNERS,
      searchQuery: '',
      rows: [],
      total: 0,
      page: 1,
      size: 25,
      loading: false,
      error: '',
      notice: '',
      mayMerge: false,
      sequence: 0,
      selection: null,
      selectionSeq: 0,
      picking: false,
      pickQuery: '',
      pickRows: [],
      pickTotal: 0,
      pickSearched: false,
      pickError: '',
      pickSequence: 0,
      picked: []
    }
  },
  computed: {
    tab() { return this.$route.query.tab === 'done' ? 'done' : 'suggested' }
  },
  watch: {
    tab() {
      this.rows = []
      this.total = 0
      this.handleSearch()
    }
  },
  created() {
    registerWorkGuard(this.mayLeave)
    this.fetchRows()
  },
  beforeDestroy() {
    releaseWorkGuard(this.mayLeave)
    this.sequence++
    this.pickSequence++
  },
  async beforeRouteLeave(to, from, next) {
    next(await this.mayLeave())
  },
  methods: {
    describe(p) {
      return [p.tax_code ? 'MST ' + p.tax_code : 'Chưa có MST', p.address, roleText(p.is_customer, p.is_supplier), statusText(p.active)].filter(Boolean).join(', ')
    },
    async fetchRows() {
      const sequence = ++this.sequence
      this.loading = true
      this.error = ''
      try {
        const data = await listMerges({ tab: this.tab, search: this.searchQuery.trim(), page: this.page, size: this.size })
        if (sequence !== this.sequence) return
        this.total = Number(data.total) || 0
        this.mayMerge = data.may_merge === true
        // The last group of the last page was merged: go back to the first page.
        if (this.page > 1 && !data.rows.length) {
          this.page = 1
          return this.fetchRows()
        }
        this.rows = data.rows
      } catch (e) {
        if (sequence !== this.sequence) return
        this.rows = []
        this.total = 0
        this.error = errorText(e, 'Không tải được danh sách.')
      } finally {
        if (sequence === this.sequence) this.loading = false
      }
    },
    handleSearch() {
      this.page = 1
      return this.fetchRows()
    },
    changePage(page) {
      this.page = page
      this.fetchRows()
    },
    async setTab(tab) {
      if (tab === this.tab || !(await this.mayLeave())) return
      this.selection = null
      this.notice = ''
      this.$router.replace({ path: this.$route.path, query: tab === 'done' ? { tab } : {}})
    },
    // A merge whose answer never came can only be settled from its own panel.
    async mayLeave() {
      const panel = this.$refs.compare
      if (!panel || !panel.pending) return true
      try {
        await this.$confirm('Chưa biết lần ghép vừa gửi đã xong hay chưa. Rời đi thì xem lại ở Lịch sử ghép.', 'Lần ghép chưa có kết quả', { confirmButtonText: 'Rời đi', cancelButtonText: 'Ở lại', type: 'warning' })
        return true
      } catch (e) { return false }
    },
    async compare(partners) {
      const trigger = document.activeElement
      if (!(await this.mayLeave())) return
      this.trigger = trigger
      this.notice = ''
      this.selection = { key: ++this.selectionSeq, partners: partners.map(p => ({ id: p.id, name: p.name, active: p.active })) }
      this.$nextTick(() => {
        const panel = this.$refs.compare
        if (!panel) return
        if (panel.focus) panel.focus()
        if (panel.$el && panel.$el.scrollIntoView) panel.$el.scrollIntoView({ block: 'nearest' })
      })
    },
    async closeCompare() {
      if (!(await this.mayLeave())) return
      this.selection = null
      this.$nextTick(() => {
        if (this.trigger && document.contains(this.trigger) && this.trigger.focus) this.trigger.focus()
      })
    },
    merged(partner) {
      this.selection = null
      this.picked = []
      this.pickRows = []
      this.pickSearched = false
      this.pickTotal = 0
      this.notice = 'Đã ghép vào ' + partner.id + ', ' + partner.name + '. Xem lại hoặc hoàn tác ở Lịch sử ghép.'
      this.fetchRows()
    },
    stale() {
      this.selection = null
      this.picked = []
      this.pickRows = []
      this.fetchRows()
    },
    undone(row) {
      this.notice = 'Đã hoàn tác lần ghép vào ' + row.kept.id + '.'
      this.fetchRows()
    },
    togglePicker() {
      this.picking = !this.picking
      if (this.picking) this.$nextTick(() => this.$refs.pickInput && this.$refs.pickInput.focus())
    },
    async pickSearch() {
      const keyword = this.pickQuery.trim()
      const sequence = ++this.pickSequence
      this.pickError = ''
      if (!keyword) {
        this.pickRows = []
        this.pickTotal = 0
        this.pickSearched = false
        return
      }
      try {
        const { items, total } = await searchPartners({ keyword, page: 1, pageSize: 20 })
        if (sequence !== this.pickSequence) return
        // Partner search rows carry the older field names; the picker uses the card names.
        this.pickRows = items.map(i => ({ id: i.id, name: i.ten_congty, tax_code: i.mst_kh_ncc, address: i.dia_chi,
          is_customer: i.khach_hang, is_supplier: i.nha_cungcap, active: i.trang_thai === 1 }))
        this.pickTotal = total
        this.pickSearched = true
      } catch (e) {
        if (sequence !== this.pickSequence) return
        this.pickRows = []
        this.pickTotal = 0
        this.pickSearched = false
        this.pickError = errorText(e, 'Chưa tìm được đối tác.')
      }
    },
    isPicked(id) { return this.picked.some(p => p.id === id) },
    pick(row) {
      if (!this.isPicked(row.id) && this.picked.length < this.max) this.picked.push(row)
    },
    unpick(id) {
      this.picked = this.picked.filter(p => p.id !== id)
    }
  }
}
</script>

<style scoped>
.merge-bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 16px; padding: 12px 20px; border-bottom: 1px solid var(--tb-line); }
.merge-done { margin: 0; color: var(--tb-ok); font-weight: 600; }
.merge-picker { padding: 14px 20px 16px; border-bottom: 1px solid var(--tb-line); color: var(--tb-ink); }
.merge-picker form { display: flex; flex-wrap: wrap; align-items: end; gap: 12px; }
.merge-picker label { display: grid; gap: 6px; flex: 1 1 260px; max-width: 420px; font-size: 14px; }
.merge-picker input { border: 1px solid var(--tb-line); border-radius: var(--tb-radius); background: var(--tb-surface); color: var(--tb-ink); padding: 8px 10px; min-width: 0; }
.merge-pick-error { color: var(--tb-debit); font-weight: 600; }
.merge-picked { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 12px; }
.merge-picked p { margin: 0; flex-basis: 100%; }
.merge-group { padding: 14px 20px; border-bottom: 1px solid var(--tb-line); color: var(--tb-ink); }
.merge-group header { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px 16px; }
.merge-group h2 { margin: 0; font-size: 16px; }
.merge-check { margin-left: 10px; font-size: 13px; color: var(--tb-seal-text); }
.merge-members { list-style: none; margin: 8px 0 0; padding: 0; display: grid; gap: 8px; }
.merge-members li { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 12px; overflow-wrap: anywhere; }
.merge-members li > span { min-width: 0; }
.merge-members small { display: block; color: var(--tb-muted); font-size: 13px; }
.merge-empty, .merge-loading { padding: 0 20px; }

@media (max-width: 560px) {
  .merge-bar, .merge-picker, .merge-group { padding-left: 12px; padding-right: 12px; }
}
</style>
