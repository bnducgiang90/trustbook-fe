<template>
  <el-dialog :visible="visible" :title="'Báo đã chuyển khoản cho đơn ' + (order ? order.transfer_code : '')" width="480px" append-to-body @close="$emit('close')">
    <form v-if="order" class="svc-claim" @submit.prevent="send">
      <label>Thời điểm chuyển<input v-model="paidAt" type="datetime-local" required :max="nowLocal"></label>
      <label>Số tiền<input v-model.number="amount" type="number" min="1" step="1" required inputmode="numeric"></label>
      <label>Ngân hàng chuyển (không bắt buộc)<input v-model.trim="bank" maxlength="100"></label>
      <label>Ảnh hoặc PDF biên lai (không bắt buộc)
        <input ref="file" type="file" accept="image/jpeg,image/png,application/pdf" @change="pick">
        <small>JPG, PNG hoặc PDF, tối đa 5 MB.</small>
      </label>
      <p v-if="error" class="svc-claim__error" role="alert"><strong>Chưa gửi được.</strong> {{ error }}</p>
      <p class="svc-claim__hint">Báo chuyển khoản không làm đơn thành đã thanh toán. Chúng tôi đối chiếu với sao kê rồi xác nhận.</p>
      <div class="svc-claim__actions">
        <button type="button" class="svc-btn svc-btn--ghost" @click="$emit('close')">Hủy</button>
        <button class="svc-btn" :disabled="busy">Gửi thông tin</button>
      </div>
    </form>
  </el-dialog>
</template>

<script>
import request from '@/utils/request'
import { left } from './format'

export const CLAIM_MAX = 5 * 1024 * 1024
function localInput(d) {
  const pad = n => String(n).padStart(2, '0')
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes())
}

// R3.1: the buyer reports a transfer. The form is sent as multipart; the browser sets the boundary itself.
export default {
  name: 'ClaimDialog',
  props: {
    visible: { type: Boolean, default: false },
    workspace: { type: String, required: true },
    order: { type: Object, default: null }
  },
  data: () => ({ paidAt: '', amount: 0, bank: '', file: null, error: '', busy: false, nowLocal: '' }),
  watch: {
    visible: {
      immediate: true,
      handler(open) {
        if (!open || !this.order) return
        const now = new Date()
        this.nowLocal = localInput(new Date(now.getTime() + 5 * 60000))
        this.paidAt = localInput(now)
        this.amount = left(this.order)
        this.bank = ''
        this.file = null
        this.error = ''
        if (this.$refs.file) this.$refs.file.value = ''
      }
    }
  },
  methods: {
    pick(event) {
      const file = event.target.files[0] || null
      this.error = ''
      if (file && file.size > CLAIM_MAX) {
        this.error = 'File lớn hơn 5 MB. Chọn ảnh nhỏ hơn hoặc chụp lại.'
        event.target.value = ''
        this.file = null
        return
      }
      this.file = file
    },
    async send() {
      if (this.busy) return
      this.busy = true
      this.error = ''
      try {
        const form = new FormData()
        form.append('amount', String(this.amount))
        form.append('paidAt', new Date(this.paidAt).toISOString())
        if (this.bank) form.append('bank', this.bank)
        if (this.file) form.append('file', this.file)
        await request.post('/commerce/workspaces/' + this.workspace + '/orders/' + this.order.id + '/claims', form, { localErrors: true, timeout: 60000 })
        this.$emit('sent')
      } catch (e) {
        this.error = (e.response && e.response.data && e.response.data.message) || 'Kiểm tra thông tin rồi thử lại.'
      } finally { this.busy = false }
    }
  }
}
</script>

<style scoped>
.svc-claim { display: grid; gap: 12px; }
.svc-claim label { display: grid; gap: 5px; font-weight: 600; }
.svc-claim input { min-height: 42px; padding: 8px 10px; border: 1px solid #A9B1C2; border-radius: var(--tb-radius); font: inherit; font-weight: 400; }
.svc-claim input[type=file] { min-height: 0; padding: 6px; }
.svc-claim small { font-weight: 400; color: var(--tb-muted); }
.svc-claim__hint { margin: 0; font-size: 13.5px; color: var(--tb-muted); }
.svc-claim__error { margin: 0; padding: 10px 12px; border: 1px solid var(--tb-line); }
.svc-claim__error strong { color: var(--tb-seal-text); }
.svc-claim__actions { display: flex; justify-content: flex-end; gap: 10px; }
.svc-btn { min-height: 44px; padding: 8px 18px; background: var(--tb-action); border: 1px solid var(--tb-action); border-radius: var(--tb-radius); color: #fff; font: inherit; font-weight: 600; cursor: pointer; }
.svc-btn:disabled { opacity: .55; }
.svc-btn--ghost { background: #fff; color: var(--tb-brand); border-color: #A9B1C2; }
.svc-btn--ghost:hover:not(:disabled) { background: var(--tb-tint); color: var(--tb-brand); border-color: var(--tb-brand); }
</style>
