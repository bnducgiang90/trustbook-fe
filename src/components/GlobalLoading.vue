<template>
  <div class="global-loading" :class="{ 'global-loading--on': state.visible }" data-testid="global-loading">
    <div v-if="state.visible" class="global-loading__bar" aria-hidden="true"><span /></div>
    <p class="global-loading__note" role="status" aria-live="polite">
      <template v-if="state.visible"><i class="el-icon-loading" aria-hidden="true" />{{ state.writing ? 'Đang xử lý' : 'Đang tải dữ liệu' }}</template>
    </p>
  </div>
</template>

<script>
import { loading } from '@/utils/loading'

// Shown while the API is answering a request the person waits for (src/utils/loading.js).
export default {
  name: 'GlobalLoading',
  data() { return { state: loading } }
}
</script>

<style scoped>
.global-loading__bar { position: fixed; top: 0; left: 0; right: 0; height: 3px; overflow: hidden; z-index: 10000; background: #D5DAE5; }
.global-loading__bar span { position: absolute; top: 0; bottom: 0; width: 30%; background: #1B2E6E; animation: global-loading-slide 1.1s linear infinite; }
.global-loading__note { position: fixed; bottom: 16px; left: 50%; transform: translateX(-50%); z-index: 10000; margin: 0; font-size: 13px; color: #1B2E6E; }
.global-loading--on .global-loading__note { padding: 6px 14px; background: #fff; border: 1px solid #D5DAE5; }
.global-loading__note i { margin-right: 6px; }
@keyframes global-loading-slide { from { left: -30%; } to { left: 100%; } }
@media (prefers-reduced-motion: reduce) {
  .global-loading__bar span { animation: none; left: 0; width: 100%; }
}
</style>
