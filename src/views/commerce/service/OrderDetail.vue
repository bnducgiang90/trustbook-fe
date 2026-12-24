<template>
  <article class="svc-detail" :data-order-id="order.id">
    <header class="svc-detail__head">
      <div>
        <h3>{{ orderTitle(order) }}, {{ money(order.total) }}</h3>
        <p>Đơn <span class="mono">{{ order.transfer_code }}</span>, {{ stateText }}</p>
      </div>
      <seal-stamp v-if="order.state === 'paid'" text="ĐÃ THANH TOÁN" :date="date(order.paid_at)" :code="order.transfer_code" />
    </header>
    <p v-if="pendingActivation" class="svc-detail__note" role="status" data-testid="paid-pending-activation">
      <strong>Đã nhận tiền, đang kích hoạt.</strong> Mã tra cứu: <span class="mono">{{ lookupCode }}</span>.
      Không cần chuyển khoản lại hoặc tạo đơn thay thế; theo dõi tiến trình tại đây hoặc liên hệ hỗ trợ kèm mã tra cứu.
    </p>
    <p v-if="refunding" class="svc-detail__note" role="status" data-testid="order-refund">
      <strong>{{ order.display_state === 'refunded' ? 'Đơn đã đóng và đã hoàn tiền.' : 'Đơn đã đóng, đang hoàn tiền.' }}</strong>
      Không chuyển khoản thêm cho đơn này. Cần dùng gói thì đặt đơn mới.
    </p>
    <dl class="svc-detail__dl">
      <dt>Bên mua</dt><dd>{{ order.buyer_name }}</dd>
      <dt v-if="order.buyer_tax">MST</dt><dd v-if="order.buyer_tax" class="mono">{{ order.buyer_tax }}</dd>
      <dt>Email hóa đơn</dt><dd>{{ order.email }}</dd>
      <dt v-if="order.phone">Điện thoại</dt><dd v-if="order.phone">{{ order.phone }}</dd>
      <dt>Đã nhận</dt><dd class="num">{{ money(order.allocated) }} trên tổng {{ money(order.total) }}</dd>
      <dt v-if="order.effective_at">Hiệu lực từ</dt><dd v-if="order.effective_at">{{ date(order.effective_at) }}</dd>
      <dt v-if="order.period_end">Kỳ dịch vụ</dt><dd v-if="order.period_end">Kỳ dịch vụ {{ date(order.period_start) }} đến {{ date(order.period_end) }}</dd>
      <dt v-if="order.replaces">Thay thế đơn</dt><dd v-if="order.replaces" class="mono">{{ order.replaces }}</dd>
      <dt>Hóa đơn</dt>
      <dd>
        <template v-if="refunding && !order.invoice_reference">Không phát hành hóa đơn cho đơn này</template>
        <template v-else-if="order.invoice_state">{{ order.invoice_reference || (order.invoice_state === 'error' ? 'Chờ xử lý lỗi phát hành' : 'Đang xử lý') }}
          <a v-if="order.lookup_url" :href="order.lookup_url" target="_blank" rel="noopener noreferrer">Tra cứu hóa đơn</a></template>
        <template v-else>Phát hành sau khi đơn đã thanh toán</template>
      </dd>
      <template v-for="a in amendments">
        <dt :key="'t' + a.case_id">Hóa đơn thay thế</dt>
        <dd :key="'d' + a.case_id"><a :href="a.lookup_url" target="_blank" rel="noopener noreferrer">Hóa đơn thay thế {{ a.reference }}</a>, thay cho {{ order.invoice_reference }}</dd>
      </template>
    </dl>

    <h4>Tiến trình</h4>
    <order-timeline :order="order" :claims="claims" />

    <template v-if="payments.length">
      <h4>Giao dịch</h4>
      <ul class="svc-detail__list">
        <li v-for="p in payments" :key="p.source + p.reference">
          <span class="num">{{ money(p.state === 'allocated' ? p.allocated : p.amount) }}</span>, mã <span class="mono">{{ p.reference }}</span>, {{ time(p.source_at) }}
          <span class="svc-detail__muted">{{ p.state === 'allocated' ? 'Đã ghi vào đơn' : p.state === 'refund' ? 'Sẽ hoàn lại cho người chuyển' : 'Cần đối soát' }}
            <button v-if="canRecreate" type="button" class="svc-link" @click="$emit('reconcile', { ...p, transfer_code: order.transfer_code })">Tra soát</button></span>
        </li>
      </ul>
    </template>

    <template v-if="orderClaims.length">
      <h4>Báo chuyển khoản</h4>
      <ul class="svc-detail__list">
        <li v-for="c in orderClaims" :key="c.id">{{ money(c.amount) }} lúc {{ time(c.paid_at) }}<span v-if="c.bank">, {{ c.bank }}</span>
          <span class="svc-detail__muted">{{ { open: 'Đang đối chiếu', used: 'Đã xác nhận', rejected: 'Chưa xác nhận được' }[c.state] }}</span></li>
      </ul>
    </template>

    <template v-if="orderMails.length">
      <h4>Thư đã gửi</h4>
      <ul class="svc-detail__list">
        <li v-for="(m, i) in orderMails" :key="i">{{ mailName(m.template) }} tới {{ m.recipient }}
          <span class="svc-detail__muted">{{ m.state === 'sent' ? time(m.sent_at) : 'Đang gửi' }}</span></li>
      </ul>
    </template>

    <h4>Hợp đồng đã chấp thuận</h4>
    <p>Phiên bản {{ order.terms_version }}, chấp thuận lúc {{ time(order.accepted_at) }}.
      <router-link :to="'/hop-dong/' + encodeURIComponent(order.terms_version)" target="_blank">Mở phiên bản {{ order.terms_version }} ở trang riêng</router-link></p>
    <div class="svc-detail__actions">
      <router-link :to="print('contract')" target="_blank" class="svc-btn svc-btn--ghost">Xem và lưu hợp đồng (PDF)</router-link>
      <router-link v-if="!refunding" :to="print('confirm')" target="_blank" class="svc-btn svc-btn--ghost">In xác nhận đặt hàng</router-link>
      <router-link v-if="order.state === 'paid'" :to="print('receipt')" target="_blank" class="svc-btn svc-btn--ghost">In biên nhận</router-link>
      <button v-if="order.state === 'expired' && canRecreate" type="button" class="svc-btn" @click="$emit('recreate', order)">Tạo lại đơn</button>
    </div>
  </article>
