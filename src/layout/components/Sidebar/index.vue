<template>
  <div :class="{'has-logo':showLogo}">
    <logo v-if="showLogo" :collapse="isCollapse" />
    <el-scrollbar wrap-class="scrollbar-wrapper">
      <router-link v-if="!isCollapse" to="/portal/units" class="tb-sidebar-unit"><i class="el-icon-office-building" /><span v-if="noUnit">Đơn vị kế toán<strong class="tb-sidebar-unit__none">Chưa có đơn vị</strong></span><span v-else>{{ unitName || navTitle('Đơn vị kế toán') }}<strong v-if="mst">MST {{ mst }}</strong></span><i class="el-icon-arrow-right" /></router-link>
      <el-menu
        :default-active="activeMenu"
        :collapse="isCollapse"
        :background-color="variables.menuBg"
        :text-color="variables.menuText"
        :unique-opened="false"
        :active-text-color="variables.menuActiveText"
        :collapse-transition="false"
        mode="vertical"
      >
        <sidebar-item v-for="route in menu" :key="route.path" :item="route" :base-path="route.path" :collapse="isCollapse" />
      </el-menu>
    </el-scrollbar>
  </div>
</template>

<script>
import { mapGetters } from 'vuex'
import Logo from './Logo'
import SidebarItem from './SidebarItem'
import variables from '@/styles/variables.scss'
import { selectedUnit, delegatedUnit, unassigned } from '@/utils/work-unit'
import { navigation, navTitle } from './navigation'
import request from '@/utils/request'

export default {
  components: { SidebarItem, Logo },
  data() { return { unitName: '' } },
  computed: {
    ...mapGetters([
      'sidebar'
    ]),
    activeMenu() {
      const route = this.$route
      const { meta, path } = route
      // if set path, the sidebar will highlight the path you set
      if (meta.activeMenu) {
        return meta.activeMenu
      }
      if (path.startsWith('/nhap/') && path !== '/nhap/test') return '/portal/documents'
      return path
    },
    mst() { return selectedUnit() },
    noUnit() { return unassigned() },
    menu() { return navigation(delegatedUnit(), unassigned()) },
    showLogo() {
      return this.$store.state.settings.sidebarLogo
    },
    variables() {
      return variables
    },
    isCollapse() {
      return !this.sidebar.opened
    }
  },
  async created() {
    if (unassigned()) return
    try { const data = await request.get('/portal/units', { localErrors: true, background: true }); this.unitName = data.rows.length ? data.rows[0].name : '' } catch { this.unitName = '' }
  },
  methods: { navTitle }
}
</script>
