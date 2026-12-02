<template>
  <div class="tb-chart">
    <div class="chart-toolbar">
      <div class="chart-key">
        <span class="revenue">Doanh thu · TK 511</span>
        <span class="cost">Giá vốn · TK 632</span>
      </div>
      <div class="chart-views" role="group" aria-label="Kiểu biểu đồ">
        <button type="button" :aria-pressed="horizontal" @click="horizontal = true">Thanh ngang</button>
        <button type="button" :aria-pressed="!horizontal" @click="horizontal = false">Cột đứng</button>
      </div>
    </div>
    <div v-if="horizontal" class="monthly-bars">
      <div v-for="month in periods" :key="month.month" class="month-row">
        <strong>{{ month.month }}</strong>
        <div>
          <div v-for="item in series" :key="item.key" class="bar-item" :aria-label="item.label">
            <div class="bar-track">
              <div v-if="scale.min < 0" class="zero-line" :style="{ left: position(0) + '%' }" />
              <div v-if="month[item.key] != null" class="bar" :class="item.key" :style="markStyle(month[item.key])" />
            </div>
            <span>{{ money(month[item.key]) }}</span>
          </div>
        </div>
      </div>
    </div>
    <template v-else>
      <div class="axis-unit">{{ unit.label }}</div>
      <div class="plot-scroll" role="region" aria-label="Biểu đồ theo tháng" tabindex="0">
        <div class="plot" :style="{ minWidth: (periods.length * 49 + 54) + 'px' }">
          <div v-for="tick in ticks" :key="tick" class="rule" :class="{ baseline: tick === 0 }"
               :style="{ bottom: position(tick) + '%' }">
            <span>{{ formatTick(tick) }}</span>
          </div>
          <div class="periods">
            <div v-for="month in periods" :key="month.month" class="period">
              <div v-for="item in series" :key="item.key" class="column-track">
                <div v-if="month[item.key] != null" class="column" :class="item.key"
                     :title="month.label + ' · ' + item.label + ': ' + money(month[item.key]) + ' VND'"
                     :style="markStyle(month[item.key])" />
              </div>
              <span class="month-label">{{ month.label }}</span>
            </div>
          </div>
        </div>
      </div>
    </template>
    <details>
      <summary>Số liệu theo tháng (VND)</summary>
      <div class="table-scroll">
        <table>
          <thead><tr><th scope="col">Tháng</th><th v-for="item in series" :key="item.key" scope="col">{{ item.label }}</th></tr></thead>
          <tbody><tr v-for="month in periods" :key="month.month">
            <th scope="row">{{ month.label }}</th>
            <td v-for="item in series" :key="item.key">{{ money(month[item.key]) }}</td>
          </tr></tbody>
        </table>
      </div>
    </details>
  </div>
</template>

<script>
import { displayValue } from './catalog'

