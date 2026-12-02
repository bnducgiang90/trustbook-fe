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
      <label class="lookup-label"
        >Tìm theo mã hoặc tên<input ref="search" v-model="term" type="search" autocomplete="off"
      /></label>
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
          <b>{{ item.code }}</b
          ><span>{{ item.name }}</span
          ><small>{{ item.hint }}</small>
        </button>
      </div>
      <button v-if="offset" type="button" @click="move(-40)">Trang trước</button>
      <button v-if="offset + 40 < results.length" type="button" @click="move(40)">Trang sau</button>
    </div>
  </el-dialog>
</template>
<script>
import { fold } from './voucher-fields'
export default {
  props: { label: String, items: Array, busy: Boolean, error: String },
  data: () => ({ term: '', index: 0 }),
  computed: {
    results() {
      const text = fold(this.term)
      if (!text) return this.items
      const exact = [],
        partial = []
      for (const item of this.items) {
        if (item.matchCode === text) exact.push(item)
        else if (item.match.includes(text)) partial.push(item)
      }
      return exact.concat(partial)
    },
    offset() {
      return Math.floor(this.index / 40) * 40
    },
    visible() {
      return this.results.slice(this.offset, this.offset + 40)
    }
  },
  mounted() {
    this.$nextTick(this.focusSearch)
  },
  watch: {
    term() {
      this.index = 0
    }
  },
  methods: {
    focusSearch() {
      if (this.$refs.search) this.$refs.search.focus()
    },
    move(by) {
      this.index = Math.max(0, Math.min(this.results.length - 1, this.index + by))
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
</style>
