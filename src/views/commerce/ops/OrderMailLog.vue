<template>
  <div class="mlog" data-testid="ops-mail-log">
    <el-alert v-if="error" type="error" :closable="true" :title="error" show-icon @close="error=''" />
    <el-table :data="rows" size="small" empty-text="Đơn chưa có thư">
      <el-table-column label="Mẫu" width="80"><template slot-scope="{row}"><span class="mono">{{ row.template }}</span></template></el-table-column>
      <el-table-column label="Người nhận" min-width="180" prop="recipient" />
      <el-table-column label="Trạng thái" width="140"><template slot-scope="{row}"><status-text :text="STATES[row.state]" /><span v-if="row.resend">, gửi lại</span></template></el-table-column>
      <el-table-column label="Thời điểm" width="150"><template slot-scope="{row}">{{ time(row.sent_at || row.created_at) }}</template></el-table-column>
    </el-table>
    <div class="mlog-actions">
      <span>Gửi lại:</span>
      <el-button v-for="t in RESEND" :key="t" size="mini" :disabled="busy || !rows.some(r => r.template === t)" @click="resend(t)">{{ NAMES[t] }}</el-button>
    </div>
  </div>
</template>

<script>
import request from '@/utils/request'
import StatusText from '@/components/StatusText'

const STATES = { queued: 'Đang chờ gửi', sent: 'Đã gửi', failed: 'Lỗi', skipped: 'Bỏ qua' }
const NAMES = { E05: 'Thông tin chuyển khoản', E10: 'Thanh toán thành công', E14: 'Hóa đơn' }

// R5.3.5: mail history of one order and resend of the order, payment and invoice mails.
export default {
  components: { StatusText },
  name: 'OrderMailLog',
  props: { orderId: { type: String, required: true }},
  data: () => ({ STATES, NAMES, RESEND: ['E05', 'E10', 'E14'], rows: [], busy: false, error: '' }),
  created() { this.load() },
  methods: {
    time(v) { return v ? new Date(v).toLocaleString('vi-VN', { hour12: false }) : '' },
    async load() {
      try { this.rows = await request.get('/commerce/ops/mail/orders/' + this.orderId, { localErrors: true }) } catch (e) { this.error = 'Không tải được lịch sử thư.' }
    },
    async resend(template) {
      this.busy = true
      this.error = ''
      try {
        const r = await request.post('/commerce/ops/mail/orders/' + this.orderId + '/resend', { template }, { localErrors: true })
        this.$message.success('Đã đưa ' + r.queued + ' thư vào hàng gửi.')
        await this.load()
      } catch (e) {
        this.error = (e.response && e.response.data && e.response.data.message) || 'Không gửi lại được.'
      } finally { this.busy = false }
    }
  }
}
</script>

<style scoped>
.mlog-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 10px; }
.mono { font-family: 'IBM Plex Mono', monospace; }
</style>
