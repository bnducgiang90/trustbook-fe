<template>
  <section class="svc-hist" aria-labelledby="svc-hist-title">
    <h3 id="svc-hist-title">Lịch sử đơn hàng</h3>
    <p v-if="!orders.length" class="svc-hist__empty">Chưa có đơn hàng.</p>
    <table v-else class="svc-hist__table">
      <thead>
        <tr><th scope="col">Mã đơn</th><th scope="col">Gói và chu kỳ</th><th scope="col" class="num">Số tiền</th><th scope="col">Trạng thái</th><th scope="col">Ngày tạo</th></tr>
      </thead>
      <tbody>
        <tr v-for="o in orders" :id="'order-row-' + o.id" :key="o.id" :data-order-id="o.id" tabindex="0" :class="{ 'is-open': o.id === highlight }"
            @click="$emit('open', o)" @keydown.enter="$emit('open', o)">
          <td data-label="Mã đơn"><span class="mono">{{ o.transfer_code }}</span></td>
          <td data-label="Gói và chu kỳ">{{ orderTitle(o) }}</td>
          <td data-label="Số tiền" class="num">{{ money(o.total) }}</td>
          <td data-label="Trạng thái"><status-text :class="'svc-state svc-state--' + o.state" :text="stateText(o)" /></td>
          <td data-label="Ngày tạo">{{ date(o.accepted_at) }}</td>
        </tr>
      </tbody>
    </table>
  </section>
</template>

<script>
import { ORDER_STATES, date, isRefund, money, orderTitle } from './format'
import StatusText from '@/components/StatusText'

// R7.6: orders as a table; on a phone each row becomes a card. A row opens the order detail.
export default {
  components: { StatusText },
  name: 'OrderHistory',
  props: { orders: { type: Array, required: true }, highlight: { type: String, default: '' }},
  methods: {
    money, date, orderTitle,
    stateText(o) {
      if (isRefund(o)) return ORDER_STATES[o.display_state]
      if (o.state === 'paid' && !o.period_start) return 'Đã thanh toán, đang kích hoạt'
      return ORDER_STATES[o.state] || o.state
    }
  }
}
</script>

<style scoped>
.svc-hist h3 { margin: 8px 0; font-size: 17px; }
.svc-hist__empty { color: var(--tb-muted); }
.svc-hist__table { width: 100%; border-collapse: collapse; background: var(--tb-surface); border: 1px solid var(--tb-line); }
.svc-hist__table th { text-align: left; padding: 9px 12px; font-size: 13px; color: var(--tb-muted); border-bottom: 1px solid var(--tb-line); background: var(--tb-tint); }
.svc-hist__table td { padding: 11px 12px; border-bottom: 1px solid var(--tb-line); }
.svc-hist__table tbody tr { cursor: pointer; }
.svc-hist__table tbody tr:hover { background: var(--tb-tint); }
.svc-hist__table tbody tr:focus { outline: 2px solid var(--tb-focus); outline-offset: -2px; }
.svc-hist__table tr.is-open { background: var(--tb-tint); }
.num { text-align: right; font-variant-numeric: tabular-nums; }
.mono { font-family: var(--tb-mono); }
.svc-state--paid { color: var(--tb-ok); font-weight: 700; }
.svc-state--pending, .svc-state--confirming { color: var(--tb-link); font-weight: 700; }
.svc-state--expired, .svc-state--cancelled { color: var(--tb-muted); }
@media (max-width: 640px) {
  .svc-hist__table, .svc-hist__table tbody, .svc-hist__table tr, .svc-hist__table td { display: block; width: 100%; box-sizing: border-box; }
  .svc-hist__table thead { display: none; }
  .svc-hist__table { border: 0; background: none; }
  .svc-hist__table tr { margin-bottom: 10px; padding: 8px 12px; background: var(--tb-surface); border: 1px solid var(--tb-line); }
  .svc-hist__table td { display: flex; justify-content: space-between; gap: 12px; padding: 5px 0; border: 0; text-align: right; }
  .svc-hist__table td::before { content: attr(data-label); color: var(--tb-muted); text-align: left; }
}
</style>
