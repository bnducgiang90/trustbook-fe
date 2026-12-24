<template>
  <div class="bank" data-testid="ops-bank">
    <p class="bank-intro">Tài khoản nhận tiền in trên đơn hàng, thư và mã QR. Một người đề xuất tài khoản mới, người khác có quyền duyệt mới đưa vào dùng. Đơn đã tạo giữ tài khoản lúc đặt.</p>
    <el-alert v-if="error" type="error" :closable="true" :title="error" show-icon @close="error=''" />
    <section v-if="data.active" class="bank-box">
      <h3>Đang dùng</h3>
      <dl><dt>Ngân hàng</dt><dd>{{ data.active.bank_name }}, BIN {{ data.active.bin || 'chưa có' }}</dd>
        <dt>Số tài khoản</dt><dd class="mono">{{ data.active.account_no }}</dd><dt>Chủ tài khoản</dt><dd>{{ data.active.holder }}</dd>
        <dt>Duyệt</dt><dd>{{ data.active.decided_name }}<span v-if="data.active.decided_at">, {{ time(data.active.decided_at) }}</span></dd></dl>
      <p v-if="!data.active.bin" class="bank-warn"><strong>Chưa có mã BIN.</strong> Đơn mới chưa có mã QR. Đề xuất lại tài khoản với mã BIN theo danh sách NAPAS.</p>
    </section>
    <section v-if="data.proposed" class="bank-box">
      <h3>Đề xuất chờ duyệt</h3>
      <dl><dt>Ngân hàng</dt><dd>{{ data.proposed.bank_name }}, BIN {{ data.proposed.bin }}</dd>
        <dt>Số tài khoản</dt><dd class="mono">{{ data.proposed.account_no }}</dd><dt>Chủ tài khoản</dt><dd>{{ data.proposed.holder }}</dd>
        <dt>Người đề xuất</dt><dd>{{ data.proposed.proposed_name }}, {{ time(data.proposed.created_at) }}</dd><dt>Lý do</dt><dd>{{ data.proposed.note }}</dd></dl>
      <div v-if="(me.roles || []).some(r => r === 'admin' || r === 'ops_approver') && data.proposed.proposed_by !== me.uid" class="bank-actions">
        <el-input v-model="decisionNote" size="small" placeholder="Ghi chú, bắt buộc khi từ chối" />
        <el-button size="small" type="primary" :disabled="busy" @click="decide(true)">Duyệt và dùng tài khoản này</el-button>
        <el-button size="small" :disabled="busy" @click="decide(false)">Từ chối</el-button>
      </div>
      <p v-else class="muted">Chờ người khác có quyền duyệt.</p>
    </section>
    <section v-else class="bank-box">
      <h3>Đề xuất tài khoản mới</h3>
      <el-form label-position="top" size="small" class="bank-form" @submit.native.prevent="propose">
        <el-form-item label="Mã BIN ngân hàng (6 số, danh sách NAPAS)"><el-input v-model.trim="form.bin" maxlength="6" /></el-form-item>
        <el-form-item label="Tên ngân hàng"><el-input v-model.trim="form.bankName" maxlength="120" /></el-form-item>
        <el-form-item label="Số tài khoản"><el-input v-model.trim="form.accountNo" maxlength="30" /></el-form-item>
        <el-form-item label="Chủ tài khoản, đúng như trên sao kê"><el-input v-model.trim="form.holder" maxlength="120" /></el-form-item>
        <el-form-item label="Lý do đổi tài khoản"><el-input v-model.trim="form.note" maxlength="500" /></el-form-item>
        <el-button size="small" type="primary" native-type="submit" :disabled="busy">Gửi đề xuất</el-button>
      </el-form>
    </section>
    <h3>Lịch sử</h3>
    <el-table :data="data.history" size="small" empty-text="Chưa có lịch sử">
      <el-table-column label="Tài khoản" min-width="200"><template slot-scope="{row}">{{ row.bank_name }} <span class="mono">{{ row.account_no }}</span></template></el-table-column>
      <el-table-column label="Trạng thái" width="120"><template slot-scope="{row}"><status-text :text="{ active: 'Đang dùng', proposed: 'Chờ duyệt', retired: 'Đã thay', rejected: 'Bị từ chối' }[row.state]" /></template></el-table-column>
      <el-table-column label="Đề xuất" min-width="150"><template slot-scope="{row}">{{ row.proposed_name }}<br>{{ time(row.created_at) }}</template></el-table-column>
      <el-table-column label="Quyết định" min-width="170"><template slot-scope="{row}">{{ row.decided_name }}<span v-if="row.decision_note"><br>{{ row.decision_note }}</span></template></el-table-column>
    </el-table>
  </div>
</template>

<script>
import request from '@/utils/request'
import StatusText from '@/components/StatusText'

const local = { localErrors: true }
const blank = () => ({ bin: '', bankName: '', accountNo: '', holder: '', note: '' })

// R2.6: receiving account with two-person approval, the same flow as the plan descriptions.
export default {
  components: { StatusText },
  name: 'BankAccounts',
  props: { me: { type: Object, required: true }},
  data: () => ({ data: { active: null, proposed: null, history: [] }, form: blank(), decisionNote: '', busy: false, error: '' }),
  created() { this.load() },
  methods: {
    time(v) { return v ? new Date(v).toLocaleString('vi-VN', { hour12: false }) : '' },
    async run(work) {
      this.busy = true
      this.error = ''
      try { await work() } catch (e) { this.error = (e.response && e.response.data && e.response.data.message) || 'Không thể hoàn tất.' } finally { this.busy = false }
    },
    load() { return this.run(async() => { this.data = await request.get('/commerce/ops/bank-accounts', local) }) },
    propose() { return this.run(async() => { await request.post('/commerce/ops/bank-accounts', this.form, local); this.form = blank(); this.data = await request.get('/commerce/ops/bank-accounts', local) }) },
    decide(approve) {
      return this.run(async() => {
        await request.post('/commerce/ops/bank-accounts/' + this.data.proposed.id + '/decide', { approve, note: this.decisionNote }, local)
        this.decisionNote = ''
        this.data = await request.get('/commerce/ops/bank-accounts', local)
      })
    }
  }
}
</script>

<style scoped>
.bank-intro { color: var(--tb-muted); max-width: 760px; }
.bank-box { padding: 12px 16px; margin: 12px 0; border: 1px solid #D5DAE5; }
.bank-box h3, .bank h3 { margin: 0 0 8px; font-size: 15px; color: var(--tb-link); }
.bank dl { display: grid; grid-template-columns: 140px 1fr; gap: 4px 12px; margin: 0; }
.bank dt { color: var(--tb-muted); }
.bank dd { margin: 0; }
.bank-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
.bank-actions .el-input { max-width: 320px; }
.bank-form { max-width: 460px; }
.bank-warn { margin: 10px 0 0; }
.bank-warn strong { color: #C9461C; }
.muted { color: var(--tb-muted); }
.mono { font-family: 'IBM Plex Mono', monospace; }
</style>
