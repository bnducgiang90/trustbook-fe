<template>
  <main class="tb-page">
    <header class="tb-heading"><div><router-link to="/portal/documents">Sổ chứng từ</router-link><h1>Duyệt chứng từ</h1><p>MST {{ context.mst }} · Năm {{ context.year }}</p></div>
      <button class="tb-secondary" :disabled="busy" @click="load">Tải lại</button></header>
    <p v-if="error" class="tb-notice" role="alert">{{ error }}</p>
    <section class="tb-panel"><label>Trạng thái <select v-model="filter"><option value="">Tất cả</option><option v-for="state in ['pending','approved','returned','posted']" :key="state" :value="state">{{ labels[state] }}</option></select></label><table class="tb-grid"><thead><tr><th>Ngày</th><th>Chứng từ</th><th>Số chứng từ</th><th>STT ghi sổ</th><th>Trạng thái</th></tr></thead>
      <tbody><tr v-for="row in visibleRows" :key="row.id"><td class="review-nowrap">{{ row.day }}</td><td><button class="tb-link" @click="selected=row.id; reason=''">{{ row.title }}</button></td><td>{{ row.voucher_number || 'Chưa cấp' }}</td><td>{{ row.stt_gs != null ? row.stt_gs : 'Chưa cấp' }}</td><td><status-text :text="labels[row.state]" /><status-text v-if="awaitingInvoice(row)" tag="small" class="review-line" text="Chờ phát hành" /></td></tr></tbody></table>
      <p v-if="!busy && !visibleRows.length">Chưa có chứng từ trong năm làm việc.</p></section>
    <section v-if="detail" class="tb-panel"><h2>{{ detail.title }}</h2><p>{{ detail.day }} · {{ labels[detail.state] }}<template v-if="awaitingInvoice(detail)"> · <status-text text="Chờ phát hành" /></template></p>
      <p>Số chứng từ: {{ detail.voucher_number || (detail.signing_required && detail.state === 'approved' && !detail.signed_by ? 'Chờ ký cấp hai' : 'Chưa cấp (cấp khi duyệt)') }}</p>
      <p>STT ghi sổ: {{ detail.stt_gs != null ? detail.stt_gs : 'Chưa cấp (cấp khi ghi sổ)' }}</p>
      <ul v-if="warnings.length" class="tb-notice review-warnings" role="status"><li v-for="(warning,i) in warnings" :key="i">{{ warning.message }}</li></ul>
      <table class="tb-grid"><thead><tr><th>Nợ</th><th>Có</th><th>Số tiền (VND)</th><th>Diễn giải</th></tr></thead><tbody>
        <tr v-for="(line,index) in detail.body.entries" :key="index"><td>{{ line.debit }}<small v-if="line.chiTietNo" class="review-line review-object">{{ objectText(line.debit, line.chiTietNo) }}</small></td><td>{{ line.credit }}<small v-if="line.chiTietCo" class="review-line review-object">{{ objectText(line.credit, line.chiTietCo) }}</small></td><td>{{ money(line.amount) }}</td><td>{{ line.memo }}</td></tr></tbody></table>
      <details><summary>Thông tin chứng từ gửi duyệt</summary><pre>{{ JSON.stringify(detail.body,null,2) }}</pre></details>
      <div v-if="problems.length" class="tb-notice" role="alert" data-testid="review-problems">
        <p v-for="(problem,i) in problems" :key="i">{{ problem }}</p>
        <strong>{{ remedy }}</strong>
      </div>
      <div v-if="detail.may_review && detail.state==='pending'" class="tb-actions">
        <label>Lý do trả lại<input v-model.trim="reason" maxlength="500"></label>
        <button class="tb-secondary" :disabled="busy || !reason" @click="decide('return')">Trả lại</button>
        <button class="tb-primary" :disabled="busy" @click="decide('approve')">Duyệt</button></div>
      <p v-if="detail.state==='approved' && detail.signing_required">{{ detail.signed_by ? 'Đã ký cấp hai' : 'Chờ ký cấp hai' }}</p>
      <button v-if="detail.state==='approved' && detail.signing_required && !detail.signed_by && detail.may_sign" class="tb-primary" :disabled="busy" @click="decide('sign')">Ký cấp hai</button>
      <button v-if="detail.may_review && detail.state==='approved' && (!detail.signing_required || detail.signed_by)" class="tb-primary" :disabled="busy" @click="decide('post')">Ghi sổ</button>
      <button v-if="canReopen" type="button" class="tb-secondary" :disabled="busy" data-testid="reopen-open" @click="openReopen">Mở lại phiếu đã duyệt</button>
      <form v-if="reopening && canReopen" class="tb-form review-reopen-form" data-testid="reopen-form" novalidate @submit.prevent="submitReopen">
        <h4>Mở lại phiếu đã duyệt</h4>
        <p class="review-reopen-meta">
          Số chứng từ: <strong>{{ detail.voucher_number || 'Chưa cấp' }}</strong> ·
          Phiên bản: <strong>v{{ detail.version }}</strong> ·
          Người duyệt: <strong>{{ detail.approved_by_name || detail.approved_by || '-' }}</strong> ·
          Chữ ký: <strong>{{ detail.signed_by ? 'Đã ký' : 'Chưa ký' }}</strong>
        </p>
        <p class="tb-notice" role="alert" data-testid="reopen-warning">
          Cảnh báo: Mở lại phiếu sẽ xóa hiệu lực duyệt và chữ ký hiện tại, tăng phiên bản và chuyển phiếu về trạng thái trả lại. Sau khi sửa và duyệt lại, bắt buộc phải ký mới đúng phiên bản trước khi ghi sổ.
        </p>
        <label>Lý do mở lại (1–500 ký tự)
          <input v-model.trim="reopenReason" maxlength="500" required data-testid="reopen-reason">
        </label>
        <div class="tb-actions">
          <button type="submit" class="tb-primary" :disabled="busy || !validReopenReason" data-testid="reopen-submit">Xác nhận mở lại</button>
          <button type="button" class="tb-secondary" :disabled="busy" @click="reopening = false">Hủy</button>
        </div>
      </form>
      <router-link v-if="detail.header_id" :to="{path:'/portal/entries',query:{ref:detail.header_id,from:detail.day,to:detail.day}}">Xem hạch toán {{ detail.header_id }}</router-link>
      <router-link v-if="detail.state==='returned' && detail.mine && detail.body.schemaVersion" :to="{path:'/portal/drafts',query:{id:detail.id}}">Sửa bản nháp</router-link>
      <div v-if="invoiceLines.length" class="review-invoices">
        <h3>Hóa đơn bán ra</h3>
        <table class="tb-grid"><thead><tr><th>Dòng</th><th>Người mua</th><th class="numeric">Tiền hàng</th><th class="numeric">Tiền thuế</th><th>Ký hiệu</th><th>Số hóa đơn</th><th>Ngày hóa đơn</th><th>Tình trạng</th></tr></thead>
          <tbody><tr v-for="line in invoiceLines" :key="line.line">
            <td>{{ line.line }}</td><td>{{ line.nguoiMuaBan }}<small v-if="line.maSoThue" class="review-line">MST {{ line.maSoThue }}</small></td>
            <td class="numeric">{{ money(line.tienHang) }}</td><td class="numeric">{{ money(line.tienThue) }}</td>
            <td>{{ line.kyHieu }}</td><td>{{ line.soHoaDon }}</td><td class="review-nowrap">{{ shortDate(line.ngayHoaDon) }}</td>
            <td><status-text :text="line.status === 'pending' ? 'Chờ phát hành' : 'Đã phát hành'" />
              <button v-if="canFill(line)" type="button" class="tb-link review-line" :disabled="busy" @click="openInvoice(line)">{{ line.status === 'pending' ? 'Điền hóa đơn' : 'Sửa hóa đơn' }}</button></td>
          </tr></tbody></table>
        <form v-if="invoice" class="tb-form review-invoice-form" novalidate @submit.prevent="saveInvoice">
          <h4>{{ invoice.correcting ? 'Sửa hóa đơn' : 'Điền hóa đơn' }} dòng {{ invoice.line }}</h4>
          <label v-for="field in invoiceFields" :key="field.key">{{ field.label }}<input :ref="field.key" v-model.trim="invoice[field.key]" :type="field.type || 'text'" :maxlength="field.max" :aria-invalid="invoice.invalid === field.key ? 'true' : null"></label>
          <label v-if="invoice.correcting">Lý do sửa<input ref="reason" v-model.trim="invoice.reason" maxlength="500" :aria-invalid="invoice.invalid === 'reason' ? 'true' : null"></label>
          <p>Số tiền, thuế suất và ngày chứng từ giữ nguyên. Hóa đơn lệch tiền thì lập chứng từ điều chỉnh.</p>
          <p v-if="invoice.error" class="tb-notice" role="alert">{{ invoice.error }}</p>
          <div class="tb-actions"><button type="submit" class="tb-primary" :disabled="busy">Lưu hóa đơn</button><button type="button" class="tb-secondary" :disabled="busy" @click="invoice=null">Thôi</button></div>
        </form>
      </div>
      <h3>Lịch sử</h3><ol><li v-for="(event,i) in detail.history" :key="i">{{ eventLabel(event) }} · {{ new Date(event.reopenedAt || event.at).toLocaleString('vi-VN') }} · {{ event.reopenedBy || event.actor }} {{ event.reason }}<small v-if="event.action === 'invoice'" class="review-line">{{ invoiceChange(event) }}</small><small v-if="event.action === 'reopen' && hasPriorReopen(event)" class="review-line" data-testid="reopen-prior-info">Bản trước: v{{ priorVersionOf(event) }}<template v-if="priorApprovedByOf(event)"> · duyệt {{ priorApprovedByOf(event) }}</template><template v-if="priorSignedByOf(event)"> · ký {{ priorSignedByOf(event) }}</template></small></li></ol>
    </section>
  </main>
