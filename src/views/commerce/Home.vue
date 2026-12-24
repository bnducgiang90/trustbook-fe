<template>
  <public-layout>
    <ledger-paper dark tag="section" class="tb-hero" aria-labelledby="tb-hero-title">
      <div class="tb-container tb-hero__grid">
        <div class="tb-hero__text">
          <p class="tb-hero__kicker">Phần mềm kế toán cho hộ kinh doanh, doanh nghiệp và đại lý</p>
          <h1 id="tb-hero-title">Số nào cũng có chứng từ.</h1>
          <div class="tb-rule--seal tb-hero__rule" aria-hidden="true" />
          <p class="tb-hero__lead">Lập chứng từ từ hóa đơn, duyệt, ghi sổ và lập báo cáo trong cùng một hệ thống. Từ mỗi chỉ tiêu trên báo cáo, bạn mở lại được chứng từ đã tạo ra nó.</p>
          <div class="tb-hero__cta">
            <router-link to="/goi-dich-vu" class="tb-btn tb-btn--seal">Xem bảng giá</router-link>
            <router-link :to="{ hash: '#cach-hoat-dong' }" class="tb-btn tb-btn--on-dark">Cách hoạt động</router-link>
          </div>
          <p class="tb-hero__for">Giải pháp cho:</p>
          <ul class="tb-hero__links">
            <li v-for="item in audiences" :key="item.slug"><router-link :to="'/giai-phap/' + item.slug">{{ item.title }}</router-link></li>
          </ul>
        </div>
        <product-shot class="tb-hero__shot" />
      </div>
    </ledger-paper>

    <section id="giai-phap" class="tb-container tb-block" aria-labelledby="doi-tuong">
      <h2 id="doi-tuong" class="tb-h2">Bốn gói cho bốn kiểu kinh doanh</h2>
      <p class="tb-lead">Mỗi gói có cách thiết lập và quy trình riêng.</p>
      <div class="tb-tiles">
        <router-link v-for="plan in plans" :key="plan.key" :to="'/giai-phap/' + plan.slug" class="tb-tile" :data-audience="plan.slug">
          <span class="tb-tile__plan"><plan-icon :name="plan.icon" />Gói {{ plan.key }}</span>
          <h3>{{ plan.audience }}</h3>
          <span class="tb-tile__need">{{ pages[plan.slug].need }}</span>
          <span>Kết quả đầu tiên: {{ pages[plan.slug].result }}</span>
          <span class="tb-tile__foot">
            <span class="tb-num">{{ offers[plan.key] ? money(offers[plan.key].monthly) + ' cho 1 tháng' : '' }}</span>
            <span class="tb-tile__more">Xem giải pháp</span>
          </span>
        </router-link>
      </div>
    </section>

    <section id="cach-hoat-dong" class="tb-band tb-block-gap" aria-labelledby="quy-trinh">
      <div class="tb-container">
        <h2 id="quy-trinh" class="tb-h2">Từ hóa đơn đến báo cáo</h2>
        <p class="tb-lead">Chứng từ được duyệt trước khi ghi sổ. Báo cáo lấy số từ sổ đã ghi, không nhập tay.</p>
        <workflow-strip />
        <div class="tb-benefits">
          <div v-for="item in benefits" :key="item.t">
            <h3>{{ item.t }}</h3>
            <p>{{ item.d }}</p>
          </div>
        </div>
      </div>
    </section>

    <section class="tb-container tb-block" aria-labelledby="bat-dau">
      <h2 id="bat-dau" class="tb-h2">Bắt đầu sử dụng</h2>
      <ol class="tb-start">
        <li v-for="(item, index) in start" :key="item.t">
          <span class="tb-start__no">Bước {{ index + 1 }}</span>
          <h3>{{ item.t }}</h3>
          <p>{{ item.d }}</p>
        </li>
      </ol>
    </section>

    <section class="tb-container tb-block tb-home__faq" aria-labelledby="hoi-dap">
      <h2 id="hoi-dap" class="tb-h2">Câu hỏi thường gặp</h2>
      <faq-list :items="homeFaqs" />
    </section>

    <section class="tb-container tb-block tb-home__last">
      <div class="tb-cta">
        <div>
          <h2 class="tb-cta__title">Tư vấn cho tập đoàn và đại lý</h2>
          <p>Gửi số đơn vị, số người dùng và hệ thống cần kết nối. Bộ phận tư vấn gửi lại phạm vi triển khai và báo giá.</p>
        </div>
        <div class="tb-cta__actions">
          <button type="button" class="tb-btn tb-btn--primary" @click="dialogOpen = true">Liên hệ tư vấn</button>
          <router-link to="/goi-dich-vu" class="tb-btn tb-btn--ghost">Xem bảng giá</router-link>
        </div>
      </div>
    </section>

    <consult-dialog :visible.sync="dialogOpen" />
  </public-layout>
</template>

<script>
import PublicLayout from './site/PublicLayout'
import LedgerPaper from './site/LedgerPaper'
import ProductShot from './site/ProductShot'
import PlanIcon from './site/PlanIcon'
import WorkflowStrip from './site/WorkflowStrip'
import FaqList from './site/FaqList'
import ConsultDialog from './site/ConsultDialog'
import { loadCatalog } from './site/catalog'
import { audiences } from './site/nav'
import { homeFaqs, audiencePages } from './site/content'
import { planCopy, loadPlanCopy } from './site/planCopy'
import { money } from './offers'

