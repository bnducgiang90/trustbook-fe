<template>
  <span class="tb-avatar" :style="{ width: size + 'px', height: size + 'px', fontSize: Math.round(size * 0.4) + 'px' }" aria-hidden="true">
    <img v-if="url" :src="url" alt="">
    <span v-else>{{ letters }}</span>
  </span>
</template>
<script>
import { initials } from '@/utils/profile'
// Spec P8: a round picture, or the initials of the name on ink blue when there is none.
export default {
  name: 'UserAvatar',
  props: { url: { type: String, default: '' }, name: { type: String, default: '' }, size: { type: Number, default: 28 }},
  computed: { letters() { return initials(this.name) } }
}
</script>
<style scoped>
.tb-avatar { display: inline-flex; align-items: center; justify-content: center; flex: none; overflow: hidden; border-radius: 50%; background: #1B2E6E; color: #fff; font-weight: 700; line-height: 1; }
.tb-avatar img { width: 100%; height: 100%; object-fit: cover; display: block; }
</style>
