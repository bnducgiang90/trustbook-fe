<template>
  <el-dialog :visible="Boolean(entry)" :title="entry ? 'Duyệt ghi nhận cho đơn ' + entry.transfer_code : ''" width="980px" append-to-body @close="$emit('close')">
    <div v-if="entry" class="rev" data-testid="ops-review">
      <div class="rev-info">
        <h4>Đơn</h4>
        <dl>
          <dt>Mã đơn</dt><dd class="mono">{{ entry.transfer_code }}</dd>
          <dt>Bên mua</dt><dd>{{ entry.buyer_name }}<span v-if="entry.buyer_tax">, MST {{ entry.buyer_tax }}</span></dd>
          <dt>Gói</dt><dd>{{ entry.plan }}, {{ entry.months }} tháng</dd>
          <dt>Tổng, đã nhận</dt><dd class="num">{{ money(entry.total) }}, {{ money(entry.allocated) }}</dd>
          <dt>Trạng thái đơn</dt><dd>{{ STATES[entry.order_state] || entry.order_state }}</dd>
        </dl>
        <h4>Giao dịch</h4>
        <dl>
          <dt>Tài khoản nhận</dt><dd>{{ entry.bank_name }} {{ entry.account_no }}</dd>
          <dt>Mã giao dịch</dt><dd class="mono">{{ entry.reference }}</dd>
          <dt>Số tiền</dt><dd class="num"><strong>{{ money(entry.amount) }}</strong></dd>
          <dt>Tiền về lúc</dt><dd>{{ time(entry.paid_at) }}</dd>
          <dt>Nội dung sao kê</dt><dd>{{ entry.memo }}</dd>
          <dt v-if="entry.memo_override">Không có mã đơn, lý do</dt><dd v-if="entry.memo_override">{{ entry.memo_override }}</dd>
          <dt>Cách ghi</dt><dd>{{ ACTIONS[entry.action] }}</dd>
          <dt v-if="entry.note">Ghi chú</dt><dd v-if="entry.note">{{ entry.note }}</dd>
          <dt>Người ghi nhận</dt><dd>{{ entry.proposed_name }}, {{ time(entry.created_at) }}</dd>
        </dl>
        <template v-if="entry.claim_id">
          <h4>Khách báo chuyển khoản</h4>
          <dl>
            <dt>Số tiền khai</dt><dd class="num">{{ money(entry.claim_amount) }}</dd>
            <dt>Giờ khai</dt><dd>{{ time(entry.claim_paid_at) }}<span v-if="entry.claim_bank">, {{ entry.claim_bank }}</span></dd>
          </dl>
          <el-button v-if="entry.claim_file" size="mini" @click="show({ id: entry.claim_file, name: 'Biên lai của khách' })">Xem biên lai của khách</el-button>
        </template>
      </div>
      <div class="rev-file">
        <div class="rev-tabs">
          <el-button v-for="f in files" :key="f.id" size="mini" :type="current && current.id === f.id ? 'primary' : ''" @click="show(f)">{{ f.name }}</el-button>
        </div>
        <p v-if="loading" class="muted">Đang tải file.</p>
        <p v-else-if="fileError" class="rev-warn">{{ fileError }}</p>
        <template v-else-if="url">
          <img v-if="kind.startsWith('image/')" :src="url" :alt="current.name" class="rev-img">
          <object v-else-if="kind === 'application/pdf'" :data="url" type="application/pdf" class="rev-pdf"><p>Trình duyệt không hiện được PDF.</p></object>
          <a :href="url" target="_blank" rel="noopener">Mở trong thẻ mới</a>
        </template>
      </div>
      <div v-if="book" class="rev-book" data-testid="ops-review-book">
        <h4>Hồ sơ mở sổ đi kèm đơn</h4>
        <dl>
          <dt>Đơn vị</dt><dd>{{ book.name }}, MST <span class="mono">{{ book.mst }}</span></dd>
          <dt>Địa chỉ</dt><dd>{{ book.address || 'Chưa ghi' }}</dd>
          <dt>Ngày bắt đầu ghi sổ</dt><dd>{{ day(book.opened) }}</dd>
          <dt>Tra cứu MST lúc đặt</dt><dd>{{ book.lookup ? book.lookup.name + ', ' + (book.lookup.status === 'active' ? 'đang hoạt động' : book.lookup.status) : 'Chưa tra cứu được' }}</dd>
        </dl>
        <p v-if="book.exists" class="rev-warn">MST đã có sổ trên TrustBook. Không mở sổ ngay, chuyển hồ sơ cho pháp chế.</p>
        <p v-else-if="book.note" class="muted">Chưa đủ điều kiện mở ngay: {{ book.note }}</p>
        <label v-if="book.status === 'awaiting_payment'" class="rev-open"><input v-model="openBook" type="checkbox" :disabled="book.exists"> Mở sổ ngay khi duyệt đủ tiền. Bỏ chọn thì hồ sơ vào hàng chờ pháp chế.</label>
      </div>
      <div class="rev-decide">
        <el-input v-model="note" type="textarea" :rows="2" maxlength="500" placeholder="Ghi chú duyệt. Trả lại thì bắt buộc ghi lý do, ít nhất 5 ký tự. Khách không đọc được ghi chú này." />
        <p v-if="error" class="rev-warn" role="alert">{{ error }}</p>
        <div class="rev-actions">
          <el-button size="small" :disabled="busy" @click="decide(false)">Trả lại</el-button>
          <el-button size="small" type="primary" :disabled="busy" @click="decide(true)">Duyệt</el-button>
        </div>
      </div>
    </div>
  </el-dialog>
