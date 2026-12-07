<template>
  <span class="tb-countdown" :class="{ 'is-late': left <= 0, 'is-soon': left > 0 && left < 3600000 }" role="timer" aria-live="off">
    {{ text }}
  </span>
</template>

<script>
// G05: time left before a pending order expires (24 hours by default on the server).
import { remaining } from './rules'
export default {
  name: 'PayCountdown',
  props: { expires: { type: String, required: true }},
  data: () => ({ now: Date.now(), timer: null }),
  computed: {
    left() { return Date.parse(this.expires) - this.now },
    text() { return remaining(this.left) }
  },
  mounted() { this.timer = setInterval(() => { this.now = Date.now() }, 30000) },
  beforeDestroy() { clearInterval(this.timer) }
}
</script>

<style scoped>
.tb-countdown { font-weight: 600; color: #1B2E6E; }
.tb-countdown.is-soon { color: #9A3412; }
.tb-countdown.is-late { color: #3D4659; }
</style>
