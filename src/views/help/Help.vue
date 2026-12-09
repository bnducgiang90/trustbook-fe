<template>
  <main class="tb-page help">
    <header class="tb-heading"><h1>Hướng dẫn</h1></header>
    <div class="help-grid">
      <nav class="tb-panel help-nav" aria-label="Chủ đề hướng dẫn">
        <router-link v-for="(t, key) in TOPICS" :key="key" :to="'/huong-dan/' + key" :class="{ 'is-on': key === topic }">{{ t.title }}</router-link>
        <router-link to="/don-vi-mau">Xem đơn vị mẫu</router-link>
      </nav>
      <article v-if="page" class="tb-panel help-body">
        <h2>{{ page.title }}</h2>
        <ol><li v-for="(s, i) in page.steps" :key="i">{{ s }}</li></ol>
        <p class="tb-help">Cần hỗ trợ thêm? Gửi yêu cầu ở tab Hỗ trợ của trang Gói dịch vụ và thanh toán.</p>
      </article>
      <p v-else class="tb-notice">Chưa có hướng dẫn cho chủ đề này. Chọn một chủ đề bên trái.</p>
    </div>
  </main>
</template>

<script>
import { TOPICS } from './topics'

// Spec P16: short help pages linked from each main screen.
export default {
  name: 'Help',
  data: () => ({ TOPICS }),
  computed: {
    topic() { return this.$route.params.topic || 'bat-dau' },
    page() { return TOPICS[this.topic] }
  }
}
</script>

<style scoped>
.help-grid { display: grid; grid-template-columns: 260px minmax(0, 1fr); gap: 18px; align-items: start; }
.help-nav { display: flex; flex-direction: column; padding: 8px 0; }
.help-nav a { padding: 9px 16px; color: var(--tb-ink); border-left: 3px solid transparent; }
.help-nav a.is-on { color: var(--tb-brand); font-weight: 700; border-left-color: var(--tb-seal); }
.help-body { padding: 4px 24px 16px; }
.help-body h2 { font-size: 20px; }
.help-body ol { padding-left: 20px; line-height: 1.7; max-width: 72ch; }
.help-body li + li { margin-top: 6px; }
@media (max-width: 760px) { .help-grid { grid-template-columns: 1fr; } }
</style>
