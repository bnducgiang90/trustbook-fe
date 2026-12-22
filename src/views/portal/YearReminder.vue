<template>
  <p v-if="year" class="tb-notice" role="status" data-testid="year-reminder">
    <strong>Đơn vị chưa có năm {{ year }}.</strong>
    {{ manager ? 'Thêm năm để nhập chứng từ năm ' + year + '.' : 'Nhờ quản trị đơn vị thêm năm.' }}
    <a class="tb-link" href="#/portal/units?section=years" @click.prevent="open">{{ manager ? 'Thêm năm ' + year : 'Xem năm làm việc' }}</a>
  </p>
</template>

<script>
import request from '@/utils/request'
import { getSampleContext } from '@/views/commerce/trial/sample-context'
import { defaultYear, selectedUnit, setUnit } from '@/utils/work-unit'

// FEAT-FISCAL-YEAR-01: the server decides whether to remind (remind_year); the year named is the one it can add.
export default {
  name: 'YearReminder',
  props: {
    // A row of GET /portal/access/units. A screen that has not loaded the units passes the tax code instead.
    unit: { type: Object, default: null },
    mst: { type: String, default: '' }
  },
  data: () => ({ fetched: null }),
  computed: {
    row() { return this.unit || this.fetched },
    year() {
      const row = this.row
      return row && row.remind_year && row.next_year && !getSampleContext() ? row.next_year : null
    },
    manager() { return Boolean(this.row) && this.row.role === 'manager' }
  },
  watch: { mst: { immediate: true, handler: 'load' }},
  methods: {
    async load() {
      this.fetched = null
      if (!this.mst) return
      try {
        const units = await request.get('/portal/access/units', { localErrors: true, background: true })
        this.fetched = units.find(u => u.mst === this.mst) || null
      } catch (e) {
        // The screen works without the reminder.
        this.fetched = null
      }
    },
    open() {
      // The household cash book can show a unit other than the selected one.
      if (this.row.mst !== selectedUnit()) {
        setUnit(this.row.mst, defaultYear(this.row))
        window.location.hash = '/portal/units?section=years'
        window.location.reload()
        return
      }
      const block = document.getElementById('unit-years')
      if (block) {
        block.scrollIntoView()
        block.focus()
      } else this.$router.push({ path: '/portal/units', query: { section: 'years' }})
    }
  }
}
</script>
