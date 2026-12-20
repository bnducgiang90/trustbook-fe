<template>
  <main class="tb-page renumber">
    <header class="tb-heading">
      <div>
        <h1>Đánh số lại chứng từ</h1>
        <p class="tb-help">
          MST <strong class="tb-mst">{{ context.mst }}</strong> · Năm {{ year }} ·
          Chỉ xếp lại chứng từ đã ghi sổ trong các tháng mở liên tiếp; giữ nguyên số đã cấp của phiếu nháp, chờ duyệt, đã duyệt, trả lại, mở lại và phiếu ký ràng buộc số.
        </p>
      </div>
      <div class="tb-actions">
        <router-link class="tb-secondary" to="/portal/documents">Sổ chứng từ</router-link>
        <router-link class="tb-secondary" to="/portal/periods">Khóa sổ theo kỳ</router-link>
      </div>
    </header>

    <div class="tb-tabbar" role="tablist" aria-label="Khu vực đánh số lại">
      <button type="button" :aria-pressed="area === 'preview'" data-testid="renumber-tab-preview" @click="area = 'preview'">1. Xem trước &amp; nộp duyệt</button>
      <button type="button" :aria-pressed="area === 'inbox'" data-testid="renumber-tab-inbox" @click="openArea('inbox')">2. Hộp duyệt &amp; áp dụng</button>
      <button type="button" :aria-pressed="area === 'history'" data-testid="renumber-tab-history" @click="openArea('history')">3. Lịch sử đánh số lại</button>
    </div>

    <p v-if="error" class="tb-notice" role="alert" data-testid="renumber-error">{{ error }}</p>
    <p v-if="notice" class="tb-notice rn-ok" role="status" data-testid="renumber-notice">{{ notice }}</p>

    <!-- AREA 1: PREVIEW & SUBMIT -->
    <section v-if="area === 'preview'" class="tb-panel" data-testid="renumber-area-preview">
      <div class="tb-section"><h2>Thiết lập phạm vi xem trước</h2></div>
      <form class="rn-form" @submit.prevent="doPreview">
        <div class="tb-filters">
          <label>Năm<input v-model.number="year" type="number" min="2000" max="2100" required data-testid="rn-year"></label>
          <label>Từ tháng<select v-model.number="fromMonth" data-testid="rn-from-month"><option v-for="m in 12" :key="m" :value="m">Tháng {{ m }}</option></select></label>
          <label>Đến tháng<select v-model.number="toMonth" data-testid="rn-to-month"><option v-for="m in 12" :key="m" :value="m" :disabled="m < fromMonth">Tháng {{ m }}</option></select></label>
          <label>Chế độ<select v-model="mode" data-testid="rn-mode"><option v-for="item in RENUMBER_MODES" :key="item.value" :value="item.value">{{ item.label }}</option></select></label>
        </div>

        <fieldset class="rn-series" :disabled="mode === 'book'">
          <legend>Ký hiệu dãy chứng từ (PN dùng chung cho 2 nguồn Nhập vật tư và Mua hàng; UNC là dãy riêng)</legend>
          <p v-if="mode === 'book'" class="tb-help">Chế độ chỉ đánh lại STT ghi sổ áp dụng cho toàn bộ chứng từ đã ghi sổ trong khoảng tháng mở của năm, không lọc riêng một ký hiệu.</p>
          <div class="rn-series-grid">
            <label v-for="s in RENUMBER_SERIES" :key="s.code" class="rn-check">
              <input v-model="codes" type="checkbox" :value="s.code">
              <span>{{ s.label }}</span>
            </label>
          </div>
        </fieldset>

        <label class="rn-reason">Lý do đánh số lại (bắt buộc, lưu bất biến vào bản duyệt và lịch sử)
          <input v-model.trim="reason" maxlength="500" required placeholder="Ví dụ: Đánh lại số chứng từ tháng 01-03 sau khi hủy nháp" data-testid="rn-reason">
        </label>

        <div class="tb-actions">
          <button type="submit" class="tb-primary" :disabled="busy || !reason || (mode !== 'book' && !codes.length)" data-testid="rn-preview-btn">
            Xem trước đánh số lại
          </button>
        </div>
      </form>
    </section>

    <!-- AREA 2: APPROVAL INBOX & APPLY -->
    <section v-if="area === 'inbox'" class="tb-panel" data-testid="renumber-area-inbox">
      <div class="tb-section">
        <h2>Hộp duyệt &amp; áp dụng</h2>
        <button type="button" class="tb-secondary" :disabled="busy" @click="loadRuns">Tải lại danh sách</button>
      </div>
      <form class="rn-lookup" @submit.prevent="openById">
        <label>Mở đợt theo mã<input v-model.trim="lookupId" placeholder="Nhập mã đợt đánh số lại" data-testid="rn-lookup-id"></label>
        <button type="submit" class="tb-secondary" :disabled="busy || !lookupId">Mở chi tiết</button>
      </form>
      <table class="tb-grid" data-testid="rn-inbox-table">
        <thead>
          <tr>
            <th>Mã đợt</th>
            <th>Phạm vi</th>
            <th>Chế độ / Dãy</th>
            <th>Người lập</th>
            <th>Lý do</th>
            <th>Hạn 15 phút</th>
            <th>Trạng thái</th>
            <th>Thao tác</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in inboxRuns" :key="item.id">
            <td>{{ item.id }}</td>
            <td>Năm {{ item.year }} (T{{ item.fromMonth }}-T{{ item.toMonth }})</td>
            <td>{{ item.mode }} {{ (item.codes || []).join(', ') }}</td>
            <td>{{ item.createdByName || item.createdBy || '-' }}</td>
            <td>{{ item.reason }}</td>
            <td>{{ remainingFor(item) }}</td>
            <td><status-text :text="stateLabel(item)" /></td>
            <td><button type="button" class="tb-link" @click="selectRun(item.id)">Mở xử lý</button></td>
          </tr>
          <tr v-if="!inboxRuns.length"><td colspan="8" class="tb-help">Chưa có đợt chờ duyệt hoặc chờ áp dụng. Bạn có thể mở theo mã đợt ở trên.</td></tr>
        </tbody>
      </table>
    </section>

    <!-- AREA 3: HISTORY -->
    <section v-if="area === 'history'" class="tb-panel" data-testid="renumber-area-history">
      <div class="tb-section">
        <h2>Lịch sử đánh số lại chứng từ</h2>
        <button type="button" class="tb-secondary" :disabled="busy" @click="loadRuns">Tải lại</button>
      </div>
      <form class="rn-lookup" @submit.prevent="openById">
        <label>Tra cứu lịch sử theo mã đợt<input v-model.trim="lookupId" placeholder="Nhập mã đợt"></label>
        <button type="submit" class="tb-secondary" :disabled="busy || !lookupId">Xem lịch sử</button>
      </form>
      <table class="tb-grid" data-testid="rn-history-table">
        <thead>
          <tr>
            <th>Mã đợt</th>
            <th>Phạm vi</th>
            <th>Người lập</th>
            <th>Người duyệt</th>
            <th>Lý do</th>
            <th>Trạng thái</th>
            <th>Số phiếu đổi</th>
            <th>Chi tiết</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in historyRuns" :key="item.id">
            <td>{{ item.id }}</td>
            <td>Năm {{ item.year }} (T{{ item.fromMonth }}-T{{ item.toMonth }})</td>
            <td>{{ item.createdByName || item.createdBy || '-' }}</td>
            <td>{{ item.approvedByName || item.approvedBy || '-' }}</td>
            <td>{{ item.reason }}</td>
            <td><status-text :text="stateLabel(item)" /></td>
            <td class="numeric">{{ item.changedCount != null ? item.changedCount : '-' }}</td>
            <td><button type="button" class="tb-link" @click="selectRun(item.id)">Xem đối chiếu</button></td>
          </tr>
          <tr v-if="!historyRuns.length"><td colspan="8" class="tb-help">Chưa có lịch sử đánh số lại trong năm {{ year }}.</td></tr>
        </tbody>
      </table>
    </section>

    <!-- SELECTED RUN DETAIL PANEL -->
    <section v-if="run" class="tb-panel rn-detail" data-testid="renumber-run-detail">
      <div class="tb-section rn-detail-head">
        <div>
          <h2>Đợt đánh số #{{ run.id }}</h2>
          <p class="tb-help">
            Trạng thái: <status-text :text="stateLabel(run)" /> |
            Phiên bản: v{{ run.version }} |
            Nguồn: {{ run.sourceVersion || '-' }} |
            Người lập: {{ run.createdByName || run.createdBy || '-' }}
            <template v-if="run.approvedBy || run.approvedByName"> | Người duyệt: {{ run.approvedByName || run.approvedBy }}</template>
          </p>
          <p v-if="run.reason" class="tb-help">Lý do: <strong>{{ run.reason }}</strong></p>
          <p v-if="run.restoreOfRunId || run.recoveryOfRunId" class="tb-help">Phục hồi từ đợt: <strong>{{ run.restoreOfRunId || run.recoveryOfRunId }}</strong></p>
        </div>
        <div v-if="run.expiresAt && !['applied', 'rejected'].includes(run.state)" class="rn-expiry" :class="{ 'is-expired': runExpired }" data-testid="rn-expiry">
          <strong>Hạn 15 phút (tính từ lúc tạo, không gia hạn khi duyệt):</strong>
          <span>{{ remainingFor(run) }}</span>
        </div>
      </div>

      <div v-if="runBlockers.length" class="tb-notice rn-blockers" role="alert" data-testid="rn-blockers">
        <strong>Lỗi cản trở ({{ runBlockers.length }}):</strong>
        <ul>
          <li v-for="(b, idx) in runBlockers" :key="idx">{{ b.code ? b.code + ': ' : '' }}{{ b.message }}</li>
        </ul>
      </div>

      <div v-if="run.summary" class="tb-stats">
        <div class="tb-stat"><span>Chứng từ đổi số</span><strong>{{ summaryChangedCount }}</strong></div>
        <div class="tb-stat"><span>Số giữ chỗ</span><strong>{{ summaryReservedCount }}</strong></div>
        <div class="tb-stat"><span>Phiếu bỏ qua</span><strong>{{ summarySkippedCount }}</strong></div>
      </div>

      <div v-if="reservedNumbers.length" class="rn-reserved" data-testid="rn-reserved">
        <strong>Số giữ chỗ được bảo toàn (nháp / chờ duyệt / đã duyệt / trả lại / mở lại / ký ràng buộc số):</strong>
        <span v-for="(item, idx) in reservedNumbers" :key="idx" class="rn-chip">
          {{ typeof item === 'string' ? item : (item.number + (item.reason ? ' (' + item.reason + ')' : '')) }}
        </span>
      </div>

      <div class="rn-table-wrap">
        <table class="tb-grid" data-testid="rn-lines-table">
          <thead>
            <tr>
              <th>ID chứng từ</th>
              <th>Ngày</th>
              <th>Nguồn / Dãy</th>
              <th>Số cũ</th>
              <th>Số mới</th>
              <th>STT cũ</th>
              <th>STT mới</th>
              <th>Trạng thái / Lý do bỏ qua</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(line, idx) in rows" :key="line.voucherId || line.headerId || line.sourceId || line.id || idx">
              <td>{{ line.voucherId || line.headerId || line.sourceId || line.id || '-' }}</td>
              <td>{{ line.date || line.voucherDate || '-' }}</td>
              <td>{{ lineSourceLabel(line) }}</td>
              <td>{{ line.oldNumber || '-' }}</td>
              <td><strong>{{ line.newNumber || '-' }}</strong></td>
              <td>{{ lineOldBook(line) }}</td>
              <td><strong>{{ lineNewBook(line) }}</strong></td>
              <td>{{ lineStatusReason(line) }}</td>
            </tr>
            <tr v-if="!rows.length"><td colspan="8" class="tb-help">Không có dòng chứng từ trong bản xem trước.</td></tr>
          </tbody>
        </table>
        <table-pager :page="page" :page-size="size" :total="totalRows" @change="changePage" />
      </div>

      <!-- ACTION BAR BY STATE -->
      <div class="rn-actions" data-testid="rn-action-bar">
        <template v-if="run.state === 'preview'">
          <button type="button" class="tb-primary" :disabled="busy || !allowSubmit" data-testid="rn-submit-btn" @click="doSubmit">
            Nộp duyệt đợt đánh số lại
          </button>
        </template>

        <template v-else-if="run.state === 'pending'">
          <p v-if="makerSelf" class="tb-notice" role="status" data-testid="rn-self-approve-block">
            Bạn là người lập đợt đánh số này nên không thể tự duyệt. Cần một người có quyền duyệt khác phê duyệt.
          </p>
          <div v-else-if="allowApprove" class="rn-decision-box" data-testid="rn-decision-box">
            <label>Ghi chú phê duyệt / lý do từ chối
              <input v-model.trim="decisionNote" maxlength="500" placeholder="Nhập ghi chú quyết định (bắt buộc khi từ chối)" data-testid="rn-decision-note">
            </label>
            <div class="tb-actions">
              <button type="button" class="tb-primary" :disabled="busy" data-testid="rn-approve-btn" @click="doDecision('approve')">Phê duyệt</button>
              <button type="button" class="tb-secondary" :disabled="busy || !decisionNote" data-testid="rn-reject-btn" @click="doDecision('reject')">Từ chối</button>
            </div>
          </div>
        </template>

        <template v-else-if="run.state === 'approved'">
          <p v-if="!allowApply && !runExpired" class="tb-help" data-testid="rn-only-maker-apply">
            Chỉ người lập đợt đánh số này mới được áp dụng bản đã duyệt còn hạn.
          </p>
          <button v-else type="button" class="tb-primary" :disabled="busy || !allowApply" data-testid="rn-apply-btn" @click="doApply">
            Áp dụng đánh số lại
          </button>
        </template>
      </div>

      <div v-if="decisions.length" class="rn-decisions" data-testid="rn-decisions-log">
        <h3>Nhật ký quyết định &amp; áp dụng</h3>
        <ol>
          <li v-for="(ev, idx) in decisions" :key="ev.id || idx">
            <strong>{{ ev.decision || ev.action }}</strong> · {{ ev.actorName || ev.actor }} · {{ formatTime(ev.at) }}
            <span v-if="ev.decisionNote || ev.note || ev.reason"> - {{ ev.decisionNote || ev.note || ev.reason }}</span>
          </li>
        </ol>
      </div>
    </section>
  </main>
