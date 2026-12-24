<template>
  <main class="tb-page stock-cost">
    <header class="tb-heading">
      <div>
        <h1>Tính giá vốn xuất kho</h1>
        <p class="tb-help">Phương pháp bình quân sau mỗi lần nhập theo từng kho, vật tư và tài khoản tồn kho. Xem trước có hiệu lực 15 phút và chỉ ghi sổ sau khi xác nhận.</p>
      </div>
      <div class="tb-actions">
        <router-link class="tb-secondary" to="/portal/inventory">Báo cáo Nhập - Xuất - Tồn</router-link>
        <router-link class="tb-secondary" to="/portal/periods">Khóa sổ theo kỳ</router-link>
      </div>
    </header>

    <section class="tb-panel">
      <form class="tb-filters sc-filters" @submit.prevent="runPreview">
        <label>Từ ngày<input v-model="filters.from" type="date" required data-testid="cost-from"></label>
        <label>Đến ngày<input v-model="filters.to" type="date" :min="filters.from" required data-testid="cost-to"></label>
        <label>Mã kho (cách nhau dấu phẩy)<input v-model.trim="filters.warehousesText" placeholder="Để trống = tất cả kho được cấp quyền" data-testid="cost-warehouses"></label>
        <label>Mã vật tư (cách nhau dấu phẩy)<input v-model.trim="filters.itemsText" placeholder="Để trống = tất cả vật tư" data-testid="cost-items"></label>
        <button type="submit" class="tb-primary" :disabled="busy" data-testid="cost-preview-btn">Xem trước tính giá vốn</button>
      </form>
      <form class="tb-filters sc-lookup" @submit.prevent="openExisting">
        <label>Hoặc mở lại đợt tính theo mã<input v-model.trim="lookupRunId" placeholder="Nhập mã đợt tính giá vốn"></label>
        <button type="submit" class="tb-secondary" :disabled="busy || !lookupRunId">Xem chi tiết</button>
      </form>
    </section>

    <p v-if="error" class="tb-notice" role="alert" data-testid="cost-error">{{ error }}</p>
    <p v-if="appliedMessage" class="tb-notice sc-ok" role="status" data-testid="cost-applied">{{ appliedMessage }}</p>

    <section v-if="run" class="tb-panel" data-testid="cost-run-panel">
      <div class="tb-section sc-run-head">
        <div>
          <h2>Đợt tính #{{ run.id }}</h2>
          <p class="tb-help">
            Trạng thái: <status-text :text="statusLabel" /> |
            Phiên bản: v{{ run.version }} |
            Nguồn dữ liệu: {{ run.sourceVersion || '-' }}
          </p>
        </div>
        <div class="sc-expiry" :class="{ 'is-expired': expired }" data-testid="cost-expiry">
          <strong v-if="run.expiresAt">Hạn xem trước (15 phút): {{ remainingText }}</strong>
          <small v-if="run.expiresAt">Hết hạn lúc {{ formatTime(run.expiresAt) }}</small>
        </div>
      </div>

      <div v-if="affectedScopes.length" class="sc-scopes" data-testid="cost-affected-scopes">
        <strong>Phạm vi liên đới ({{ affectedScopes.length }}):</strong>
        <span v-for="(scope, idx) in affectedScopes" :key="idx" class="sc-chip">{{ formatScope(scope) }}</span>
      </div>

      <div v-if="blockers.length" class="tb-notice sc-blockers" role="alert" data-testid="cost-blockers">
        <strong>Cảnh báo chặn áp dụng ({{ blockers.length }}):</strong>
        <ul>
          <li v-for="(b, idx) in blockers" :key="idx">
            <strong>{{ help(b).title || b.code || 'BLOCKER' }}</strong>: {{ b.message }}<span v-if="b.scope"> ({{ b.scope }})</span>
            <p v-if="help(b).action && !(recalcFrom && b.code === 'cost_recalc_required')" class="tb-help">{{ help(b).action }}</p>
            <router-link v-if="openingScreen(b)" class="tb-link" :to="openingScreen(b).to">{{ openingScreen(b).label }}</router-link>
          </li>
        </ul>
        <button v-if="recalcFrom" type="button" class="tb-secondary" :disabled="busy" data-testid="cost-recalc-btn" @click="previewFrom(recalcFrom)">
          Xem trước lại từ ngày {{ recalcFrom.split('-').reverse().join('/') }}
        </button>
      </div>

      <div v-if="impacts.length" class="sc-next-year" data-testid="cost-next-year">
        <h3>Tồn đầu năm sau thay đổi ({{ impacts.length }} dòng)</h3>
        <p class="tb-help">{{ impactHelp }}</p>
        <div class="sc-table-wrap">
          <table class="tb-grid">
            <thead>
              <tr>
                <th>Năm</th>
                <th>Kho</th>
                <th>Vật tư</th>
                <th>TK tồn</th>
                <th class="numeric">{{ canApply ? 'Tồn đầu đang ghi' : 'Tồn đầu trước khi áp dụng' }} (SL / GT)</th>
                <th class="numeric">Số chuyển mới (SL / GT)</th>
                <th>Kết quả</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(i, idx) in impacts" :key="idx">
                <td>{{ i.year }}</td>
                <td class="tb-nowrap">{{ i.warehouse }}</td>
                <td class="tb-nowrap">{{ i.itemCode }}</td>
                <td class="tb-nowrap">{{ i.account }}</td>
                <td class="numeric">{{ qty(i.oldQty) }} / {{ money(i.oldAmount) }}</td>
                <td class="numeric">{{ qty(i.newQty) }} / {{ money(i.newAmount) }}</td>
                <td><status-text :text="impactLabel(i)" /></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div v-if="summary" class="tb-stats sc-summary">
        <div class="tb-stat"><span>Số phạm vi tính giá</span><strong>{{ summary.scopeCount != null ? summary.scopeCount : (summary.lineCount != null ? summary.lineCount : totalRows) }}</strong></div>
        <div class="tb-stat"><span>Phát sinh / Bút toán</span><strong>{{ summary.movementCount != null ? summary.movementCount : movements.length }} / {{ summary.postingCount != null ? summary.postingCount : postings.length }}</strong></div>
        <div class="tb-stat"><span>Chênh lệch so lần trước (VND)</span><strong>{{ money(summary.totalDiffAmount != null ? summary.totalDiffAmount : summary.totalDelta) }}</strong></div>
        <div class="tb-stat"><span>Dòng giá tạm</span><strong>{{ summary.provisionalCount != null ? summary.provisionalCount : provisionalRowsCount }}</strong></div>
      </div>

      <div class="tb-tabbar" role="tablist">
        <button type="button" :aria-pressed="activeTab === 'rows'" @click="activeTab = 'rows'">Bảng tổng hợp theo TK tồn ({{ totalRows }})</button>
        <button type="button" :aria-pressed="activeTab === 'movements'" @click="activeTab = 'movements'">Chi tiết phát sinh ({{ movements.length }})</button>
        <button type="button" :aria-pressed="activeTab === 'postings'" @click="activeTab = 'postings'">Bút toán chênh lệch ({{ postings.length }})</button>
      </div>

      <div v-if="activeTab === 'rows'" class="sc-table-wrap">
        <table class="tb-grid" data-testid="cost-rows-table">
          <thead>
            <tr>
              <th>Kho</th>
              <th>Vật tư</th>
              <th>TK tồn</th>
              <th class="numeric">Tồn đầu (SL / GT)</th>
              <th class="numeric">Nhập (SL / GT)</th>
              <th class="numeric">Xuất (SL / GT)</th>
              <th class="numeric">Tồn cuối (SL / GT)</th>
              <th class="numeric">Đơn giá vốn</th>
              <th class="numeric">Chênh lần trước</th>
              <th>Trạng thái giá</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, idx) in rows" :key="row.id || idx">
              <td class="tb-nowrap">{{ row.warehouse }}</td>
              <td><span class="tb-nowrap">{{ row.itemCode || row.itemId }}</span> {{ row.itemName || '' }}</td>
              <td class="tb-nowrap">{{ row.account }}</td>
              <td class="numeric">{{ qty(row.openingQty) }} / {{ money(row.openingAmount) }}</td>
              <td class="numeric">{{ qty(row.inQty) }} / {{ money(row.inAmount) }}</td>
              <td class="numeric">{{ qty(row.outQty) }} / {{ money(row.outAmount) }}</td>
              <td class="numeric">{{ qty(row.closingQty) }} / {{ money(row.closingAmount) }}</td>
              <td class="numeric">{{ row.unitCost == null ? 'Chưa xác định' : money(row.unitCost) }}</td>
              <td class="numeric">{{ money(row.diffAmount) }}</td>
              <td><status-text :text="rowStatusLabel(row)" /></td>
            </tr>
            <tr v-if="!rows.length"><td colspan="10" class="tb-help">Không có dòng tính giá trong phạm vi này.</td></tr>
          </tbody>
        </table>
        <table-pager :page="page" :page-size="size" :total="totalRows" @change="changePage" />
      </div>

      <div v-if="activeTab === 'movements'" class="sc-table-wrap">
        <table class="tb-grid" data-testid="cost-movements-table">
          <thead>
            <tr>
              <th>Ngày</th>
              <th>Chứng từ / Dòng</th>
              <th>Loại</th>
              <th>Kho</th>
              <th>Vật tư</th>
              <th>TK tồn</th>
              <th class="numeric">Số lượng</th>
              <th class="numeric">Đơn giá vốn</th>
              <th class="numeric">Giá trị</th>
              <th>Trạng thái</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(m, idx) in movements" :key="m.movementId || m.id || idx">
              <td class="tb-nowrap">{{ m.date || '-' }}</td>
              <td class="tb-nowrap">{{ m.voucherNumber || m.voucherId || '-' }}<template v-if="m.lineId || m.line"> #{{ m.lineId || m.line }}</template></td>
              <td>{{ m.direction || m.type || '-' }}</td>
              <td class="tb-nowrap">{{ m.warehouse }}</td>
              <td class="tb-nowrap">{{ m.itemCode || m.itemId }}</td>
              <td class="tb-nowrap">{{ m.account }}</td>
              <td class="numeric">{{ qty(m.qty) }}</td>
              <td class="numeric">{{ m.unitCost == null ? 'Chưa xác định' : money(m.unitCost) }}</td>
              <td class="numeric">{{ (m.amount != null ? m.amount : m.computedAmount) == null ? '-' : money(m.amount != null ? m.amount : m.computedAmount) }}</td>
              <td><status-text :text="rowStatusLabel(m)" /></td>
            </tr>
            <tr v-if="!movements.length"><td colspan="10" class="tb-help">Chưa có chi tiết phát sinh trên trang này.</td></tr>
          </tbody>
        </table>
      </div>

      <div v-if="activeTab === 'postings'" class="sc-table-wrap">
        <table class="tb-grid" data-testid="cost-postings-table">
          <thead>
            <tr>
              <th>Ngày</th>
              <th>Chứng từ</th>
              <th>TK Nợ</th>
              <th>TK Có</th>
              <th class="numeric">Giá trị mới</th>
              <th class="numeric">Đã hạch toán</th>
              <th class="numeric">Chênh lệch ghi bổ sung</th>
              <th>Diễn giải</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(p, idx) in postings" :key="p.id || idx">
              <td class="tb-nowrap">{{ p.date || '-' }}</td>
              <td class="tb-nowrap">{{ p.voucherNumber || p.voucherId || (p.warehouse ? p.warehouse + ' / ' + (p.itemCode || p.itemId) : '-') }}</td>
              <td class="tb-nowrap">{{ p.debit || p.debitAccount || '-' }}</td>
              <td class="tb-nowrap">{{ p.credit || p.creditAccount || '-' }}</td>
              <td class="numeric">{{ money(p.amount) }}</td>
              <td class="numeric">{{ money(p.postedAmount) }}</td>
              <td class="numeric">{{ money(p.deltaAmount != null ? p.deltaAmount : p.diffAmount) }}</td>
              <td>{{ p.description || '-' }}</td>
            </tr>
            <tr v-if="!postings.length"><td colspan="8" class="tb-help">Không có bút toán chênh lệch cần ghi sổ.</td></tr>
          </tbody>
        </table>
      </div>

      <form v-if="canApply" class="tb-filters sc-apply" data-testid="cost-apply-form" @submit.prevent="apply">
        <label>Ghi chú áp dụng giá vốn
          <input v-model.trim="applyReason" maxlength="500" placeholder="Ví dụ: Chốt giá vốn tháng 03/2026" data-testid="cost-apply-reason">
        </label>
        <p v-if="pendingUpdates.length && !blockers.length" class="sc-apply-note" data-testid="cost-next-year-note">
          Áp dụng sẽ ghi lại tồn đầu năm {{ pendingYears }} cho {{ pendingUpdates.length }} dòng.
        </p>
        <div class="tb-actions">
          <button type="button" class="tb-secondary" :disabled="busy" @click="runPreview">Xem trước lại</button>
          <button type="submit" class="tb-primary" :disabled="busy || expired || blockers.length > 0" data-testid="cost-apply-btn">
            Xác nhận áp dụng và ghi sổ
          </button>
        </div>
      </form>
    </section>
  </main>