export default {
  name: 'RevenueCostChart',
  props: { rows: { type: Array, required: true } },
  data() {
    return { horizontal: true, series: [{ key: 'revenue', label: 'Doanh thu' }, { key: 'cost', label: 'Giá vốn' }] }
  },
  computed: {
    periods() {
      const records = new Map(this.rows.map(row => [row.month, row]))
      const months = Array.from(records.keys()).sort()
      const result = []
      if (!months.length) return result
      let [year, month] = months[0].split('-').map(Number)
      while (true) {
        const mm = String(month).padStart(2, '0')
        const key = year + '-' + mm
        if (key > months[months.length - 1]) break
        result.push({ ...records.get(key), month: key, label: mm + '/' + year })
        if (++month === 13) { month = 1; year++ }
      }
      return result
    },
    scale() {
      const amounts = this.rows.flatMap(row => [Number(row.revenue), Number(row.cost)]).filter(Number.isFinite)
      const min = Math.min(0, ...amounts)
      const max = Math.max(0, ...amounts)
      if (min === max) return { min: 0, max: 4, step: 1 }
      const rough = (max - min) / 4
      const power = 10 ** Math.floor(Math.log10(rough))
      const step = [1, 2, 5, 10].find(n => n * power >= rough) * power
      return { min: Math.floor(min / step) * step, max: Math.ceil(max / step) * step, step }
    },
    ticks() {
      const { min, max, step } = this.scale
      return Array.from({ length: Math.round((max - min) / step) + 1 }, (_, i) => min + i * step)
    },
    unit() {
      const largest = Math.max(this.scale.max, -this.scale.min)
      if (largest >= 1e9) return { label: 'Tỷ đồng', divisor: 1e9 }
      if (largest >= 1e6) return { label: 'Triệu đồng', divisor: 1e6 }
      if (largest >= 1e3) return { label: 'Nghìn đồng', divisor: 1e3 }
      return { label: 'Đồng', divisor: 1 }
    }
  },
  methods: {
    money(value) { return displayValue('amount', value) },
    formatTick(value) { return (value / this.unit.divisor).toLocaleString('vi-VN') },
    position(value) { return (value - this.scale.min) / (this.scale.max - this.scale.min) * 100 },
    markStyle(value) {
      return {
        [this.horizontal ? 'left' : 'bottom']: this.position(Math.min(0, Number(value))) + '%',
        [this.horizontal ? 'width' : 'height']: Math.abs(this.position(Number(value)) - this.position(0)) + '%'
      }
    }
  }
}
</script>

<style scoped>
.tb-chart { padding: 0 20px 16px; color: var(--tb-ink); font-variant-numeric: tabular-nums; }
.chart-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.chart-views { display: inline-flex; border: 1px solid var(--tb-line); border-radius: 5px; }
.chart-views button { padding: 5px 8px; background: transparent; border: 0; border-radius: 4px; font: inherit; font-size: 12px; color: var(--tb-muted); cursor: pointer; }
.chart-views button[aria-pressed="true"] { background: var(--tb-head); color: var(--tb-ink); font-weight: 600; }
.month-row { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 16px; margin-top: 14px; }
.bar-item { font-size: 13px; }
.bar-item + .bar-item { margin-top: 5px; }
.bar-track { position: relative; height: 6px; margin-bottom: 3px; }
.bar { position: absolute; height: 100%; border-radius: 2px; }
.zero-line { position: absolute; height: 100%; border-left: 1px solid var(--tb-muted); }
.chart-key { display: flex; flex-wrap: wrap; gap: 5px 18px; font-size: 13px; }
.chart-key span::before { content: ''; display: inline-block; width: 9px; height: 9px; margin-right: 6px; }
.chart-key .revenue::before, .bar.revenue, .column.revenue { background-color: var(--tb-chart-revenue); }
.chart-key .cost::before, .bar.cost, .column.cost { background-color: var(--tb-chart-cost); }
.axis-unit, .month-label, .rule span { color: var(--tb-muted); font-size: 12px; }
.axis-unit { margin: 17px 0 0; }
.plot-scroll, .table-scroll { overflow-x: auto; }
.plot { position: relative; height: 180px; margin: 10px 0 28px; }
.rule, .periods { position: absolute; left: 38px; right: 0; }
.rule { border-top: 1px solid var(--tb-line); }
.rule.baseline { border-color: var(--tb-muted); }
.rule span { position: absolute; right: calc(100% + 6px); transform: translateY(-50%); }
.periods { inset-block: 0; display: flex; }
.period { flex: 1; min-width: 0; position: relative; display: flex; gap: 3px; justify-content: center; }
.column-track { position: relative; width: 31%; max-width: 23px; }
.column { position: absolute; width: 100%; }
.month-label { position: absolute; top: calc(100% + 6px); white-space: nowrap; }
details { border-top: 1px solid var(--tb-line); margin-top: 8px; }
summary { padding: 12px 0 2px; cursor: pointer; color: var(--tb-link); font-size: 13px; font-weight: 600; }
table { margin-top: 10px; width: 100%; border-collapse: collapse; font-size: 13px; }
th, td { text-align: right; padding: 7px 5px; border-bottom: 1px solid var(--tb-line); white-space: nowrap; }
th:first-child { text-align: left; }
tbody th { font-weight: 400; }
</style>
