<template>
  <header class="navbar">
    <hamburger :is-active="sidebar.opened" class="hamburger-container" @toggleClick="toggleSideBar" />
    <breadcrumb class="breadcrumb-container" />
    <button class="identity" aria-label="Ngôn ngữ menu" @click="toggleLanguage">{{ prefs.english ? 'EN' : 'VI' }}</button>
    <button class="identity" aria-label="Đổi giao diện sáng tối" @click="toggleTheme"><i :class="prefs.dark ? 'el-icon-sunny' : 'el-icon-moon'" /></button>
    <router-link v-if="mst" class="unit" to="/portal/units"><strong class="tb-mst">MST {{ mst }}</strong> <span v-if="year" class="unit-year">{{ year }}</span></router-link>
    <el-dropdown trigger="click" @command="onCommand">
      <button class="identity" aria-label="Tài khoản làm việc"><i class="el-icon-user" /> <span>{{ unit.email }}</span> <i class="el-icon-arrow-down" /></button>
      <el-dropdown-menu slot="dropdown">
        <el-dropdown-item command="unit">Đơn vị kế toán</el-dropdown-item>
        <el-dropdown-item command="logout" divided>Đăng xuất</el-dropdown-item>
      </el-dropdown-menu>
    </el-dropdown>
  </header>
</template>
<script>
import { leaveVoucher } from '@/views/portal/voucher-session'
import Hamburger from '@/components/Hamburger'
import Breadcrumb from '@/components/Breadcrumb'
import { selectedUnit, selectedYear, setUnit } from '@/utils/work-unit'
import { preferences } from './Sidebar/navigation'
export default {
  components: { Hamburger, Breadcrumb },
  data() { return { prefs:preferences } },
  computed: {
    sidebar() { return this.$store.getters.sidebar },
    session() { return (this.$store.state.user.user || {}).user || {} },
    unit() { return this.session.user || {} },
    mst() { return selectedUnit() },
    year() { return selectedYear() || this.session.financialYear }
  },
  methods: {
    toggleLanguage() { this.prefs.english=!this.prefs.english;localStorage.setItem('tb-navigation-language',this.prefs.english?'en':'vi') },
    toggleTheme() { this.prefs.dark=!this.prefs.dark;document.documentElement.classList.toggle('tb-dark',this.prefs.dark);localStorage.setItem('tb-theme',this.prefs.dark?'dark':'light') },
    toggleSideBar() { this.$store.dispatch('app/toggleSideBar') },
    async onCommand(command) {
      if (command === 'unit') { if (this.$route.path !== '/portal/units') this.$router.push('/portal/units'); return }
      if (!await leaveVoucher()) return
      setUnit('')
      await this.$store.dispatch('user/logout')
      this.$router.replace('/login')
    }
  }
}
</script>
<style scoped>
.navbar { height: 50px; display: flex; align-items: center; gap: 12px; padding-right: 18px; background: white; border-bottom: 1px solid #e1e9eb; }
.breadcrumb-container { flex: 1; overflow: hidden; }
.unit, .identity { color: #264d80; white-space: nowrap; }
.unit { display: inline-flex; align-items: center; gap: 6px; padding: 3px 7px 3px 3px; border: 1px solid var(--tb-line); background: var(--tb-surface); border-radius: 7px; font-size: 13px; }
.unit .tb-mst { color: white; background: var(--tb-action); }
.unit-year { color: var(--tb-muted); font-variant-numeric: tabular-nums; }
.identity { border: 0; background: white; cursor: pointer; padding: 6px; }
@media (max-width: 760px) {
  .identity span { display: none; }
  .navbar { gap: 4px; }
  .breadcrumb-container { visibility: hidden; min-width: 0; white-space: nowrap; }
}
</style>
