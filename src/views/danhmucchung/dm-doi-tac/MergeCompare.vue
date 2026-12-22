<template>
  <section class="merge-compare" aria-label="So sánh trước khi ghép" @keydown.esc="$emit('close')">
    <header class="merge-head">
      <h2 ref="title" tabindex="-1">So sánh trước khi ghép</h2>
      <button type="button" class="tb-secondary merge-close" :disabled="busy" @click="$emit('close')">Đóng</button>
    </header>

    <div v-if="problem" class="tb-notice merge-problem" role="alert">
      <p>{{ problem.message }}</p>
      <button v-if="problem.retry" type="button" class="tb-secondary merge-retry" @click="load">Tải lại bảng so sánh</button>
      <button v-if="problem.leave" type="button" class="tb-secondary merge-leave" @click="$emit('stale')">Về danh sách</button>
    </div>

    <p v-if="loading && !preview" role="status" class="tb-help">Đang tải bảng so sánh</p>
    <!-- The table stays while it is read again, so the key that changed the kept side keeps its focus. -->
    <template v-if="preview">
      <p class="tb-help">Chọn đối tác giữ lại. Dư đầu được cộng gộp, TK 131 và TK 331 vẫn tách riêng. Sổ đã ghi không bị sửa.</p>
      <p v-if="loading" role="status" class="tb-help merge-refresh">Đang cập nhật bảng so sánh</p>
      <div class="merge-scroll" tabindex="0" role="region" aria-label="Bảng so sánh, cuộn ngang để xem hết">
        <table class="tb-grid merge-table">
          <thead>
            <tr>
              <th scope="col">Thông tin</th>
              <th v-for="p in preview.partners" :key="p.id" scope="col" :data-partner="p.id">
                <span class="merge-code">{{ p.id }}</span>
                <label class="merge-keep">
                  <input type="radio" name="merge-keep" :value="p.id" :checked="keep === p.id" :disabled="locked" @change="setKeep(p.id)">
                  Giữ lại
                </label>
              </th>
              <th scope="col" class="merge-after">Sau khi ghép</th>
            </tr>
          </thead>
          <tbody>
            <tr data-row="active">
              <th scope="row">Trạng thái</th>
              <td v-for="p in preview.partners" :key="p.id" :class="{ 'merge-off': !p.active }">{{ statusText(p.active) }}</td>
              <td class="merge-after" :class="{ 'merge-off': !preview.after.active }">{{ statusText(preview.after.active) }}</td>
            </tr>
            <tr data-row="roles">
              <th scope="row">Vai trò</th>
              <td v-for="p in preview.partners" :key="p.id">{{ roleText(p.is_customer, p.is_supplier) }}</td>
              <td class="merge-after">{{ roleText(preview.after.is_customer, preview.after.is_supplier) }}</td>
            </tr>
            <tr v-for="[field, label] in fields" :key="field" :data-row="field" :class="{ 'merge-differs': options[field] }">
              <th scope="row">{{ label }}<small v-if="options[field]">Khác nhau, chọn một</small></th>
              <td v-for="p in preview.partners" :key="p.id">{{ p[field] }}</td>
              <td class="merge-after">
                <fieldset v-if="options[field]" class="merge-choice">
                  <legend class="merge-sr">{{ label }} sau khi ghép</legend>
                  <label v-for="option in options[field]" :key="option.value">
                    <input type="radio" :name="'merge-' + field" :value="option.value" :checked="chosen[field] === option.value" :disabled="locked" @change="$set(chosen, field, option.value)">
                    <span>{{ option.value }}</span>
                  </label>
                </fieldset>
                <template v-else>{{ preview.after[field] }}</template>
              </td>
            </tr>
            <tr v-for="[key, label] in openings" :key="key" :data-row="key">
              <th scope="row">{{ label }}</th>
              <td v-for="p in preview.partners" :key="p.id" class="numeric">{{ amount(p[key]) }}</td>
              <td class="merge-after numeric">{{ amount(preview.after[key]) }}</td>
            </tr>
            <template v-for="account in accounts">
              <tr v-for="[key, label] in turnoverRows" :key="account + key" :data-row="account + '-' + key">
                <th scope="row">TK {{ account }}, {{ label }}</th>
                <td v-for="p in preview.partners" :key="p.id" class="numeric">{{ turnover(p, account, key) }}</td>
                <td class="merge-after numeric">{{ turnover(preview.after, account, key) }}</td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>

      <p v-if="!preview.after.active" class="tb-notice merge-warn" role="status">Đối tác giữ lại đang ngừng dùng. Sau khi ghép vẫn ngừng dùng.</p>

      <p v-if="!mayMerge" class="tb-help merge-readonly">Chỉ quản trị đơn vị được ghép đối tác. Bạn vẫn xem và so sánh được.</p>
      <div v-else-if="pending && !busy" class="merge-actions">
        <button type="button" class="tb-primary merge-resend" @click="send">Gửi lại</button>
        <button type="button" class="tb-secondary merge-discard" @click="discard">Bỏ, xem lại từ đầu</button>
      </div>
      <div v-else class="merge-actions">
        <button type="button" class="tb-primary merge-submit" :disabled="busy || loading" @click="submit">{{ busy ? 'Đang ghép' : 'Ghép vào ' + keep }}</button>
        <span class="tb-help">Mã còn lại sẽ trỏ về {{ keep }}.</span>
      </div>
    </template>
  </section>
