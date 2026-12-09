<template>
  <section class="vh" aria-labelledby="vh-title">
    <h2 id="vh-title">Lịch sử sửa chứng từ</h2>
    <p v-if="loading" role="status">Đang tải lịch sử.</p>
    <p v-else-if="error" class="vh-error" role="alert">{{ error }}</p>
    <p v-else-if="!changes.length" class="vh-muted">Chứng từ chưa được sửa sau lần ghi đầu tiên.</p>
    <ol v-else class="vh-list">
      <li v-for="(c, i) in changes" :key="i">
        <h3>Lần sửa {{ i + 1 }}: {{ c.by || 'Không rõ người sửa' }}, {{ time(c.at) }}<span v-if="c.removed">, xóa chứng từ</span></h3>
        <div class="vh-pair">
          <div v-for="side in ['before', 'after']" :key="side" class="vh-side">
            <h4>{{ side === 'before' ? 'Trước khi sửa' : (c.after && c.after.current ? 'Sau khi sửa (hiện tại)' : 'Sau khi sửa') }}</h4>
            <template v-if="c[side]">
              <dl>
                <template v-for="f in FIELDS">
                  <dt :key="'t' + f.key">{{ f.label }}</dt>
                  <dd :key="'d' + f.key" :class="{ 'is-changed': c.changed.includes(f.key) }">{{ f.show(c[side].header[f.key]) || 'Trống' }}</dd>
                </template>
              </dl>
              <table>
                <thead><tr><th>TK Nợ</th><th>TK Có</th><th class="vh-num">Số tiền</th></tr></thead>
                <tbody>
                  <tr v-for="(l, j) in c[side].lines" :key="j" :class="{ 'is-changed': c.linesChanged }">
                    <td>{{ l.tk_no }}</td><td>{{ l.tk_co }}</td><td class="vh-num">{{ money(l.so_tien) }}</td>
                  </tr>
                  <tr v-if="!c[side].lines.length"><td colspan="3" class="vh-muted">Không có dòng hạch toán</td></tr>
                </tbody>
              </table>
            </template>
            <p v-else class="vh-muted">Chứng từ đã bị xóa.</p>
          </div>
        </div>
      </li>
    </ol>
  </section>
</template>

<script>
import request from '@/utils/request'

const day = v => { if (!v) return ''; const d = new Date(v); return isNaN(d) ? String(v) : d.toLocaleDateString('vi-VN') }
export const FIELDS = [
  { key: 'ngay_ct', label: 'Ngày chứng từ', show: day },
  { key: 'kyhieu_ct', label: 'Số chứng từ', show: v => v },
  { key: 'noi_dung', label: 'Nội dung', show: v => v },
  { key: 'ten_donvi', label: 'Đối tượng', show: v => v }
]
const lineKey = l => [l.tk_no, l.tk_co, Number(l.so_tien)].join('|')

// Spec P12: each change pairs the state before it with the next state (the next change, or the voucher now).
export function pairChanges(versions) {
  const out = []
  for (let i = 0; i < versions.length; i++) {
    const v = versions[i]
    if (v.current) break
    const next = versions[i + 1] || null
    const before = v.state; const after = v.change === 'delete' ? null : next && next.state
    const changed = after ? FIELDS.filter(f => String(before.header[f.key] || '') !== String(after.header[f.key] || '')).map(f => f.key) : []
    const linesChanged = Boolean(after) && before.lines.map(lineKey).join(';') !== after.lines.map(lineKey).join(';')
    out.push({ by: v.changedBy, at: v.changedAt, removed: v.change === 'delete', before, after: after && { ...after, current: Boolean(next && next.current) }, changed, linesChanged })
  }
  return out
}

export default {
  name: 'VoucherHistory',
  props: { hdrId: { type: String, required: true }},
  data: () => ({ FIELDS, loading: false, error: '', changes: [] }),
  watch: { hdrId: { immediate: true, handler() { this.load() } }},
  methods: {
    money: v => new Intl.NumberFormat('vi-VN').format(Number(v) || 0),
    time: v => v ? new Date(v).toLocaleString('vi-VN') : '',
    async load() {
      this.loading = true; this.error = ''
      try {
        const r = await request.get('/portal/vouchers/' + encodeURIComponent(this.hdrId) + '/history', { localErrors: true })
        this.changes = pairChanges(r.versions || [])
      } catch (e) {
        this.error = (e.response && e.response.data && e.response.data.message) || 'Không tải được lịch sử chứng từ.'
      } finally { this.loading = false }
    }
  }
}
</script>

<style scoped>
.vh { padding: 16px 20px; background: #fff; }
.vh h2 { margin: 0 0 12px; font-size: 18px; }
.vh-list { list-style: none; margin: 0; padding: 0; }
.vh-list > li { padding: 12px 0; border-top: 1px solid var(--tb-line, #DCE1EA); }
.vh h3 { margin: 0 0 10px; font-size: 15px; }
.vh h4 { margin: 0 0 6px; font-size: 14px; color: var(--tb-muted, #5B6475); }
.vh-pair { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
.vh dl { display: grid; grid-template-columns: max-content 1fr; gap: 4px 12px; margin: 0 0 8px; }
.vh dt { color: var(--tb-muted, #5B6475); }
.vh dd { margin: 0; }
.vh table { width: 100%; border-collapse: collapse; font-size: 13.5px; }
.vh th, .vh td { padding: 4px 6px; border-bottom: 1px solid var(--tb-line, #DCE1EA); text-align: left; }
.vh .vh-num { text-align: right; font-variant-numeric: tabular-nums; }
.vh .is-changed { font-weight: 700; box-shadow: inset 3px 0 0 var(--tb-seal, #EF5A24); padding-left: 8px; }
.vh-muted { color: var(--tb-muted, #5B6475); }
.vh-error { color: #B42318; }
@media (max-width: 760px) { .vh-pair { grid-template-columns: 1fr; } }
</style>
