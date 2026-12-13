<template>
  <section class="tb-panel">
    <div class="tb-section"><h2>Công việc theo đơn vị</h2></div>
    <div class="tb-filters"><label>Tháng làm việc<input v-model="month" type="month" required></label></div>
    <p v-if="error" class="tb-notice" role="alert">{{ error }} <button @click="load">Thử lại</button></p>
    <el-table v-else v-loading="loading" :data="rows" empty-text="Chưa có đơn vị phụ trách trong kỳ này">
      <el-table-column prop="name" label="Đơn vị" min-width="180" />
      <el-table-column prop="mst" label="Mã số thuế" min-width="130" />
      <el-table-column v-for="item in columns" :key="item.key" :label="item.label" min-width="150" align="right">
        <template slot-scope="{ row }">
          <button v-if="Number(row[item.key])" class="tb-link" :aria-label="item.label + ' · ' + row.mst" @click="open(row,item)">{{ row[item.key] }}</button>
          <span v-else>0</span>
        </template>
      </el-table-column>
    </el-table>
  </section>
</template>
<script>
import { verifyUnitEntry } from '@/utils/unit-switch'
import request from '@/utils/request'
import { setUnit } from '@/utils/work-unit'

export default {
  props: { year: { type: String, required: true }},
  data() {
    const currentMonth = String(new Date().getMonth() + 1).padStart(2, '0')
    return { month: this.year + '-' + currentMonth, rows: [], sequence: 0, loading: false, error: '',
      columns: [
        { key: 'unlisted', label: 'Hóa đơn chưa có trong bảng kê', view: 'unlisted' },
        { key: 'drafts', label: 'Nháp của tôi', view: 'drafts' },
        { key: 'differences', label: 'Tài khoản lệch', view: 'reconciliation' }
      ] }
  },
  watch: { month: { immediate: true, handler: 'load' }},
  methods: {
    async load() {
      const sequence = ++this.sequence
      this.rows = []
      this.error = ''
      this.loading = false
      if (!/^\d{4}-\d{2}$/.test(this.month)) return
      this.loading = true
      try {
        const rows = await request.get('/portal/access/workload', { params: { month: this.month }, localErrors: true })
        if (sequence === this.sequence) this.rows = rows
      } catch {
        if (sequence === this.sequence) this.error = 'Chưa tải được công việc trong tháng.'
      } finally {
        if (sequence === this.sequence) this.loading = false
      }
    },
    async open(row, item) {
      const result = await verifyUnitEntry(row.mst)
      if (!result.ok) return this.$message.warning(result.reason)
      const [year, month] = this.month.split('-')
      const last = new Date(Number(year), Number(month), 0).getDate()
      const query = { from: this.month + '-01', to: this.month + '-' + last }
      if (item.key === 'differences') query.search = 'Chênh lệch'
      setUnit(row.mst, year)
      window.location.hash = this.$router.resolve({ path: '/portal/' + item.view, query }).route.fullPath
      window.location.reload()
    }
  }
}
</script>