export default {
  name: 'HomePage',
  components: { PublicLayout, LedgerPaper, ProductShot, PlanIcon, WorkflowStrip, FaqList, ConsultDialog },
  data: () => ({
    audiences, homeFaqs, pages: audiencePages, offers: {}, dialogOpen: false,
    benefits: [
      { t: 'Theo dõi từng chứng từ', d: 'Biết chứng từ đang ở bước nào, ai đang giữ và còn thiếu gì.' },
      { t: 'Phân công người làm', d: 'Giao việc lập, duyệt và ghi sổ theo vai trò ở từng đơn vị.' },
      { t: 'Kiểm tra nguồn số liệu', d: 'Từ báo cáo mở lại đúng chứng từ đã ghi sổ để đối chiếu.' }
    ],
    start: [
      { t: 'Chọn gói', d: 'So sánh tính năng, số đơn vị và chu kỳ thanh toán.' },
      { t: 'Đăng ký và thanh toán', d: 'Kiểm tra bên mua, điều khoản và tổng tiền rồi thanh toán.' },
      { t: 'Mở sổ', d: 'Khi gói sẵn sàng, thiết lập đơn vị và làm giao dịch đầu tiên.' }
    ]
  }),
  computed: {
    plans() { return planCopy.plans }
  },
  async created() {
    loadPlanCopy()
    try {
      const rows = await loadCatalog()
      this.offers = Object.fromEntries(rows.map(row => [row.plan, row]))
    } catch {
      this.offers = {}
    }
  },
  methods: { money }
}
</script>

<style scoped>
.tb-hero { border-bottom: 1px solid var(--tb-primary-ink); }
.tb-hero__grid { display: flex; flex-wrap: wrap; align-items: center; gap: 48px; padding-top: 64px; padding-bottom: 64px; }
.tb-hero__text { flex: 1 1 460px; min-width: 0; }
.tb-hero__shot { flex: 1 1 440px; min-width: 0; }
.tb-hero__kicker { margin: 0; color: #FFB596; font-size: 17px; font-weight: 700; }
.tb-hero h1 { margin: 10px 0 0; font-size: clamp(42px, 6vw, 72px); font-weight: 800; letter-spacing: -0.03em; line-height: 1.03; color: #fff; }
.tb-hero__rule { width: 340px; max-width: 70%; margin-top: 16px; }
.tb-hero__lead { margin: 20px 0 0; max-width: 560px; color: var(--tb-ink-on-dark); font-size: 18px; }
.tb-hero__cta { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 28px; }
.tb-hero__for { margin: 26px 0 0; color: var(--tb-ink-on-dark); font-size: 15px; }
.tb-hero__links { display: flex; flex-wrap: wrap; gap: 6px 20px; margin: 4px 0 0; padding: 0; list-style: none; }
.tb-hero__links a { color: #fff; font-weight: 700; font-size: 15px; }
.tb-hero__links a:hover { color: #FFB596; }

.tb-tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(255px, 1fr)); gap: 16px; }
.tb-tile { display: flex; flex-direction: column; gap: 8px; padding: 22px; background: var(--tb-surface); border: 1px solid var(--tb-line); border-top: 4px solid var(--tb-primary); border-radius: var(--tb-radius); color: var(--tb-ink); text-decoration: none; }
.tb-tile:hover { border-color: var(--tb-ink-2); border-top-color: var(--tb-seal); color: var(--tb-ink); }
.tb-tile__plan { display: flex; align-items: center; gap: 8px; color: var(--tb-link); font-size: 14px; font-weight: 700; }
.tb-tile h3 { margin: 0; font-size: 20px; line-height: 1.3; }
.tb-tile__need { color: var(--tb-ink-2); font-size: 15px; }
.tb-tile__foot { margin-top: auto; padding-top: 12px; border-top: 1px solid var(--tb-line); display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 14px; color: var(--tb-ink-2); }
.tb-tile__foot { flex-wrap: wrap; }
.tb-tile__foot > span { white-space: nowrap; }
.tb-tile__more { font-weight: 700; color: var(--tb-link); }

.tb-block-gap { margin-top: 88px; }
.tb-band { background: var(--tb-bg-2); border-top: 1px solid var(--tb-line); border-bottom: 1px solid var(--tb-line); padding: 64px 0; }
.tb-benefits { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 28px; margin-top: 48px; }
.tb-benefits div { border-top: 3px solid var(--tb-ink); padding-top: 14px; }
.tb-benefits h3 { margin: 0; font-size: 18px; }
.tb-benefits p { margin: 6px 0 0; color: var(--tb-ink-2); }

.tb-start { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 16px; margin: 24px 0 0; padding: 0; list-style: none; }
.tb-start li { padding: 22px; background: var(--tb-surface); border: 1px solid var(--tb-line); border-radius: var(--tb-radius); }
.tb-start__no { font-size: 14px; font-weight: 700; color: var(--tb-seal-text); }
.tb-start h3 { margin: 6px 0 0; font-size: 19px; }
.tb-start p { margin: 6px 0 0; color: var(--tb-ink-2); }

.tb-home__faq { max-width: 860px; }
.tb-home__last { padding-bottom: 88px; }
.tb-cta { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 20px; padding: 32px; border-radius: var(--tb-radius); background: var(--tb-seal); color: var(--tb-ink); }
.tb-cta__title { margin: 0; font-size: 22px; font-weight: 800; }
.tb-cta p { margin: 6px 0 0; max-width: 640px; }
.tb-cta__actions { display: flex; flex-wrap: wrap; gap: 10px; }
</style>