</template>

<script>
import { errorCode, errorText, roleText, unknownOutcome } from './partner'
import { ACCOUNTS, FIELDS, OPENINGS, amount, blank, previewMerge, sendMerge, statusText } from './merge'

// Comparison of 2 to 10 partners and the merge itself (SPEC C3, C4, C6). Nothing is merged without it.
export default {
  name: 'MergeCompare',
  props: {
    // Cards of the partners picked: {id, name, active}.
    partners: { type: Array, required: true }
  },
  data() {
    const first = this.partners.find(p => p.active !== false) || this.partners[0]
    return {
      fields: FIELDS,
      openings: OPENINGS,
      accounts: ACCOUNTS,
      turnoverRows: [['lines', 'số dòng'], ['debit', 'phát sinh Nợ'], ['credit', 'phát sinh Có']],
      keep: first.id,
      preview: null,
      chosen: {},
      loading: false,
      busy: false,
      // The body already sent whose outcome is unknown. It is sent again unchanged, so nothing is merged twice.
      pending: null,
      problem: null,
      sequence: 0
    }
  },
  computed: {
    mayMerge() { return !!this.preview && this.preview.may_merge === true },
    locked() { return this.busy || !!this.pending || !this.mayMerge },
    // Distinct values of each field the partners disagree on.
    options() {
      const result = {}
      for (const conflict of (this.preview && this.preview.conflicts) || []) {
        const seen = new Set()
        result[conflict.field] = conflict.values.filter(v => !seen.has(v.value) && seen.add(v.value))
      }
      return result
    }
  },
  created() { this.load() },
  beforeDestroy() { this.sequence++ },
  methods: {
    amount,
    roleText,
    statusText,
    turnover(card, account, key) {
      const value = card.turnover && card.turnover[account] && card.turnover[account][key]
      if (value === undefined || value === null) return ''
      return key === 'lines' ? String(value) : amount(value)
    },
    focus() {
      if (this.$refs.title) this.$refs.title.focus()
    },
    async load() {
      const sequence = ++this.sequence
      // A notice about the earlier table stays, but not the failure of this very request.
      if (this.problem && this.problem.retry) this.problem = null
      this.loading = true
      try {
        const preview = await previewMerge(this.keep, this.partners.map(p => p.id).filter(id => id !== this.keep))
        if (sequence !== this.sequence) return
        this.preview = preview
        this.chosen = this.defaults(preview)
      } catch (e) {
        if (sequence !== this.sequence) return
        this.preview = null
        this.fail(e, 'Chưa tải được bảng so sánh.')
      } finally {
        if (sequence === this.sequence) this.loading = false
      }
    },
    // The kept partner's value is preselected, else the first one on file.
    defaults(preview) {
      const chosen = {}
      for (const conflict of preview.conflicts || []) {
        const own = conflict.values.find(v => v.id === this.keep && !blank(v.value))
        chosen[conflict.field] = (own || conflict.values[0]).value
      }
      return chosen
    },
    setKeep(id) {
      this.keep = id
      this.problem = null
      this.load()
    },
    fail(error, fallback) {
      const code = errorCode(error)
      if (code === 'partner_merged' || code === 'not_found') {
        this.preview = null
        this.problem = { message: 'Có đối tác trong danh sách đã được ghép hoặc không còn. Chọn lại từ danh sách.', leave: true }
      } else if (code === 'not_allowed') {
        this.problem = { message: 'Chỉ quản trị đơn vị được ghép đối tác.' }
      } else {
        this.problem = { message: errorText(error, fallback), retry: !this.preview }
      }
    },
    async submit() {
      if (this.busy || this.pending || !this.mayMerge) return
      const keep = this.keep
      const merge = this.preview.partners.map(p => p.id).filter(id => id !== keep)
      const sequence = this.sequence
      try {
        await this.$confirm(
          'Ghép ' + merge.join(', ') + ' vào ' + keep + '? Dư đầu được cộng gộp và mã cũ sẽ trỏ về ' + keep + '. Hoàn tác được ở Lịch sử ghép.',
          'Ghép đối tác',
          { confirmButtonText: 'Ghép', cancelButtonText: 'Hủy', type: 'warning' }
        )
      } catch (e) { return }
      // The table may have changed while the question was open.
      if (sequence !== this.sequence || this.busy || this.pending) return
      this.pending = { id: crypto.randomUUID(), keep, merge, values: { ...this.chosen }, versions: { ...this.preview.versions }}
      this.send()
    },
    async send() {
      if (this.busy || !this.pending) return
      this.busy = true
      this.problem = null
      try {
        const result = await sendMerge(this.pending)
        this.pending = null
        this.$emit('merged', result.partner)
      } catch (e) {
        if (unknownOutcome(e)) {
          this.problem = { message: 'Chưa nhận được kết quả từ máy chủ. Bấm Gửi lại, đối tác không bị ghép hai lần.' }
          return
        }
        this.pending = null
        if (errorCode(e) === 'version_conflict') {
          this.problem = { message: 'Thông tin đối tác vừa được sửa. Bảng so sánh đã tải lại, kiểm tra rồi ghép lại.' }
          await this.load()
        } else {
          this.fail(e, 'Chưa ghép được.')
        }
      } finally {
        this.busy = false
      }
    },
    discard() {
      this.pending = null
      this.problem = null
      this.load()
    }
  }
}
</script>

