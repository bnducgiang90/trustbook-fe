<template>
  <div class="tb-usage" :class="level">
    <div class="tb-usage__head">
      <span>{{ label }}</span>
      <strong class="tb-usage__count">{{ used }} / {{ limit }}</strong>
    </div>
    <div class="tb-usage__bar" role="progressbar" :aria-valuenow="used" aria-valuemin="0" :aria-valuemax="limit" :aria-label="label">
      <span :style="{ width: percent + '%' }" />
    </div>
    <p v-if="level === 'is-full'" class="tb-usage__note">Đã đạt hạn mức. Có thể đọc và xuất dữ liệu đã có; muốn thêm thì gửi yêu cầu nâng gói.</p>
    <p v-else-if="level === 'is-near'" class="tb-usage__note">Đã dùng {{ percent }}% hạn mức.</p>
  </div>
</template>

<script>
// G03: usage against plan limit. Warning from 80% (assumption Q3), blocked at 100%.
import { usageLevel } from './rules'
export default {
  name: 'UsageMeter',
  props: {
    label: { type: String, required: true },
    used: { type: Number, required: true },
    limit: { type: Number, default: 0 }
  },
  computed: {
    percent() { return this.limit ? Math.min(100, Math.round(this.used / this.limit * 100)) : 0 },
    level() { return usageLevel(this.used, this.limit) }
  }
}
</script>

<style scoped>
.tb-usage { margin: 10px 0; }
.tb-usage__head { display: flex; justify-content: space-between; font-size: 14px; }
.tb-usage__count { font-variant-numeric: tabular-nums; }
.tb-usage__bar { height: 8px; margin-top: 4px; background: #E6E9F0; border-radius: 4px; overflow: hidden; }
.tb-usage__bar span { display: block; height: 100%; background: #1B2E6E; }
.is-near .tb-usage__bar span { background: #EF5A24; }
.is-full .tb-usage__bar span { background: #9A3412; }
.tb-usage__note { margin: 4px 0 0; font-size: 13.5px; color: #9A3412; }
</style>
