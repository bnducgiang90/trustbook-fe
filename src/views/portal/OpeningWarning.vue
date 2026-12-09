<template>
  <div v-if="difference" class="tb-opening-warning" role="alert">
    <strong class="tb-opening-warning__lede">Số dư đầu kỳ chưa cân.</strong> Tổng Nợ trừ Có các tài khoản chi tiết lệch {{ difference }} đồng<span v-if="others">, thêm {{ others }} dòng ngoại lệ khác</span>.
    Số đầu kỳ trên bảng cân đối và báo cáo có thể sai cho tới khi sửa.
    <router-link to="/portal/openingcheck">Xem đối chiếu đầu kỳ</router-link>, <router-link to="/portal/opening">sửa số dư đầu kỳ</router-link>
  </div>
</template>

<script>
// BA spec G17 (workbook #4): warn wherever opening balances feed figures, until the opening check is clean.
import request from '@/utils/request'
export default {
  name: 'OpeningWarning',
  data: () => ({ rows: [] }),
  computed: {
    total() { return this.rows.find(row => row.account === 'Σ') },
    difference() {
      if (!this.rows.length) return ''
      const value = this.total ? Number(this.total.difference) : 0
      return value ? Math.abs(value).toLocaleString('vi-VN') : String(this.rows.length)
    },
    others() { return this.rows.filter(row => row.account !== 'Σ').length }
  },
  async created() {
    try {
      const data = await request.get('/portal/openingcheck', { params: { size: 100 }, localErrors: true, background: true })
      this.rows = data.rows || []
    } catch {
      this.rows = []
    }
  }
}
</script>

<style scoped>
.tb-opening-warning { margin: 0 0 12px; padding: 12px 16px; background: var(--tb-surface); border: 1px solid var(--tb-line); border-radius: var(--tb-radius); color: var(--tb-ink); font-size: 14px; line-height: 1.6; }
.tb-opening-warning__lede { color: var(--tb-seal-text); font-weight: 700; }
.tb-opening-warning a { font-weight: 600; color: var(--tb-link); text-decoration: underline; }
</style>
