<template>
  <div v-if="difference" class="tb-opening-warning" role="alert">
    Số dư đầu kỳ chưa cân: tổng Nợ trừ Có các tài khoản chi tiết lệch {{ difference }} đồng<span v-if="others">, thêm {{ others }} dòng ngoại lệ khác</span>.
    Số đầu kỳ trên bảng cân đối và báo cáo có thể sai cho tới khi sửa.
    <router-link to="/portal/openingcheck">Xem đối chiếu đầu kỳ</router-link>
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
      const data = await request.get('/portal/openingcheck', { params: { size: 100 }, localErrors: true })
      this.rows = data.rows || []
    } catch {
      this.rows = []
    }
  }
}
</script>

<style scoped>
.tb-opening-warning { margin: 0 0 12px; padding: 10px 14px; background: #FFF1E8; border: 1px solid #F7C9B0; border-radius: 6px; color: #7C2D12; font-size: 14px; }
.tb-opening-warning a { font-weight: 700; color: inherit; text-decoration: underline; }
</style>
