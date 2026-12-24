<template>
  <article :id="'order-' + order.id" class="svc-pay" :data-order-id="order.id" aria-labelledby="svc-pay-title">
    <header class="svc-pay__head">
      <h2 id="svc-pay-title">{{ pendingActivation ? 'Đã nhận tiền, đang kích hoạt' : confirming ? 'Đang xác nhận thanh toán' : 'Chờ thanh toán' }}</h2>
      <p>Đơn <strong class="mono">{{ order.transfer_code }}</strong>, {{ title }}</p>
    </header>
    <div v-if="pendingActivation" class="svc-pay__notice" role="status" data-testid="pending-activation-lock">
      <p><strong>Đã nhận tiền, đang kích hoạt.</strong> Mã tra cứu: <strong class="mono">{{ order.reference || order.transfer_code }}</strong>.</p>
      <p>Hệ thống đang kích hoạt gói dịch vụ từ biên nhận đã ghi nhận. Không chuyển khoản lại và không tạo đơn thanh toán thay thế.</p>
    </div>
    <div v-else-if="confirming" class="svc-pay__notice" role="status">
      <p><strong>Đã nhận thông tin chuyển khoản.</strong> Bạn báo đã chuyển {{ money(lastClaim.amount) }} lúc {{ time(lastClaim.paid_at) }}.
        Chúng tôi xác nhận {{ company.sla || 'trong giờ làm việc' }}. Giờ làm việc {{ company.hours }}. Ngoài giờ, đơn được xử lý vào đầu giờ làm việc kế tiếp.</p>
      <p>Đơn không tự hết hạn trong lúc chờ xác nhận.</p>
    </div>
    <div v-if="!pendingActivation" class="svc-pay__grid" data-testid="pending-payment-qr-grid">
      <figure class="svc-pay__qr">
        <img v-if="qrUrl" :src="qrUrl" :alt="'Mã QR chuyển khoản đơn ' + order.transfer_code" width="220" height="220">
        <p v-else class="svc-pay__noqr">{{ qrNote }}</p>
        <figcaption>Mở ứng dụng ngân hàng, chọn quét mã QR. Số tiền và nội dung đã điền sẵn.</figcaption>
      </figure>
      <div>
        <p class="svc-pay__lead">Chuyển {{ money(remaining) }} đến {{ order.beneficiary }}</p>
        <dl class="svc-pay__dl">
          <dt>Ngân hàng</dt><dd>{{ order.bank_name }}</dd>
          <dt>Chủ tài khoản</dt><dd>{{ order.beneficiary }}<copy-button :value="order.beneficiary" label="chủ tài khoản" /></dd>
          <dt>Số tài khoản</dt><dd><span class="mono">{{ order.bank_account }}</span><copy-button :value="order.bank_account" label="số tài khoản" /></dd>
          <dt>Số tiền</dt><dd class="num"><strong>{{ money(remaining) }}</strong><copy-button :value="remaining" label="số tiền" /></dd>
          <dt>Nội dung</dt><dd><strong class="mono">{{ order.transfer_code }}</strong><copy-button :value="order.transfer_code" label="nội dung chuyển khoản" /></dd>
          <dt v-if="Number(order.allocated)">Đã nhận</dt><dd v-if="Number(order.allocated)" class="num">{{ money(order.allocated) }} trên tổng {{ money(order.total) }}</dd>
          <dt>Hạn thanh toán</dt><dd>{{ time(order.expires) }}<template v-if="!confirming">. <pay-countdown :expires="order.expires" /></template></dd>
        </dl>
        <p class="svc-hint">Ghi đúng nội dung {{ order.transfer_code }} để chúng tôi xác nhận nhanh. Chúng tôi xác nhận {{ company.sla || 'trong giờ làm việc' }}. Giờ làm việc {{ company.hours }}.</p>
        <div v-if="canBill && !pendingActivation" class="svc-pay__actions">
          <button v-if="!confirming" type="button" class="svc-btn" :disabled="busy" @click="$emit('claim', order)">Tôi đã chuyển khoản</button>
          <button v-else type="button" class="svc-btn svc-btn--ghost" :disabled="busy" @click="$emit('claim', order)">Gửi thêm thông tin</button>
          <button v-if="gatewayEnabled" type="button" class="svc-btn svc-btn--ghost" :disabled="busy" @click="$emit('gateway', order)">Thanh toán qua cổng</button>
          <button v-if="!confirming && !Number(order.allocated)" type="button" class="svc-link" :disabled="busy" @click="$emit('cancel', order)">Hủy đơn</button>
          <router-link :to="printLink" target="_blank" class="svc-link">In xác nhận đặt hàng</router-link>
        </div>
      </div>
    </div>
    <order-timeline :order="order" :claims="claims" />
    <payment-faq />
  </article>
</template>

<script>
import request from '@/utils/request'
import CopyButton from '../billing/CopyButton'
import PayCountdown from '../billing/PayCountdown'
import OrderTimeline from './OrderTimeline'
import PaymentFaq from './PaymentFaq'
import { left, money, orderTitle, time } from './format'
import { isPaidPendingActivation } from '../trial/trial-policy'

