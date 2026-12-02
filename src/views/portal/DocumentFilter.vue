<template>
  <el-select
    id="entry-document" :value="value" aria-label="Chứng từ" filterable remote
    placeholder="Tất cả chứng từ" :remote-method="lookup" :loading="loading"
    :no-data-text="failed ? 'Chưa tải được chứng từ' : 'Không tìm thấy chứng từ'"
    @visible-change="visible => visible && lookup('')" @change="$emit('change', $event)"
  >
    <el-option v-if="value && !options.some(row => row.document_id === value)" :key="'selected:' + selectedLabel"
      :value="value" :label="selectedLabel" />
    <el-option v-for="row in options" :key="row.document_id" :value="row.document_id" :label="label(row)" />
  </el-select>
</template>
<script>
import request from '@/utils/request'

export default {
  props: { value: String, from: String, to: String },
  data() {
    return { options: [], selectedLabel: '', loading: false, failed: false, sequence: 0 }
  },
  watch: {
    value: { immediate: true, async handler(ref) {
      this.selectedLabel = 'Chứng từ đang chọn'
      if (!ref) return
      const cached = this.options.find(row => row.document_id === ref)
      if (cached) { this.selectedLabel = this.label(cached); return }
      try {
        const data = await request.get('/portal/documents', { params: { ref, size: 1 }, localErrors: true })
        if (ref === this.value && data.rows.length) this.selectedLabel = this.label(data.rows[0])
      } catch { /* Keep the current filter removable when its label is unavailable. */ }
    } }
  },
  methods: {
    label(row) {
      return [row.code, row.book_number && 'STT ' + row.book_number, row.date, row.description].filter(Boolean).join(' · ') || 'Chứng từ'
    },
    async lookup(search) {
      const sequence = ++this.sequence
      this.loading = true
      this.failed = false
      try {
        const params = { search, from: this.from, to: this.to, size: 25 }
        const data = await request.get('/portal/documents', { params, localErrors: true })
        if (sequence === this.sequence) this.options = data.rows
      } catch {
        if (sequence === this.sequence) { this.options = []; this.failed = true }
      } finally {
        if (sequence === this.sequence) this.loading = false
      }
    }
  }
}
</script>
