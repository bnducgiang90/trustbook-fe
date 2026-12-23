<template>
  <el-dialog :visible="visible" title="Ghi nhận chuyển khoản" width="620px" append-to-body @close="$emit('close')">
    <form v-if="visible" class="rec" data-testid="ops-record" @submit.prevent="save(false)">
      <label>Mã đơn hoặc mã chuyển khoản<input v-model.trim="orderCode" required placeholder="TB123456" @blur="lookup"></label>
      <dl v-if="order" class="rec-order" aria-live="polite">
        <dt>Bên mua</dt><dd>{{ order.buyer_name }}<span v-if="order.buyer_tax">, MST {{ order.buyer_tax }}</span></dd>
        <dt>Gói</dt><dd>{{ order.plan }}, {{ order.months }} tháng, không gian {{ order.workspace_name }}</dd>
        <dt>Tổng tiền</dt><dd class="num">{{ money(order.total) }}</dd>
        <dt>Còn phải thu</dt><dd class="num"><strong>{{ money(order.left_amount) }}</strong></dd>
        <dt>Trạng thái</dt><dd>{{ STATES[order.state] || order.state }}, hạn {{ time(order.expires) }}</dd>
        <dt>Tài khoản trên đơn</dt><dd>{{ order.bank_name }} {{ order.bank_account }}</dd>
      </dl>
      <p v-else-if="lookupError" class="rec-warn"><strong>Chưa tìm thấy đơn.</strong> {{ lookupError }}</p>
      <p v-if="claim && claim.file_id" class="rec-note">Khách đã gửi biên lai kèm báo chuyển khoản. <el-button type="text" size="mini" @click="viewClaimFile">Xem biên lai của khách</el-button></p>
      <label>Tài khoản nhận
        <select v-model="bankAccountId" required><option v-for="a in accounts" :key="a.id" :value="a.id">{{ a.bank_name }} {{ a.account_no }}{{ a.state === 'retired' ? ' (đã thay)' : '' }}</option></select>
      </label>
      <div class="rec-two">
        <label>Mã giao dịch ngân hàng<input v-model.trim="reference" required minlength="3" maxlength="80" autocomplete="off"></label>
        <label>Số tiền<input v-model.number="amount" type="number" min="1" step="1" required></label>
      </div>
      <label>Thời điểm tiền về<input v-model="paidAt" type="datetime-local" required :max="maxTime"></label>
      <label>Nội dung chuyển khoản trên sao kê<textarea v-model="memo" rows="2" required maxlength="500" placeholder="Chép nguyên văn từ sao kê" /></label>
      <template v-if="order && memo && !memoHasCode">
        <label class="rec-check"><input v-model="memoChecked" type="checkbox" required> Tôi đã kiểm tra, nội dung không có mã đơn</label>
        <label v-if="memoChecked">Lý do ghi vào đơn này<input v-model.trim="memoOverride" required minlength="5" maxlength="300"></label>
      </template>
      <label v-if="order && overpaid && !order.refunded" class="rec-check"><input v-model="split" type="checkbox" required> Ghi đủ số còn phải thu và lập hồ sơ hoàn phần thừa {{ money(amount - order.left_amount) }}</label>
      <template v-if="order && closed && !order.refunded">
        <label v-if="order.reopenable" class="rec-check"><input v-model="reopen" type="checkbox" required> Mở lại đơn với giá cũ</label>
        <p v-else class="rec-warn"><strong>Giá đã thay đổi.</strong> Đơn hết hạn hoặc đã hủy và không mở lại được. Lập hồ sơ hoàn tiền ở hàng Cần đối soát.</p>
      </template>
      <label>File chứng từ (ảnh chụp sao kê hoặc file sao kê, JPG, PNG, PDF, tối đa 10 MB, tối đa 5 file)
        <input ref="files" type="file" multiple accept="image/jpeg,image/png,application/pdf" @change="addFiles">
      </label>
      <ul v-if="files.length" class="rec-files">
        <li v-for="(f, i) in files" :key="f.name + i">{{ f.name }}, {{ size(f.size) }} <el-button type="text" size="mini" @click="files.splice(i, 1)">Bỏ file</el-button></li>
      </ul>
      <label>Ghi chú (nội bộ)<input v-model.trim="note" maxlength="500"></label>
      <p v-if="order && order.refunded" class="rec-warn" role="status"><strong>Đơn này đã hoàn tiền.</strong> Cả khoản{{ amount > 0 ? ' ' + money(amount) : '' }} sẽ vào danh sách phải hoàn lại cho người chuyển, không ghi vào đơn.</p>
      <p v-if="error" class="rec-warn" role="alert"><strong>Chưa lưu.</strong> {{ error }}</p>
      <div class="rec-actions">
        <el-button size="small" @click="$emit('close')">Hủy</el-button>
        <el-button size="small" type="primary" native-type="submit" :disabled="busy">Lưu ghi nhận</el-button>
      </div>
    </form>
  </el-dialog>
</template>

<script>
import request from '@/utils/request'
import { openFile } from './files'

const local = { localErrors: true }
export const MAX_FILE = 10 * 1024 * 1024
const STATES = { pending: 'Chờ thanh toán', confirming: 'Đang xác nhận thanh toán', paid: 'Đã thanh toán', expired: 'Đơn hết hạn', cancelled: 'Đã hủy' }
function localInput(d) {
  const pad = n => String(n).padStart(2, '0')
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes())
}

