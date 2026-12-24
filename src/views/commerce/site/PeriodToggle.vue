<template>
  <div class="tb-period">
    <div :id="labelId" class="tb-period__label">Chu kỳ thanh toán</div>
    <div role="radiogroup" :aria-labelledby="labelId" class="tb-period__group" @keydown="onKey">
      <button
        v-for="(option, index) in options"
        :key="option.months"
        ref="buttons"
        type="button"
        role="radio"
        class="tb-period__option"
        :class="{ 'is-on': option.months === value }"
        :aria-checked="String(option.months === value)"
        :tabindex="option.months === value ? 0 : -1"
        @click="pick(index)"
      >
        <span>{{ option.months }} tháng</span>
        <span class="tb-period__sub">{{ option.note }}</span>
      </button>
    </div>
  </div>
</template>

<script>
const OPTIONS = [{ months: 1, note: 'không giảm' }, { months: 6, note: 'giảm 5%' }, { months: 12, note: 'giảm 10%' }]
export default {
  name: 'PeriodToggle',
  props: { value: { type: Number, required: true }},
  data: () => ({ options: OPTIONS, labelId: 'tb-period-' + Math.random().toString(36).slice(2, 8) }),
  methods: {
    pick(index) { this.$emit('input', this.options[index].months) },
    onKey(event) {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
      if (!step) return
      event.preventDefault()
      const current = this.options.findIndex(option => option.months === this.value)
      const next = (current + step + this.options.length) % this.options.length
      this.pick(next)
      this.$nextTick(() => this.$refs.buttons[next].focus())
    }
  }
}
</script>

<style scoped>
.tb-period__label { font-size: 14px; font-weight: 700; margin-bottom: 8px; }
.tb-period__group { display: inline-flex; border: 2px solid var(--tb-primary); border-radius: var(--tb-radius); overflow: hidden; background: var(--tb-surface); }
.tb-period__option { display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 54px; min-width: 112px; padding: 6px 16px; border: 0; border-right: 1px solid var(--tb-line); background: var(--tb-surface); color: var(--tb-ink); font: inherit; font-weight: 700; line-height: 1.3; cursor: pointer; }
.tb-period__option:last-child { border-right: 0; }
.tb-period__option.is-on { background: var(--tb-primary); color: #fff; }
.tb-period__sub { font-size: 12.5px; font-weight: 500; color: var(--tb-ink-2); }
.tb-period__option.is-on .tb-period__sub { color: var(--tb-ink-on-dark); }
@media (max-width: 420px) { .tb-period__option { min-width: 0; flex: 1; padding: 6px 10px; } .tb-period__group { display: flex; } }
</style>
