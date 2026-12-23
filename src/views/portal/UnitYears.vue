<template>
  <section id="unit-years" class="tb-panel" data-testid="unit-years" tabindex="-1" aria-labelledby="unit-years-title">
    <div class="tb-section"><h2 id="unit-years-title">Năm làm việc</h2></div>
    <div class="uy-body">
      <ul v-if="years.length" class="uy-years" aria-label="Các năm đang có"><li v-for="y in years" :key="y">{{ y }}</li></ul>
      <p v-else>Đơn vị chưa có năm làm việc.<template v-if="canAdd"> Thêm năm {{ unit.next_year }} để bắt đầu.</template></p>
      <p class="uy-muted">Năm làm việc tính từ 01/01 đến 31/12.</p>
      <p v-if="unit.next_year === null && years.length" data-testid="unit-years-full">Đơn vị đã có đến năm {{ years[0] }}. Năm {{ years[0] + 1 }} thêm được từ 01/01/{{ years[0] }}.</p>
      <div v-if="canAdd" class="tb-actions">
        <button type="button" class="tb-primary" data-testid="unit-years-add" :disabled="busy" @click="add">{{ busy ? 'Đang thêm...' : 'Thêm năm ' + unit.next_year }}</button>
      </div>
      <p v-else-if="!manager && unit.next_year" class="uy-muted">Chỉ quản trị đơn vị thêm được năm làm việc.</p>
      <p v-if="error" class="uy-error" role="alert">{{ error }} <button v-if="stale" type="button" class="tb-link" @click="refresh">Tải lại</button></p>

      <div role="status">
        <div v-if="result" ref="result" class="uy-result" tabindex="-1" data-testid="unit-years-result">
          <p><strong>{{ result.created ? 'Đã thêm năm ' + result.year + '.' : 'Năm ' + result.year + ' đã có.' }}</strong></p>
          <p v-if="openedMonths">Đã mở ghi sổ tháng {{ openedMonths }}.</p>
          <div class="tb-actions">
            <button type="button" class="tb-secondary" data-testid="unit-years-switch" @click="go('/portal/units')">Chuyển sang năm {{ result.year }}</button>
            <router-link v-if="unit.uses_review && unit.mode !== 'household'" class="tb-link" :to="{ path: '/portal/people', query: { year: String(result.year) }}">Mở kỳ ghi sổ</router-link>
            <a v-if="result.hasStock" class="tb-link" href="#/portal/opening?tab=stock" @click.prevent="go('/portal/opening?tab=stock')">Khai tồn kho đầu năm</a>
          </div>
          <ol v-if="carriesStock" class="uy-steps" data-testid="unit-years-stock">
            <li>Tính giá vốn năm {{ result.year - 1 }} đến 31/12 và áp dụng.</li>
            <li>Vào Số dư đầu kỳ của năm {{ result.year }}, tab Tồn kho, nhập hoặc tải Excel theo tồn cuối năm {{ result.year - 1 }}.</li>
            <li>Khi năm {{ result.year - 1 }} còn tính lại giá vốn thì chưa khóa tháng nào và chưa chốt số dư năm {{ result.year }}.</li>
          </ol>
        </div>
      </div>

      <ul v-if="log.length" class="uy-log" data-testid="unit-years-log"><li v-for="(g, i) in log" :key="i">{{ stamp(g.at) }}: {{ g.actor }} thêm năm {{ g.year }}</li></ul>
      <p v-if="logFailed" class="uy-muted">Chưa tải được nhật ký thêm năm.</p>
      <p v-if="manager && supported && !closed && years.length" class="uy-muted">Chưa thêm được năm trước {{ years[years.length - 1] }}. Liên hệ TrustBook để được hỗ trợ.</p>
    </div>
  </section>
</template>

<script>
import request from '@/utils/request'
import { setUnit } from '@/utils/work-unit'
import { bookAccessInfo } from '@/utils/unit-switch'
import { getSampleContext } from '@/views/commerce/trial/sample-context'
import { mayLeaveWork } from './voucher-session'

const ZONE = { timeZone: 'Asia/Ho_Chi_Minh' }

