<template>
  <footer class="tb-footer">
    <div class="tb-container tb-footer__grid">
      <div class="tb-footer__brand">
        <brand-mark :size="30" reverse wordmark />
        <p>Phần mềm kế toán cho hộ kinh doanh, doanh nghiệp và đại lý.</p>
        <p v-if="supportEmail">Hỗ trợ: <a :href="'mailto:' + supportEmail">{{ supportEmail }}</a></p>
      </div>
      <nav aria-label="Giải pháp" class="tb-footer__col">
        <h2>Giải pháp</h2>
        <router-link v-for="item in audiences" :key="item.slug" :to="'/giai-phap/' + item.slug">{{ item.title }}</router-link>
      </nav>
      <nav aria-label="Sản phẩm" class="tb-footer__col">
        <h2>Sản phẩm</h2>
        <router-link to="/goi-dich-vu">Bảng giá</router-link>
        <router-link :to="contactPath">Liên hệ</router-link>
        <router-link :to="{ path: '/tai-khoan-dich-vu', query: { mode: 'dang-ky' }}">Đăng ký</router-link>
      </nav>
      <nav v-if="legal.length" aria-label="Pháp lý" class="tb-footer__col">
        <h2>Pháp lý</h2>
        <router-link v-for="item in legal" :key="item.path" :to="item.path">{{ item.label }}</router-link>
      </nav>
    </div>
    <div class="tb-container tb-footer__base">© {{ year }} TrustBook Cloud</div>
  </footer>
</template>

<script>
import BrandMark from './BrandMark'
import { audiences, routeExists } from './nav'
const LEGAL = [{ path: '/dieu-khoan', label: 'Điều khoản' }, { path: '/chinh-sach-du-lieu', label: 'Chính sách dữ liệu' }]
export default {
  name: 'SiteFooter',
  components: { BrandMark },
  data: () => ({ audiences, year: new Date().getFullYear(), supportEmail: process.env.VUE_APP_SUPPORT_EMAIL || '' }),
  computed: {
    legal() { return LEGAL.filter(item => routeExists(this.$router, item.path)) },
    contactPath() { return routeExists(this.$router, '/lien-he') ? '/lien-he' : '/goi-dich-vu#lien-he' }
  }
}
</script>

<style scoped>
.tb-footer { margin-top: auto; background: var(--tb-primary-ink); color: var(--tb-ink-on-dark); border-top: 6px double var(--tb-seal); }
.tb-footer a { color: #fff; text-decoration: none; }
.tb-footer a:hover { color: #fff; text-decoration: underline; }
.tb-footer__grid { display: grid; grid-template-columns: 2fr repeat(3, 1fr); gap: 32px; padding-top: 48px; padding-bottom: 32px; }
.tb-footer__brand p { margin: 14px 0 0; max-width: 320px; font-size: 15px; }
.tb-footer__col { display: flex; flex-direction: column; gap: 8px; font-size: 15px; }
.tb-footer__col h2 { margin: 0 0 4px; font-size: 14px; font-weight: 700; color: #fff; }
.tb-footer__base { padding-top: 16px; padding-bottom: 24px; border-top: 1px solid rgba(255, 255, 255, 0.16); font-size: 13.5px; }
@media (max-width: 767px) { .tb-footer__grid { grid-template-columns: 1fr 1fr; } .tb-footer__brand { grid-column: 1 / -1; } }
</style>
