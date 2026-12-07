<template>
  <div class="svc-tab">
    <section v-if="s.details.quotes && s.details.quotes.length" class="svc-box">
      <h3>Báo giá</h3>
      <quote-card v-for="q in s.details.quotes" :key="q.id" :quote="q" :units="s.details.units" :can-accept="s.canBill" :busy="s.busy" @accept="s.acceptQuote" />
    </section>
    <details v-if="s.canBill" id="svc-support" class="svc-box"><summary>Yêu cầu hỗ trợ dịch vụ</summary>
      <form class="svc-form" @submit.prevent="s.support">
        <label>Loại yêu cầu<select v-model="s.caseType"><option value="reconcile">Đối soát</option><option value="change">Đổi gói</option><option value="refund">Hoàn tiền</option><option value="invoice">Điều chỉnh hóa đơn</option><option value="handover">Bàn giao khách</option><option v-if="s.space.role === 'owner' && s.expired" value="retention">Yêu cầu xử lý dữ liệu sau hết hạn</option></select></label>
        <label v-if="s.caseType === 'invoice'">Hóa đơn cần điều chỉnh<select v-model="s.invoiceOrder" required>
          <option v-for="o in s.details.orders.filter(o => o.invoice_state === 'issued')" :key="o.id" :value="o.id">{{ o.invoice_reference }}, đơn {{ o.transfer_code }}</option></select></label>
        <label>Email liên hệ<input v-model.trim="s.caseEmail" type="email" required></label>
        <label>Nội dung và mã tham chiếu<input v-model.trim="s.caseText" required maxlength="1500"></label>
        <button class="svc-btn" :disabled="s.busy">Gửi yêu cầu</button>
      </form>
    </details>
    <section v-if="s.details.cases && s.details.cases.length" class="svc-box">
      <h3>Yêu cầu đã gửi</h3>
      <article v-for="c in s.details.cases" :key="c.id" class="svc-case">
        <p><strong>{{ c.description }}</strong><span class="svc-muted">Mã {{ c.id }}, {{ { open: 'Đã tiếp nhận', working: 'Đang xử lý', resolved: 'Đã xử lý' }[c.state] }}</span></p>
        <ol class="svc-list"><li>Tiếp nhận lúc {{ s.date(c.created_at) }}</li><li v-for="(event, i) in JSON.parse(c.timeline)" :key="i">{{ s.date(event.at) }}, {{ event.actor }}: {{ event.note }}</li></ol>
        <form class="svc-form" @submit.prevent="s.updateCase(c)"><label>Ghi chú xử lý<input v-model.trim="s.caseNotes[c.id]" required maxlength="1000"></label>
          <button class="svc-btn svc-btn--ghost" :disabled="s.busy">{{ { open: 'Nhận xử lý', working: 'Hoàn tất xử lý', resolved: 'Mở lại' }[c.state] }}</button></form>
      </article>
    </section>
    <section v-if="s.details.notices && s.details.notices.length" class="svc-box">
      <h3>Thông báo dịch vụ</h3>
      <ul class="svc-list">
        <li v-for="n in s.details.notices" :key="n.title + '-' + n.created_at">{{ n.title }}<span class="svc-muted">{{ s.date(n.created_at) }}
          <button v-if="n.order_id" type="button" class="svc-linkbtn" @click="s.goOrder(n.order_id)">Xem đơn liên quan</button></span></li>
      </ul>
    </section>
  </div>
</template>

<script>
import QuoteCard from '../billing/QuoteCard'

export default { name: 'SupportTab', components: { QuoteCard }, inject: { s: 'svc' }}
</script>

<style scoped src="./tab.css"></style>
<style scoped>
.svc-case { padding: 8px 0 12px; border-bottom: 1px solid var(--tb-line); }
.svc-case p { margin: 0 0 6px; }
.svc-linkbtn { margin-left: 8px; padding: 0; border: 0; background: none; color: var(--tb-link); font: inherit; text-decoration: underline; cursor: pointer; }
</style>
