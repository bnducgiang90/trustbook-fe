<template>
  <main class="tb-page"><header class="tb-heading"><h1>Xuất báo cáo & chia sẻ</h1></header>
    <p v-if="error" role="alert" class="tb-notice">{{ error }}</p>
    <template v-if="!$route.query.id">
      <form class="tb-panel tb-form" @submit.prevent="publish"><label>Bản làm việc đã lưu<select v-model="report" required><option disabled value="">Chọn báo cáo</option><option v-for="r in reports" :key="r.id" :value="r.id">{{ r.title }} · {{ dayRange(r.details.from, r.details.to) }}</option></select></label>
        <label>Email người nhận<input v-model.trim="recipient" type="email"></label>
        <label>Cho phép xem đến<input v-model="expiry" type="date" required></label><button class="tb-primary" :disabled="busy || !report">Tạo liên kết nội bộ</button></form>
      <p class="tb-help">Gói Partner yêu cầu email người nhận được phân công vào đơn vị. Với gói khác, bỏ trống để chia sẻ trong cùng đơn vị.</p>
      <section class="tb-panel"><div class="tb-section"><h2>Liên kết của tôi</h2></div>
        <div v-for="link in links" :key="link.id" class="tb-listrow"><router-link class="tb-link" :to="{query:{id:link.id}}">{{ link.title }}</router-link><span>{{ link.valid_until }}</span><button @click="copy(link.id)">Sao chép</button><button @click="revoke(link.id)">Thu hồi</button></div>
        <p v-if="!links.length" class="tb-notice">Chưa có liên kết.</p></section>
    </template>
    <section v-else-if="shared" class="tb-panel">
      <p v-if="isTrialShare" class="tb-notice" role="status" data-testid="share-trial-watermark">
        <strong>Bản dùng thử - TrustBook Cloud.</strong> Báo cáo chia sẻ này được tạo từ không gian dùng thử; mọi bản in/PDF đều mang dấu Bản dùng thử.
      </p>
      <div class="tb-section"><h2>{{ shared.title }}</h2><button @click="printSheet">In / PDF</button></div><p class="tb-help">{{ dayRange(shared.details.from, shared.details.to) }}</p>
      <table class="tb-grid"><thead><tr><th>Mã</th><th>Chỉ tiêu</th><th :class="{ numeric: shared.details.lines.some(line => reportLineUnit(shared.details.form, line)) }">Giá trị</th><th>Nguồn</th></tr></thead><tbody><tr v-for="(r,i) in shared.details.lines" :key="i"><td>{{ r.code }}</td><td>{{ reportLineLabel(shared.details.form, r) }}</td><td :class="{ numeric: reportLineUnit(shared.details.form, r) }">{{ r.value }}</td><td>{{ r.source }}</td></tr></tbody></table>
    </section>
  </main>
</template>
<script>
import { dayRange } from '@/utils/day-range'
import { reportLineLabel, reportLineUnit } from './report-values'
import request from '@/utils/request'
import { dateToday, readWork } from './work'
import { applyPrintWatermark, isTrialWatermarkRequired } from '@/utils/trial-watermark'
import { parseTrialError } from '@/views/commerce/trial/trial-policy'
export default {
  data() { return { error: '', reports: [], links: [], shared: null, report: '', recipient: '', expiry: dateToday(), busy: false } },
  computed: {
    isTrialShare() {
      if (!this.shared) return false
      return Boolean(this.shared.trial || this.shared.watermarked || isTrialWatermarkRequired())
    }
  },
  watch: { '$route.fullPath': { immediate: true, handler: 'load' }},
  methods: {
    dayRange,
    reportLineLabel, reportLineUnit,
    async load() {
      this.error = ''; this.shared = null
      try {
        if (this.$route.query.id) {
          const item = await request.get('/portal/shares/' + encodeURIComponent(this.$route.query.id), { localErrors: true })
          this.shared = { ...item, details: JSON.parse(item.payload) }
          applyPrintWatermark(this.isTrialShare)
        } else {
          [this.reports, this.links] = await Promise.all([readWork('reports'), request.get('/portal/shares/mine', { localErrors: true })])
        }
      } catch (e) {
        const parsed = parseTrialError(e, '')
        const code = (e && e.response && e.response.data && e.response.data.code) || ''
        if (code === 'book_access_archived' || parsed.code === 'trial_expired') {
          this.error = 'Liên kết chia sẻ đã bị khóa do không gian hết thời hạn đọc/lưu trữ hoặc quyền đã bị thu hồi.'
        } else {
          this.error = (e && e.response && e.response.data && e.response.data.message) || 'Không mở được dữ liệu chia sẻ. Kiểm tra đơn vị và thời hạn liên kết.'
        }
      }
    },
    async publish() {
      this.busy = true
      try { await request.post('/portal/shares', { reportId: this.report, validUntil: this.expiry, recipientEmail: this.recipient }, { localErrors: true }); await this.load() } catch (e) {
        const parsed = parseTrialError(e, '')
        this.error = parsed.code ? parsed.message : 'Không tạo được liên kết. Chọn thời hạn từ hôm nay đến tối đa 90 ngày.'
      } finally { this.busy = false }
    },
    async copy(id) { try { await navigator.clipboard.writeText(new URL(this.$router.resolve({ path: this.$route.path, query: { id }}).href, location.href).href); this.$message.success('Đã sao chép liên kết') } catch { this.error = 'Mở liên kết rồi sao chép địa chỉ trên trình duyệt.' } },
    async revoke(id) {
      try { await this.$confirm('Thu hồi liên kết này?', 'Xác nhận') } catch { return }
      try { await request.delete('/portal/shares/' + id, { localErrors: true }); await this.load() } catch { this.error = 'Chưa thu hồi được liên kết.' }
    },
    printSheet() {
      applyPrintWatermark(this.isTrialShare)
      window.print()
    }
  }
}
</script>
