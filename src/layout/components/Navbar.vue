<template>
  <header class="navbar">
    <hamburger :is-active="sidebar.opened" class="hamburger-container" @toggleClick="toggleSideBar" />
    <breadcrumb class="breadcrumb-container" />
    <button class="identity" aria-label="Đổi giao diện sáng tối" @click="toggleTheme"><i :class="prefs.dark ? 'el-icon-sunny' : 'el-icon-moon'" /></button>
    <router-link v-if="noUnit" class="unit unit--none" to="/portal/units">Chưa có đơn vị kế toán</router-link>
    <router-link v-else-if="mst" class="unit" to="/portal/units"><strong class="tb-mst">MST {{ mst }}</strong></router-link>
    <label v-if="mst && !noUnit" class="work-year">
      <span class="year-label">Năm làm việc:</span><span class="short-year-label">Năm</span>
      <select aria-label="Năm làm việc" :value="year" :disabled="switching" @focus="retryYears" @click="retryYears" @change="changeYear">
        <option v-if="!years.includes(year)" :value="year">{{ year }}</option>
        <option v-for="option in years" :key="option" :value="option" :selected="option === year">{{ option }}</option>
      </select>
    </label>
    <router-link v-if="helpTopic" class="identity nav-help" :to="'/huong-dan/' + helpTopic" aria-label="Hướng dẫn" title="Hướng dẫn"><i class="el-icon-question" /><span>Hướng dẫn</span></router-link>
    <customer-bell />
    <el-dropdown trigger="click" @command="onCommand">
      <button class="identity identity--person" aria-label="Tài khoản của tôi"><user-avatar :url="profile.avatarUrl" :name="person" :size="28" /> <span>{{ person }}</span> <i class="el-icon-arrow-down" /></button>
      <el-dropdown-menu slot="dropdown">
        <el-dropdown-item command="profile">Hồ sơ của tôi</el-dropdown-item>
        <el-dropdown-item command="password">Đổi mật khẩu</el-dropdown-item>
        <el-dropdown-item command="unit" divided>Đơn vị kế toán</el-dropdown-item>
        <el-dropdown-item command="service">Gói dịch vụ và thanh toán</el-dropdown-item>
        <el-dropdown-item command="help">Hướng dẫn</el-dropdown-item>
        <el-dropdown-item v-if="operator" command="ops">Chuyển sang khu nội bộ<span v-if="paymentsWaiting">, {{ paymentsWaiting }} thanh toán chờ</span></el-dropdown-item>
        <el-dropdown-item command="logout" divided>Đăng xuất</el-dropdown-item>
      </el-dropdown-menu>
    </el-dropdown>
  </header>