// R2.4, R7.5: the open order with its VietQR, transfer details and copy buttons.
export default {
  name: 'PendingPayment',
  components: { CopyButton, PayCountdown, OrderTimeline, PaymentFaq },
  props: {
    workspace: { type: String, required: true },
    order: { type: Object, required: true },
    claims: { type: Array, default: () => [] },
    company: { type: Object, default: () => ({}) },
    canBill: { type: Boolean, default: false },
    busy: { type: Boolean, default: false },
    gatewayEnabled: { type: Boolean, default: false }
  },
  data: () => ({ qrUrl: '', qrNote: 'Đang tải mã QR.' }),
  computed: {
    pendingActivation() { return isPaidPendingActivation(this.order) },
    confirming() { return this.order.state === 'confirming' },
    remaining() { return left(this.order) },
    title() { return orderTitle(this.order) + ', ' + money(this.order.total) },
    lastClaim() { return this.claims.filter(c => c.order_id === this.order.id).sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))[0] || {} },
    qrPath() { return '/commerce/workspaces/' + this.workspace + '/orders/' + this.order.id + '/qr.png?left=' + this.remaining },
    printLink() { return { path: '/don-hang/' + this.workspace + '/' + this.order.id + '/in', query: { kind: 'confirm' }} }
  },
  watch: { qrPath: { immediate: true, handler: 'loadQr' }},
  beforeDestroy() { if (this.qrUrl) URL.revokeObjectURL(this.qrUrl) },
  methods: {
    money, time,
    // The image needs the sign-in token, so it is fetched and shown from memory.
    async loadQr() {
      if (this.pendingActivation) {
        this.qrUrl = ''
        return
      }
      try {
        const blob = await request.get(this.qrPath, { localErrors: true, responseType: 'blob' })
        if (this.qrUrl) URL.revokeObjectURL(this.qrUrl)
        this.qrUrl = URL.createObjectURL(blob)
      } catch {
        this.qrUrl = ''
        this.qrNote = 'Chưa có mã QR cho tài khoản nhận này. Chuyển khoản theo thông tin bên cạnh.'
      }
    }
  }
}
</script>

<style scoped>
.svc-pay { padding: 20px 22px; margin: 4px 0 20px; background: var(--tb-surface); border: 1px solid var(--tb-line); border-top: 4px solid var(--tb-seal); }
.svc-pay__head h2 { margin: 0; font-size: 22px; color: var(--tb-link); }
.svc-pay__head p { margin: 4px 0 14px; }
.svc-pay__notice { padding: 12px 14px; margin-bottom: 14px; border: 1px solid var(--tb-line); }
.svc-pay__notice p { margin: 0 0 4px; }
.svc-pay__notice strong { color: var(--tb-seal-text); }
.svc-pay__grid { display: grid; grid-template-columns: 240px minmax(0, 1fr); gap: 24px; align-items: start; }
.svc-pay__qr { margin: 0; }
.svc-pay__qr img { display: block; width: 220px; height: 220px; padding: 8px; border: 1px solid var(--tb-line); background: var(--tb-surface); }
.svc-pay__qr figcaption { margin-top: 6px; font-size: 13px; color: var(--tb-muted); max-width: 236px; }
.svc-pay__noqr { display: grid; place-items: center; width: 220px; height: 220px; margin: 0; padding: 12px; border: 1px dashed #A9B1C2; color: var(--tb-muted); font-size: 14px; text-align: center; }
.svc-pay__lead { margin: 0 0 8px; font-size: 18px; font-weight: 700; }
.svc-pay__dl { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 8px 16px; margin: 0 0 10px; }
.svc-pay__dl dt { color: var(--tb-muted); padding-top: 8px; }
.svc-pay__dl dd { margin: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 4px; min-height: 36px; overflow-wrap: anywhere; }
.svc-pay__actions { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 16px; margin-top: 12px; }
.svc-hint { font-size: 13.5px; color: var(--tb-muted); }
.svc-btn { min-height: var(--tb-control-height); padding: 8px 18px; background: var(--tb-action); border: 1px solid var(--tb-action); border-radius: var(--tb-radius); color: #fff; font: inherit; font-weight: 600; cursor: pointer; }
.svc-btn:hover:not(:disabled) { background: var(--tb-action-hover); }
.svc-btn:disabled { opacity: .55; cursor: default; }
.svc-btn--ghost { background: var(--tb-surface); color: var(--tb-link); border-color: #A9B1C2; }
.svc-btn--ghost:hover:not(:disabled) { background: var(--tb-tint); color: var(--tb-link); border-color: var(--tb-brand); }
.svc-link { padding: 0; border: 0; background: none; color: var(--tb-link); font: inherit; text-decoration: underline; cursor: pointer; }
.mono { font-family: var(--tb-mono); }
.num { font-variant-numeric: tabular-nums; }
@media (max-width: 640px) {
  .svc-pay { padding: 16px; }
  .svc-pay__grid { grid-template-columns: 1fr; }
  .svc-pay__qr img, .svc-pay__noqr { margin: 0 auto; }
  .svc-pay__qr figcaption { margin: 6px auto 0; text-align: center; }
  .svc-pay__dl { grid-template-columns: 1fr; gap: 0; }
  .svc-pay__dl dt { padding-top: 10px; }
  .svc-pay__actions .svc-btn { flex: 1 1 100%; }
}
</style>
