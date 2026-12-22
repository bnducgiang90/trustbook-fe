<template>
  <div v-if="!item.hidden">
    <!-- "Sổ chứng từ": the name opens all vouchers, the arrow only opens or closes the kinds (SPEC A1). -->
    <div
      v-if="item.voucherGroup"
      class="tb-voucher-menu"
      :class="{ 'is-collapsed': collapse }"
      @mouseenter="showFlyout"
      @mouseleave="flyout = false"
      @focusin="showFlyout"
      @focusout="leaveFocus"
      @keydown.esc="closeFlyout"
    >
      <div ref="head" class="tb-voucher-menu__head" :class="{ 'is-active': activeKind === 'all', 'is-parent': activeKind && activeKind !== 'all' }">
        <router-link ref="title" class="tb-voucher-menu__title" :to="documentsLink('')" :aria-current="activeKind === 'all' ? 'page' : null">
          <i :class="item.meta.icon" aria-hidden="true" />
          <span :class="collapse ? 'tb-voucher-menu__hidden' : 'tb-voucher-menu__name'">{{ item.meta.title }}</span>
          <span v-if="pending" class="tb-voucher-menu__badge" :title="pending + ' phiếu chờ duyệt'">{{ pending }}<span class="tb-voucher-menu__hidden"> phiếu chờ duyệt</span></span>
        </router-link>
        <button
          v-if="!collapse"
          type="button"
          class="tb-voucher-menu__toggle"
          :aria-expanded="String(open)"
          :aria-label="open ? 'Thu gọn các loại chứng từ' : 'Mở các loại chứng từ'"
          @click="open = !open"
        ><i :class="open ? 'el-icon-arrow-up' : 'el-icon-arrow-down'" aria-hidden="true" /></button>
      </div>
      <ul v-show="collapse ? flyout : open" class="tb-voucher-menu__list" :style="collapse ? flyoutPlace : null">
        <li v-for="kind in kinds" :key="kind.kind">
          <router-link :to="documentsLink(kind.kind)" :data-kind="kind.kind" :class="{ 'is-active': activeKind === kind.kind }" :aria-current="activeKind === kind.kind ? 'page' : null">
            <span class="tb-voucher-menu__name">{{ kind.menu_name }}</span>
            <span class="tb-voucher-menu__count">{{ count(kind.kind) }}</span>
          </router-link>
        </li>
      </ul>
    </div>

    <template v-else-if="hasOneShowingChild(item.children,item) && (!onlyOneChild.children||onlyOneChild.noShowingChildren)&&!item.alwaysShow">
      <app-link v-if="onlyOneChild.meta" :to="resolvePath(onlyOneChild.path)">
        <el-menu-item :index="resolvePath(onlyOneChild.path)" :class="{'submenu-title-noDropdown':!isNest}">
          <item :icon="onlyOneChild.meta.icon||(item.meta&&item.meta.icon)" :title="onlyOneChild.meta.title" />
        </el-menu-item>
      </app-link>
    </template>

    <el-submenu v-else ref="subMenu" :index="resolvePath(item.path)" popper-append-to-body>
      <template slot="title">
        <item v-if="item.meta" :icon="item.meta && item.meta.icon" :title="item.meta.title" />
      </template>
      <sidebar-item
        v-for="child in item.children"
        :key="child.path"
        :is-nest="true"
        :item="child"
        :base-path="resolvePath(child.path)"
        class="nest-menu"
      />
    </el-submenu>
  </div>
</template>

<script>
import path from 'path'
import { isExternal } from '@/utils/validate'
import Item from './Item'
import AppLink from './Link'
import FixiOSBug from './FixiOSBug'

