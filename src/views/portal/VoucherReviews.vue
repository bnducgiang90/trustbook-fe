<template>
  <main class="tb-page">
    <header class="tb-heading"><div><router-link to="/portal/documents">Sổ chứng từ</router-link><h1>Duyệt chứng từ</h1><p>MST {{ context.mst }} · Năm {{ context.year }}</p></div>
      <button class="tb-secondary" :disabled="busy" @click="load">Tải lại</button></header>
    <p v-if="error" class="tb-notice" role="alert">{{ error }}</p>
    <section class="tb-panel"><label>Trạng thái <select v-model="filter"><option value="">Tất cả</option><option v-for="state in ['pending','approved','returned','posted']" :key="state" :value="state">{{ labels[state] }}</option></select></label><table class="tb-grid"><thead><tr><th>Ngày</th><th>Chứng từ</th><th>Số chứng từ</th><th>STT ghi sổ</th><th>Trạng thái</th></tr></thead>
      <tbody><tr v-for="row in visibleRows" :key="row.id"><td>{{ row.day }}</td><td><button class="tb-link" @click="selected=row.id; reason=''">{{ row.title }}</button></td><td>{{ row.voucher_number || 'Chưa cấp' }}</td><td>{{ row.stt_gs != null ? row.stt_gs : 'Chưa cấp' }}</td><td><status-text :text="labels[row.state]" /></td></tr></tbody></table>
      <p v-if="!busy && !visibleRows.length">Chưa có chứng từ trong năm làm việc.</p></section>
    <section v-if="detail" class="tb-panel"><h2>{{ detail.title }}</h2><p>{{ detail.day }} · {{ labels[detail.state] }}</p>
      <p>Số chứng từ: {{ detail.voucher_number || (detail.signing_required && detail.state === 'approved' && !detail.signed_by ? 'Chờ ký cấp hai' : 'Chưa cấp (cấp khi duyệt)') }}</p>
      <p>STT ghi sổ: {{ detail.stt_gs != null ? detail.stt_gs : 'Chưa cấp (cấp khi ghi sổ)' }}</p>
      <ul v-if="warnings.length" class="tb-notice review-warnings" role="status"><li v-for="(warning,i) in warnings" :key="i">{{ warning.message }}</li></ul>
      <table class="tb-grid"><thead><tr><th>Nợ</th><th>Có</th><th>Số tiền (VND)</th><th>Diễn giải</th></tr></thead><tbody>
        <tr v-for="(line,index) in detail.body.entries" :key="index"><td>{{ line.debit }}</td><td>{{ line.credit }}</td><td>{{ money(line.amount) }}</td><td>{{ line.memo }}</td></tr></tbody></table>
      <details><summary>Thông tin chứng từ gửi duyệt</summary><pre>{{ JSON.stringify(detail.body,null,2) }}</pre></details>
      <div v-if="detail.may_review && detail.state==='pending'" class="tb-actions">
        <label>Lý do trả lại<input v-model.trim="reason" maxlength="500"></label>
        <button class="tb-secondary" :disabled="busy || !reason" @click="decide('return')">Trả lại</button>
        <button class="tb-primary" :disabled="busy" @click="decide('approve')">Duyệt</button></div>
      <p v-if="detail.state==='approved' && detail.signing_required">{{ detail.signed_by ? 'Đã ký cấp hai' : 'Chờ ký cấp hai' }}</p>
      <button v-if="detail.state==='approved' && detail.signing_required && !detail.signed_by && detail.may_sign" class="tb-primary" :disabled="busy" @click="decide('sign')">Ký cấp hai</button>
      <button v-if="detail.may_review && detail.state==='approved' && (!detail.signing_required || detail.signed_by)" class="tb-primary" :disabled="busy" @click="decide('post')">Ghi sổ</button>
      <router-link v-if="detail.header_id" :to="{path:'/portal/entries',query:{ref:detail.header_id,from:detail.day,to:detail.day}}">Xem hạch toán {{ detail.header_id }}</router-link>
      <router-link v-if="detail.state==='returned' && detail.mine && detail.body.schemaVersion" :to="{path:'/portal/drafts',query:{id:detail.id}}">Sửa bản nháp</router-link>
      <h3>Lịch sử</h3><ol><li v-for="(event,i) in detail.history" :key="i">{{ labels[event.action] }} · {{ new Date(event.at).toLocaleString('vi-VN') }} · {{ event.actor }} {{ event.reason }}</li></ol>
    </section>
  </main>
</template>
<script>
import request from '@/utils/request'
import { voucherContext } from './voucher-session'
import StatusText from '@/components/StatusText'
export default {
  name: 'VoucherReviews',
  components: { StatusText },
  data() {
    return { filter: '', rows: [], selected: this.$route.query.id, busy: false, error: '', reason: '', context: voucherContext(),
      labels: { pending: 'Chờ duyệt', approved: 'Đã duyệt', posted: 'Đã ghi sổ', returned: 'Đã trả lại', submit: 'Gửi duyệt', resubmit: 'Gửi lại', approve: 'Duyệt', sign: 'Ký cấp hai', post: 'Ghi sổ', return: 'Trả lại' }}
  },
  computed: {
    visibleRows() { return this.rows.filter(r => !this.filter || r.state === this.filter) },
    detail() { return this.rows.find(r => r.id === this.selected) },
    // Stock warnings of the last submit or posting of the selected voucher.
    warnings() {
      const stored = (this.$store.state.vouchers || {}).warnings
      return stored && stored.id === this.selected ? stored.list : []
    }
  },
  created() { this.load() },
  methods: {
    money(value) { return Number(value).toLocaleString('vi-VN') },
    async load() {
      this.busy = true; this.error = ''
      try {
        const rows = await request.get('/portal/voucher-reviews', { localErrors: true })
        this.rows = rows.map(r => ({ ...r, body: JSON.parse(r.body), history: JSON.parse(r.history) }))
        // G15: opened from the document ledger with ?header=TBV..., select that voucher to show its history.
        const header = this.$route.query.header
        if (header) {
          const match = this.rows.find(r => r.header_id === header)
          if (match) this.selected = match.id
          else this.error = 'Chứng từ ' + header + ' không qua luồng duyệt trong năm này, hoặc bạn không phải người lập hay người duyệt nên chưa xem được nhật ký.'
        }
      } catch (e) { this.error = 'Chưa tải được danh sách chứng từ.' } finally { this.busy = false }
    },
    async decide(action) {
      this.busy = true; this.error = ''
      try {
        const res = await request.post('/portal/voucher-reviews/' + this.selected, { action, version: this.detail.version, reason: this.reason }, { localErrors: true })
        this.reason = ''
        this.$store.dispatch('vouchers/loadCounts')
        this.$store.commit('vouchers/warnings', { id: this.selected, list: (res && res.warnings) || [] })
        await this.load()
        if (res && this.$message && this.$message.success) {
          const issued = []
          if (res.voucher_number) issued.push('Số chứng từ: ' + res.voucher_number)
          if (res.stt_gs != null) issued.push('STT ghi sổ: ' + res.stt_gs)
          if (issued.length) this.$message.success(issued.join(' · '))
        }
      } catch (e) { this.error = (e.response && e.response.data && e.response.data.message) || 'Chưa xử lý được. Tải lại và kiểm tra trạng thái.' } finally { this.busy = false }
    }
  }
}
</script>
<style scoped>pre { white-space:pre-wrap; overflow-wrap:anywhere }
.review-warnings { list-style: none; margin: 0; }</style>
