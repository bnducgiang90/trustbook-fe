<template>
  <main class="tb-error">
    <ledger-paper dark class="tb-error__card">
      <brand-mark :size="30" reverse wordmark />
      <p class="tb-error__code">401</p>
      <h1>Tài khoản chưa có quyền mở trang này</h1>
      <p>Nhờ quản trị viên của đơn vị cấp quyền, hoặc chọn đơn vị khác mà bạn đang được giao.</p>
      <div class="tb-error__actions">
        <button type="button" class="tb-error__action" @click="back">Quay lại</button>
        <router-link class="tb-error__action tb-error__action--ghost" to="/portal/units">Chọn đơn vị</router-link>
      </div>
    </ledger-paper>
  </main>
</template>

<script>
import BrandMark from '@/views/commerce/site/BrandMark'
import LedgerPaper from '@/views/commerce/site/LedgerPaper'

export default {
  name: 'Page401',
  components: { BrandMark, LedgerPaper },
  methods: {
    back() {
      if (this.$route.query.noGoBack) {
        this.$router.push({ path: '/dashboard' })
      } else {
        this.$router.go(-1)
      }
    }
  }
}
</script>

<style lang="scss" scoped>
@import './error-page.scss';
</style>
