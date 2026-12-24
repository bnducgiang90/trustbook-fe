<template>
  <ol class="tb-flow">
    <li v-for="(step, index) in steps" :key="step.t" class="tb-flow__item">
      <div class="tb-flow__card">
        <span class="tb-flow__no">Bước {{ index + 1 }}</span>
        <strong>{{ step.t }}</strong>
        <span class="tb-flow__desc">{{ step.d }}</span>
      </div>
      <plan-icon v-if="index < steps.length - 1" name="arrow" :size="18" class="tb-flow__arrow" />
    </li>
  </ol>
</template>

<script>
import PlanIcon from './PlanIcon'
import { workflow } from './content'
export default {
  name: 'WorkflowStrip',
  components: { PlanIcon },
  props: { steps: { type: Array, default: () => workflow }}
}
</script>

<style scoped>
.tb-flow { display: flex; flex-wrap: wrap; gap: 10px; margin: 0; padding: 0; list-style: none; }
.tb-flow__item { flex: 1 1 170px; display: flex; align-items: center; gap: 10px; }
.tb-flow__card { flex: 1; height: 100%; display: flex; flex-direction: column; gap: 4px; padding: 16px; background: var(--tb-surface); border: 1px solid var(--tb-line); border-top: 4px solid var(--tb-primary); border-radius: var(--tb-radius); }
.tb-flow__no { font-size: 13px; font-weight: 700; color: var(--tb-seal-text); }
.tb-flow__card strong { font-size: 17px; }
.tb-flow__desc { font-size: 14px; color: var(--tb-ink-2); }
.tb-flow__arrow { flex: none; color: var(--tb-ink-2); }
@media (max-width: 767px) { .tb-flow { flex-direction: column; } .tb-flow__arrow { transform: rotate(90deg); } .tb-flow__item { flex-direction: column; align-items: stretch; } .tb-flow__arrow { align-self: center; } }
</style>
