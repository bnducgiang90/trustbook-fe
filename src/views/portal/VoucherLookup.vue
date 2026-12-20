<template>
  <el-dialog
    :visible="true"
    :title="'Tra cứu ' + label"
    width="min(640px, 94vw)"
    append-to-body
    :close-on-press-escape="true"
    @close="$emit('cancel')"
    @opened="focusSearch"
  >
    <div @keydown="key">
      <label
        class="lookup-label"
      >Tìm theo mã hoặc tên<input
        ref="search"
        v-model="term"
        type="search"
        autocomplete="off"
      ></label>
      <p v-if="filterNote">{{ filterNote }}</p>
      <div class="lookup-toolbar">
        <button v-if="canShowAll" type="button" @click="$emit('show-all')">{{ showAllLabel }}</button>
        <button v-if="canQuickCreate" type="button" data-testid="lookup-quick-create" @click="$emit('quick-create', term)">+ {{ quickCreateLabel }}</button>
      </div>
      <p aria-live="polite">{{ busy ? 'Đang tải danh mục…' : error || results.length + ' kết quả' }}</p>
      <button v-if="error" type="button" @click="$emit('retry')">Thử lại</button>
      <div class="lookup-results" role="listbox" :aria-label="label">
        <button
          v-for="(item, i) in visible"
          :key="offset + i"
          type="button"
          role="option"
          tabindex="-1"
          :aria-selected="index === offset + i"
          @click="$emit('choose', item)"
        >
          <b>{{ item.code }}</b><span>{{ item.name }}</span><small>{{ item.hint }}</small>
        </button>
      </div>
      <nav v-if="results.length > 40" class="lookup-pager" aria-label="Trang kết quả tra cứu">
        <button type="button" class="lookup-page" :disabled="!offset" @click="move(-40)">
          <i class="el-icon-arrow-left" aria-hidden="true" />Trang trước
        </button>
        <span class="lookup-range">{{ offset + 1 }} đến {{ Math.min(offset + 40, results.length) }} trong {{ results.length }}, trang {{ page }} trên {{ pages }}</span>
        <button type="button" class="lookup-page" :disabled="offset + 40 >= results.length" @click="move(40)">
          Trang sau<i class="el-icon-arrow-right" aria-hidden="true" />
        </button>
      </nav>
      <p class="lookup-keys">Mũi tên lên, xuống để chọn, Enter để lấy, Esc để đóng.</p>
    </div>
  </el-dialog>
</template>
<script>
import { fold } from './voucher-fields'
export default {
  props: { label: { type: String, required: true }, items: { type: Array, required: true }, busy: Boolean, error: { type: String, default: '' },
    initialTerm: { type: String, default: '' }, filterNote: { type: String, default: '' }, canShowAll: Boolean,
    showAllLabel: { type: String, default: 'Xem tất cả vật tư trong đơn vị' },
    canQuickCreate: Boolean,
    quickCreateLabel: { type: String, default: 'Thêm nhanh vật tư' }},
  data() { return { term: this.initialTerm, index: 0 } },
  computed: {
    results() {
      const text = fold(this.term)
      if (!text) return this.items
      const exact = []
      const partial = []
      for (const item of this.items) {
        if (item.matchCode === text) exact.push(item)
        else if (item.match.includes(text)) partial.push(item)
      }
      return exact.concat(partial)
    },
    offset() {
      return Math.floor(this.index / 40) * 40
    },
    page() {
      return this.offset / 40 + 1
    },
    pages() {
      return Math.max(1, Math.ceil(this.results.length / 40))
    },
    visible() {
      return this.results.slice(this.offset, this.offset + 40)
    }
  },
  watch: {
    items() { this.index = 0 },
    term() {
      this.index = 0
    }
  },
  mounted() {
    this.$nextTick(this.focusSearch)
  },
  methods: {
    focusSearch() {
      if (this.$refs.search) this.$refs.search.focus()
    },
    move(by) {
      // Page buttons jump to the first item of the other page; arrow keys move one item.
      const target = Math.abs(by) === 40 ? Math.floor(this.index / 40) * 40 + by : this.index + by
      this.index = Math.max(0, Math.min(this.results.length - 1, target))
      this.$nextTick(() => {
        const option = this.$el.querySelector('[aria-selected=true]')
        if (option) option.scrollIntoView({ block: 'nearest' })
      })
    },
    key(e) {
      if (e.isComposing || e.keyCode === 229) return
      if (e.key === 'Escape') {
        e.preventDefault()
        this.$emit('cancel')
      }
      if (e.target !== this.$refs.search) return
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        this.move(e.key === 'ArrowDown' ? 1 : -1)
      }
      if (e.key === 'Enter' && this.results[this.index]) {
        e.preventDefault()
        this.$emit('choose', this.results[this.index])
      }
    }
  }
}
</script>
<style scoped>
.lookup-label,
.lookup-label input {
  display: block;
  width: 100%;
}
.lookup-label input {
  margin-top: 6px;
  padding: 8px;
}
.lookup-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 6px;
}
.lookup-results {
  max-height: 42vh;
  overflow: auto;
}
.lookup-results button {
  display: flex;
  gap: 12px;
  align-items: center;
  background: transparent;
  color: inherit;
  border: 0;
  border-bottom: 1px solid var(--tb-line);
  width: 100%;
  text-align: left;
  padding: 9px;
  cursor: pointer;
}
.lookup-results [aria-selected='true'] {
  outline: 2px solid var(--tb-focus);
  outline-offset: -2px;
  background: var(--tb-head);
  color: var(--tb-ink);
}
.lookup-results b {
  min-width: 5em;
}
.lookup-pager {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--tb-line);
}
.lookup-page {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 36px;
  padding: 6px 14px;
  border: 1px solid var(--tb-line);
  border-radius: var(--tb-radius);
  background: var(--tb-surface);
  color: var(--tb-link);
  font: inherit;
  font-weight: 600;
  font-size: 14px;
  cursor: pointer;
}
.lookup-page:hover:not(:disabled) { border-color: var(--tb-link); background: var(--tb-tint); }
.lookup-page:disabled { color: var(--tb-muted); opacity: .55; cursor: default; }
.lookup-range { font-size: 13px; color: var(--tb-muted); text-align: center; font-variant-numeric: tabular-nums; }
.lookup-keys { margin: 8px 0 0; font-size: 12.5px; color: var(--tb-muted); }
</style>