// FEAT-FISCAL-YEAR-01: the working years of the selected unit. The server picks the only year that can be added.
export default {
  name: 'UnitYears',
  // The selected unit's row of GET /portal/access/units.
  props: { unit: { type: Object, required: true }},
  data: () => ({ busy: false, result: null, error: '', stale: false, log: [], logFailed: false }),
  computed: {
    years() { return String(this.unit.years || '').split(',').map(Number).filter(y => y >= 1900) },
    manager() { return this.unit.role === 'manager' },
    // A server without this feature sends no next_year: the block then only lists the years.
    supported() { return this.unit.next_year !== undefined },
    closed() { return Boolean(getSampleContext()) || bookAccessInfo(this.unit).status === 'archived' },
    canAdd() { return this.manager && Boolean(this.unit.next_year) && !this.closed },
    openedMonths() {
      // A month arrives as a date (2026-03-01) or as its number.
      return ((this.result && this.result.openedMonths) || []).map(m => Number(String(m).slice(5, 7) || m)).join(', ')
    },
    carriesStock() { return Boolean(this.result && this.result.hasStock) && this.years.concat(this.result.years || []).map(Number).includes(this.result.year - 1) }
  },
  created() { this.loadLog() },
  mounted() {
    if (this.$route && this.$route.query.section === 'years') {
      this.$nextTick(() => {
        if (this.$el.scrollIntoView) this.$el.scrollIntoView()
        this.$el.focus()
      })
    }
  },
  methods: {
    stamp(value) {
      const at = new Date(value)
      return at.toLocaleDateString('vi-VN', { ...ZONE, day: '2-digit', month: '2-digit', year: 'numeric' }) + ' ' +
        at.toLocaleTimeString('vi-VN', { ...ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    },
    async loadLog() {
      if (!this.supported || this.closed) return
      try {
        const rows = await request.get('/portal/access/years', { localErrors: true, background: true })
        this.log = Array.isArray(rows) ? rows : []
        this.logFailed = false
      } catch (e) {
        this.logFailed = true
      }
    },
    async add(event) {
      // The second click of a double click must not add the year after the one just added.
      if (this.busy || (event && event.detail > 1)) return
      const year = this.unit.next_year
      this.busy = true
      this.result = null
      this.error = ''
      this.stale = false
      try {
        this.result = await request.post('/portal/access/years', { year }, { localErrors: true })
        // The add button goes away with the new list; keep the keyboard on what just happened.
        this.$nextTick(() => this.$refs.result && this.$refs.result.focus())
        this.$emit('changed')
        this.$root.$emit('tb-years-changed')
        await this.loadLog()
      } catch (e) {
        this.showError(e, year)
      } finally {
        this.busy = false
      }
    },
    showError(e, year) {
      const response = e.response || {}
      const data = response.data || {}
      const known = {
        not_manager: 'Chỉ quản trị đơn vị thêm được năm làm việc.',
        year_not_next: 'Danh sách năm vừa thay đổi. Tải lại rồi thử lại.',
        year_inactive: 'Năm ' + year + ' đang ngừng dùng. Liên hệ TrustBook để mở lại.'
      }
      this.stale = data.code === 'year_not_next'
      // A 403 from the subscription check says why in its own words.
      this.error = known[data.code] || (response.status === 403 && data.message) || 'Chưa thêm được năm. Thử lại sau ít phút.'
    },
    refresh() {
      this.error = ''
      this.stale = false
      this.$emit('changed')
    },
    async go(path) {
      if (!await mayLeaveWork()) return
      setUnit(this.unit.mst, this.result.year)
      window.location.hash = path
      window.location.reload()
    }
  }
}
</script>

<style scoped>
.uy-body { padding: 0 20px 18px; }
.uy-body p { margin: 0 0 10px; line-height: 1.6; }
.uy-years { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 10px; padding: 0; list-style: none; }
.uy-years li { padding: 4px 14px; border: 1px solid var(--tb-line); border-radius: var(--tb-radius); font-weight: 600; font-variant-numeric: tabular-nums; color: var(--tb-ink); }
.uy-body > .tb-actions { margin-bottom: 10px; }
.uy-muted { color: var(--tb-muted); font-size: 13.5px; }
.uy-body .uy-error { margin-top: 10px; color: var(--tb-seal-text); font-weight: 600; }
.uy-result { margin: 14px 0 0; padding: 12px 14px; border: 1px solid var(--tb-line); border-left: 3px solid var(--tb-brand); border-radius: var(--tb-radius); }
.uy-result:focus-visible { outline: 2px solid var(--tb-focus); outline-offset: 2px; }
.uy-result p { margin-bottom: 8px; }
.uy-result .tb-actions { flex-wrap: wrap; }
.uy-steps { margin: 10px 0 0; padding-left: 20px; line-height: 1.6; }
.uy-log { margin: 14px 0 10px; padding: 0; list-style: none; }
.uy-log li { padding: 6px 0; border-bottom: 1px solid var(--tb-line); }
</style>
