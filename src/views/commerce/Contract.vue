<template>
  <public-layout>
    <article class="tb-container tb-doc">
      <nav aria-label="Vị trí trang" class="tb-crumb"><router-link to="/trang-chu">Trang chủ</router-link> / Hợp đồng dịch vụ</nav>
      <template v-if="terms">
        <h1>Hợp đồng dịch vụ TrustBook Cloud</h1>
        <p class="tb-doc__meta">Phiên bản <strong class="tb-mono">{{ terms.terms_version }}</strong>. Đơn hàng luôn gắn đúng phiên bản đã chấp thuận.</p>
        <div class="tb-rule tb-doc__rule" aria-hidden="true" />
        <div class="tb-doc__actions">
          <button type="button" class="tb-btn tb-btn--primary" @click="print">In hoặc lưu PDF</button>
          <router-link to="/goi-dich-vu" class="tb-btn tb-btn--ghost">Xem bảng giá</router-link>
        </div>
        <div class="tb-doc__body">{{ terms.terms }}</div>
      </template>
      <p v-else-if="error" role="alert" class="tb-doc__error">{{ error }}</p>
      <p v-else>Đang tải hợp đồng.</p>
    </article>
  </public-layout>
</template>

<script>
// G07: contract text by version, readable and printable on its own page.
import request from '@/utils/request'
import PublicLayout from './site/PublicLayout'
export default {
  name: 'ContractPage',
  components: { PublicLayout },
  data: () => ({ terms: null, error: '' }),
  watch: { '$route.params.version'() { this.load() } },
  created() { this.load() },
  methods: {
    async load() {
      this.terms = null
      this.error = ''
      try {
        this.terms = await request.get('/commerce/terms/' + encodeURIComponent(this.$route.params.version), { localErrors: true })
      } catch {
        this.error = 'Không tìm thấy hợp đồng phiên bản này.'
      }
    },
    print() { window.print() }
  }
}
</script>

<style scoped>
.tb-doc { max-width: 860px; padding-top: 40px; padding-bottom: 88px; }
.tb-crumb { font-size: 14px; color: var(--tb-ink-2); }
h1 { margin: 16px 0 0; font-size: clamp(30px, 4vw, 44px); font-weight: 800; letter-spacing: -0.02em; line-height: 1.15; }
.tb-doc__meta { margin: 10px 0 0; color: var(--tb-ink-2); }
.tb-doc__rule { width: 220px; margin-top: 14px; }
.tb-doc__actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 20px; }
.tb-doc__body { margin-top: 28px; white-space: pre-line; font-size: 16px; line-height: 1.7; }
.tb-doc__error { color: #9A3412; font-weight: 700; }
@media print { .tb-doc__actions, .tb-crumb { display: none; } }
</style>