</template>

<script>
import SealStamp from '../site/SealStamp'
import OrderTimeline from './OrderTimeline'
import { MAIL_NAMES, ORDER_STATES, date, isRefund, money, orderTitle, time } from './format'
import { isPaidPendingActivation, orderDisplayState } from '../trial/trial-policy'

// R7.6, R7.7, R8.8: contract, payments, invoice, timeline and mails of one order.
export default {
  name: 'OrderDetail',
  components: { SealStamp, OrderTimeline },
  props: {
    workspace: { type: String, required: true },
    order: { type: Object, required: true },
    details: { type: Object, required: true },
    canRecreate: { type: Boolean, default: false }
  },
  computed: {
    refunding() { return isRefund(this.order) },
    pendingActivation() { return isPaidPendingActivation(this.order) },
    lookupCode() { return this.order.reference || this.order.transfer_code || this.order.id },
    stateText() { const st = orderDisplayState(this.order); return ORDER_STATES[st] || st },
    claims() { return this.details.claims || [] },
    orderClaims() { return this.claims.filter(c => c.order_id === this.order.id) },
    payments() { return (this.details.payments || []).filter(p => p.order_id === this.order.id) },
    amendments() { return (this.details.amendments || []).filter(a => a.order_id === this.order.id) },
    orderMails() { return (this.details.mails || []).filter(m => m.order_id === this.order.id) }
  },
  methods: {
    money, date, time, orderTitle,
    mailName(t) { return MAIL_NAMES[t] || t },
    print(kind) { return { path: '/don-hang/' + this.workspace + '/' + this.order.id + '/in', query: { kind }} }
  }
}
</script>

<style scoped>
.svc-detail { padding: 4px 0; }
.svc-detail__head { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
.svc-detail__head h3 { margin: 0; font-size: 19px; color: var(--tb-link); }
.svc-detail__head p { margin: 4px 0 0; }
.svc-detail__note { margin: 12px 0 0; padding: 10px 12px; border: 1px solid var(--tb-line); }
.svc-detail__dl { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 6px 16px; margin: 16px 0; }
.svc-detail__dl dt { color: var(--tb-muted); }
.svc-detail__dl dd { margin: 0; overflow-wrap: anywhere; }
.svc-detail h4 { margin: 18px 0 6px; font-size: 15px; }
.svc-detail__list { margin: 0; padding: 0; list-style: none; }
.svc-detail__list li { padding: 7px 0; border-bottom: 1px solid var(--tb-line); }
.svc-detail__muted { display: block; font-size: 13px; color: var(--tb-muted); }
.svc-detail__actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 12px; }
.svc-btn { display: inline-flex; align-items: center; min-height: var(--tb-control-height); padding: 8px 16px; background: var(--tb-action); border: 1px solid var(--tb-action); border-radius: var(--tb-radius); color: #fff; font: inherit; font-weight: 600; cursor: pointer; text-decoration: none; }
.svc-btn--ghost { background: var(--tb-surface); color: var(--tb-link); border-color: #A9B1C2; }
.svc-btn--ghost:hover:not(:disabled) { background: var(--tb-tint); color: var(--tb-link); border-color: var(--tb-brand); }
.svc-link { margin-left: 8px; padding: 0; border: 0; background: none; color: var(--tb-link); font: inherit; text-decoration: underline; cursor: pointer; }
.mono { font-family: var(--tb-mono); }
.num { font-variant-numeric: tabular-nums; }
@media (max-width: 640px) { .svc-detail__dl { grid-template-columns: 1fr; gap: 0; } .svc-detail__dl dt { padding-top: 8px; } }
</style>
