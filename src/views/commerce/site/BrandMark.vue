<template>
  <span class="tb-brand" :class="{ 'tb-brand--reverse': reverse }">
    <svg
      :width="size"
      :height="size"
      viewBox="0 0 40 40"
      :role="wordmark ? null : 'img'"
      :aria-label="wordmark ? null : 'TrustBook Cloud'"
      :aria-hidden="wordmark ? 'true' : null"
      focusable="false"
    >
      <path d="M3 0H30L40 10V37a3 3 0 0 1-3 3H3a3 3 0 0 1-3-3V3a3 3 0 0 1 3-3z" :fill="colors.page" />
      <template v-if="compact">
        <path d="M9 14h14M9 19.5h20M9 25h10" :stroke="colors.lines" stroke-width="3.2" />
        <path d="M9 31h22" :stroke="colors.rule" stroke-width="3.2" />
      </template>
      <template v-else>
        <path d="M30 0V7a3 3 0 0 0 3 3h7z" :fill="colors.fold" />
        <path d="M9 14h14M9 19.5h20M9 25h10" :stroke="colors.lines" stroke-width="2.6" />
        <path d="M9 30.5h22M9 34h22" :stroke="colors.rule" stroke-width="1.8" />
      </template>
    </svg>
    <span v-if="wordmark" class="tb-brand__word" :style="{ fontSize: wordSize + 'px' }">TrustBook <span class="tb-brand__cloud">Cloud</span></span>
  </span>
</template>

<script>
// Logo "Trang sổ chốt": folded ledger page, three entry lines, double closing rule.
// Below 20px the fold is dropped and the double rule merges into one line (brand guide, section 5).
const INK = '#1B2E6E'
const SEAL = '#EF5A24'
export default {
  name: 'BrandMark',
  props: {
    size: { type: Number, default: 30 },
    reverse: { type: Boolean, default: false },
    wordmark: { type: Boolean, default: false }
  },
  computed: {
    compact() { return this.size < 20 },
    wordSize() { return Math.round(this.size * 0.63) },
    colors() {
      return this.reverse
        ? { page: '#FFFFFF', fold: SEAL, lines: INK, rule: SEAL }
        : { page: INK, fold: SEAL, lines: '#FFFFFF', rule: this.compact ? '#FFFFFF' : SEAL }
    }
  }
}
</script>

<style scoped>
.tb-brand { display: inline-flex; align-items: center; gap: 10px; color: #1B2E6E; }
.tb-dark .tb-site .tb-brand:not(.tb-brand--reverse) { color: var(--tb-link); }
.tb-brand--reverse { color: #FFFFFF; }
.tb-brand svg { flex: none; display: block; }
.tb-brand__word { font-weight: 700; letter-spacing: -0.02em; line-height: 1; white-space: nowrap; }
.tb-brand__cloud { font-weight: 500; }
</style>
