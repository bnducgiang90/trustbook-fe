<template>
  <span class="tb-seal" :class="{ 'tb-seal--dark': dark }">
    <span class="tb-seal__text">{{ text }}</span>
    <span v-if="date || code" class="tb-seal__meta">{{ [date, code].filter(Boolean).join('  ') }}</span>
  </span>
</template>

<script>
// Dấu đã ghi sổ: only for a state that really happened (posted, paid). At most one per screen.
export default {
  name: 'SealStamp',
  props: {
    text: { type: String, default: 'ĐÃ GHI SỔ' },
    date: { type: String, default: '' },
    code: { type: String, default: '' },
    dark: { type: Boolean, default: false }
  }
}
</script>

<style scoped>
.tb-seal { display: inline-flex; flex-direction: column; align-items: center; transform: rotate(-4deg); border: 2.5px solid #C9461C; border-radius: 4px; padding: 2px 10px; color: #C9461C; line-height: 1.3; }
.tb-seal--dark { border-color: #EF5A24; color: #EF5A24; }
.tb-seal__text { font-weight: 800; font-size: 13px; letter-spacing: 0.08em; }
.tb-seal__meta { font-family: var(--tb-mono, monospace); font-size: 11.5px; border-top: 1px solid currentColor; margin-top: 2px; padding-top: 1px; white-space: pre; }
</style>
