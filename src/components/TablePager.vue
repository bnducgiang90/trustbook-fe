<template>
  <nav class="tb-pager" aria-label="Phân trang">
    <span aria-live="polite">{{ total }} kết quả</span>
    <el-pagination
      v-if="total > pageSize"
      :current-page="page"
      :page-size="pageSize"
      :total="total"
      :pager-count="5"
      :layout="total > pageSize * 5 ? 'prev, pager, next, jumper' : 'prev, pager, next'"
      @current-change="$emit('change', $event)"
    />
  </nav>
</template>

<script>
export default {
  name: 'TablePager',
  props: {
    page: { type: Number, required: true },
    pageSize: { type: Number, required: true },
    total: { type: Number, required: true }
  }
}
</script>

<style scoped>
.tb-pager { color: var(--tb-muted); font-size: 14px; min-width: 0; }
.el-pagination { max-width: 100%; display: flex; flex-wrap: wrap; align-items: center; row-gap: 6px; }
</style>
