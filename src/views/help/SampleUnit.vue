<template>
  <main class="tb-page sample">
    <header class="tb-heading"><h1>Đơn vị mẫu</h1></header>
    <p class="sample-note" role="note"><strong>{{ SAMPLE.name }}.</strong> Sổ chỉ đọc, tháng {{ SAMPLE.month }}. Số liệu là giả, dùng để xem trước cách TrustBook ghi sổ và lập báo cáo. Không có nút ghi hay sửa trên trang này.</p>
    <div class="sample-tabs" role="tablist" aria-label="Phần xem">
      <button v-for="t in tabs" :key="t.key" type="button" role="tab" :aria-selected="tab === t.key ? 'true' : 'false'" :class="{ 'is-on': tab === t.key }" @click="tab = t.key">{{ t.label }}</button>
    </div>

    <section v-if="tab === 'vouchers'" class="tb-panel sample-wrap">
      <table class="tb-grid" data-testid="sample-vouchers">
        <thead><tr><th>Ngày</th><th>Số chứng từ</th><th>Nội dung</th><th>TK Nợ</th><th>TK Có</th><th class="numeric">Số tiền</th></tr></thead>
        <tbody>
          <template v-for="v in SAMPLE.vouchers">
            <tr v-for="(l, i) in v.lines" :key="v.no + i">
              <td>{{ i === 0 ? v.day : '' }}</td><td>{{ i === 0 ? v.no : '' }}</td><td>{{ i === 0 ? v.text : '' }}</td>
              <td>{{ l[0] }}</td><td>{{ l[1] }}</td><td class="numeric">{{ money(l[2]) }}</td>
            </tr>
          </template>
        </tbody>
      </table>
    </section>

    <section v-else-if="tab === 'trial'" class="tb-panel">
      <div class="sample-wrap">
        <table class="tb-grid" data-testid="sample-trial">
          <thead>
            <tr><th rowspan="2">Tài khoản</th><th rowspan="2">Tên tài khoản</th><th colspan="2" class="numeric">Đầu kỳ</th><th colspan="2" class="numeric">Phát sinh</th><th colspan="2" class="numeric">Cuối kỳ</th></tr>
            <tr><th class="numeric">Nợ</th><th class="numeric">Có</th><th class="numeric">Nợ</th><th class="numeric">Có</th><th class="numeric">Nợ</th><th class="numeric">Có</th></tr>
          </thead>
          <tbody>
            <tr v-for="r in tb" :key="r.account"><td>{{ r.account }}</td><td>{{ r.name }}</td>
              <td class="numeric">{{ money(r.openDebit) }}</td><td class="numeric">{{ money(r.openCredit) }}</td>
              <td class="numeric">{{ money(r.debit) }}</td><td class="numeric">{{ money(r.credit) }}</td>
              <td class="numeric">{{ money(r.closeDebit) }}</td><td class="numeric">{{ money(r.closeCredit) }}</td></tr>
          </tbody>
          <tfoot><tr><td colspan="2"><strong>Cộng</strong></td>
            <td v-for="k in ['openDebit', 'openCredit', 'debit', 'credit', 'closeDebit', 'closeCredit']" :key="k" class="numeric"><strong>{{ money(total(k)) }}</strong></td></tr></tfoot>
        </table>
      </div>
    </section>

    <section v-else class="tb-panel">
      <table class="tb-grid sample-income" data-testid="sample-income">
        <tbody><tr v-for="r in pl" :key="r.label" :class="{ 'is-total': r.total }"><td>{{ r.label }}</td><td class="numeric">{{ money(r.value) }}</td></tr></tbody>
      </table>
    </section>

    <p class="tb-help">Sẵn sàng với sổ thật? Xem <router-link to="/huong-dan/bat-dau">Bắt đầu với sổ mới</router-link> hoặc trang <router-link to="/portal/service">Gói dịch vụ và thanh toán</router-link>.</p>
  </main>
</template>

<script>
import { SAMPLE, trialBalance, income } from './sample'

// Spec P16: a read-only sample unit. It runs in the browser only, so it never mixes with real books or real people.
export default {
  name: 'SampleUnit',
  data: () => ({ SAMPLE, tab: 'vouchers', tabs: [{ key: 'vouchers', label: 'Chứng từ trong tháng' }, { key: 'trial', label: 'Bảng cân đối tài khoản' }, { key: 'income', label: 'Kết quả kinh doanh' }] }),
  computed: {
    tb() { return trialBalance() },
    pl() { return income() }
  },
  methods: {
    money: v => v ? new Intl.NumberFormat('vi-VN').format(v) : '',
    total(key) { return this.tb.reduce((s, r) => s + r[key], 0) }
  }
}
</script>

<style scoped>
.sample-note { padding: 12px 16px; border: 1px solid var(--tb-line); border-left: 3px solid var(--tb-seal); background: var(--tb-surface); line-height: 1.6; }
.sample-tabs { display: flex; flex-wrap: wrap; margin: 12px 0; border-bottom: 1px solid var(--tb-line); }
.sample-tabs button { padding: 10px 16px; border: 0; border-bottom: 3px solid transparent; background: none; font: inherit; font-weight: 600; color: var(--tb-muted); cursor: pointer; }
.sample-tabs button.is-on { color: var(--tb-brand); border-bottom-color: var(--tb-seal); }
.sample-wrap { overflow-x: auto; }
.sample-wrap table { min-width: 720px; }
.sample-wrap th, .sample-wrap td.numeric, .sample-wrap td:first-child { white-space: nowrap; overflow-wrap: normal; }
.sample-wrap td { overflow-wrap: normal; }
.sample-income { max-width: 560px; }
.sample-income .is-total td { font-weight: 700; }
</style>
