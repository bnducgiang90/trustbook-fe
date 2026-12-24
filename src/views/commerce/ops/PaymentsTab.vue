<template>
  <div class="pay" data-testid="ops-payments">
    <div class="pay-bar">
      <el-button size="small" type="primary" @click="record(null)">Ghi nhận chuyển khoản</el-button>
      <el-button size="small" icon="el-icon-refresh" :loading="busy" @click="load">Tải lại</el-button>
    </div>
    <el-alert v-if="error" type="error" :closable="true" :title="error" show-icon @close="error=''" />

    <h3>Khách báo đã chuyển <span class="num">({{ data.claims.length }})</span></h3>
    <el-table :data="data.claims" size="small" empty-text="Không có báo chuyển khoản chờ xử lý" data-testid="ops-claims">
      <el-table-column label="Mã đơn" width="110"><template slot-scope="{row}"><span class="mono">{{ row.transfer_code }}</span></template></el-table-column>
      <el-table-column label="Bên mua" min-width="170"><template slot-scope="{row}">{{ row.buyer_name }}<br><span class="muted">Người báo: {{ row.reporter }}</span></template></el-table-column>
      <el-table-column label="Số tiền khai" width="130" align="right"><template slot-scope="{row}"><span class="num">{{ money(row.amount) }}</span></template></el-table-column>
      <el-table-column label="Giờ chuyển khai" width="140"><template slot-scope="{row}">{{ time(row.paid_at) }}<span v-if="row.bank"><br>{{ row.bank }}</span></template></el-table-column>
      <el-table-column label="Thời gian chờ" width="120"><template slot-scope="{row}"><span :class="{ late: row.waiting_minutes > 120 }">{{ ageText(Math.floor(row.waiting_minutes)) }}</span></template></el-table-column>
      <el-table-column label="Biên lai" width="90"><template slot-scope="{row}"><row-action v-if="row.file_id" icon="el-icon-view" label="Xem biên lai" @click="viewFile(row.file_id)" /><span v-else class="muted">Không</span></template></el-table-column>
      <el-table-column label="Thao tác" width="130" align="center">
        <template slot-scope="{row}">
          <span v-if="row.has_entry" class="muted">Đã ghi nhận, chờ duyệt</span>
          <span v-else class="row-actions">
            <row-action icon="el-icon-circle-check" label="Ghi nhận" :disabled="busy" @click="record(row)" />
            <row-action icon="el-icon-circle-close" label="Từ chối" tone="danger" :disabled="busy" @click="rejectOpen(row)" />
          </span>
        </template>
      </el-table-column>
    </el-table>

    <h3>Chờ duyệt <span class="num">({{ data.entries.length }})</span></h3>
    <el-table :data="data.entries" size="small" empty-text="Không có ghi nhận chờ duyệt" data-testid="ops-entries">
      <el-table-column label="Mã đơn" width="110"><template slot-scope="{row}"><span class="mono">{{ row.transfer_code }}</span></template></el-table-column>
      <el-table-column label="Giao dịch" min-width="180"><template slot-scope="{row}"><span class="mono">{{ row.reference }}</span><br>{{ row.bank_name }} {{ row.account_no }}</template></el-table-column>
      <el-table-column label="Số tiền" width="130" align="right"><template slot-scope="{row}"><span class="num">{{ money(row.amount) }}</span></template></el-table-column>
      <el-table-column label="Cách ghi" width="150"><template slot-scope="{row}">{{ ACTIONS[row.action] }}</template></el-table-column>
      <el-table-column label="Người ghi nhận" min-width="150"><template slot-scope="{row}">{{ row.proposed_name }}<br><span :class="{ late: minutesSince(row.created_at) > 30 }">{{ time(row.created_at) }}</span></template></el-table-column>
      <el-table-column label="Thao tác" width="140" align="center">
        <template slot-scope="{row}">
          <row-action v-if="me.canApprove && row.proposed_by !== me.uid" icon="el-icon-view" label="Xem và duyệt" :disabled="busy" @click="review = row" />
          <span v-else class="muted">{{ row.proposed_by === me.uid ? 'Chờ người khác duyệt' : 'Chờ người có quyền duyệt' }}</span>
        </template>
      </el-table-column>
    </el-table>

    <h3>Cần đối soát</h3>
    <slot name="review" />

    <template v-if="data.refunds.length">
      <h3>Hồ sơ hoàn tiền đang mở</h3>
      <el-table :data="data.refunds" size="small" data-testid="ops-refunds">
        <el-table-column label="Đơn" width="110"><template slot-scope="{row}"><span class="mono">{{ row.transfer_code }}</span></template></el-table-column>
        <el-table-column label="Giao dịch gốc" min-width="200"><template slot-scope="{row}"><span class="mono">{{ row.reference }}</span></template></el-table-column>
        <el-table-column label="Số tiền hoàn" width="130" align="right"><template slot-scope="{row}"><span class="num">{{ money(row.amount) }}</span></template></el-table-column>
        <el-table-column label="Loại" width="110"><template slot-scope="{row}">{{ row.kind === 'order' ? 'Cả đơn' : 'Phần thừa' }}</template></el-table-column>
        <el-table-column label="Lý do" prop="reason" min-width="180" />
        <el-table-column label="Lập lúc" width="150"><template slot-scope="{row}">{{ time(row.created_at) }}</template></el-table-column>
        <el-table-column label="Thao tác" width="84" align="center"><template slot-scope="{row}"><row-action v-if="me.canApprove" icon="el-icon-finished" label="Đã hoàn tiền" :disabled="busy" @click="refundDone(row)" /></template></el-table-column>
      </el-table>
    </template>

    <h3>Đã xử lý</h3>
    <div class="pay-bar">
      <label>Từ ngày <el-date-picker v-model="from" type="date" value-format="yyyy-MM-dd" size="small" /></label>
      <label>Đến ngày <el-date-picker v-model="to" type="date" value-format="yyyy-MM-dd" size="small" /></label>
      <el-button size="small" :disabled="busy" @click="load">Lọc</el-button>
      <el-button size="small" :disabled="busy" @click="exportCsv">Xuất CSV</el-button>
    </div>
    <el-table :data="data.done" size="small" empty-text="Chưa có giao dịch đã xử lý trong khoảng này" data-testid="ops-done">
      <el-table-column label="Tiền về lúc" width="140"><template slot-scope="{row}">{{ time(row.paid_at) }}</template></el-table-column>
      <el-table-column label="Mã đơn" width="110"><template slot-scope="{row}"><span class="mono">{{ row.transfer_code }}</span></template></el-table-column>
      <el-table-column label="Mã giao dịch" min-width="150"><template slot-scope="{row}"><span class="mono">{{ row.reference }}</span></template></el-table-column>
      <el-table-column label="Số tiền" width="120" align="right"><template slot-scope="{row}"><span class="num">{{ money(row.amount) }}</span></template></el-table-column>
      <el-table-column label="Người ghi nhận, người duyệt" min-width="200"><template slot-scope="{row}">{{ row.proposed_name }}, {{ row.decided_name }}</template></el-table-column>
      <el-table-column label="Kết quả" min-width="160"><template slot-scope="{row}"><status-text :text="row.state === 'approved' ? 'Đã duyệt' : 'Đã trả lại'" /><span v-if="row.decision_note" class="muted"><br>{{ row.decision_note }}</span></template></el-table-column>
      <el-table-column label="Thao tác" width="84" align="center"><template slot-scope="{row}"><row-action icon="el-icon-message" label="Thư của đơn" @click="mailOrder = row" /></template></el-table-column>
    </el-table>

    <record-payment-dialog :visible="Boolean(recording)" :claim="recording && recording.claim" :accounts="data.accounts" @close="recording = null" @saved="saved" />
    <review-payment-dialog :entry="review" @close="review = null" @decided="decided" />
    <el-dialog :visible="Boolean(rejecting)" :title="rejecting ? 'Từ chối báo chuyển khoản đơn ' + rejecting.transfer_code : ''" width="460px" append-to-body @close="rejecting = null">
      <el-form v-if="rejecting" label-position="top" size="small" @submit.native.prevent>
        <el-form-item label="Lý do gửi khách">
          <el-radio-group v-model="rejectCode" class="pay-reasons">
            <el-radio v-for="(text, code) in REJECT" :key="code" :label="code">{{ text }}</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="Câu bổ sung cho khách (không bắt buộc, khách đọc được)"><el-input v-model="rejectMessage" type="textarea" :rows="3" maxlength="300" show-word-limit /></el-form-item>
      </el-form>
      <span slot="footer"><el-button size="small" @click="rejecting = null">Hủy</el-button><el-button size="small" type="primary" :disabled="busy" @click="reject">Từ chối và báo khách</el-button></span>
    </el-dialog>
    <el-dialog :visible="Boolean(mailOrder)" :title="mailOrder ? 'Thư của đơn ' + mailOrder.transfer_code : ''" width="640px" append-to-body @close="mailOrder = null">
      <order-mail-log v-if="mailOrder" :order-id="mailOrder.order_id" />
    </el-dialog>
  </div>