</template>
<script>
import { mayLeaveWork } from '@/views/portal/voucher-session'
import request from '@/utils/request'
import Hamburger from '@/components/Hamburger'
import Breadcrumb from '@/components/Breadcrumb'
import { selectedUnit, selectedYear, setUnit, unassigned } from '@/utils/work-unit'
import { preferences } from './Sidebar/navigation'
import UserAvatar from '@/components/UserAvatar'
import CustomerBell from './CustomerBell'
import { topicFor } from '@/views/help/topics'
import { profile, loadProfile, displayName, clearProfile } from '@/utils/profile'
export default {
  components: { Hamburger, Breadcrumb, UserAvatar, CustomerBell },
  data() { return { profile, prefs: preferences, years: [], loadingYears: false, yearsFailed: false, switching: false, operator: sessionStorage.getItem('tb-operator') === '1', paymentsWaiting: 0 } },
  computed: {
    sidebar() { return this.$store.getters.sidebar },
    session() { return (this.$store.state.user.user || {}).user || {} },
    unit() { return this.session.user || {} },
    person() { return displayName(this.profile.data) || this.unit.email || '' },
    mst() { return selectedUnit() },
    noUnit() { return unassigned() },
    year() { return String(selectedYear() || this.session.financialYear || '') },
    helpTopic() { return topicFor(this.$route.path) }
  },
  created() {
    if (this.mst && !this.noUnit) this.loadYears()
    this.checkOperator()
    loadProfile().catch(() => {})
    // A year added on the units screen shows in the year list without reloading the page.
    this.$root.$on('tb-years-changed', this.loadYears)
  },
  beforeDestroy() { this.$root.$off('tb-years-changed', this.loadYears) },
  methods: {
    retryYears() { if (this.yearsFailed) this.loadYears() },
    // BA spec G12: only operators see the console link. The answer is kept for the browser session.
    async checkOperator() {
      if (sessionStorage.getItem('tb-operator') === null) {
        try { await request.get('/commerce/ops/me', { localErrors: true, background: true }); this.operator = true } catch { this.operator = false }
        sessionStorage.setItem('tb-operator', this.operator ? '1' : '0')
      }
      // R4.1: the menu shows how many transfer reports and entries wait.
      if (this.operator) {
        try {
          const queue = (await request.get('/commerce/ops/overview', { localErrors: true, background: true })).find(q => q.key === 'payments')
          this.paymentsWaiting = queue ? Number(queue.count) : 0
        } catch { this.paymentsWaiting = 0 }
      }
    },
    async loadYears() {
      if (this.loadingYears) return
      this.loadingYears = true
      this.yearsFailed = false
      this.years = []
      try {
        const units = await request.get('/portal/access/units', { localErrors: true, background: true })
        const current = units.find(unit => unit.mst === this.mst)
        this.years = current && current.years ? current.years.split(',') : []
      } catch {
        this.yearsFailed = true
        this.$message.warning('Chưa tải được danh sách năm. Bấm vào Năm làm việc để thử lại.')
      } finally { this.loadingYears = false }
    },
    async changeYear(event) {
      const year = event.target.value
      event.target.value = this.year
      if (this.switching || year === this.year || !this.years.includes(year)) return
      this.switching = true
      try {
        const query = { ...this.$route.query }
        if (!await mayLeaveWork(query)) return
        for (const key of ['from', 'to', 'page', 'id']) delete query[key]
        if (['documents', 'entries'].includes(this.$route.meta.portal)) delete query.ref
        const next = this.$router.resolve({ path: this.$route.path, query, hash: this.$route.hash })
        window.history.replaceState(window.history.state, '', next.href)
        setUnit(this.mst, year)
        window.location.reload()
      } finally { this.switching = false }
    },
    toggleTheme() { this.prefs.dark = !this.prefs.dark; document.documentElement.classList.toggle('tb-dark', this.prefs.dark); localStorage.setItem('tb-theme', this.prefs.dark ? 'dark' : 'light') },
    toggleSideBar() { this.$store.dispatch('app/toggleSideBar') },
    async onCommand(command) {
      if (command === 'profile' || command === 'password') {
        const target = { path: '/ho-so', query: command === 'password' ? { muc: 'mat-khau' } : {}}
        if (this.$route.path !== '/ho-so' || this.$route.query.muc !== target.query.muc) this.$router.push(target)
        return
      }
      if (command === 'unit') { if (this.$route.path !== '/portal/units') this.$router.push('/portal/units'); return }
      if (command === 'service') { if (this.$route.path !== '/portal/service') this.$router.push('/portal/service'); return }
      if (command === 'ops') { this.$router.push('/noi-bo'); return }
      if (command === 'help') { const to = '/huong-dan/' + (this.helpTopic || 'bat-dau'); if (this.$route.path !== to) this.$router.push(to); return }
      if (!await mayLeaveWork()) return
      setUnit('')
      sessionStorage.removeItem('tb-operator')
      await this.$store.dispatch('user/logout')
      clearProfile()
      this.$router.replace('/dang-nhap')
    }
  }
}
</script>
<style scoped>
.navbar { height: 50px; display: flex; align-items: center; gap: 12px; padding-right: 18px; background: var(--tb-surface); border-bottom: 1px solid var(--tb-line); }
.breadcrumb-container { flex: 1; overflow: hidden; }
.unit, .identity { color: var(--tb-brand); white-space: nowrap; }
.unit.unit--none { padding: 5px 10px; color: var(--tb-ink); font-weight: 600; }
.unit { display: inline-flex; align-items: center; gap: 6px; min-height: var(--tb-control-height); padding: 3px; border: 1px solid var(--tb-line); background: var(--tb-surface); border-radius: var(--tb-radius); font-size: 13px; }
.unit:hover { border-color: var(--tb-brand); }
.unit .tb-mst { color: white; background: var(--tb-action); }
.work-year { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; color: var(--tb-ink); white-space: nowrap; }
.work-year select { font: inherit; font-weight: 600; cursor: pointer; font-variant-numeric: tabular-nums; }
.short-year-label { display: none; }
.identity { border: 0; background: transparent; cursor: pointer; padding: 6px; font: inherit; font-size: 14px; }
.identity--person { display: inline-flex; align-items: center; gap: 8px; padding: 4px 6px; color: var(--tb-ink); }
.identity--person span { max-width: 180px; overflow: hidden; text-overflow: ellipsis; }
.nav-help { display: inline-flex; align-items: center; gap: 4px; font-size: 13px; font-weight: 600; text-decoration: none; }
@media (max-width: 760px) {
  .year-label { display: none; }
  .short-year-label { display: inline; }
  .identity > span:not(.tb-avatar) { display: none; }
  .navbar { gap: 4px; }
  .breadcrumb-container { visibility: hidden; min-width: 0; white-space: nowrap; }
}
@media (max-width: 480px) {
  .navbar { gap: 3px; padding: 0 4px; }
  .breadcrumb-container { display: none; }
  .hamburger-container { padding: 0 6px; }
  .identity { padding: 5px 3px; }
  .unit { margin-left: auto; min-width: 0; padding: 2px; }
  .unit .tb-mst { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  .work-year { gap: 3px; }
  .work-year select { padding-inline: 6px 24px; background-position: right 4px center; }
  .work-year .short-year-label { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .nav-help { display: none; }
}
</style>