export default {
  name: 'SidebarItem',
  components: { Item, AppLink },
  mixins: [FixiOSBug],
  props: {
    // route object
    item: {
      type: Object,
      required: true
    },
    isNest: {
      type: Boolean,
      default: false
    },
    basePath: {
      type: String,
      default: ''
    },
    collapse: {
      type: Boolean,
      default: false
    }
  },
  data() {
    // To fix https://github.com/PanJiaChen/vue-admin-template/issues/237
    // TODO: refactor with render function
    this.onlyOneChild = null
    return { open: false, flyout: false, flyoutPlace: null }
  },
  computed: {
    kinds() { return this.$store.getters['vouchers/kinds'] },
    pending() {
      const all = this.$store.state.vouchers.counts.all
      return all ? all.pending : 0
    },
    // 'all', a voucher kind, or '' when another screen is open. Entry screens light their own kind (SPEC A4).
    activeKind() {
      if (!this.item.voucherGroup) return ''
      const { path, query, meta } = this.$route
      const list = /^\/portal\/documents(?:\/([^/]+))?\/?$/.exec(path)
      if (list) return list[1] || 'all'
      if (path === '/mua-hang/nhap-kho') return 'purchase.receipt'
      // A delegated unit opens /nhap/<kind> as a draft with that kind.
      const key = path.startsWith('/nhap/') ? path.split('/')[2] : path === '/portal/drafts' && query.kind
      if (key) return this.kinds.some(kind => kind.kind === key) ? key : 'all'
      return meta.activeMenu === '/portal/documents' ? 'all' : ''
    }
  },
  watch: {
    activeKind: { immediate: true, handler(value) { if (value) this.open = true } },
    '$route.path'(path, previous) {
      if (!this.item.voucherGroup) return
      this.flyout = false
      // The list screen loads its own numbers, and hands the menu back to the whole year when it is left.
      if (!path.startsWith('/portal/documents') && !previous.startsWith('/portal/documents')) this.$store.dispatch('vouchers/loadCounts')
    }
  },
  created() {
    if (!this.item.voucherGroup) return
    this.$store.dispatch('vouchers/loadKinds')
    if (!this.$route.path.startsWith('/portal/documents')) this.$store.dispatch('vouchers/loadCounts')
  },
  methods: {
    count(kind) {
      const row = this.$store.state.vouchers.counts[kind]
      return row ? row.total : ''
    },
    // The list keeps its filter when another kind is chosen, so the number on the menu is what it shows.
    documentsLink(kind) {
      return { path: '/portal/documents' + (kind ? '/' + kind : ''), query: { ...this.$store.state.vouchers.filter }}
    },
    showFlyout() {
      if (!this.collapse) return
      const top = this.$refs.head.getBoundingClientRect().top
      this.flyoutPlace = { top: top + 'px', maxHeight: (window.innerHeight - top - 8) + 'px' }
      this.flyout = true
    },
    leaveFocus(event) {
      if (!this.$el.contains(event.relatedTarget)) this.flyout = false
    },
    closeFlyout() {
      if (!this.flyout) return
      this.$refs.title.$el.focus()
      this.flyout = false
    },
    hasOneShowingChild(children = [], parent) {
      const showingChildren = children.filter(item => {
        if (item.hidden) {
          return false
        } else {
          // Temp set(will be used if only has one showing child)
          this.onlyOneChild = item
          return true
        }
      })

      // When there is only one child router, the child router is displayed by default
      if (showingChildren.length === 1) {
        return true
      }

      // Show parent if there are no child router to display
      if (showingChildren.length === 0) {
        this.onlyOneChild = { ... parent, path: '', noShowingChildren: true }
        return true
      }

      return false
    },
    resolvePath(routePath) {
      if (isExternal(routePath)) {
        return routePath
      }
      if (isExternal(this.basePath)) {
        return this.basePath
      }
      return path.resolve(this.basePath, routePath)
    }
  }
}
</script>

<style lang="scss">
@import '~@/styles/variables.scss';

#app .sidebar-container .tb-voucher-menu {
  // The sidebar sets font-size 0 to close inline gaps.
  font-size: 14px;
  color: $menuText;

  ul { margin: 0; padding: 0; list-style: none; }
  a { display: flex; align-items: center; gap: 8px; width: auto; color: inherit; text-decoration: none; }
  a:focus-visible, button:focus-visible { outline: 2px solid var(--tb-focus); outline-offset: -2px; }
  .tb-voucher-menu__head { display: flex; align-items: stretch; }
  .tb-voucher-menu__head:hover { background: $menuHover; }
  .tb-voucher-menu__head.is-active { background: $menuHover; box-shadow: inset 3px 0 var(--tb-seal); color: #fff; font-weight: 700; }
  .tb-voucher-menu__head.is-parent { color: #fff; }
  .tb-voucher-menu__title { flex: 1; min-width: 0; min-height: 43px; padding: 0 8px 0 20px; }
  .tb-voucher-menu__title > i { width: 24px; margin-right: 0; color: #AFBEE8; font-size: 18px; text-align: center; }
  .tb-voucher-menu__name { flex: 1; min-width: 0; line-height: 1.35; white-space: normal; }
  .tb-voucher-menu__badge {
    min-width: 22px; padding: 1px 6px; border: 1px solid var(--tb-seal); border-radius: 11px;
    color: #fff; font-size: 12px; font-weight: 700; line-height: 18px; text-align: center;
  }
  .tb-voucher-menu__toggle { flex: none; width: 44px; padding: 0; border: 0; background: transparent; color: inherit; cursor: pointer; }
  .tb-voucher-menu__list { background: $subMenuBg; }
  .tb-voucher-menu__list a { min-height: 38px; padding: 4px 14px 4px 52px; }
  .tb-voucher-menu__list a:hover { background: $subMenuHover; }
  .tb-voucher-menu__list a.is-active { background: $menuHover; box-shadow: inset 3px 0 var(--tb-seal); color: #fff; font-weight: 700; }
  .tb-voucher-menu__count { font-variant-numeric: tabular-nums; color: #AFBEE8; }
  .tb-voucher-menu__hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; }

  // Collapsed sidebar: the icon opens all vouchers, the kinds appear beside it on hover or keyboard focus.
  &.is-collapsed {
    .tb-voucher-menu__title { position: relative; justify-content: center; padding: 0; }
    .tb-voucher-menu__badge { position: absolute; top: 2px; right: 2px; min-width: 16px; padding: 0 3px; font-size: 10px; line-height: 14px; }
    .tb-voucher-menu__list { position: fixed; left: 54px; z-index: 2000; width: 260px; overflow-y: auto; border: 1px solid #34478A; }
    .tb-voucher-menu__list a { padding-left: 14px; }
  }
}

.tb-dark #app .sidebar-container .tb-voucher-menu {
  color: var(--tb-ink);
  .tb-voucher-menu__list { background: var(--tb-surface); }
  .tb-voucher-menu__head:hover, .tb-voucher-menu__list a:hover { background: var(--tb-tint); }
  .tb-voucher-menu__head.is-active, .tb-voucher-menu__list a.is-active { background: var(--tb-head); color: var(--tb-ink); }
  .tb-voucher-menu__badge { color: var(--tb-ink); }
}
</style>
