<template>
  <public-layout>
    <template v-if="page">
      <section class="tb-sol-hero" aria-labelledby="tb-sol-title">
        <div class="tb-container">
          <nav aria-label="Vị trí trang" class="tb-crumb">
            <router-link to="/trang-chu">Trang chủ</router-link> /
            <router-link :to="{ path: '/trang-chu', hash: '#giai-phap' }">Giải pháp</router-link> / {{ page.title }}
          </nav>
          <div class="tb-sol-hero__plan"><plan-icon :name="plan.icon" />Gói {{ plan.key }}</div>
          <h1 id="tb-sol-title">{{ page.title }}</h1>
          <div class="tb-rule--seal tb-sol-hero__rule" aria-hidden="true" />
          <p class="tb-sol-hero__need">{{ page.need }}</p>
          <p class="tb-sol-hero__result"><strong>Kết quả đầu tiên:</strong> {{ page.result }}</p>
          <div class="tb-sol-hero__cta">
            <router-link :to="signedIn ? { path: '/portal/service', query: { plan: plan.key, months: '1' }} : { path: '/dang-ky', query: { plan: plan.key, months: '1' }}" class="tb-btn tb-btn--primary">Đăng ký {{ plan.key }}</router-link>
            <router-link :to="signedIn ? { path: '/portal/service', query: { plan: plan.key, trial: '1' }} : { path: '/dang-ky', query: { plan: plan.key, trial: '1' }}" class="tb-btn tb-btn--seal" data-testid="solution-trial-cta">Dùng thử 14 ngày</router-link>
            <router-link :to="{ path: '/goi-dich-vu', query: { plan: plan.key }}" class="tb-btn tb-btn--ghost">Xem giá gói {{ plan.key }}</router-link>
            <button v-if="plan.consult" type="button" class="tb-btn tb-btn--ghost" @click="dialogOpen = true"><plan-icon name="calendar" :size="18" />Đặt lịch tư vấn</button>
          </div>
        </div>
      </section>

      <section v-if="page.group" class="tb-container tb-block" aria-labelledby="tb-sol-config">
        <h2 id="tb-sol-config" class="tb-h2">Hai cấu hình trong gói Pro</h2>
        <p class="tb-lead">Cùng gói, khác nhau ở cấu trúc pháp nhân.</p>
        <div class="tb-sol-config">
          <div><h3>Doanh nghiệp lớn</h3><p>Một pháp nhân, nhiều chi nhánh hoặc đơn vị hạch toán. Phân quyền theo từng đơn vị.</p></div>
          <div><h3>Tập đoàn</h3><p>Công ty mẹ, công ty con và chi nhánh. Theo dõi tiến độ ghi sổ từng đơn vị. Báo cáo hợp nhất có loại trừ cần triển khai thêm.</p></div>
        </div>
      </section>

      <section class="tb-container tb-block" aria-labelledby="tb-sol-steps">
        <h2 id="tb-sol-steps" class="tb-h2">Quy trình mẫu</h2>
        <ol class="tb-sol-steps">
          <li v-for="(step, index) in page.steps" :key="step.t">
            <span class="tb-sol-steps__no">Bước {{ index + 1 }}</span>
            <h3>{{ step.t }}</h3>
            <p>{{ step.d }}</p>
          </li>
        </ol>
      </section>

      <section class="tb-container tb-block tb-sol-split">
        <div>
          <h2 class="tb-h2">Vai trò</h2>
          <dl class="tb-sol-roles">
            <div v-for="role in page.roles" :key="role.t"><dt>{{ role.t }}</dt><dd>{{ role.d }}</dd></div>
          </dl>
          <h2 class="tb-h2 tb-sol-split__second">Tính năng và hạn mức</h2>
          <ul class="tb-sol-features">
            <li v-for="item in plan.features" :key="item">{{ item }}</li>
            <li v-if="offer">{{ offer.units }} {{ plan.unitNoun }}, {{ offer.seats }} người dùng</li>
          </ul>
          <router-link :to="{ path: '/goi-dich-vu', hash: '#so-sanh' }" class="tb-sol-compare">So sánh với gói khác</router-link>
        </div>
        <plan-card :plan="plan" :offer="offer" :months="1" :loading="loading" :signed-in="signedIn" @consult="dialogOpen = true" />
      </section>

      <section class="tb-container tb-block tb-sol-faq" aria-labelledby="tb-sol-faq">
        <h2 id="tb-sol-faq" class="tb-h2">Câu hỏi thường gặp</h2>
        <faq-list :items="page.faqs" />
      </section>

      <consult-dialog :visible.sync="dialogOpen" :plan="plan.consult ? plan.key : ''" />
    </template>

    <section v-else class="tb-container tb-block tb-sol-missing">
      <h1>Không tìm thấy giải pháp này</h1>
      <p>Chọn một trong các giải pháp dưới đây.</p>
      <ul><li v-for="item in audiences" :key="item.slug"><router-link :to="'/giai-phap/' + item.slug">{{ item.title }}</router-link></li></ul>
    </section>
  </public-layout>
