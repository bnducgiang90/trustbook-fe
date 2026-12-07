<template>
  <div class="mail" data-testid="ops-mail">
    <div v-if="status" class="mail-status" role="status">
      <p><strong class="num">{{ status.sent }}</strong> thư đã gửi trong 24 giờ, hạn mức {{ status.dailyLimit }} thư</p>
      <p><strong class="num">{{ status.queued }}</strong> thư đang chờ gửi</p>
      <p :class="{ late: status.failed > 0 }"><strong class="num">{{ status.failed }}</strong> thư lỗi trong 7 ngày</p>
      <p v-if="status.lastError" class="mail-error">Lỗi gần nhất: {{ status.lastError }}, mẫu {{ status.lastErrorTemplate }}, lúc {{ time(status.lastErrorAt) }}</p>
      <p v-if="quotaNote" class="mail-error">{{ quotaNote }}</p>
    </div>
    <el-alert v-if="error" type="error" :closable="true" :title="error" show-icon @close="error=''" />
    <div class="mail-grid">
      <ul class="mail-list" aria-label="Mẫu thư">
        <li v-for="t in templates" :key="t.code">
          <button type="button" :class="{ active: t.code === selected }" :aria-pressed="t.code === selected ? 'true' : 'false'" @click="pick(t.code)">
            <span class="mono">{{ t.code }}</span> {{ t.name }}
            <small>{{ t.description }}</small>
          </button>
        </li>
      </ul>
      <div v-if="preview" class="mail-preview">
        <dl class="mail-head">
          <dt>Tiêu đề</dt><dd data-testid="mail-subject">{{ preview.subject }}</dd>
          <dt>Dòng xem trước</dt><dd>{{ preview.preheader }}</dd>
        </dl>
        <div class="mail-actions">
          <label class="mail-to">Gửi tới<el-input v-model.trim="to" size="small" placeholder="Để trống là email của tôi" /></label>
          <el-button size="small" type="primary" :disabled="busy" @click="sendTest(false)">{{ to ? 'Gửi thử mẫu này' : 'Gửi thử đến email của tôi' }}</el-button>
          <el-button size="small" :disabled="busy" @click="sendTest(true)">Gửi thử cả {{ templates.length }} mẫu</el-button>
          <span v-if="sentTo" role="status">{{ sentText }}</span>
        </div>
        <h3>Bản HTML</h3>
        <iframe class="mail-frame" sandbox="" :srcdoc="preview.html" title="Xem trước bản HTML của thư" />
        <h3>Bản chữ thuần</h3>
        <pre class="mail-text">{{ preview.text }}</pre>
      </div>
    </div>
  </div>
</template>

<script>
import request from '@/utils/request'

const local = { localErrors: true }

export default {
  name: 'MailTemplates',
  data() { return { templates: [], selected: '', preview: null, status: null, busy: false, error: '', sentTo: '', sentText: '', to: '' } },
  computed: {
    quotaNote() {
      if (!this.status) return ''
      const used = this.status.sent / Math.max(1, this.status.dailyLimit)
      if (used >= 0.95) return 'Đã dùng từ 95% hạn mức. Chỉ gửi thư mã xác thực, đơn hàng và thanh toán.'
      if (used >= 0.8) return 'Đã dùng từ 80% hạn mức gửi thư trong ngày.'
      return ''
    }
  },
  async created() {
    await this.run(async() => {
      const [templates, status] = await Promise.all([request.get('/commerce/ops/mail/templates', local), request.get('/commerce/ops/mail/status', local)])
      this.templates = templates
      this.status = status
    })
    if (this.templates.length) await this.pick(this.templates[0].code)
  },
  methods: {
    time(v) { return v ? new Date(v).toLocaleString('vi-VN', { hour12: false }) : '' },
    async run(work) {
      this.busy = true
      this.error = ''
      try { await work() } catch (e) { this.error = (e.response && e.response.data && e.response.data.message) || 'Không tải được mẫu thư.' } finally { this.busy = false }
    },
    pick(code) {
      this.selected = code
      this.sentTo = ''
      return this.run(async() => { this.preview = await request.post('/commerce/ops/mail/preview', { template: code }, local) })
    },
    sendTest(all) {
      return this.run(async() => {
        const r = await request.post('/commerce/ops/mail/test', { template: this.selected, to: this.to, all }, local)
        this.sentTo = r.to
        this.sentText = 'Đã đưa ' + r.count + ' thư vào hàng gửi tới ' + r.to + '.'
        this.status = await request.get('/commerce/ops/mail/status', local)
      })
    }
  }
}
</script>

<style scoped>
.mail-status { display: flex; flex-wrap: wrap; gap: 8px 28px; padding: 12px 16px; border: 1px solid #D5DAE5; margin-bottom: 16px; }
.mail-status p { margin: 0; }
.mail-status strong { color: #1B2E6E; font-size: 18px; }
.mail-error { flex-basis: 100%; color: #C9461C; font-weight: 600; }
.late { color: #C9461C; }
.mail-grid { display: grid; grid-template-columns: 280px 1fr; gap: 20px; align-items: start; }
.mail-list { list-style: none; margin: 0; padding: 0; border: 1px solid #D5DAE5; }
.mail-list li + li { border-top: 1px solid #D5DAE5; }
.mail-list button { display: block; width: 100%; text-align: left; padding: 8px 12px; background: #fff; border: 0; font: inherit; color: #101828; cursor: pointer; }
.mail-list button.active { background: #1B2E6E; color: #fff; }
.mail-list button.active small { color: #D6DEF5; }
.mail-list small { display: block; color: #3D4659; font-size: 12px; }
.mail-head { display: grid; grid-template-columns: 140px 1fr; gap: 6px 12px; margin: 0 0 12px; }
.mail-head dt { color: #3D4659; }
.mail-head dd { margin: 0; font-weight: 600; }
.mail-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-bottom: 12px; }
.mail-to { display: flex; align-items: center; gap: 8px; }
.mail-to .el-input { width: 240px; }
.mail-preview h3 { font-size: 14px; margin: 16px 0 6px; color: #1B2E6E; }
.mail-frame { width: 100%; height: 640px; border: 1px solid #D5DAE5; background: #fff; }
.mail-text { white-space: pre-wrap; border: 1px solid #D5DAE5; padding: 12px; font-size: 13px; margin: 0; }
.mono { font-family: 'IBM Plex Mono', monospace; }
.num { font-variant-numeric: tabular-nums; }
@media (max-width: 900px) { .mail-grid { grid-template-columns: 1fr; } }
</style>