</template>

<script>
import TablePager from '@/components/TablePager'
import StatusText from '@/components/StatusText'
import { displayValue } from './catalog'
import { dateToday } from './work'
import { resendOnce } from './voucher-draft'
import { registerWorkGuard, releaseWorkGuard, voucherContext } from './voucher-session'
import {
  COST_BLOCKER_HELP,
  defaultRange,
  NEXT_YEAR_STATE_LABELS,
  nextYearImpacts,
  recalcFromDate,
  costStatusLabel,
  isPreviewExpired,
  formatRemainingTime,
  parseCostError,
  previewCostRun,
  readCostRun,
  applyCostRun
} from './stock-cost'

function parseList(text) {
  return String(text || '').split(/[,;\s]+/).map(s => s.trim()).filter(Boolean)
}

export default {
  name: 'StockCost',
  components: { TablePager, StatusText },
  data() {
    // Changing the working year reloads the page, so reading it once is enough.
    return {
      filters: {
        ...defaultRange(voucherContext().year, dateToday()),
        warehousesText: '',
        itemsText: ''
      },
      lookupRunId: this.$route.query.run || '',
      run: null,
      page: 1,
      size: 30,
      activeTab: 'rows',
      applyReason: '',
      applyRequestId: '',
      busy: false,
      error: '',
      appliedMessage: '',
      now: Date.now(),
      timer: null
    }
  },
  computed: {
    rows() {
      if (!this.run) return []
      return Array.isArray(this.run.rows) ? this.run.rows : (Array.isArray(this.run.items) ? this.run.items : [])
    },
    totalRows() {
      if (!this.run) return 0
      if (this.run.totalRows != null) return Number(this.run.totalRows)
      if (this.run.total != null) return Number(this.run.total)
      if (this.run.summary && this.run.summary.scopeCount != null) return Number(this.run.summary.scopeCount)
      if (this.run.summary && this.run.summary.lineCount != null) return Number(this.run.summary.lineCount)
      return this.rows.length
    },
    movements() { return (this.run && Array.isArray(this.run.movements)) ? this.run.movements : [] },
    postings() { return (this.run && Array.isArray(this.run.postings)) ? this.run.postings : [] },
    summary() { return (this.run && this.run.summary) || null },
    affectedScopes() { return (this.run && Array.isArray(this.run.affectedScopes)) ? this.run.affectedScopes : [] },
    blockers() {
      if (!this.run || !Array.isArray(this.run.blockers)) return []
      return this.run.blockers.map(b => typeof b === 'string' ? { code: '', message: b } : b)
    },
    recalcFrom() { return recalcFromDate(this.blockers) },
    impacts() { return nextYearImpacts(this.run) },
    pendingUpdates() { return this.impacts.filter(i => i.state === 'update') },
    pendingYears() { return Array.from(new Set(this.pendingUpdates.map(i => i.year))).join(', ') },
    impactHelp() {
      if (!this.canApply) return 'Đối chiếu số chuyển sang năm sau của đợt tính này.'
      return this.blockers.length
        ? 'Chưa cập nhật được cho đến khi xử lý xong các cảnh báo chặn.'
        : 'Khi xác nhận áp dụng, tồn đầu năm sau được ghi lại theo cột Số chuyển mới.'
    },
    provisionalRowsCount() {
      return this.rows.filter(r => r.provisional || r.status === 'provisional').length
    },
    expired() {
      return Boolean(this.run && this.run.state !== 'applied' && this.run.state !== 'posted' && isPreviewExpired(this.run.expiresAt, this.now))
    },
    remainingText() {
      return this.run && this.run.expiresAt ? formatRemainingTime(this.run.expiresAt, this.now) : ''
    },
    statusLabel() {
      if (!this.run) return ''
      if (this.expired) return costStatusLabel('stale')
      return costStatusLabel(this.run.state, Boolean(this.run.provisional))
    },
    canApply() {
      return Boolean(this.run && this.run.state === 'preview')
    },
    dirty() {
      return Boolean(this.canApply && this.applyReason && !this.expired)
    }
  },
  created() {
    registerWorkGuard(this.mayLeave)
    this.timer = setInterval(() => { this.now = Date.now() }, 1000)
    if (this.lookupRunId) this.openExisting()
  },
  beforeDestroy() {
    releaseWorkGuard(this.mayLeave)
    if (this.timer) clearInterval(this.timer)
  },
  methods: {
    help(blocker) { return COST_BLOCKER_HELP[blocker.code] || {} },
    // Where the missing opening is declared. A code with old cards only is not on the opening screen, and the
    // server sentence then names the item catalogue.
    openingScreen(blocker) {
      if (blocker.code !== 'opening_missing') return null
      return String(blocker.message).includes('Quản lý vật tư')
        ? { label: 'Mở Quản lý vật tư', to: { path: '/dm-vatu-hanghoa' }}
        : { label: 'Mở màn Số dư đầu kỳ', to: { path: '/portal/opening', query: { tab: 'stock' }}}
    },
    impactLabel(impact) {
      if (impact.state === 'update' && this.run && this.run.state === 'applied') return 'Đã cập nhật'
      if (impact.state === 'update' && this.blockers.length) return 'Chưa cập nhật'
      return NEXT_YEAR_STATE_LABELS[impact.state] || impact.state
    },
    money(v) { return displayValue('amount', v) },
    qty(v) { return displayValue('quantity', v) },
    rowStatusLabel(row) {
      if (row.status === null && row.costStatus === null) return 'Chưa tính được'
      return costStatusLabel(row.status || row.costStatus || 'official', Boolean(row.provisional))
    },
    formatTime(iso) {
      return iso ? new Date(iso).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : ''
    },
    formatScope(scope) {
      if (typeof scope === 'string') return scope
      return [scope.warehouse && ('Kho ' + scope.warehouse), scope.itemCode || scope.itemId, scope.account && ('TK ' + scope.account), scope.period].filter(Boolean).join(' / ')
    },
    mayLeave() {
      return !this.dirty || window.confirm('Đang có bản xem trước tính giá vốn chưa áp dụng. Bạn muốn rời màn hình?')
    },
    async runPreview() {
      if (this.busy) return
      this.busy = true
      this.error = ''
      this.appliedMessage = ''
      this.page = 1
      this.applyRequestId = ''
      try {
        this.run = await previewCostRun({
          from: this.filters.from,
          to: this.filters.to,
          warehouseIds: parseList(this.filters.warehousesText),
          itemIds: parseList(this.filters.itemsText),
          page: this.page,
          size: this.size
        })
        this.now = Date.now()
      } catch (e) {
        const parsed = parseCostError(e, 'Không xem trước được tính giá vốn.')
        this.error = parsed.message
      } finally {
        this.busy = false
      }
    },
    previewFrom(date) {
      this.filters.from = date
      return this.runPreview()
    },
    async openExisting() {
      if (this.busy || !this.lookupRunId) return
      this.busy = true
      this.error = ''
      this.appliedMessage = ''
      try {
        this.run = await readCostRun(this.lookupRunId, { page: this.page, size: this.size })
        this.now = Date.now()
      } catch (e) {
        const parsed = parseCostError(e, 'Không tải được chi tiết đợt tính giá vốn.')
        this.error = parsed.message
      } finally {
        this.busy = false
      }
    },
    async changePage(nextPage) {
      if (!this.run || this.busy) return
      this.page = nextPage
      this.busy = true
      this.error = ''
      try {
        this.run = await readCostRun(this.run.id, { page: nextPage, size: this.size })
      } catch (e) {
        this.error = parseCostError(e, 'Không tải được trang tiếp theo.').message
      } finally {
        this.busy = false
      }
    },
    async apply() {
      if (this.busy || !this.canApply || this.expired || this.blockers.length > 0) return
      if (!this.applyRequestId) this.applyRequestId = crypto.randomUUID()
      this.busy = true
      this.error = ''
      this.appliedMessage = ''
      try {
        const result = await resendOnce(() => applyCostRun(this.run.id, {
          requestId: this.applyRequestId,
          version: this.run.version,
          sourceVersion: this.run.sourceVersion,
          reason: this.applyReason
        }))
        this.applyRequestId = ''
        this.appliedMessage = 'Đã áp dụng và ghi sổ giá vốn thành công (' + (result.changedCount != null ? result.changedCount + ' bút toán/dòng' : 'đã ghi nhận') + ').'
        this.run = await readCostRun(this.run.id, { page: this.page, size: this.size })
      } catch (e) {
        const parsed = parseCostError(e, 'Không áp dụng được đợt tính giá vốn.')
        this.error = parsed.message
        if (parsed.code === 'preview_stale') {
          this.applyRequestId = ''
        }
      } finally {
        this.busy = false
      }
    }
  }
}
</script>

<style scoped>
.sc-run-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start; gap: 12px; }
.sc-expiry { text-align: right; display: grid; gap: 2px; font-size: 13.5px; }
.sc-expiry.is-expired { color: var(--tb-seal-text); }
.sc-scopes { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 8px 20px; font-size: 13.5px; }
.sc-chip { padding: 2px 10px; border: 1px solid var(--tb-line); border-radius: 999px; background: var(--tb-tint); }
.sc-blockers ul { margin: 6px 0 0; padding-left: 18px; }
.sc-blockers li + li { margin-top: 14px; }
.sc-blockers li .tb-help { margin: 4px 0; }
.sc-blockers button { margin-top: 10px; }
.sc-next-year { padding: 8px 20px; }
.sc-next-year h3 { margin: 0 0 4px; font-size: 15px; }
.sc-apply-note { flex-basis: 100%; margin: 0; font-weight: 600; }
.sc-ok { color: var(--tb-ok); font-weight: 600; }
.sc-table-wrap { overflow-x: auto; }
.sc-apply { justify-content: space-between; border-top: 1px solid var(--tb-line); }
.sc-apply label { flex: 1 1 260px; display: grid; gap: 4px; }
</style>
