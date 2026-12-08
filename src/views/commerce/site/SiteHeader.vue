<template>
  <header class="tb-header" @keydown.esc="closeAll">
    <div class="tb-container tb-header__bar">
      <router-link to="/trang-chu" class="tb-header__logo" aria-label="TrustBook Cloud, trang chủ">
        <brand-mark :size="30" wordmark />
      </router-link>
      <button
        type="button"
        class="tb-header__toggle"
        :aria-expanded="String(menuOpen)"
        aria-controls="tb-site-nav"
        @click="menuOpen = !menuOpen"
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path v-if="menuOpen" d="M6 6l12 12M18 6 6 18" /><path v-else d="M4 7h16M4 12h16M4 17h16" /></svg>
        <span>{{ menuOpen ? 'Đóng menu' : 'Menu' }}</span>
      </button>
      <nav id="tb-site-nav" aria-label="Điều hướng chính" class="tb-header__nav" :class="{ 'is-open': menuOpen }">
        <router-link to="/trang-chu" class="tb-header__link" exact-active-class="is-current">Trang chủ</router-link>
        <div ref="solutions" class="tb-header__group">
          <button
            type="button"
            class="tb-header__link tb-header__trigger"
            :class="{ 'is-current': solutionsOpen || $route.path.startsWith('/giai-phap') }"
            :aria-expanded="String(solutionsOpen)"
            aria-controls="tb-site-solutions"
            @click="solutionsOpen = !solutionsOpen"
          >
            Giải pháp
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
          </button>
          <ul v-show="solutionsOpen" id="tb-site-solutions" class="tb-header__menu">
            <li v-for="item in audiences" :key="item.slug">
              <router-link :to="'/giai-phap/' + item.slug" class="tb-header__menu-link" @click.native="closeAll">
                <strong>{{ item.title }}</strong>
                <span>Gói {{ item.plan }}. {{ item.line }}</span>
              </router-link>
            </li>
          </ul>
        </div>
        <router-link to="/goi-dich-vu" class="tb-header__link" active-class="is-current">Bảng giá</router-link>
        <router-link :to="contactPath" class="tb-header__link" exact-active-class="is-current">Liên hệ</router-link>
        <template v-if="signedIn">
          <router-link to="/" class="tb-btn tb-btn--primary tb-header__cta">Vào ứng dụng</router-link>
        </template>
        <template v-else>
          <router-link to="/tai-khoan-dich-vu" class="tb-header__link" :class="{ 'is-current': $route.path === '/tai-khoan-dich-vu' && $route.query.mode !== 'dang-ky' }">Đăng nhập</router-link>
          <router-link :to="{ path: '/tai-khoan-dich-vu', query: { mode: 'dang-ky' }}" class="tb-btn tb-btn--primary tb-header__cta">Đăng ký</router-link>
        </template>
      </nav>
    </div>
  </header>
</template>

<script>
import BrandMark from './BrandMark'
import { audiences, routeExists } from './nav'
export default {
  name: 'SiteHeader',
  components: { BrandMark },
  data: () => ({ audiences, menuOpen: false, solutionsOpen: false }),
  computed: {
    signedIn() { return Boolean(this.$store && this.$store.getters.token) },
    contactPath() { return routeExists(this.$router, '/lien-he') ? '/lien-he' : '/goi-dich-vu#lien-he' }
  },
  watch: {
    $route() { this.closeAll() },
    solutionsOpen(open) {
      if (open) document.addEventListener('mousedown', this.outside)
      else document.removeEventListener('mousedown', this.outside)
    }
  },
  beforeDestroy() { document.removeEventListener('mousedown', this.outside) },
  methods: {
    closeAll() { this.solutionsOpen = false; this.menuOpen = false },
    outside(event) { if (this.$refs.solutions && !this.$refs.solutions.contains(event.target)) this.solutionsOpen = false }
  }
}
</script>

<style scoped>
.tb-header { background: #fff; border-bottom: 1px solid var(--tb-line); position: relative; z-index: 10; }
.tb-header__bar { display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 68px; }
.tb-header__logo { text-decoration: none; }
.tb-header__nav { display: flex; align-items: center; gap: 22px; }
.tb-header__link { color: var(--tb-ink); text-decoration: none; font-weight: 600; padding: 10px 2px 8px; background: none; border: 0; border-bottom: 2px solid transparent; font: inherit; font-weight: 600; cursor: pointer; }
/* Every menu item shows the same seal-orange rule when it is the current page, hovered or focused. */
.tb-header__link:hover, .tb-header__link:focus-visible, .tb-header__link.is-current { color: var(--tb-primary); border-bottom-color: var(--tb-seal); }
.tb-header__link:focus-visible { outline: none; }
.tb-header__trigger { display: inline-flex; align-items: center; gap: 4px; }
.tb-header__group { position: relative; }
.tb-header__menu { position: absolute; top: calc(100% + 8px); left: -16px; width: 340px; margin: 0; padding: 8px; list-style: none; background: #fff; border: 1px solid var(--tb-line); border-top: 4px solid var(--tb-primary); border-radius: var(--tb-radius); }
.tb-header__menu-link { display: flex; flex-direction: column; gap: 2px; padding: 10px 12px; border-radius: 4px; color: var(--tb-ink); text-decoration: none; }
.tb-header__menu-link:hover { background: var(--tb-bg-2); color: var(--tb-primary); }
.tb-header__menu-link span { font-size: 14px; color: var(--tb-ink-2); }
.tb-header__cta { padding: 8px 18px; }
.tb-header__toggle { display: none; align-items: center; gap: 6px; min-height: 44px; padding: 0 12px; background: #fff; color: var(--tb-ink); border: 1px solid var(--tb-line-strong); border-radius: var(--tb-radius); font: inherit; font-weight: 600; cursor: pointer; }

@media (max-width: 959px) {
  .tb-header__toggle { display: inline-flex; }
  .tb-header__bar { flex-wrap: wrap; }
  .tb-header__nav { display: none; width: 100%; flex-direction: column; align-items: stretch; gap: 4px; padding: 8px 0 16px; }
  .tb-header__nav.is-open { display: flex; }
  .tb-header__link { padding: 12px 4px 12px 10px; text-align: left; border-bottom: 0; border-left: 3px solid transparent; }
  .tb-header__link:hover, .tb-header__link:focus-visible, .tb-header__link.is-current { border-left-color: var(--tb-seal); }
  .tb-header__menu { position: static; width: auto; border-top-width: 1px; }
  .tb-header__cta { margin-top: 8px; }
}
</style>
