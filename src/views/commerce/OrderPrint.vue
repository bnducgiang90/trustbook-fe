<template>
  <main class="prn">
    <div class="prn__tools">
      <button type="button" class="prn__btn" :disabled="!data" @click="print">In hoặc lưu PDF</button>
      <span class="prn__tip">Muốn lưu PDF: bấm nút này, ở mục Máy in chọn "Lưu dưới dạng PDF".</span>
      <router-link :to="{ path: '/portal/service', query: { workspace: $route.params.workspace, order: $route.params.order, tab: 'orders' }}">Trở về Gói dịch vụ</router-link>
    </div>
    <p v-if="error" class="prn__error" role="alert"><strong>Chưa in được.</strong> {{ error }}</p>
    <article v-if="data" class="prn__page">
      <header class="prn__head">
        <brand-mark :size="34" wordmark />
        <div class="prn__company">
          <strong>{{ data.company.name }}</strong>
          <span v-if="data.company.taxCode">MST {{ data.company.taxCode }}</span>
          <span v-if="data.company.address">{{ data.company.address }}</span>
          <span>{{ [data.company.supportEmail, data.company.hotline].filter(Boolean).join(', ') }}</span>
        </div>
      </header>
      <h1>{{ heading }}</h1>
      <p class="prn__meta">Đơn <span class="mono">{{ o.transfer_code }}</span>, lập lúc {{ time(data.printedAt) }}</p>
      <seal-stamp v-if="receipt" class="prn__seal" text="ĐÃ THANH TOÁN" :date="date(o.paid_at)" :code="o.transfer_code" />

      <template v-if="contract">
        <h2>Bên cung cấp dịch vụ</h2>
        <dl class="prn__dl">
          <dt>Tên</dt><dd>{{ data.company.name }}</dd>
          <dt v-if="data.company.taxCode">MST</dt><dd v-if="data.company.taxCode" class="mono">{{ data.company.taxCode }}</dd>
          <dt v-if="data.company.address">Địa chỉ</dt><dd v-if="data.company.address">{{ data.company.address }}</dd>
        </dl>
      </template>
      <h2>Bên mua</h2>
      <dl class="prn__dl">
        <dt>Tên</dt><dd>{{ o.buyer_name }}</dd>
        <dt v-if="o.buyer_tax">MST</dt><dd v-if="o.buyer_tax" class="mono">{{ o.buyer_tax }}</dd>
        <dt>Địa chỉ</dt><dd>{{ o.address }}</dd>
        <dt>Email hóa đơn</dt><dd>{{ o.email }}</dd>
        <dt v-if="o.phone">Điện thoại</dt><dd v-if="o.phone">{{ o.phone }}</dd>
        <dt>Không gian</dt><dd>{{ data.workspace }}</dd>
      </dl>

      <h2>Đơn hàng</h2>
      <table class="prn__table">
        <thead><tr><th scope="col">Nội dung</th><th scope="col" class="num">Số tiền</th></tr></thead>
        <tbody>
          <tr><td>Gói {{ o.plan }}, {{ o.months }} tháng, {{ o.units }} đơn vị kế toán, {{ o.seats }} người dùng</td><td class="num">{{ money(o.monthly * o.months) }}</td></tr>
          <tr v-if="Number(o.discount)"><td>Giảm theo chu kỳ</td><td class="num">{{ money(-o.discount) }}</td></tr>
          <tr><td>{{ o.tax_label }}</td><td class="num">{{ money(o.tax) }}</td></tr>
        </tbody>
        <tfoot><tr><th scope="row">Tổng thanh toán</th><td class="num"><strong>{{ money(o.total) }}</strong></td></tr></tfoot>
      </table>
      <p v-if="!contract">Hợp đồng phiên bản {{ o.terms_version }}, chấp thuận lúc {{ time(o.accepted_at) }}.</p>

      <template v-if="contract">
        <h2>Điều khoản hợp đồng, phiên bản {{ o.terms_version }}</h2>
        <div class="prn__terms">{{ o.terms }}</div>
        <h2>Xác nhận chấp thuận</h2>
        <p>Bên mua chấp thuận hợp đồng này bằng thao tác điện tử lúc {{ time(o.accepted_at) }}, khi tạo đơn {{ o.transfer_code }}<span v-if="o.accepted_by">, tài khoản {{ o.accepted_by }}<span v-if="o.accepted_email && o.accepted_email !== o.accepted_by"> ({{ o.accepted_email }})</span></span>.</p>
      </template>
      <template v-else-if="receipt">
        <h2>Các khoản đã nhận</h2>
        <table class="prn__table">
          <thead><tr><th scope="col">Thời điểm</th><th scope="col">Mã giao dịch</th><th scope="col" class="num">Số tiền</th></tr></thead>
          <tbody><tr v-for="r in data.receipts" :key="r.reference"><td>{{ time(r.source_at) }}</td><td class="mono">{{ r.reference }}</td><td class="num">{{ money(r.amount) }}</td></tr></tbody>
        </table>
        <p v-if="o.period_start">Kỳ dịch vụ {{ date(o.period_start) }} đến {{ date(o.period_end) }}.</p>
      </template>
      <template v-else>
        <h2>Thông tin chuyển khoản</h2>
        <dl class="prn__dl">
          <dt>Ngân hàng</dt><dd>{{ o.bank_name }}</dd>
          <dt>Số tài khoản</dt><dd class="mono">{{ o.bank_account }}</dd>
          <dt>Chủ tài khoản</dt><dd>{{ o.beneficiary }}</dd>
          <dt>Nội dung</dt><dd class="mono">{{ o.transfer_code }}</dd>
          <dt>Hạn thanh toán</dt><dd>{{ time(o.expires) }}</dd>
        </dl>
      </template>
      <p v-if="contract" class="prn__foot">Bản in từ hệ thống TrustBook, nội dung đúng với phiên bản hợp đồng bên mua đã chấp thuận.</p>
      <p v-else class="prn__foot">Chứng từ này không thay hóa đơn giá trị gia tăng. Hóa đơn điện tử được gửi riêng sau khi đơn đã thanh toán.</p>
    </article>
  </main>
