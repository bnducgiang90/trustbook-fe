<template>
  <div class="catalog-row-actions" role="group" aria-label="Thao tác trên dòng">
    <button v-if="details" type="button" title="Chi tiết" aria-label="Chi tiết" @click.stop="$emit('detail')"><i class="el-icon-view" aria-hidden="true" /></button>
    <button type="button" title="Sửa" aria-label="Sửa" :disabled="locked" @click.stop="$emit('edit')"><i class="el-icon-edit" aria-hidden="true" /></button>
    <button type="button" :title="statusLabel" :aria-label="statusLabel" :disabled="locked" @click.stop="$emit('change-status')">
      <i :class="removable ? 'el-icon-delete' : active ? 'el-icon-remove-outline' : 'el-icon-circle-check'" aria-hidden="true" />
    </button>
  </div>
</template>

<script>
export default {
  name: 'CatalogRowActions',
  props: {
    details: { type: Boolean, default: true },
    active: Boolean,
    removable: Boolean,
    locked: Boolean
  },
  computed: {
    statusLabel() {
      return this.removable ? 'Xóa' : this.active ? 'Ngừng sử dụng' : 'Kích hoạt'
    }
  }
}
</script>

<style scoped>
.catalog-row-actions { display: flex; justify-content: center; gap: 3px; }
button {
  display: inline-grid;
  place-items: center;
  width: 30px;
  height: 30px;
  padding: 0;
  color: var(--tb-link);
  background: transparent;
  border: 1px solid transparent;
  border-radius: 5px;
  font-size: 16px;
  cursor: pointer;
}
button:hover:enabled, button:focus-visible { background: var(--tb-tint); border-color: var(--tb-focus); }
button:disabled { opacity: .42; cursor: default; }
</style>
