<template>
  <div class="sidebar-logo-container" :class="{'collapse':collapse}">
    <transition name="sidebarLogoFade">
      <router-link v-if="collapse" key="collapse" :aria-label="title" :title="title" class="sidebar-logo-link" to="/">
        <brand-mark :size="26" reverse />
      </router-link>
      <router-link v-else key="expand" class="sidebar-logo-link" to="/" :aria-label="title">
        <brand-mark :size="28" reverse wordmark />
      </router-link>
    </transition>
  </div>
</template>

<script>
// Same "Trang sổ chốt" mark as the public site, reverse version on the ink-blue sidebar (brand guide, section 5).
import settings from '@/settings'
import BrandMark from '@/views/commerce/site/BrandMark'

export default {
  name: 'SidebarLogo',
  components: { BrandMark },
  props: {
    collapse: {
      type: Boolean,
      required: true
    }
  },
  data() {
    return { title: settings.title }
  }
}
</script>

<style lang="scss" scoped>
.sidebarLogoFade-enter-active {
  transition: opacity 1.5s;
}

.sidebarLogoFade-enter,
.sidebarLogoFade-leave-to {
  opacity: 0;
}

.sidebar-logo-container {
  position: relative;
  width: 100%;
  height: 50px;
  background: #13235A;
  border-bottom: 1px solid #2A3B78;
  overflow: hidden;

  // #app scope beats the global '#app .sidebar-container a { display: inline-block }' rule.
  #app & .sidebar-logo-link {
    height: 100%;
    width: 100%;
    display: flex;
    align-items: center;
    padding: 0 20px;
  }

  #app &.collapse .sidebar-logo-link {
    justify-content: center;
    padding: 0;
  }
}
</style>
