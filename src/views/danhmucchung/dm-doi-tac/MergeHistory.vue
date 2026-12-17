<template>
  <div class="merge-history">
    <p v-if="!rows.length && !loading" class="tb-help merge-empty">Chưa có lần ghép nào.</p>
    <article v-for="row in rows" :key="row.id" class="merge-entry" :data-merge="row.id">
      <header>
        <h2>Ghép vào {{ row.kept.id }}, {{ row.result.name }}</h2>
        <p class="merge-meta">{{ time(row.at) }}. {{ who(row.actor) }}</p>
      </header>
      <p>Đã ghép: <span v-for="(card, i) in row.merged" :key="card.id">{{ i ? '; ' : '' }}{{ card.id }}, {{ card.name }}</span></p>
      <ul v-if="choices(row).length" class="merge-choices">
        <li v-for="choice in choices(row)" :key="choice.field">
          {{ choice.label }}: giữ <b>{{ choice.kept || 'để trống' }}</b>, bỏ
          <span v-for="(d, i) in choice.dropped" :key="d.id">{{ i ? '; ' : '' }}{{ d.value }} (mã {{ d.id }})</span>
        </li>
      </ul>
      <p v-if="row.undone_at" class="merge-undone">Đã hoàn tác {{ time(row.undone_at) }}. {{ who(row.undone_by) }}. Lý do: {{ row.undo_reason }}</p>
      <template v-else-if="row.can_undo">
        <button v-if="open !== row.id" type="button" class="tb-secondary merge-undo" :disabled="busy" @click="start(row)">Hoàn tác</button>
        <form v-else class="merge-undo-form" @submit.prevent="undo(row)" @keydown.esc="cancel">
          <label>Lý do hoàn tác
            <textarea ref="reason" v-model="reason" rows="2" maxlength="500" :disabled="busy" />
          </label>
          <p class="tb-help">Phiếu đã ghi sổ sau khi ghép vẫn thuộc đối tác {{ row.kept.id }}.</p>
          <p v-if="problem" class="merge-problem" role="alert">{{ problem }}</p>
          <div class="merge-undo-actions">
            <button type="submit" class="tb-primary" :disabled="busy">{{ busy ? 'Đang hoàn tác' : 'Xác nhận hoàn tác' }}</button>
            <button type="button" class="tb-secondary merge-cancel" :disabled="busy" @click="cancel">Hủy</button>
          </div>
        </form>
      </template>
    </article>
  </div>
</template>

<script>
import { profile } from '@/utils/profile'
import { errorCode, errorText, unknownOutcome } from './partner'
import { choices, time, undoMerge } from './merge'

// Who merged which codes, when, what was kept and dropped, and the undo with its reason (SPEC C5, C6).
export default {
  name: 'MergeHistory',
  props: {
    rows: { type: Array, required: true },
    loading: { type: Boolean, default: false }
  },
  data() {
    return { open: '', reason: '', problem: '', busy: false }
  },
  methods: {
    choices,
    time,
    who(actor) {
      if (actor === 'migration') return 'Hệ thống tự ghép khi chuyển dữ liệu'
      if (profile.data && profile.data.uid === actor) return 'Bạn thực hiện'
      return 'Tài khoản ' + actor
    },
    start(row) {
      this.open = row.id
      this.reason = ''
      this.problem = ''
      this.$nextTick(() => {
        const field = [].concat(this.$refs.reason || [])[0]
        if (field) field.focus()
      })
    },
    cancel() {
      if (this.busy) return
      this.open = ''
    },
    async undo(row) {
      if (this.busy) return
      const reason = this.reason.trim()
      if (!reason) {
        this.problem = 'Ghi lý do hoàn tác.'
        return
      }
      this.busy = true
      this.problem = ''
      try {
        // Sending the same undo again returns the earlier result, so it is safe to repeat.
        await undoMerge(row.id, reason)
        this.open = ''
        this.$emit('undone', row)
      } catch (e) {
        const code = errorCode(e)
        if (unknownOutcome(e)) {
          this.problem = 'Chưa nhận được kết quả từ máy chủ. Bấm Xác nhận hoàn tác để gửi lại.'
        } else if (code === 'merge_not_latest') {
          this.problem = 'Đối tác này có lần ghép mới hơn. Hoàn tác lần đó trước.'
          this.$emit('stale')
        } else if (code === 'not_allowed') {
          this.problem = 'Chỉ quản trị đơn vị được hoàn tác.'
        } else {
          this.problem = errorText(e, 'Chưa hoàn tác được.')
          if (code === 'version_conflict' || code === 'not_found') this.$emit('stale')
        }
      } finally {
        this.busy = false
      }
    }
  }
}
</script>

<style scoped>
.merge-entry { padding: 16px 20px; border-top: 1px solid var(--tb-line); color: var(--tb-ink); overflow-wrap: anywhere; }
.merge-entry h2 { margin: 0; font-size: 16px; }
.merge-entry p { margin: 6px 0; }
.merge-meta { color: var(--tb-muted); font-size: 13.5px; }
.merge-choices { margin: 6px 0 10px; padding-left: 18px; }
.merge-empty { padding: 0 20px; }
.merge-undone { font-weight: 600; }
.merge-undo-form { display: grid; gap: 8px; max-width: 560px; }
.merge-undo-form label { display: grid; gap: 6px; }
.merge-undo-form textarea { border: 1px solid var(--tb-line); border-radius: var(--tb-radius); background: var(--tb-surface); color: var(--tb-ink); padding: 8px 10px; font: inherit; width: 100%; box-sizing: border-box; }
.merge-undo-form .tb-help { margin: 0; }
.merge-problem { color: var(--tb-debit); font-weight: 600; }
.merge-undo-actions { display: flex; flex-wrap: wrap; gap: 8px; }

@media (max-width: 560px) {
  .merge-entry { padding: 14px 12px; }
}
</style>
