<template>
  <main class="tb-page enter-book" data-testid="enter-book">
    <section v-if="busy" class="tb-panel enter-book__box" role="status"><p>Đang mở sổ kế toán của đơn vị {{ mst }}.</p></section>
    <section v-else class="tb-panel enter-book__box" role="alert">
      <h1>Chưa vào được sổ</h1>
      <p>{{ message }}</p>
      <div class="tb-actions"><router-link class="tb-primary" to="/portal/service">Về Gói dịch vụ</router-link>
        <router-link class="tb-secondary" to="/portal/units">Danh sách đơn vị</router-link></div>
    </section>
  </main>
</template>
<script>
import { bookAccessInfo } from '@/utils/unit-switch'
import request from '@/utils/request'
import { setUnit } from '@/utils/work-unit'

// Spec P2: links in mail and the "Vào sổ" buttons land here. The unit is selected and the books open on the dashboard.
export default {
  name: 'EnterBook',
  data() { return { busy: true, message: '' } },
  computed: { mst() { return String(this.$route.params.mst || '') } },
  async created() {
    let units
    try {
      units = await request.get('/portal/access/units', { localErrors: true })
    } catch (e) {
      this.message = 'Không tải được danh sách đơn vị. Tải lại trang sau ít phút.'
      this.busy = false
      return
    }
    const unit = units.find(u => u.mst === this.mst)
    if (!unit) {
      this.message = 'Tài khoản này chưa được cấp quyền vào đơn vị ' + this.mst + '. Liên hệ quản trị đơn vị.'
      this.busy = false
      return
    }
    const info = bookAccessInfo(unit)
    if (!info.canEnter) {
      this.message = info.reason
      this.busy = false
      return
    }
    const year = (unit.years || '').split(',')[0]
    setUnit(unit.mst, year ? Number(year) : undefined)
    if (unit.mode === 'household') {
      this.$router.replace('/portal/thu-chi/' + unit.mst)
      return
    }
    window.location.hash = '/dashboard'
    window.location.reload()
  }
}
</script>
<style scoped>
.enter-book__box { max-width: 640px; margin: 48px auto; padding: 24px 28px; }
.enter-book__box h1 { margin: 0 0 8px; font-size: 20px; color: var(--tb-ink); }
.enter-book__box p { margin: 0 0 16px; line-height: 1.6; }
.enter-book__box a { text-decoration: none; }
</style>
