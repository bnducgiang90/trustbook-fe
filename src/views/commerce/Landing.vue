<template>
  <public-layout>
    <section class="tb-container tb-pricing__top">
      <nav aria-label="Vị trí trang" class="tb-crumb"><router-link to="/trang-chu">Trang chủ</router-link> / Bảng giá</nav>
      <div class="tb-pricing__head">
        <div class="tb-pricing__title">
          <h1>Bảng giá TrustBook Cloud</h1>
          <div class="tb-rule--seal tb-pricing__rule" aria-hidden="true" />
          <p class="tb-pricing__lead">Giá theo gói và chu kỳ trả trước. Tổng tiền phải trả ghi ngay dưới giá mỗi tháng.</p>
        </div>
        <period-toggle v-model="months" />
      </div>
      <p v-if="error" role="alert" class="tb-pricing__error">{{ error }}</p>
      <div v-if="pendingOrder" role="status" class="tb-pending">
        <span>Bạn có đơn <strong>{{ pendingOrder.plan }} {{ pendingOrder.months }} tháng</strong> của {{ pendingOrder.workspace_name }} chờ thanh toán đến {{ time(pendingOrder.expires) }}.</span>
        <router-link class="tb-btn tb-btn--primary" :to="{ path: '/portal/service', query: { workspace: pendingOrder.workspace, order: pendingOrder.id }}">Tiếp tục thanh toán</router-link>
      </div>
    </section>

    <section class="tb-container" aria-label="Các gói">
      <div class="tb-pricing__cards" aria-live="polite">
        <plan-card
          v-for="plan in plans"
          :key="plan.key"
          :plan="plan"
          :offer="offers[plan.key] || null"
          :months="months"
          :recommended="plan.key === 'Basic'"
          :selected="plan.key === $route.query.plan"
          :loading="loading"
          :signed-in="signedIn"
          @consult="openConsult"
        />
      </div>
      <p class="tb-pricing__note">Giảm 5% khi trả trước 6 tháng và 10% khi trả trước 12 tháng, áp dụng cho thuê bao cơ sở. Phí triển khai và tích hợp riêng có báo giá riêng.</p>
    </section>

    <section class="tb-container tb-block" aria-labelledby="so-sanh">
      <h2 id="so-sanh" class="tb-h2">So sánh chi tiết các gói</h2>
      <p class="tb-lead">Mỗi dòng ghi rõ bao gồm, có hạn mức, báo giá riêng hoặc chưa cung cấp.</p>
      <compare-table :offers="offers" />
    </section>

    <section id="lien-he" class="tb-container tb-block">
      <div class="tb-contact">
        <div>
          <h2 class="tb-contact__title">Thêm đơn vị, chuyển dữ liệu hoặc kết nối riêng</h2>
          <p>Gửi số đơn vị, số người dùng và hệ thống cần kết nối. Bộ phận tư vấn gửi lại phạm vi triển khai và báo giá.</p>
        </div>
        <button type="button" class="tb-btn tb-btn--seal" @click="openConsult('')">Gửi nhu cầu tư vấn</button>
      </div>
    </section>

    <section class="tb-container tb-block tb-pricing__faq" aria-labelledby="hoi-dap">
      <h2 id="hoi-dap" class="tb-h2">Câu hỏi về giá</h2>
      <faq-list :items="pricingFaqs" />
    </section>

    <consult-dialog :visible.sync="dialogOpen" :plan="consultPlan" />
  </public-layout>
</template>

<script>
import request from '@/utils/request'
import PublicLayout from './site/PublicLayout'
import PeriodToggle from './site/PeriodToggle'
import PlanCard from './site/PlanCard'
import CompareTable from './site/CompareTable'
import ConsultDialog from './site/ConsultDialog'
import FaqList from './site/FaqList'
import { loadCatalog } from './site/catalog'
import { pricingFaqs } from './site/content'
import { planCopy, loadPlanCopy } from './site/planCopy'

const CYCLES = [1, 6, 12]
export default {
  name: 'PricingPage',
  components: { PublicLayout, PeriodToggle, PlanCard, CompareTable, ConsultDialog, FaqList },
  data() {
    const asked = Number(this.$route.query.months)
    return { pricingFaqs, offers: {}, months: CYCLES.includes(asked) ? asked : 1, loading: true, error: '', dialogOpen: false, consultPlan: '', pendingOrder: null }
  },
  computed: {
    plans() { return planCopy.plans },
    signedIn() { return Boolean(this.$store.getters.token) }
  },
  watch: {
    months(value) {
      if (String(value) === this.$route.query.months) return
      // vue-router 3.0 returns no promise from replace(); nothing to catch.
      this.$router.replace({ query: { ...this.$route.query, months: String(value) }})
    }
  },
  async created() {
    loadPlanCopy()
    try {
      const rows = await loadCatalog()
      this.offers = Object.fromEntries(rows.map(row => [row.plan, row]))
    } catch {
      this.error = 'Không tải được bảng giá. Tải lại trang hoặc thử lại sau.'
    } finally {
      this.loading = false
    }
    // G06: remind a signed-in buyer of an order still waiting for payment.
    if (this.signedIn) {
      try {
        const pending = await request.get('/commerce/pending', { localErrors: true })
        this.pendingOrder = pending[0] || null
      } catch {
        this.pendingOrder = null
      }
    }
  },
  methods: {
    openConsult(plan) { this.consultPlan = plan; this.dialogOpen = true },
    time(value) { return new Date(value).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) }
  }
}
</script>

<style scoped>
.tb-pricing__top { padding-top: 40px; }
.tb-crumb { font-size: 14px; color: var(--tb-ink-2); }
.tb-pricing__head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 24px; margin-top: 14px; }
.tb-pricing__title { max-width: 640px; }
.tb-pricing__title h1 { margin: 0; font-size: clamp(32px, 4.2vw, 48px); font-weight: 800; letter-spacing: -0.02em; line-height: 1.12; }
.tb-pricing__rule { width: 280px; max-width: 70%; margin-top: 14px; }
.tb-pricing__lead { margin: 14px 0 0; color: var(--tb-ink-2); font-size: 17px; }
.tb-pricing__error { margin: 16px 0 0; color: #9A3412; font-weight: 700; }
.tb-pending { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin-top: 24px; padding: 12px 16px; background: var(--tb-surface); border: 1px solid var(--tb-line); border-radius: var(--tb-radius); color: var(--tb-ink); }
.tb-pricing__cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(255px, 1fr)); gap: 16px; align-items: stretch; margin-top: 32px; }
.tb-pricing__note { margin: 18px 0 0; font-size: 14px; color: var(--tb-ink-2); }
.tb-contact { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 20px; padding: 32px; border-radius: var(--tb-radius); background: var(--tb-primary); color: #fff; }
.tb-contact__title { margin: 0; font-size: 22px; font-weight: 800; }
.tb-contact p { margin: 6px 0 0; max-width: 720px; color: var(--tb-ink-on-dark); }
.tb-pricing__faq { max-width: 860px; padding-bottom: 88px; }
</style>