</template>

<script>
import request from '@/utils/request'
import { fileUrl } from './files'

const ACTIONS = { allocate: 'Ghi vào đơn', split: 'Ghi đủ, hoàn phần thừa', reopen: 'Mở lại đơn với giá cũ' }
const STATES = { pending: 'Chờ thanh toán', confirming: 'Đang xác nhận thanh toán', paid: 'Đã thanh toán', expired: 'Đơn hết hạn', cancelled: 'Đã hủy' }

// R4.6: the second person sees the order, the transfer, the buyer's report and the evidence files on the page.
export default {
  name: 'ReviewPaymentDialog',
  props: { entry: { type: Object, default: null }},
  data: () => ({ ACTIONS, STATES, note: '', error: '', busy: false, current: null, url: '', kind: '', loading: false, fileError: '', openBook: false }),
  computed: {
    files() { return this.entry ? JSON.parse(this.entry.files || '[]') : [] },
    // Spec P3, R3.3: the book request placed with the order; approving the money can open the books in the same step.
    book() { try { return this.entry && this.entry.book ? JSON.parse(this.entry.book) : null } catch (e) { return null } }
  },
  watch: {
    entry(value) {
      this.note = ''
      this.error = ''
      this.openBook = Boolean(this.book && this.book.openNow && !this.book.exists)
      this.release()
      if (value && this.files.length) this.show(this.files[0])
    }
  },
  beforeDestroy() { this.release() },
  methods: {
    money(v) { return Number(v || 0).toLocaleString('vi-VN') + ' đ' },
    time(v) { return v ? new Date(v).toLocaleString('vi-VN', { hour12: false }) : '' },
    day(v) { return v ? new Date(v).toLocaleDateString('vi-VN') : '' },
    release() { if (this.url) URL.revokeObjectURL(this.url); this.url = ''; this.current = null },
    async show(file) {
      this.release()
      this.current = file
      this.loading = true
      this.fileError = ''
      try {
        const r = await fileUrl(file.id)
        this.url = r.url
        this.kind = r.type
      } catch {
        this.fileError = 'Không tải được file.'
      } finally { this.loading = false }
    },
    async decide(approve) {
      if (!approve && this.note.trim().length < 5) { this.error = 'Ghi lý do trả lại, ít nhất 5 ký tự.'; return }
      this.busy = true
      this.error = ''
      try {
        const r = await request.post('/commerce/ops/payments/' + this.entry.id + '/decide', { approve, note: this.note, openBook: this.book && this.book.status === 'awaiting_payment' ? this.openBook : null }, { localErrors: true })
        // Nothing applied: the order takes no money (refunded or closed), so it is not short and the buyer owes nothing more.
        const allBack = Number(r.applied) === 0 && Number(r.refund) > 0
        this.$emit('decided', !approve ? 'Đã trả lại ghi nhận.'
          : allBack ? 'Đã duyệt. Cả khoản ' + this.money(r.refund) + ' đã vào danh sách phải hoàn lại cho người chuyển, không ghi vào đơn.'
            : r.paid ? 'Đã duyệt. Đơn đã thanh toán đủ.' : 'Đã duyệt. Đơn còn thiếu tiền.')
      } catch (e) {
        this.error = (e.response && e.response.data && e.response.data.message) || 'Không thể hoàn tất.'
      } finally { this.busy = false }
    }
  }
}
</script>

<style scoped>
.rev { display: grid; grid-template-columns: 360px 1fr; gap: 16px 20px; }
.rev h4 { margin: 10px 0 4px; color: #1B2E6E; }
.rev dl { display: grid; grid-template-columns: 130px 1fr; gap: 3px 10px; margin: 0; font-size: 13.5px; }
.rev dt { color: #3D4659; }
.rev dd { margin: 0; overflow-wrap: anywhere; }
.rev-file { min-height: 360px; border: 1px solid #D5DAE5; padding: 10px; }
.rev-tabs { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px; }
.rev-img { display: block; max-width: 100%; max-height: 520px; margin-bottom: 6px; }
.rev-pdf { width: 100%; height: 520px; margin-bottom: 6px; }
.rev-decide, .rev-book { grid-column: 1 / -1; }
.rev-book { padding-top: 6px; border-top: 1px solid #D5DAE5; }
.rev-open { display: flex; gap: 8px; align-items: flex-start; margin-top: 8px; font-weight: 600; }
.rev-open input { margin-top: 3px; }
.rev-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 8px; }
.rev-warn { color: #C9461C; font-weight: 600; }
.muted { color: #3D4659; }
.mono { font-family: 'IBM Plex Mono', monospace; }
.num { font-variant-numeric: tabular-nums; }
</style>
