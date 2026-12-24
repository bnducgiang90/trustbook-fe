<template>
  <public-layout>
    <article class="tb-container tb-legal">
      <nav aria-label="Vị trí trang" class="tb-crumb"><router-link to="/trang-chu">Trang chủ</router-link> / {{ doc.title }}</nav>
      <p class="tb-legal__draft" role="note"><strong class="tb-legal__lede">Bản dự thảo.</strong> Đang chờ pháp chế duyệt. Nội dung có thể thay đổi trước khi áp dụng chính thức.</p>
      <h1>{{ doc.title }}</h1>
      <p class="tb-legal__meta">Cập nhật {{ doc.updated }}</p>
      <div class="tb-rule tb-legal__rule" aria-hidden="true" />
      <nav aria-label="Mục lục" class="tb-legal__toc">
        <ol><li v-for="(section, index) in doc.sections" :key="section.h"><a :href="'#muc-' + (index + 1)" @click.prevent="jump(index)">{{ section.h }}</a></li></ol>
      </nav>
      <section v-for="(section, index) in doc.sections" :id="'muc-' + (index + 1)" :key="section.h">
        <h2>{{ index + 1 }}. {{ section.h }}</h2>
        <p v-for="text in section.p" :key="text">{{ text }}</p>
      </section>
    </article>
  </public-layout>
</template>

<script>
// G08: draft terms and data policy pages; the route meta.doc picks the document.
import PublicLayout from './site/PublicLayout'
import { documents } from './site/legal'
export default {
  name: 'LegalPage',
  components: { PublicLayout },
  computed: { doc() { return documents[this.$route.meta.doc] || documents.terms } },
  methods: {
    jump(index) { const target = document.getElementById('muc-' + (index + 1)); if (target) target.scrollIntoView() }
  }
}
</script>

<style scoped>
.tb-legal { max-width: 860px; padding-top: 40px; padding-bottom: 88px; }
.tb-crumb { font-size: 14px; color: var(--tb-ink-2); }
.tb-legal__draft { margin: 16px 0 0; padding: 10px 14px; background: var(--tb-surface); border: 1px solid var(--tb-line); border-radius: var(--tb-radius); color: var(--tb-ink); font-size: 14px; }
.tb-legal__lede { color: var(--tb-seal-text); font-weight: 700; }
h1 { margin: 20px 0 0; font-size: clamp(30px, 4vw, 44px); font-weight: 800; letter-spacing: -0.02em; line-height: 1.15; }
.tb-legal__meta { margin: 8px 0 0; color: var(--tb-ink-2); }
.tb-legal__rule { width: 220px; margin-top: 14px; }
.tb-legal__toc { margin-top: 24px; padding: 16px 20px; background: var(--tb-bg-2); border-radius: var(--tb-radius); }
.tb-legal__toc ol { margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 4px; }
section { margin-top: 32px; }
h2 { margin: 0; font-size: 22px; font-weight: 800; }
section p { margin: 10px 0 0; line-height: 1.7; }
@media print { .tb-legal__toc { display: none; } }
</style>
