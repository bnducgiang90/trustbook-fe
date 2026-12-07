<template>
  <main class="tb-error">
    <ledger-paper dark class="tb-error__card">
      <brand-mark :size="30" reverse wordmark />
      <p class="tb-error__code">404</p>
      <h1>Không tìm thấy trang này</h1>
      <p>Địa chỉ có thể đã đổi hoặc gõ chưa đúng. Quay về Tổng quan để tiếp tục làm việc.</p>
      <router-link class="tb-error__action" to="/">Về Tổng quan</router-link>
    </ledger-paper>
  </main>
</template>

<script>
import BrandMark from '@/views/commerce/site/BrandMark'
import LedgerPaper from '@/views/commerce/site/LedgerPaper'

export default {
  name: 'Page404',
  components: { BrandMark, LedgerPaper }
}
</script>

<style lang="scss" scoped>
@import './error-page.scss';
</style>
