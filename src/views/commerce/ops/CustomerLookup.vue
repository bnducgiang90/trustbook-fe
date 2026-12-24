<template>
  <div class="customers" data-testid="ops-customers">
    <form class="search" @submit.prevent="search">
      <label for="customer-q">Email, mã số thuế, mã đơn hoặc tên không gian</label>
      <div class="row">
        <input id="customer-q" v-model.trim="q" minlength="3" maxlength="200" required>
        <button class="tb-primary" :disabled="busy">Tìm</button>
      </div>
    </form>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <p v-else-if="searched && !results.length" class="muted">Không tìm thấy khách hàng phù hợp.</p>
    <article v-for="w in results" :key="w.id" class="customer">
      <h3>{{ w.name }}</h3>
      <p class="muted">Chủ: {{ w.owner || 'không rõ' }} {{ w.owner_email }}. Gói {{ w.plan || 'chưa có' }}<span v-if="w.ends">, hết hạn {{ day(w.ends) }}</span><span v-if="w.unit_limit">, {{ w.unit_limit }} đơn vị, {{ w.seat_limit }} người dùng</span></p>
      <div class="grid">
        <section>
          <h4>Đơn hàng</h4>
          <p v-if="!w.orders.length" class="muted">Chưa có đơn.</p>
          <ul><li v-for="o in w.orders" :key="o.transfer_code"><span class="mono">{{ o.transfer_code }}</span> {{ o.plan }} {{ o.months }} tháng, {{ money(o.total) }}, {{ ORDER_STATES[o.state] || o.state }}</li></ul>
        </section>
        <section>
          <h4>Đơn vị kế toán</h4>
          <p v-if="!w.units.length" class="muted">Chưa có đơn vị.</p>
          <ul><li v-for="u in w.units" :key="u.mst"><span class="mono">{{ u.mst }}</span> {{ u.name }}<span v-if="u.read_only">, chỉ đọc</span></li></ul>
        </section>
        <section>
          <h4>Yêu cầu mở sổ</h4>
          <p v-if="!w.requests.length" class="muted">Chưa có yêu cầu.</p>
          <ul><li v-for="r in w.requests" :key="r.mst"><span class="mono">{{ r.mst }}</span> {{ r.name }}, {{ STATES[r.status] || r.status }}</li></ul>
        </section>
      </div>
    </article>
  </div>
</template>

<script>
import request from '@/utils/request'
import { STATES } from './BookQueue'

const ORDER_STATES = { pending: 'chờ thanh toán', confirming: 'chờ xác nhận', paid: 'đã thanh toán', expired: 'hết hạn', cancelled: 'đã hủy' }
// Spec P4, R4.1: read-only look at a customer, by email, MST or order code.
export default {
  name: 'CustomerLookup',
  data: () => ({ q: '', results: [], busy: false, error: '', searched: false, STATES, ORDER_STATES }),
  methods: {
    money(v) { return Number(v || 0).toLocaleString('vi-VN') + ' đ' },
    day(v) { return v ? new Date(v).toLocaleDateString('vi-VN') : '' },
    async search() {
      this.busy = true; this.error = ''
      try { this.results = await request.get('/commerce/ops/customers', { localErrors: true, params: { q: this.q }}); this.searched = true } catch (e) {
        this.error = (e.response && e.response.data && e.response.data.message) || 'Chưa tìm được. Thử lại.'
      } finally { this.busy = false }
    }
  }
}
</script>

<style scoped>
.search { max-width: 620px; margin-bottom: 16px; }
.search label { display: block; margin-bottom: 6px; font-weight: 600; }
.row { display: flex; flex-wrap: wrap; gap: 8px; }
.row input { flex: 1 1 12rem; }
.tb-primary { min-height: var(--tb-control-height); padding: 6px 16px; border: 1px solid var(--tb-action); border-radius: var(--tb-radius); background: var(--tb-action); color: #fff; font: inherit; font-weight: 600; cursor: pointer; }
.tb-primary:disabled { opacity: .6; }
.customer { margin-bottom: 14px; padding: 14px 16px; background: var(--tb-surface); border: 1px solid #D5DAE5; }
.customer h3 { margin: 0 0 4px; color: var(--tb-link); }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px 24px; margin-top: 10px; }
.grid h4 { margin: 0 0 4px; font-size: 13px; }
.grid ul { margin: 0; padding-left: 18px; }
.muted { color: var(--tb-muted); font-size: 13px; }
.error { color: #B42318; font-weight: 600; }
.mono { font-family: 'IBM Plex Mono', monospace; }
</style>
