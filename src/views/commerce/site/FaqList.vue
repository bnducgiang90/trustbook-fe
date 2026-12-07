<template>
  <div class="tb-faq">
    <details v-for="item in items" :key="item.q">
      <summary>{{ item.q }}<plan-icon name="chevron" class="tb-faq__chev" /></summary>
      <p>{{ item.a }}</p>
    </details>
  </div>
</template>

<script>
import PlanIcon from './PlanIcon'
export default {
  name: 'FaqList',
  components: { PlanIcon },
  props: { items: { type: Array, required: true }}
}
</script>

<style scoped>
details { border-bottom: 1px solid var(--tb-line); }
summary { display: flex; justify-content: space-between; align-items: center; gap: 16px; padding: 18px 0; list-style: none; font-size: 17px; font-weight: 700; cursor: pointer; }
summary::-webkit-details-marker { display: none; }
.tb-faq__chev { flex: none; transition: transform 0.15s; }
details[open] .tb-faq__chev { transform: rotate(180deg); }
details p { margin: 0 0 18px; color: var(--tb-ink-2); }
</style>