<style scoped>
.merge-compare { border-bottom: 1px solid var(--tb-line); color: var(--tb-ink); min-width: 0; }
.merge-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 16px 20px 0; }
.merge-head h2 { margin: 0; font-size: 18px; }
.merge-compare > .tb-help { margin: 8px 0 12px; padding: 0 20px; }
.merge-problem p { margin: 0 0 8px; }
.merge-scroll { overflow-x: auto; }
.merge-scroll:focus-visible { outline: 2px solid var(--tb-focus); outline-offset: -2px; }
.merge-table th, .merge-table td { min-width: 150px; vertical-align: top; }
.merge-table th:first-child { position: sticky; left: 0; z-index: 1; min-width: 120px; max-width: 180px; background: var(--tb-surface); }
.merge-table thead th { background: var(--tb-head); }
.merge-table thead th:first-child { background: var(--tb-head); }
.merge-table th small { display: block; color: var(--tb-seal-text); font-weight: 600; }
.merge-code { display: block; font-variant-numeric: tabular-nums; }
.merge-keep { display: flex; align-items: center; gap: 6px; font-weight: 400; margin-top: 4px; }
/* The page accent is ink blue like the header and the dark surface, so it would hide which one is chosen. */
.merge-keep input, .merge-choice input { accent-color: var(--tb-seal); }
.merge-after { background: var(--tb-tint); font-weight: 600; }
.merge-differs td { border-bottom-color: var(--tb-seal); }
.merge-choice { border: 0; margin: 0; padding: 0; display: grid; gap: 6px; }
.merge-choice label { display: flex; align-items: flex-start; gap: 6px; font-weight: 400; }
.merge-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.merge-off { color: var(--tb-debit); font-weight: 600; }
.merge-warn { margin: 0; }
.merge-readonly, .merge-actions { padding: 14px 20px; margin: 0; }
.merge-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
.merge-actions .tb-help { margin: 0; }

@media (max-width: 560px) {
  .merge-head, .merge-compare > .tb-help, .merge-readonly, .merge-actions { padding-left: 12px; padding-right: 12px; }
  .merge-table th, .merge-table td { min-width: 130px; }
  .merge-table th:first-child { min-width: 104px; max-width: 120px; }
}
</style>