</template>

<script>
import TablePager from '@/components/TablePager'
import StatusText from '@/components/StatusText'
import { resendOnce } from './voucher-draft'
import { voucherContext, registerWorkGuard, releaseWorkGuard } from './voucher-session'
import {
  RENUMBER_MODES,
  RENUMBER_STATES,
  RENUMBER_SERIES,
  isRenumberExpired,
  renumberRemainingText,
  canSubmitRun,
  canApproveRun,
  canApplyRun,
  isMaker,
  parseRenumberError,
  previewRenumber,
  submitRenumber,
  decideRenumber,
  applyRenumber,
  readRenumber,
  listRenumberRuns
} from './voucher-renumber'

export default {
  name: 'VoucherRenumber',
  components: { TablePager, StatusText },
  data() {
    const ctx = voucherContext()
    return {
      RENUMBER_MODES,
      RENUMBER_SERIES,
      context: ctx,
      area: 'preview',
      year: Number(ctx.year) || new Date().getFullYear(),
      fromMonth: 1,
      toMonth: new Date().getMonth() + 1,
      mode: 'number',
      codes: ['PN'],
      reason: '',
      lookupId: this.$route.query.id || '',
      decisionNote: '',
      runs: [],
      run: null,
      page: 1,
      size: 30,
      busy: false,
      error: '',
      notice: '',
      actionRequestId: '',
      now: Date.now(),
      timer: null
    }
  },
  computed: {
    rows() {
      if (!this.run) return []
      return Array.isArray(this.run.rows) ? this.run.rows : (Array.isArray(this.run.lines) ? this.run.lines : [])
    },
    totalRows() {
      if (!this.run) return 0
      if (this.run.totalRows != null) return Number(this.run.totalRows)
      if (this.run.total != null) return Number(this.run.total)
      if (this.run.summary && this.run.summary.totalCount != null) return Number(this.run.summary.totalCount)
      return this.rows.length
    },
    summaryChangedCount() {
      const s = this.run && this.run.summary
      if (s && s.changedCount != null) return Number(s.changedCount)
      if (s && s.changeCount != null) return Number(s.changeCount)
      return this.rows.filter(r => r.action === 'renumber' || r.action === 'change').length
    },
    summaryReservedCount() {
      const s = this.run && this.run.summary
      if (s && s.reservedCount != null) return Number(s.reservedCount)
      return this.reservedRows.length
    },
    summarySkippedCount() {
      const s = this.run && this.run.summary
      if (s && s.skippedCount != null) return Number(s.skippedCount)
      if (s && s.skipCount != null) return Number(s.skipCount)
      return this.skippedRows.length
    },
    runBlockers() {
      if (!this.run || !Array.isArray(this.run.blockers)) return []
      return this.run.blockers.map(b => typeof b === 'string' ? { code: '', message: b } : b)
    },
    reservedNumbers() {
      if (!this.run) return []
      if (Array.isArray(this.run.reservedNumbers)) return this.run.reservedNumbers
      return this.reservedRows.map(r => ({ number: r.oldNumber || r.number, reason: r.reason || r.reservedReason || r.skipReason }))
    },
    reservedRows() { return this.rows.filter(r => r.action === 'reserve' || r.reserved === true) },
    skippedRows() { return this.rows.filter(r => r.action === 'skip' || Boolean(r.skipReason)) },
    decisions() {
      if (!this.run) return []
      return Array.isArray(this.run.decisions) ? this.run.decisions : (Array.isArray(this.run.history) ? this.run.history : [])
    },
    inboxRuns() { return this.runs.filter(r => ['pending', 'approved'].includes(r.state)) },
    historyRuns() { return this.runs.filter(r => ['applied', 'rejected', 'expired'].includes(r.state) || isRenumberExpired(r, this.now)) },
    runExpired() { return isRenumberExpired(this.run, this.now) },
    makerSelf() { return isMaker(this.run, this.context.owner) },
    allowSubmit() { return canSubmitRun(this.run, this.now) },
    allowApprove() { return canApproveRun(this.run, this.context.owner, this.now) },
    allowApply() { return canApplyRun(this.run, this.context.owner, this.now) },
    dirty() { return Boolean(this.run && this.run.state === 'preview' && !this.runExpired) }
  },
  created() {
    registerWorkGuard(this.mayLeave)
    this.timer = setInterval(() => { this.now = Date.now() }, 1000)
    if (this.lookupId) this.selectRun(this.lookupId)
  },
  beforeDestroy() {
    releaseWorkGuard(this.mayLeave)
    if (this.timer) clearInterval(this.timer)
  },
  methods: {
    stateLabel(item) {
      if (!item) return ''
      if (isRenumberExpired(item, this.now)) return RENUMBER_STATES.expired
      return RENUMBER_STATES[item.state] || item.state
    },
    lineSourceLabel(line) {
      const parts = [line.series || line.kindCode, line.sourceLabel || line.sourceType || line.source].filter(Boolean)
      return parts.length ? parts.join(' · ') : '-'
    },
    lineOldBook(line) {
      if (line.oldBookNumber != null) return line.oldBookNumber
      if (line.oldStt != null) return line.oldStt
      return '-'
    },
    lineNewBook(line) {
      if (line.newBookNumber != null) return line.newBookNumber
      if (line.newStt != null) return line.newStt
      return '-'
    },
    lineStatusReason(line) {
      if (line.reason) return line.reason
      if (line.skipReason) return line.skipReason
      if (line.reservedReason) return line.reservedReason
      if (line.reserved) return 'Giữ chỗ'
      if (line.action === 'skip') return 'Bỏ qua'
      if (line.action === 'blocked') return 'Bị chặn'
      if (line.action === 'reserve') return 'Giữ chỗ'
      return 'Đổi số'
    },
    remainingFor(item) {
      return renumberRemainingText(item, this.now)
    },
    formatTime(iso) {
      return iso ? new Date(iso).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : ''
    },
    mayLeave() {
      return !this.dirty || window.confirm('Bản xem trước đánh số lại chưa được nộp duyệt. Bạn muốn rời màn hình?')
    },
    openArea(nextArea) {
      this.area = nextArea
      this.loadRuns()
    },
    async loadRuns() {
      if (this.busy) return
      this.busy = true
      this.error = ''
      try {
        const res = await listRenumberRuns({ year: this.year, page: 1, size: 50 })
        this.runs = Array.isArray(res) ? res : (res && (res.items || res.rows)) || []
      } catch (e) {
        this.error = parseRenumberError(e, 'Không tải được danh sách đợt đánh số lại.').message
      } finally {
        this.busy = false
      }
    },
    async selectRun(id) {
      if (!id || this.busy) return
      this.busy = true
      this.error = ''
      this.notice = ''
      this.page = 1
      this.actionRequestId = ''
      try {
        this.run = await readRenumber(id, { page: 1, size: this.size })
        this.now = Date.now()
      } catch (e) {
        this.error = parseRenumberError(e, 'Không tải được chi tiết đợt đánh số lại.').message
      } finally {
        this.busy = false
      }
    },
    openById() {
      if (this.lookupId) this.selectRun(this.lookupId)
    },
    async changePage(nextPage) {
      if (!this.run || this.busy) return
      this.page = nextPage
      this.busy = true
      try {
        this.run = await readRenumber(this.run.id, { page: nextPage, size: this.size })
      } catch (e) {
        this.error = parseRenumberError(e, 'Không tải được trang tiếp theo.').message
      } finally {
        this.busy = false
      }
    },
    async doPreview() {
      if (this.busy) return
      this.busy = true
      this.error = ''
      this.notice = ''
      this.page = 1
      this.actionRequestId = ''
      try {
        this.run = await previewRenumber({
          year: this.year,
          fromMonth: this.fromMonth,
          toMonth: this.toMonth,
          mode: this.mode,
          codes: this.codes,
          reason: this.reason,
          page: 1,
          size: this.size
        })
        this.now = Date.now()
      } catch (e) {
        this.error = parseRenumberError(e, 'Không tạo được bản xem trước đánh số lại.').message
      } finally {
        this.busy = false
      }
    },
    async doSubmit() {
      if (this.busy || !this.allowSubmit) return
      if (!this.actionRequestId) this.actionRequestId = crypto.randomUUID()
      this.busy = true
      this.error = ''
      this.notice = ''
      try {
        await resendOnce(() => submitRenumber(this.run.id, {
          requestId: this.actionRequestId,
          version: this.run.version,
          sourceVersion: this.run.sourceVersion,
          reason: this.run.reason || this.reason
        }))
        this.actionRequestId = ''
        this.run = await readRenumber(this.run.id, { page: this.page, size: this.size })
        this.notice = 'Đã nộp duyệt đợt đánh số lại #' + this.run.id + '. Chờ người duyệt khác phê duyệt trước khi hết hạn 15 phút.'
      } catch (e) {
        const parsed = parseRenumberError(e, 'Chưa nộp duyệt được.')
        this.error = parsed.message
        if (parsed.code === 'preview_stale' || parsed.code === 'version_conflict') this.actionRequestId = ''
      } finally {
        this.busy = false
      }
    },
    async doDecision(decision) {
      if (this.busy || !this.allowApprove) return
      if (decision === 'reject' && !String(this.decisionNote || '').trim()) {
        this.error = 'Cần nhập lý do từ chối.'
        return
      }
      if (!this.actionRequestId) this.actionRequestId = crypto.randomUUID()
      this.busy = true
      this.error = ''
      this.notice = ''
      try {
        await resendOnce(() => decideRenumber(this.run.id, {
          requestId: this.actionRequestId,
          version: this.run.version,
          sourceVersion: this.run.sourceVersion,
          decision,
          decisionNote: this.decisionNote
        }))
        this.actionRequestId = ''
        this.decisionNote = ''
        this.run = await readRenumber(this.run.id, { page: this.page, size: this.size })
        this.notice = decision === 'approve'
          ? 'Đã phê duyệt đợt #' + this.run.id + '. Người lập có thể áp dụng trước khi hết hạn 15 phút ban đầu.'
          : 'Đã từ chối đợt #' + this.run.id + '.'
      } catch (e) {
        const parsed = parseRenumberError(e, 'Chưa ghi nhận được quyết định.')
        this.error = parsed.message
        if (parsed.code === 'preview_stale' || parsed.code === 'version_conflict') this.actionRequestId = ''
      } finally {
        this.busy = false
      }
    },
    async doApply() {
      if (this.busy || !this.allowApply) return
      if (!this.actionRequestId) this.actionRequestId = crypto.randomUUID()
      this.busy = true
      this.error = ''
      this.notice = ''
      try {
        const res = await resendOnce(() => applyRenumber(this.run.id, {
          requestId: this.actionRequestId,
          version: this.run.version,
          sourceVersion: this.run.sourceVersion,
          reason: this.run.reason || this.reason
        }))
        this.actionRequestId = ''
        this.run = await readRenumber(this.run.id, { page: this.page, size: this.size })
        this.notice = 'Đã áp dụng đánh số lại thành công (' + (res && res.changedCount != null ? res.changedCount + ' chứng từ' : 'đã đồng bộ') + ').'
      } catch (e) {
        const parsed = parseRenumberError(e, 'Chưa áp dụng được đợt đánh số lại.')
        this.error = parsed.message
        if (parsed.code === 'preview_stale' || parsed.code === 'version_conflict') this.actionRequestId = ''
      } finally {
        this.busy = false
      }
    }
  }
}
</script>

