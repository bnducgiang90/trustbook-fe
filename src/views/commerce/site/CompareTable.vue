<template>
  <div class="tb-compare">
    <div v-if="narrow" class="tb-compare__tabs" role="tablist" aria-label="Chọn gói để xem chi tiết">
      <button
        v-for="(plan, index) in plans"
        :key="plan.key"
        type="button"
        role="tab"
        :aria-selected="String(index === tab)"
        :class="{ 'is-on': index === tab }"
        @click="tab = index"
      >{{ plan.key }}</button>
    </div>
    <div v-if="narrow" role="tabpanel" class="tb-compare__panel">
      <section v-for="group in rows" :key="group.name">
        <h3>{{ group.name }}</h3>
        <dl>
          <div v-for="row in group.rows" :key="row.label">
            <dt>{{ row.label }}</dt>
            <dd><span class="tb-mark" :class="row.cells[tab].kind">{{ row.cells[tab].t }}</span></dd>
          </div>
        </dl>
      </section>
    </div>
    <div v-else class="tb-compare__box">
      <table>
        <thead>
          <tr>
            <th scope="col" class="tb-compare__need">Nhu cầu</th>
            <th v-for="plan in plans" :key="plan.key" scope="col"><span class="tb-compare__dot" aria-hidden="true" />{{ plan.key }}</th>
          </tr>
        </thead>
        <tbody v-for="group in rows" :key="group.name">
          <tr><th scope="rowgroup" colspan="5" class="tb-compare__group">{{ group.name }}</th></tr>
          <tr v-for="row in group.rows" :key="row.label">
            <th scope="row">{{ row.label }}</th>
            <td v-for="(cell, index) in row.cells" :key="index"><span class="tb-mark" :class="cell.kind">{{ cell.t }}</span></td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script>
import { planCopy, mergePlans } from './planCopy'
const QUERY = '(max-width: 767px)'
export default {
  name: 'CompareTable',
  props: {
    offers: { type: Object, default: () => ({}) },
    // Optional draft { plans, groups } for the preview in the operations console; the page uses the published copy.
    content: { type: Object, default: null }
  },
  data: () => ({ tab: 1, narrow: false, media: null }),
  computed: {
    plans() { return this.content ? mergePlans(this.content.plans) : planCopy.plans },
    groups() { return this.content ? this.content.groups : planCopy.groups },
    rows() {
      const plans = this.plans
      return this.groups.map(group => ({
        name: group.name,
        rows: group.rows.map(row => row.limit
          ? { label: row.label, cells: plans.map(plan => {
            const offer = this.offers[plan.key]
            if (!offer) return { t: 'Đang cập nhật', kind: 'pending' }
            return { t: row.limit === 'units' ? offer.units + ' ' + plan.unitNoun : String(offer.seats), kind: 'quote' }
          }) }
          : row)
      }))
    }
  },
  mounted() {
    if (!window.matchMedia) return
    this.media = window.matchMedia(QUERY)
    this.narrow = this.media.matches
    this.media.addListener(this.onMedia)
  },
  beforeDestroy() { if (this.media) this.media.removeListener(this.onMedia) },
  methods: { onMedia(event) { this.narrow = event.matches } }
}
</script>

<style scoped>
.tb-compare__box { background: var(--tb-surface); border: 1px solid var(--tb-line); border-radius: var(--tb-radius); overflow-x: auto; }
table { width: 100%; border-collapse: separate; border-spacing: 0; }
th, td { text-align: left; vertical-align: top; padding: 12px 16px; border-bottom: 1px solid var(--tb-line); font-size: 14px; line-height: 1.5; }
thead th { position: sticky; top: 0; z-index: 1; background: var(--tb-primary); color: #fff; font-size: 15px; min-width: 160px; border-bottom: 0; }
.tb-compare__need { min-width: 210px; color: var(--tb-ink-on-dark); font-weight: 600; }
.tb-compare__dot { display: inline-block; width: 10px; height: 10px; margin-right: 8px; border-radius: 2px; background: var(--tb-seal); }
tbody th[scope="row"] { font-weight: 500; }
.tb-compare__group { background: var(--tb-bg-2); padding: 8px 16px; font-size: 14px; font-weight: 800; }
/* Cells read like a price list: plain text, no tinted chips. Weight and ink carry the meaning. */
.tb-mark { font-size: 14px; line-height: 1.5; color: var(--tb-ink); }
.tb-mark.inc { color: var(--tb-ok); font-weight: 600; }
.tb-mark.quote { font-weight: 600; font-variant-numeric: tabular-nums; }
.tb-mark.no { color: var(--tb-ink-2); }
.tb-mark.pending { color: var(--tb-seal-text, #C9461C); font-weight: 500; }
.tb-compare__tabs { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); border: 2px solid var(--tb-primary); border-radius: var(--tb-radius); overflow: hidden; }
.tb-compare__tabs button { min-height: 44px; border: 0; border-right: 1px solid var(--tb-line); background: var(--tb-surface); color: var(--tb-ink); font: inherit; font-weight: 700; cursor: pointer; }
.tb-compare__tabs button:last-child { border-right: 0; }
.tb-compare__tabs button.is-on { background: var(--tb-primary); color: #fff; }
.tb-compare__panel section { margin-top: 18px; }
.tb-compare__panel h3 { margin: 0 0 6px; padding: 6px 10px; background: var(--tb-bg-2); font-size: 14px; }
.tb-compare__panel dl { margin: 0; }
.tb-compare__panel dl div { display: flex; justify-content: space-between; gap: 12px; padding: 8px 10px; border-bottom: 1px solid var(--tb-line); font-size: 14px; }
.tb-compare__panel dd { margin: 0; text-align: right; }
</style>
