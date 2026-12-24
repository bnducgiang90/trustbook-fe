<template>
  <main class="tb-page catalog-page">
    <header class="tb-heading">
      <div class="catalog-page__title">
        <router-link v-if="back" class="tb-link catalog-page__back" :to="back">{{ backLabel }}</router-link>
        <h1>{{ title }}</h1>
        <p><strong v-if="mst" class="tb-mst">MST {{ mst }}</strong><span v-if="subtitle" class="catalog-page__sub">{{ subtitle }}</span></p>
      </div>
      <div class="tb-actions">
        <slot name="actions" />
        <catalog-transfer v-if="transfer" :catalog="transfer" :copy-group="copyGroup" @done="$emit('imported')" />
        <button v-if="addLabel" type="button" class="tb-primary catalog-page__add" @click="$emit('add')">
          <i class="el-icon-plus" aria-hidden="true" />{{ addLabel }}
        </button>
      </div>
    </header>
    <section class="tb-panel">
      <form v-if="searchable" class="tb-filters catalog-page__filters" role="search" @submit.prevent="$emit('search')">
        <label class="tb-keyword-filter">Tìm kiếm
          <input :value="query" type="search" maxlength="250" :placeholder="placeholder" @input="$emit('update:query', $event.target.value)">
        </label>
        <button type="submit" class="tb-primary catalog-page__search"><i class="el-icon-search" aria-hidden="true" /> Tìm kiếm</button>
        <button v-if="query" type="button" class="tb-secondary" @click="clear">Xóa tìm kiếm</button>
        <span v-if="total !== null" class="catalog-page__count" role="status">{{ total }} kết quả</span>
      </form>
      <slot />
    </section>
    <slot name="after" />
  </main>
</template>

<script>
import { selectedUnit } from '@/utils/work-unit'
import CatalogTransfer from '@/components/CatalogTransfer'

// Shared frame of the catalog management screens (customers, suppliers, assets, prepaid costs, items,
// warehouses): page title with the unit MST, a way back to the read-only list, the add button and search.
export default {
  name: 'CatalogPage',
  components: { CatalogTransfer },
  props: {
    // Spec P6: catalogs with Excel import, export and copy from another unit.
    transfer: { type: String, default: '' },
    copyGroup: { type: String, default: '' },
    title: { type: String, required: true },
    subtitle: { type: String, default: '' },
    back: { type: String, default: '' },
    backLabel: { type: String, default: 'Danh mục' },
    addLabel: { type: String, default: '' },
    query: { type: String, default: '' },
    placeholder: { type: String, default: 'Nhập mã hoặc tên' },
    total: { type: Number, default: null },
    searchable: { type: Boolean, default: true }
  },
  computed: { mst() { return selectedUnit() } },
  methods: {
    clear() {
      this.$emit('update:query', '')
      this.$nextTick(() => this.$emit('search'))
    }
  }
}
</script>

<style scoped>
.catalog-page__title { display: grid; gap: 6px; }
.catalog-page__back { justify-self: start; font-size: 14px; }
.catalog-page__title p { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin: 0; }
.catalog-page__sub { color: var(--tb-muted); }
.catalog-page__add, .catalog-page__search { gap: 6px; }
.catalog-page__filters .tb-keyword-filter { flex: 1 1 360px; }
.catalog-page__filters .tb-keyword-filter input { width: 100%; }
.catalog-page__count { margin-left: auto; align-self: center; color: var(--tb-muted); font-size: 14px; font-variant-numeric: tabular-nums; }
.catalog-page ::v-deep .el-table { border-top: 1px solid var(--tb-line); }
.catalog-page ::v-deep .catalog-state { font-weight: 600; color: #13643A; }
.catalog-page ::v-deep .catalog-state--off { color: #B42318; font-weight: 600; }
</style>