</template>

<script>
import request from '@/utils/request'
import BrandMark from './site/BrandMark'
import SealStamp from './site/SealStamp'
import { date, money, time } from './service/format'

// R2.8: order confirmation and payment receipt for the browser's print or save as PDF. Not an invoice.
export default {
  name: 'OrderPrint',
  components: { BrandMark, SealStamp },
  data: () => ({ data: null, error: '' }),
  computed: {
    kind() { return ['receipt', 'contract'].includes(this.$route.query.kind) ? this.$route.query.kind : 'confirm' },
    receipt() { return this.kind === 'receipt' },
    contract() { return this.kind === 'contract' },
    heading() { return { receipt: 'Biên nhận thanh toán', contract: 'Hợp đồng dịch vụ TrustBook', confirm: 'Xác nhận đặt hàng' }[this.kind] },
    o() { return this.data ? this.data.order : {} }
  },
  async created() {
    const { workspace, order } = this.$route.params
    try {
      this.data = await request.get('/commerce/workspaces/' + workspace + '/orders/' + order + '/print', { params: { kind: this.kind }, localErrors: true })
      document.title = this.heading + ' ' + this.data.order.transfer_code
    } catch (e) {
      this.error = (e.response && e.response.data && e.response.data.message) || 'Không tải được đơn hàng.'
    }
  },
  methods: { date, money, time, print() { window.print() } }
}
</script>

<style scoped>
.prn { max-width: 210mm; margin: 0 auto; padding: 20px; color: #101828; background: #fff; }
.prn__tools { display: flex; flex-wrap: wrap; gap: 8px 16px; align-items: center; margin-bottom: 16px; }
.prn__btn { min-height: 40px; padding: 8px 20px; background: #1B2E6E; border: 1px solid #1B2E6E; border-radius: 6px; color: #fff; font: inherit; font-weight: 600; cursor: pointer; white-space: nowrap; }
.prn__error strong { color: #C9461C; }
.prn__tip { font-size: 13px; color: #3D4659; }
.prn__terms { white-space: pre-line; line-height: 1.6; }
.prn__page { position: relative; padding: 18mm 16mm; border: 1px solid #D5DAE5; }
.prn__head { display: flex; justify-content: space-between; align-items: flex-start; gap: 20px; padding-bottom: 12px; border-bottom: 3px double #1B2E6E; }
.prn__company { display: grid; gap: 2px; text-align: right; font-size: 13px; }
.prn h1 { margin: 18px 0 4px; font-size: 24px; color: #1B2E6E; }
.prn h2 { margin: 18px 0 6px; font-size: 15px; text-transform: none; }
.prn__meta { margin: 0; color: #3D4659; }
.prn__seal { position: absolute; top: 46mm; right: 16mm; }
.prn__dl { display: grid; grid-template-columns: 40mm 1fr; gap: 4px 12px; margin: 0; }
.prn__dl dt { color: #3D4659; }
.prn__dl dd { margin: 0; }
.prn__table { width: 100%; border-collapse: collapse; }
.prn__table th, .prn__table td { padding: 6px 8px; border-bottom: 1px solid #D5DAE5; text-align: left; }
.prn__table tfoot th, .prn__table tfoot td { border-top: 3px double #101828; border-bottom: 0; }
.prn__foot { margin-top: 24px; font-size: 13px; color: #3D4659; }
.num { text-align: right !important; font-variant-numeric: tabular-nums; }
.mono { font-family: 'IBM Plex Mono', Consolas, monospace; }
@media screen and (max-width: 520px) {
  .prn { padding: 16px; }
  .prn__page { padding: 16px; }
  .prn__head { flex-wrap: wrap; }
  .prn__company { max-width: 100%; text-align: left; overflow-wrap: anywhere; }
  .prn__dl { grid-template-columns: minmax(0, 1fr); }
  .prn__dl dd { margin-bottom: 6px; overflow-wrap: anywhere; }
  .prn__seal { position: static; margin-top: 12px; }
}
@media print {
  .prn__tools, .prn__error, .prn__tip { display: none; }
  .prn { padding: 0; max-width: none; }
  .prn__page { border: 0; padding: 0; }
  @page { size: A4; margin: 16mm; }
}
</style>
