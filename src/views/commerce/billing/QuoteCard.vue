<template>
  <article class="tb-quote" :class="'is-' + quote.state" :data-quote="quote.id">
    <h4>{{ title }}</h4>
    <p class="tb-quote__meta">
      Hiệu lực từ {{ when(quote.effective_at) }}.
      <template v-if="quote.months">Gia hạn thêm {{ quote.months }} tháng.</template>
      <template v-else>Giữ nguyên ngày hết hạn hiện tại.</template>
      Hạn mức mới: {{ quote.units }} đơn vị, {{ quote.seats }} người dùng.
    </p>
    <table class="tb-quote__lines">
      <tbody>
        <tr v-for="(line, index) in lines" :key="index"><td>{{ line.label }}</td><td class="num">{{ money(line.amount) }}</td></tr>
        <tr v-if="quote.tax"><td>Thuế</td><td class="num">{{ money(quote.tax) }}</td></tr>
        <tr class="tb-quote__total"><th scope="row">Tổng cộng</th><td class="num">{{ money(quote.total) }}</td></tr>
      </tbody>
    </table>
    <p v-if="quote.state === 'accepted'" class="tb-quote__state">Đã chấp thuận. Thanh toán theo đơn hàng bên dưới.</p>
    <p v-else-if="quote.state === 'expired'" class="tb-quote__state">Báo giá đã hết hạn ngày {{ when(quote.valid_until) }}.</p>
    <form v-else-if="canAccept" @submit.prevent="accept">
      <p class="tb-quote__meta">Báo giá có hiệu lực đến {{ when(quote.valid_until) }}.</p>
      <fieldset v-if="mustChoose">
        <legend>Chọn tối đa {{ quote.units }} đơn vị tiếp tục hoạt động. Đơn vị còn lại chuyển sang chỉ đọc, vẫn xem và xuất được dữ liệu.</legend>
        <label v-for="unit in units" :key="unit.mst" class="check">
          <input v-model="keep" type="checkbox" :value="unit.mst" :disabled="!keep.includes(unit.mst) && keep.length >= quote.units"> {{ unit.name }} ({{ unit.mst }})
        </label>
      </fieldset>
      <label class="check"><input v-model="consent" type="checkbox" required> Tôi có quyền đặt hàng và đồng ý với báo giá và hợp đồng hiện hành.</label>
      <button :disabled="busy || !consent || (mustChoose && !keep.length)">Chấp thuận báo giá và tạo đơn</button>
    </form>
  </article>
</template>

<script>
// G02: a quote sent by operations; accepting it creates an order of kind change or addon at the quoted price.
import { money } from '../offers'
export default {
  name: 'QuoteCard',
  props: {
    quote: { type: Object, required: true },
    units: { type: Array, default: () => [] },
    canAccept: { type: Boolean, default: false },
    busy: { type: Boolean, default: false }
  },
  data: () => ({ consent: false, keep: [] }),
  computed: {
    lines() { try { return JSON.parse(this.quote.lines) } catch { return [] } },
    mustChoose() { return this.units.length > this.quote.units },
    title() {
      const what = this.quote.kind === 'addon' ? 'Báo giá mua thêm' : 'Báo giá đổi gói'
      return what + ' ' + (this.quote.from_plan ? this.quote.from_plan + ' sang ' : '') + this.quote.to_plan
    }
  },
  methods: {
    money,
    when(value) { return new Date(value).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) },
    accept() { this.$emit('accept', { id: this.quote.id, keepUnits: this.mustChoose ? this.keep : [] }) }
  }
}
</script>

<style scoped>
.tb-quote { margin: 12px 0; padding: 14px 16px; border: 1px solid #D5DAE5; border-top: 4px solid #EF5A24; border-radius: 6px; }
.tb-quote.is-accepted, .tb-quote.is-expired { border-top-color: #A9B1C2; }
.tb-quote h4 { margin: 0; font-size: 17px; }
.tb-quote__meta { margin: 6px 0 0; font-size: 14px; color: #3D4659; }
.tb-quote__lines { width: 100%; max-width: 560px; border-collapse: collapse; margin-top: 10px; font-size: 14px; }
.tb-quote__lines td, .tb-quote__lines th { padding: 6px 4px; border-bottom: 1px solid #E6E9F0; text-align: left; }
.tb-quote__lines .num { text-align: right; font-variant-numeric: tabular-nums; }
.tb-quote__total th, .tb-quote__total td { font-weight: 800; border-bottom: 4px double #101828; }
.tb-quote__state { font-weight: 600; }
fieldset { margin: 10px 0; border: 1px solid #D5DAE5; border-radius: 6px; padding: 10px 12px; }
legend { font-size: 14px; padding: 0 4px; }
.check { display: flex; align-items: center; gap: 8px; font-weight: 400; }
</style>