</template>

<script>
import request from '@/utils/request'
import { ageText, minutesSince } from './queues'
import RecordPaymentDialog from './RecordPaymentDialog'
import ReviewPaymentDialog from './ReviewPaymentDialog'
import OrderMailLog from './OrderMailLog'
import { openFile } from './files'
import RowAction from '@/components/RowAction'
import StatusText from '@/components/StatusText'

const local = { localErrors: true }
export const ACTIONS = { allocate: 'Ghi vào đơn', split: 'Ghi đủ, hoàn phần thừa', reopen: 'Mở lại đơn với giá cũ' }
export const REJECT = { not_received: 'Chưa thấy tiền về', amount_mismatch: 'Số tiền không khớp', memo_missing: 'Sai hoặc thiếu nội dung', other: 'Lý do khác' }
const iso = d => d.toISOString().slice(0, 10)

// R4.1: the Payments tab: transfer reports, entries waiting for the second person, reconciliation, handled entries.
export default {
  name: 'PaymentsTab',
  components: { StatusText, RowAction, RecordPaymentDialog, ReviewPaymentDialog, OrderMailLog },
  props: { me: { type: Object, required: true }},
  data: () => ({ ACTIONS, REJECT, busy: false, error: '', data: { claims: [], entries: [], refunds: [], done: [], accounts: [] },
    from: iso(new Date(Date.now() - 30 * 86400000)), to: iso(new Date()), recording: null, review: null,
    rejecting: null, rejectCode: 'not_received', rejectMessage: '', mailOrder: null }),
  created() { this.load() },
  methods: {
    ageText, minutesSince,
    money(v) { return Number(v || 0).toLocaleString('vi-VN') + ' đ' },
    time(v) { return v ? new Date(v).toLocaleString('vi-VN', { hour12: false }) : '' },
    async run(work) {
      if (this.busy) return
      this.busy = true
      this.error = ''
      try { await work() } catch (e) { this.error = (e.response && e.response.data && e.response.data.message) || 'Không thể hoàn tất. Tải lại và kiểm tra trạng thái.' } finally { this.busy = false }
    },
    load() {
      return this.run(async() => {
        this.data = await request.get('/commerce/ops/payments', { ...local, params: { from: this.from, to: this.to }})
        this.$emit('count', this.data.claims.filter(c => !c.has_entry).length + this.data.entries.length)
      })
    },
    record(claim) { this.recording = { claim } },
    rejectOpen(row) { this.rejecting = row; this.rejectCode = 'not_received'; this.rejectMessage = '' },
    reject() {
      return this.run(async() => {
        await request.post('/commerce/ops/payments/claims/' + this.rejecting.id + '/reject', { code: this.rejectCode, message: this.rejectMessage }, local)
        this.rejecting = null
        this.$message.success('Đã từ chối và gửi thư cho khách.')
      }).then(this.load)
    },
    refundDone(row) {
      return this.$prompt('Mã giao dịch hoàn tiền trên sao kê', 'Đã hoàn tiền ' + this.money(row.amount), { inputPattern: /\S{3,}/, inputErrorMessage: 'Nhập mã giao dịch hoàn tiền' })
        .then(async({ value }) => {
          await this.run(() => request.post('/commerce/ops/payments/refunds/' + row.id + '/done', { reference: value }, local))
          // Reading the list again clears the message, so the server's refusal is put back.
          const refused = this.error
          await this.load()
          if (refused) this.error = refused
        })
        .catch(() => {})
    },
    saved() { this.recording = null; this.$message.success('Đã ghi nhận. Chờ người thứ hai duyệt.'); return this.load() },
    decided(message) { this.review = null; this.$message.success(message); return this.load() },
    viewFile(id) { return this.run(() => openFile(id)) },
    exportCsv() {
      return this.run(async() => {
        const blob = await request.get('/commerce/ops/payments/export', { ...local, params: { from: this.from, to: this.to }, responseType: 'blob', timeout: 60000 })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = 'thanh-toan-' + this.from + '-' + this.to + '.csv'
        a.click()
        setTimeout(() => URL.revokeObjectURL(url), 1000)
      })
    }
  }
}
</script>

<style scoped>
.pay h3 { margin: 22px 0 8px; font-size: 16px; color: #1B2E6E; }
.pay h3:first-of-type { margin-top: 12px; }
.pay-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 16px; margin-bottom: 8px; }
.pay-bar label { display: flex; align-items: center; gap: 6px; font-size: 13px; color: #3D4659; }
.pay-reasons { display: grid; gap: 8px; }
.late { color: #C9461C; font-weight: 700; }
.muted { color: #3D4659; font-size: 12px; }
.mono { font-family: 'IBM Plex Mono', monospace; }
.num { font-variant-numeric: tabular-nums; }
</style>
