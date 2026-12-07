<template>
  <component :is="tag" class="tb-ledger" :class="dark ? 'tb-ledger--dark' : 'tb-ledger--light'">
    <slot />
  </component>
</template>

<script>
// Giấy kẻ dòng: ruled paper, lines every 32px. Only for the home hero, login and covers (brand guide, section 8).
// Drawn with an SVG tile instead of a CSS gradient (UI spec 11.5 bans gradients on public pages).
export default {
  name: 'LedgerPaper',
  props: {
    dark: { type: Boolean, default: false },
    tag: { type: String, default: 'div' }
  }
}
</script>

<style scoped>
.tb-ledger { background-repeat: repeat; background-size: 32px 32px; }
.tb-ledger--light {
  background-color: #FFF8F4;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32'%3E%3Cpath d='M0 31.5h32' stroke='%23D5DAE5'/%3E%3C/svg%3E");
}
.tb-ledger--dark {
  background-color: #1B2E6E;
  color: #fff;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32'%3E%3Cpath d='M0 31.5h32' stroke='%23FFFFFF' stroke-opacity='0.07'/%3E%3C/svg%3E");
}
</style>
