<template>
  <aside class="svc-sum" aria-label="Tóm tắt đơn hàng">
    <h3>Tóm tắt đơn</h3>
    <dl>
      <dt>Gói</dt><dd>{{ plan }}</dd>
      <dt>Chu kỳ</dt><dd>{{ months }} tháng</dd>
      <dt>Giá gốc</dt><dd class="num">{{ money(price.gross) }}</dd>
      <dt>Giảm</dt><dd class="num">{{ price.discount ? money(-price.discount) : money(0) }}</dd>
      <dt>{{ taxLabel }}</dt><dd class="num">{{ money(price.tax) }}</dd>
    </dl>
    <p class="svc-sum__total"><span>Tổng thanh toán</span><strong class="num">{{ money(price.total) }}</strong></p>
    <slot />
  </aside>
</template>

<script>
import { money } from './format'

export default {
  name: 'OrderSummary',
  props: {
    plan: { type: String, required: true },
    months: { type: Number, required: true },
    price: { type: Object, required: true },
    taxLabel: { type: String, default: 'Thuế' }
  },
  methods: { money }
}
</script>

<style scoped>
.svc-sum { display: grid; gap: 10px; padding: 18px; background: var(--tb-surface); border: 1px solid var(--tb-line); border-top: 4px solid var(--tb-brand); }
.svc-sum h3 { margin: 0; font-size: 16px; }
.svc-sum dl { display: grid; grid-template-columns: 1fr auto; gap: 6px 12px; margin: 0; }
.svc-sum dt { color: var(--tb-muted); }
.svc-sum dd { margin: 0; text-align: right; }
.svc-sum__total { display: flex; justify-content: space-between; align-items: baseline; margin: 0; padding-top: 10px; border-top: 3px double var(--tb-ink); }
.svc-sum__total strong { font-size: 22px; color: var(--tb-link); }
.num { font-variant-numeric: tabular-nums; }
</style>