</template>

<script>
import PublicLayout from './site/PublicLayout'
import PlanIcon from './site/PlanIcon'
import PlanCard from './site/PlanCard'
import FaqList from './site/FaqList'
import ConsultDialog from './site/ConsultDialog'
import { loadCatalog } from './site/catalog'
import { audiences } from './site/nav'
import { audiencePages } from './site/content'
import { planCopy, loadPlanCopy } from './site/planCopy'

export default {
  name: 'SolutionPage',
  components: { PublicLayout, PlanIcon, PlanCard, FaqList, ConsultDialog },
  data: () => ({ audiences, offers: {}, loading: true, dialogOpen: false }),
  computed: {
    page() { return audiencePages[this.$route.params.audience] || null },
    plan() { return this.page ? planCopy.plans.find(item => item.key === this.page.plan) : null },
    offer() { return this.plan ? this.offers[this.plan.key] || null : null },
    signedIn() { return Boolean(this.$store.getters.token) }
  },
  async created() {
    loadPlanCopy()
    try {
      const rows = await loadCatalog()
      this.offers = Object.fromEntries(rows.map(row => [row.plan, row]))
    } catch {
      this.offers = {}
    } finally {
      this.loading = false
    }
  }
}
</script>

<style scoped>
.tb-sol-hero { background: var(--tb-bg-2); border-bottom: 1px solid var(--tb-line); padding: 40px 0 48px; }
.tb-crumb { font-size: 14px; color: var(--tb-ink-2); }
.tb-sol-hero__plan { display: flex; align-items: center; gap: 8px; margin-top: 24px; color: var(--tb-link); font-weight: 700; }
.tb-sol-hero h1 { margin: 8px 0 0; font-size: clamp(34px, 5vw, 56px); font-weight: 800; letter-spacing: -0.025em; line-height: 1.08; }
.tb-sol-hero__rule { width: 280px; max-width: 70%; margin-top: 14px; }
.tb-sol-hero__need { margin: 18px 0 0; max-width: 720px; font-size: 19px; }
.tb-sol-hero__result { margin: 10px 0 0; max-width: 720px; color: var(--tb-ink-2); }
.tb-sol-hero__cta { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 24px; }
.tb-sol-config { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px; }
.tb-sol-config div { padding: 22px; background: var(--tb-surface); border: 1px solid var(--tb-line); border-top: 4px solid var(--tb-primary); border-radius: var(--tb-radius); }
.tb-sol-config h3 { margin: 0; font-size: 19px; }
.tb-sol-config p { margin: 6px 0 0; color: var(--tb-ink-2); }
.tb-sol-steps { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; margin: 24px 0 0; padding: 0; list-style: none; }
.tb-sol-steps li { padding: 18px; background: var(--tb-surface); border: 1px solid var(--tb-line); border-top: 4px solid var(--tb-primary); border-radius: var(--tb-radius); }
.tb-sol-steps__no { font-size: 13px; font-weight: 700; color: var(--tb-seal-text); }
.tb-sol-steps h3 { margin: 4px 0 0; font-size: 17px; }
.tb-sol-steps p { margin: 4px 0 0; font-size: 14.5px; color: var(--tb-ink-2); }
.tb-sol-split { display: grid; grid-template-columns: minmax(0, 7fr) minmax(0, 5fr); gap: 40px; align-items: start; }
.tb-sol-split__second { margin-top: 40px; }
.tb-sol-roles { margin: 16px 0 0; }
.tb-sol-roles div { display: grid; grid-template-columns: 220px 1fr; gap: 16px; padding: 12px 0; border-bottom: 1px solid var(--tb-line); }
.tb-sol-roles dt { font-weight: 700; }
.tb-sol-roles dd { margin: 0; color: var(--tb-ink-2); }
.tb-sol-features { margin: 16px 0 0; padding-left: 20px; display: flex; flex-direction: column; gap: 8px; }
.tb-sol-compare { display: inline-block; margin-top: 16px; font-weight: 700; }
.tb-sol-faq { max-width: 860px; padding-bottom: 88px; }
.tb-sol-missing { padding-bottom: 88px; }
@media (max-width: 899px) { .tb-sol-split { grid-template-columns: 1fr; } .tb-sol-roles div { grid-template-columns: 1fr; gap: 2px; } }
</style>