</template>
<script>
import request from '@/utils/request'
import { voucherContext } from './voucher-session'
import StatusText from '@/components/StatusText'
import { resendOnce, noAnswer } from './voucher-draft'
import { parseCostError } from './stock-cost'
import { isInvoiceIssue, issueText } from './voucher-assist'

// Accounts 131 and 331 hold a partner code.
const partnerSide = account => ({ 131: 'customer', 331: 'supplier' })[String(account || '').slice(0, 3)] || ''
export default {
  name: 'VoucherReviews',
  components: { StatusText },
  data() {
    return { filter: '', rows: [], selected: this.$route.query.id, busy: false, error: '', reason: '', invoice: null, context: voucherContext(),
      reopening: false, reopenReason: '', reopenRequestId: '', problems: [],
      partners: null, ownDetails: [], namesAsked: false,
      invoiceFields: [{ key: 'mauHoaDon', label: 'Mẫu số', max: 20 }, { key: 'kyHieu', label: 'Ký hiệu', max: 20 }, { key: 'soHoaDon', label: 'Số hóa đơn', max: 15 }, { key: 'ngayHoaDon', label: 'Ngày hóa đơn', type: 'date' }, { key: 'maTraCuu', label: 'Mã tra cứu (nếu có)', max: 50 }],
      labels: { pending: 'Chờ duyệt', approved: 'Đã duyệt', posted: 'Đã ghi sổ', returned: 'Đã trả lại', submit: 'Gửi duyệt', resubmit: 'Gửi lại', approve: 'Duyệt', sign: 'Ký cấp hai', post: 'Ghi sổ', return: 'Trả lại', invoice: 'Điền hóa đơn', reopen: 'Mở lại' }}
  },
  computed: {
    visibleRows() { return this.rows.filter(r => !this.filter || r.state === this.filter) },
    detail() { return this.rows.find(r => r.id === this.selected) },
    // Stock warnings of the latest submit, approval or posting. The history keeps them, so the approver
    // reads what the sender was told before posting.
    warnings() {
      const detail = this.detail
      if (detail && detail.state !== 'returned') {
        const event = (detail.history || []).slice().reverse()
          .find(e => ['submit', 'resubmit', 'approve', 'post'].includes(e.action) && Array.isArray(e.warnings))
        if (event) return event.warnings
      }
      const stored = (this.$store.state.vouchers || {}).warnings
      return stored && stored.id === this.selected ? stored.list : []
    },
    needsNames() {
      const entries = (this.detail && (this.detail.body || {}).entries) || []
      return entries.some(l => (partnerSide(l.debit) && l.chiTietNo) || (partnerSide(l.credit) && l.chiTietCo))
    },
    invoiceLines() {
      const detail = this.detail
      return (detail && detail.state === 'posted' && detail.invoice_lines) || []
    },
    // What the sender has to do when the content of the voucher is refused.
    remedy() {
      if (this.detail.state === 'pending') return 'Bấm Trả lại (ghi lý do) để người lập sửa rồi gửi lại.'
      return this.canReopen ? 'Bấm Mở lại phiếu đã duyệt để người lập sửa rồi gửi lại.'
        : 'Nhờ người có quyền mở lại phiếu (không phải người lập) bấm Mở lại phiếu.'
    },
    canReopen() {
      const d = this.detail
      return Boolean(d && d.state === 'approved' && !d.mine && (d.may_reopen || d.can_reopen))
    },
    validReopenReason() {
      const text = String(this.reopenReason || '').trim()
      return text.length >= 1 && text.length <= 500
    }
  },
  watch: {
    selected() { this.problems = []; this.invoice = null; this.reopening = false; this.reopenReason = ''; this.reopenRequestId = '' },
    needsNames(needed) { if (needed) this.loadNames() }
  },
  created() { this.load() },
  methods: {
    // Names are extra information: the voucher is reviewed without them when they cannot be read.
    async loadNames() {
      if (this.namesAsked) return
      this.namesAsked = true
      const options = { localErrors: true, background: true }
      try {
        const accounts = await request.get('/dm/accounts', options)
        // An account that lists its own detail codes does not hold partner codes.
        this.ownDetails = (accounts.items || []).filter(a => a.detail_source === 'account_detail').map(a => a.sohieutk)
        const rows = []
        for (let page = 1; ; page++) {
          const result = await request.get('/portal/partners', { params: { page, size: 500 }, ...options })
          rows.push(...result.rows)
          if (!result.rows.length || rows.length >= result.total) break
        }
        this.partners = rows
      } catch (e) {
        this.namesAsked = false
      }
    },
    // As the server reads a stored code: a partner code or an earlier code, else a tax code of exactly one partner.
    partnerName(side, code) {
      const only = list => list.length === 1 ? list[0] : null
      const found = this.partners.find(p => p.partner_code === code) ||
        only(this.partners.filter(p => (p.old_codes || []).includes(code) && p[side + '_id'])) ||
        only(this.partners.filter(p => (p.old_codes || []).includes(code))) ||
        only(this.partners.filter(p => p.code === code))
      return found ? found.name : 'Chưa xác định'
    },
    objectText(account, code) {
      const side = partnerSide(account)
      if (!side || !this.partners || this.ownDetails.includes(String(account))) return code
      return code + ', ' + this.partnerName(side, code)
    },
    money(value) { return Number(value).toLocaleString('vi-VN') },
    shortDate(value) { return value ? value.split('-').reverse().join('/') : '' },
    // Posted vouchers carry the state from the server. Before posting, a sales line with neither number nor date waits.
    awaitingInvoice(row) {
      if (row.invoice_status === 'pending') return true
      if (row.state !== 'pending' && row.state !== 'approved') return false
      return ((row.body || {}).invoiceOut || []).some(line => !String(line.soHoaDon || '').trim() && !String(line.ngayHoaDon || '').trim())
    },
    // G10, G12: the sender or an approver fills a waiting line; only an approver changes a filled one.
    canFill(line) {
      if (line.status === 'pending') return this.detail.mine || this.detail.may_review
      return line.status === 'issued' && line.source === 'manual' && this.detail.may_review
    },
    openInvoice(line) {
      const form = { line: line.line, correcting: line.status !== 'pending', reason: '', error: '', invalid: '' }
      for (const { key } of this.invoiceFields) form[key] = line[key] || ''
      this.invoice = form
      this.$nextTick(() => {
        const input = [].concat(this.$refs.soHoaDon || [])[0]
        if (input && input.focus) input.focus()
      })
    },
    invoiceProblem(field, message) {
      this.invoice.invalid = field
      this.invoice.error = message
    },
    async saveInvoice() {
      const form = this.invoice
      if (this.busy) return
      if (!form.soHoaDon) return this.invoiceProblem('soHoaDon', 'Nhập số hóa đơn.')
      if (!form.ngayHoaDon) return this.invoiceProblem('ngayHoaDon', 'Chọn ngày hóa đơn.')
      if (form.correcting && !form.reason) return this.invoiceProblem('reason', 'Nhập lý do sửa hóa đơn.')
      this.invoiceProblem('', '')
      this.busy = true; this.error = ''
      const body = { version: this.detail.version, line: form.line, reason: form.correcting ? form.reason : '' }
      for (const { key } of this.invoiceFields) body[key] = form[key]
      const url = '/portal/voucher-reviews/' + this.selected + '/invoice'
      try {
        await resendOnce(() => request.post(url, body, { localErrors: true }))
        this.invoice = null
        this.$store.dispatch('vouchers/loadCounts')
        await this.load()
        if (this.$message && this.$message.success) this.$message.success('Đã lưu hóa đơn.')
      } catch (e) {
        const data = (e.response && e.response.data) || {}
        // Someone else changed the voucher: read it again, what was typed stays in the form.
        if (data.code === 'version_conflict' || data.code === 'invoice_already_issued') await this.load()
        if (data.code === 'invoice_already_issued') {
          this.invoice = null
          this.error = data.message
        } else {
          const field = data.errors && data.errors[0] && data.errors[0].field
          this.invoiceProblem(field || '', (!noAnswer(e) && data.message) || 'Chưa lưu được hóa đơn. Bấm Lưu hóa đơn để gửi lại.')
        }
      } finally { this.busy = false }
    },
    eventLabel(event) {
      return event.action === 'invoice' && event.old && event.old.soHoaDon ? 'Sửa hóa đơn' : this.labels[event.action]
    },
    priorVersionOf(event) {
      return event.priorVersion != null ? event.priorVersion : event.previous_version
    },
    priorApprovedByOf(event) {
      return event.priorApprovedBy || event.previous_approved_by || ''
    },
    priorSignedByOf(event) {
      return event.priorSignedBy || event.previous_signed_by || ''
    },
    hasPriorReopen(event) {
      return this.priorVersionOf(event) != null || Boolean(this.priorApprovedByOf(event)) || Boolean(this.priorSignedByOf(event))
    },
    invoiceChange(event) {
      const text = value => [value.kyHieu && 'ký hiệu ' + value.kyHieu, 'số ' + value.soHoaDon, 'ngày ' + this.shortDate(value.ngayHoaDon)].filter(Boolean).join(', ')
      const before = event.old && event.old.soHoaDon ? ' (trước đó ' + text(event.old) + ')' : ''
      return 'Dòng ' + event.line + ': ' + text(event.new || {}) + before
    },
    async load() {
      this.busy = true; this.error = ''; this.problems = []
      try {
        const rows = await request.get('/portal/voucher-reviews', { localErrors: true })
        this.rows = rows.map(r => ({ ...r, body: JSON.parse(r.body), history: JSON.parse(r.history) }))
        // G15: opened from the document ledger with ?header=TBV..., select that voucher to show its history.
        const header = this.$route.query.header
        if (header) {
          const match = this.rows.find(r => r.header_id === header)
          if (match) this.selected = match.id
          else this.error = 'Chứng từ ' + header + ' không qua luồng duyệt trong năm này, hoặc bạn không phải người lập hay người duyệt nên chưa xem được nhật ký.'
        }
      } catch (e) { this.error = 'Chưa tải được danh sách chứng từ.' } finally { this.busy = false }
    },
    openReopen() {
      this.reopening = true
      this.reopenReason = ''
      this.reopenRequestId = crypto.randomUUID()
      this.error = ''
    },
    async submitReopen() {
      if (this.busy || !this.canReopen) return
      const reason = String(this.reopenReason || '').trim()
      if (!reason || reason.length > 500) {
        this.error = 'Nhập lý do mở lại từ 1 đến 500 ký tự.'
        return
      }
      if (!this.reopenRequestId) this.reopenRequestId = crypto.randomUUID()
      this.busy = true
      this.error = ''
      const url = '/portal/voucher-reviews/' + this.selected + '/reopen'
      const body = { version: this.detail.version, reason, requestId: this.reopenRequestId }
      try {
        const res = await resendOnce(() => request.post(url, body, { localErrors: true }))
        this.reopening = false
        this.reopenReason = ''
        this.reopenRequestId = ''
        this.$store.dispatch('vouchers/loadCounts')
        await this.load()
        if (this.$message && this.$message.success) {
          this.$message.success(res && res.requiresSignature
            ? 'Đã mở lại phiếu. Bắt buộc ký lại đúng phiên bản mới sau khi duyệt lại.'
            : 'Đã mở lại phiếu về trạng thái trả lại.')
        }
      } catch (e) {
        const data = (e.response && e.response.data) || {}
        const fallbackByCode = {
          period_locked: 'Kỳ kế toán đã khóa, không thể mở lại phiếu.',
          dependent_payment: 'Phiếu có chứng từ thanh toán liên quan chưa xử lý, không thể mở lại.',
          already_posted: 'Phiếu đã ghi sổ, không thể mở lại. Hãy lập chứng từ điều chỉnh.',
          version_conflict: 'Phiếu vừa thay đổi phiên bản. Đã tải lại dữ liệu mới nhất.'
        }
        if (data.code === 'version_conflict') {
          this.reopenRequestId = crypto.randomUUID()
          await this.load()
        }
        this.error = (!noAnswer(e) && (data.message || fallbackByCode[data.code])) || 'Chưa mở lại được phiếu. Kiểm tra trạng thái và thử lại.'
      } finally { this.busy = false }
    },
    async decide(action) {
      this.busy = true; this.error = ''; this.problems = []
      const url = '/portal/voucher-reviews/' + this.selected
      const body = { action, version: this.detail.version, reason: this.reason }
      try {
        const res = await resendOnce(() => request.post(url, body, { localErrors: true }))
        this.reason = ''
        this.$store.dispatch('vouchers/loadCounts')
        this.$store.commit('vouchers/warnings', { id: this.selected, list: (res && res.warnings) || [] })
        await this.load()
        if (res && this.$message && this.$message.success) {
          const issued = []
          if (res.voucher_number) issued.push('Số chứng từ: ' + res.voucher_number)
          if (res.stt_gs != null) issued.push('STT ghi sổ: ' + res.stt_gs)
          if (issued.length) this.$message.success(issued.join(' · '))
        }
      } catch (e) {
        const data = (e.response && e.response.data) || {}
        if (data.code === 'version_conflict') await this.load()
        const parsed = parseCostError(e, 'Chưa xử lý được. Tải lại và kiểm tra trạng thái.')
        this.error = (!noAnswer(e) && (data.message || (parsed.isCostCloseBlocker ? parsed.message : ''))) || 'Chưa xử lý được. Tải lại và kiểm tra trạng thái.'
        // Figures that do not match, or cannot be read: name each place. The server message is one of them.
        const wrong = (data.issues || data.errors || []).filter(i => i.severity !== 'warning' && (isInvoiceIssue(i) || i.code === 'invalid_number'))
        this.problems = wrong.map(i => isInvoiceIssue(i) ? issueText(i) : i.message)
        if (this.problems.length) this.error = 'Chứng từ chưa hợp lệ. Xem chi tiết bên dưới.'
      } finally { this.busy = false }
    }
  }
}
</script>
<style scoped>pre { white-space:pre-wrap; overflow-wrap:anywhere }
.review-line { display: block; }
.review-object { color: var(--tb-muted); overflow-wrap: anywhere; }
.review-invoices { overflow-x: auto; }
/* The tables scroll sideways on a phone, so words, dates and amounts are not broken apart. */
.tb-grid th, .tb-grid td { overflow-wrap: normal; }
.review-nowrap, .tb-grid .numeric { white-space: nowrap; }
.review-invoices td:nth-child(2) { min-width: 180px; }
.review-invoice-form h4, .review-invoice-form > p { flex-basis: 100%; margin: 0; }
.review-warnings { list-style: none; margin: 0; }</style>
