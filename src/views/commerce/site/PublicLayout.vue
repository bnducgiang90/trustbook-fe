<template>
  <div class="tb-site">
    <a class="tb-skip" href="#tb-noi-dung" @click.prevent="skip">Bỏ qua đến nội dung</a>
    <site-header />
    <div v-if="illustrative" role="note" class="tb-pricenote">
      <div class="tb-container">Giá minh họa, chưa phải giá bán chính thức. Thuế đang tạm tính 0 ₫ cho tới khi bộ phận tài chính xác nhận.</div>
    </div>
    <main id="tb-noi-dung" ref="main" tabindex="-1" class="tb-main">
      <slot />
    </main>
    <site-footer />
  </div>
</template>

<script>
// Self-hosted fonts (OFL-1.1). Each weight file covers Vietnamese and Latin via unicode-range,
// so the browser only downloads the subsets a page uses.
import '@fontsource/be-vietnam-pro/400.css'
import '@fontsource/be-vietnam-pro/500.css'
import '@fontsource/be-vietnam-pro/600.css'
import '@fontsource/be-vietnam-pro/700.css'
import '@fontsource/be-vietnam-pro/800.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import './site.scss'
import SiteHeader from './SiteHeader'
import SiteFooter from './SiteFooter'
import { loadCatalog, isIllustrative } from './catalog'
export default {
  name: 'PublicLayout',
  components: { SiteHeader, SiteFooter },
  data: () => ({ illustrative: false }),
  watch: {
    '$route.hash'() { this.scrollToHash() }
  },
  async created() {
    try { this.illustrative = isIllustrative(await loadCatalog()) } catch { this.illustrative = false }
  },
  mounted() { this.scrollToHash() },
  methods: {
    skip() { this.$refs.main.focus() },
    // Hash router: "#/goi-dich-vu#lien-he" keeps the section id in $route.hash.
    scrollToHash() {
      const hash = this.$route.hash
      if (!hash || hash.length < 2) return
      // Wait past the router's scrollBehavior (always y: 0), which runs after render.
      setTimeout(() => {
        const target = document.getElementById(decodeURIComponent(hash.slice(1)))
        if (target) target.scrollIntoView()
      }, 60)
    }
  }
}
</script>

<style scoped>
.tb-skip { position: absolute; left: 12px; top: -48px; z-index: 20; padding: 10px 14px; background: var(--tb-primary); color: #fff; border-radius: var(--tb-radius); }
.tb-skip:focus { top: 12px; color: #fff; }
.tb-pricenote { background: var(--tb-bg-2); border-bottom: 1px solid var(--tb-line); color: var(--tb-ink-2); font-size: 14px; text-align: center; padding: 9px 0; }
/* min-width: 0 keeps wide tables scrolling inside their own box instead of widening the page. */
.tb-main { flex: 1 0 auto; min-width: 0; width: 100%; outline: none; }
</style>