// R4.2 to R4.5: one operator records a transfer seen on the statement, with the statement file. A second person approves it.
export default {
  name: 'RecordPaymentDialog',
  props: {
    visible: { type: Boolean, default: false },
    claim: { type: Object, default: null },
    accounts: { type: Array, default: () => [] }
  },
  data: () => ({ STATES, orderCode: '', order: null, lookupError: '', bankAccountId: '', reference: '', amount: 0, paidAt: '', memo: '',
    memoChecked: false, memoOverride: '', split: false, reopen: false, files: [], note: '', error: '', busy: false, maxTime: '' }),
  computed: {
    memoHasCode() { return Boolean(this.order) && this.memo.toUpperCase().includes(String(this.order.transfer_code).toUpperCase()) },
    overpaid() { return Boolean(this.order) && !this.closed && Number(this.amount) > Number(this.order.left_amount) },
    closed() { return Boolean(this.order) && ['expired', 'cancelled'].includes(this.order.state) }
  },
  watch: {
    visible: {
      immediate: true,
      handler(open) {
        if (!open) return
        const c = this.claim
        Object.assign(this, { orderCode: c ? c.transfer_code : '', order: null, lookupError: '', reference: '', amount: c ? Number(c.amount) : 0,
          paidAt: localInput(c ? new Date(c.paid_at) : new Date()), memo: '', memoChecked: false, memoOverride: '', split: false, reopen: false,
          files: [], note: '', error: '', maxTime: localInput(new Date()) })
        const active = this.accounts.find(a => a.state === 'active')
        this.bankAccountId = active ? active.id : (this.accounts[0] || {}).id || ''
        if (this.orderCode) this.lookup()
      }
    }
  },
  methods: {
    money(v) { return Number(v || 0).toLocaleString('vi-VN') + ' đ' },
    time(v) { return v ? new Date(v).toLocaleString('vi-VN', { hour12: false }) : '' },
    size(n) { return n < 1048576 ? Math.ceil(n / 1024) + ' KB' : (n / 1048576).toFixed(1) + ' MB' },
    async lookup() {
      this.order = null
      this.lookupError = ''
      if (!this.orderCode) return
      try {
        this.order = await request.get('/commerce/ops/payments/orders', { ...local, params: { code: this.orderCode }})
      } catch (e) {
        this.lookupError = (e.response && e.response.data && e.response.data.message) || 'Kiểm tra lại mã đơn.'
      }
    },
    addFiles(event) {
      this.error = ''
      for (const f of event.target.files) {
        if (f.size > MAX_FILE) { this.error = 'File ' + f.name + ' lớn hơn 10 MB.'; continue }
        if (this.files.length >= 5) { this.error = 'Tối đa 5 file chứng từ.'; break }
        this.files.push(f)
      }
      event.target.value = ''
    },
    viewClaimFile() { return openFile(this.claim.file_id).catch(() => { this.error = 'Không mở được biên lai.' }) },
    async save(confirmDuplicate) {
      if (this.busy) return
      if (!this.files.length) { this.error = 'Cần ít nhất một file chứng từ: ảnh chụp sao kê hoặc file sao kê.'; return }
      this.busy = true
      this.error = ''
      const form = new FormData()
      const add = (k, v) => { if (v !== null && v !== undefined && v !== '') form.append(k, String(v)) }
      add('orderCode', this.orderCode)
      add('bankAccountId', this.bankAccountId)
      add('reference', this.reference)
      add('amount', this.amount)
      add('paidAt', new Date(this.paidAt).toISOString())
      add('memo', this.memo)
      add('claimId', this.claim && this.claim.transfer_code === (this.order || {}).transfer_code ? this.claim.id : '')
      add('memoOverride', this.memoChecked ? this.memoOverride : '')
      add('note', this.note)
      add('action', this.reopen ? 'reopen' : this.split ? 'split' : '')
      if (confirmDuplicate) add('confirmDuplicateFile', 'true')
      for (const f of this.files) form.append('files', f)
      try {
        await request.post('/commerce/ops/payments', form, { ...local, timeout: 120000 })
        this.$emit('saved')
      } catch (e) {
        const data = (e.response && e.response.data) || {}
        if (data.code === 'duplicate_file' && !confirmDuplicate) {
          this.busy = false
          try { await this.$confirm(data.message + ' Vẫn lưu?', 'File chứng từ đã dùng', { confirmButtonText: 'Vẫn lưu', cancelButtonText: 'Xem lại' }) } catch { return }
          return this.save(true)
        }
        this.error = data.message || 'Kiểm tra thông tin rồi thử lại.'
      } finally { this.busy = false }
    }
  }
}
</script>

<style scoped>
.rec { display: grid; gap: 12px; }
.rec label { display: grid; gap: 5px; font-weight: 600; font-size: 13.5px; color: #101828; }
.rec input, .rec select, .rec textarea { min-height: 36px; padding: 6px 10px; border: 1px solid #A9B1C2; border-radius: 4px; font: inherit; font-weight: 400; font-size: 14px; }
.rec input[type=file] { min-height: 0; padding: 4px; }
.rec .rec-check { display: flex; align-items: flex-start; gap: 8px; }
.rec .rec-check input { min-height: 0; margin-top: 3px; }
.rec-two { display: grid; grid-template-columns: 1fr 180px; gap: 12px; }
.rec-order { display: grid; grid-template-columns: 140px 1fr; gap: 4px 12px; margin: 0; padding: 10px 12px; border: 1px solid #D5DAE5; }
.rec-order dt { color: #3D4659; }
.rec-order dd { margin: 0; }
.rec-warn, .rec-note { margin: 0; padding: 8px 10px; border: 1px solid #D5DAE5; }
.rec-warn strong { color: #C9461C; }
.rec-files { margin: 0; padding-left: 18px; }
.rec-actions { display: flex; justify-content: flex-end; gap: 8px; }
.num { font-variant-numeric: tabular-nums; }
</style>
