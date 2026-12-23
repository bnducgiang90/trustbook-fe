<template>
  <ol class="svc-time" aria-label="Tiến trình đơn hàng">
    <li v-for="(s, i) in steps" :key="s.key" :class="{ 'is-done': s.at || s.skipped || s.done, 'is-now': i === current }" :aria-current="i === current ? 'step' : null">
      <span class="svc-time__label">{{ s.label }}</span>
      <span v-if="s.at && !s.skipped" class="svc-time__at">{{ time(s.at) }}</span>
      <span v-else-if="s.skipped" class="svc-time__at">Không cần</span>
    </li>
  </ol>
</template>

<script>
import { milestones, time } from './format'

// R7.5: five milestones in words and lines only, no coloured chips.
export default {
  name: 'OrderTimeline',
  props: { order: { type: Object, required: true }, claims: { type: Array, default: () => [] }},
  computed: {
    steps() { return milestones(this.order, this.claims) },
    current() {
      const i = this.steps.findIndex(s => !s.at && !s.skipped && !s.done)
      return i < 0 ? -1 : i
    }
  },
  methods: { time }
}
</script>

<style scoped>
.svc-time { display: grid; grid-template-columns: repeat(5, 1fr); margin: 18px 0 6px; padding: 0; list-style: none; border-top: 1px solid var(--tb-line); }
.svc-time li { display: grid; gap: 2px; align-content: start; padding: 10px 10px 0 0; border-top: 3px solid transparent; margin-top: -2px; color: var(--tb-muted); }
.svc-time li.is-done { border-top-color: var(--tb-brand); color: var(--tb-ink); }
.svc-time li.is-now { color: var(--tb-ink); }
.svc-time li.is-now .svc-time__label { font-weight: 800; }
.svc-time__label { font-weight: 600; font-size: 14px; }
.svc-time__at { font-size: 12.5px; }
@media (max-width: 640px) {
  .svc-time { grid-template-columns: 1fr; border-top: 0; }
  .svc-time li { grid-template-columns: 1fr auto; padding: 8px 0 8px 10px; border-top: 0; border-left: 3px solid var(--tb-line); margin: 0; }
  .svc-time li.is-done { border-left-color: var(--tb-brand); }
}
</style>
