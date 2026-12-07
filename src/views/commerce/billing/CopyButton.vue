<template>
  <button type="button" class="tb-copy" :aria-label="'Sao chép ' + label" @click="copy">
    {{ done ? 'Đã sao chép' : 'Sao chép' }}
  </button>
</template>

<script>
// G05: copy one payment field (account number, amount, transfer code) to the clipboard.
export default {
  name: 'CopyButton',
  props: {
    value: { type: [String, Number], required: true },
    label: { type: String, required: true }
  },
  data: () => ({ done: false, timer: null }),
  beforeDestroy() { clearTimeout(this.timer) },
  methods: {
    async copy() {
      const text = String(this.value)
      try {
        await navigator.clipboard.writeText(text)
      } catch {
        // Older browsers or non-secure origins: fall back to a hidden textarea.
        const area = document.createElement('textarea')
        area.value = text
        area.setAttribute('readonly', '')
        area.style.position = 'fixed'
        area.style.opacity = '0'
        document.body.appendChild(area)
        area.select()
        document.execCommand('copy')
        document.body.removeChild(area)
      }
      this.done = true
      clearTimeout(this.timer)
      this.timer = setTimeout(() => { this.done = false }, 2000)
    }
  }
}
</script>

<style scoped>
.tb-copy { margin-left: 8px; padding: 2px 10px; min-height: 32px; font-size: 13px; background: #fff; color: #1B2E6E; border: 1px solid #A9B1C2; border-radius: 4px; cursor: pointer; }
.tb-copy:hover { border-color: #1B2E6E; }
@media (max-width: 640px) { .tb-copy { min-height: 44px; min-width: 88px; } }
</style>
