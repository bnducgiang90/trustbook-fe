<template>
  <el-tabs :value="active" class="svc-tabs" @tab-click="pick">
    <el-tab-pane v-for="t in tabs" :key="t.name" :name="t.name" :label="t.label">
      <slot :name="t.name" />
    </el-tab-pane>
  </el-tabs>
</template>

<script>
// R7.4: content in tabs; the open tab is kept in the address (?tab=) so mail links and reloads land on it.
export const TABS = [
  { name: 'orders', label: 'Đơn hàng và thanh toán' },
  { name: 'units', label: 'Đơn vị kế toán' },
  { name: 'members', label: 'Thành viên' },
  { name: 'support', label: 'Hỗ trợ' }
]
// Older vue-router returns nothing from replace(); newer ones reject on a redundant navigation.
export function replaceQuery(router, query) {
  const done = router.replace({ query })
  if (done && done.catch) done.catch(() => {})
}
export default {
  name: 'ServiceTabs',
  props: { tabs: { type: Array, default: () => TABS }},
  computed: {
    active() {
      const asked = this.$route.query.tab
      if (this.tabs.some(t => t.name === asked)) return asked
      // A link to an order opens the orders tab.
      return this.tabs[0].name
    }
  },
  methods: {
    pick(pane) {
      if (pane.name === this.active) return
      replaceQuery(this.$router, { ...this.$route.query, tab: pane.name })
      this.$emit('change', pane.name)
    }
  }
}
</script>

<style scoped>
.svc-tabs ::v-deep .el-tabs__item { font-size: 15px; font-weight: 600; height: 46px; line-height: 46px; }
.svc-tabs ::v-deep .el-tabs__nav-wrap::after { height: 1px; background: var(--tb-line); }
</style>
