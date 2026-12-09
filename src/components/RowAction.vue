<template>
  <router-link v-if="to" :to="to" class="row-action" :class="toneClass" :title="label" :aria-label="label"><i :class="icon" aria-hidden="true" /></router-link>
  <button v-else type="button" class="row-action" :class="toneClass" :title="label" :aria-label="label" :disabled="disabled" v-bind="$attrs" @click.stop="$emit('click', $event)"><i :class="icon" aria-hidden="true" /></button>
</template>

<script>
// One action on a grid row, shown as an icon with the action name as tooltip and accessible name.
export default {
  name: 'RowAction',
  inheritAttrs: false,
  props: {
    icon: { type: String, required: true },
    label: { type: String, required: true },
    to: { type: [String, Object], default: null },
    tone: { type: String, default: '' },
    disabled: Boolean
  },
  computed: { toneClass() { return this.tone ? 'row-action--' + this.tone : '' } }
}
</script>

<style>
.row-actions { display: inline-flex; align-items: center; justify-content: center; gap: 3px; flex-wrap: nowrap; }
.row-action {
  display: inline-grid;
  place-items: center;
  width: 30px;
  height: 30px;
  padding: 0;
  color: var(--tb-link, #1B2E6E);
  background: transparent;
  border: 1px solid transparent;
  border-radius: 5px;
  font-size: 16px;
  line-height: 1;
  text-decoration: none;
  cursor: pointer;
  vertical-align: middle;
}
.row-action:hover:enabled, a.row-action:hover, .row-action:focus-visible { background: var(--tb-tint, #EEF1F8); border-color: var(--tb-focus, #8C9CD0); outline: none; }
.row-action:disabled { opacity: .42; cursor: default; }
.row-action--danger { color: #B42318; }
.row-action--current { color: #067647; }
</style>