<style scoped>
.rn-form { display: grid; gap: 14px; padding: 12px 20px 18px; }
.rn-series { border: 1px solid var(--tb-line); border-radius: var(--tb-radius); padding: 10px 14px; }
.rn-series legend { font-weight: 600; padding: 0 6px; }
.rn-series-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 6px 14px; margin-top: 6px; }
.rn-check { display: inline-flex; align-items: center; gap: 8px; font-size: 13.5px; }
.rn-reason { display: grid; gap: 6px; }
.rn-lookup { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 10px; padding: 8px 20px 12px; }
.rn-detail-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start; gap: 12px; }
.rn-expiry { display: grid; gap: 2px; text-align: right; font-size: 13.5px; }
.rn-expiry.is-expired { color: var(--tb-seal-text); }
.rn-blockers ul { margin: 6px 0 0; padding-left: 18px; }
.rn-reserved { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 8px 20px; font-size: 13.5px; }
.rn-chip { padding: 2px 10px; border: 1px solid var(--tb-line); border-radius: 999px; background: var(--tb-tint); }
.rn-table-wrap { overflow-x: auto; }
.rn-actions { padding: 14px 20px; border-top: 1px solid var(--tb-line); display: grid; gap: 10px; }
.rn-decision-box { display: grid; gap: 10px; }
.rn-decision-box label { display: grid; gap: 4px; }
.rn-decisions { padding: 8px 20px 16px; }
.rn-ok { color: var(--tb-ok); font-weight: 600; }
</style>
