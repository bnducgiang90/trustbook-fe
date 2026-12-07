<template>
  <public-layout>
    <section class="tb-container tb-contact-page">
      <nav aria-label="Vị trí trang" class="tb-crumb"><router-link to="/trang-chu">Trang chủ</router-link> / Liên hệ</nav>
      <div class="tb-contact-page__grid">
        <div>
          <h1>Liên hệ TrustBook Cloud</h1>
          <div class="tb-rule--seal tb-contact-page__rule" aria-hidden="true" />
          <p class="tb-contact-page__lead">Gửi nhu cầu của bạn: số đơn vị, số người dùng, hệ thống cần kết nối hoặc câu hỏi về gói. Bộ phận tư vấn trả lời qua email.</p>
          <dl class="tb-contact-page__facts">
            <div><dt>Cần mua ngay</dt><dd>Gói Mini và Basic tự đăng ký tại <router-link to="/goi-dich-vu">bảng giá</router-link>.</dd></div>
            <div><dt>Tập đoàn, đại lý</dt><dd>Gói Pro và Partner nên trao đổi phạm vi triển khai trước khi mua.</dd></div>
            <div v-if="supportEmail"><dt>Email hỗ trợ</dt><dd><a :href="'mailto:' + supportEmail">{{ supportEmail }}</a></dd></div>
          </dl>
        </div>
        <div class="tb-contact-page__form">
          <h2>Gửi yêu cầu</h2>
          <consult-form ask-audience need-label="Bạn cần gì" topic="Liên hệ từ trang Liên hệ" />
        </div>
      </div>
    </section>
  </public-layout>
</template>

<script>
import PublicLayout from './site/PublicLayout'
import ConsultForm from './site/ConsultForm'
export default {
  name: 'ContactPage',
  components: { PublicLayout, ConsultForm },
  data: () => ({ supportEmail: process.env.VUE_APP_SUPPORT_EMAIL || '' })
}
</script>

<style scoped>
.tb-contact-page { padding-top: 40px; padding-bottom: 88px; }
.tb-crumb { font-size: 14px; color: var(--tb-ink-2); }
.tb-contact-page__grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 48px; margin-top: 16px; align-items: start; }
h1 { margin: 0; font-size: clamp(32px, 4.2vw, 48px); font-weight: 800; letter-spacing: -0.02em; line-height: 1.12; }
.tb-contact-page__rule { width: 240px; margin-top: 14px; }
.tb-contact-page__lead { margin: 16px 0 0; font-size: 17px; color: var(--tb-ink-2); }
.tb-contact-page__facts { margin: 24px 0 0; }
.tb-contact-page__facts div { padding: 12px 0; border-bottom: 1px solid var(--tb-line); }
.tb-contact-page__facts dt { font-weight: 700; }
.tb-contact-page__facts dd { margin: 2px 0 0; color: var(--tb-ink-2); }
.tb-contact-page__form { padding: 24px; border: 1px solid var(--tb-line); border-top: 4px solid var(--tb-primary); border-radius: var(--tb-radius); }
.tb-contact-page__form h2 { margin: 0 0 16px; font-size: 22px; font-weight: 800; }
@media (max-width: 899px) { .tb-contact-page__grid { grid-template-columns: 1fr; } }
</style>
