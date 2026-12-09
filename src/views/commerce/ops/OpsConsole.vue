<template>
  <section class="ops">
    <header class="ops-head">
      <div>
        <h1>Khu nội bộ</h1>
        <p v-if="me">{{ me.name }}: {{ roleText }}</p>
      </div>
      <div class="ops-head-actions">
        <staff-bell v-if="me" @open="openTab" @arrived="refreshOverview" />
        <el-button size="small" icon="el-icon-refresh" :loading="busy" @click="refresh">Tải lại</el-button>
      </div>
    </header>

    <el-alert v-if="denied" type="error" :closable="false" title="Tài khoản không có quyền vận hành." show-icon />
    <el-alert v-if="error" type="error" :closable="true" :title="error" show-icon @close="error=''" />

    <template v-if="me">
      <div class="ops-queues" data-testid="ops-overview">
        <button v-for="q in visibleQueues" :key="q.key" type="button" :class="['queue', {late: q.late > 0, active: tab === q.key}]" :data-queue="q.key" @click="openTab(q.key)">
          <span class="queue-name">{{ QUEUES[q.key] }}</span>
          <strong class="num">{{ q.count }}</strong>
          <span v-if="q.late > 0" class="queue-late">{{ q.late }} quá mục tiêu</span>
          <span v-else class="queue-target">{{ targetText(q.targetMinutes) }}</span>
          <span v-if="q.oldest" class="queue-age">Cũ nhất {{ ageText(minutesSince(q.oldest)) }}</span>
        </button>
      </div>

      <el-tabs v-model="tab" class="ops-tabs" @tab-click="loadTab">
        <el-tab-pane v-if="allowed('payments')" :label="paymentsCount ? 'Thanh toán (' + paymentsCount + ')' : 'Thanh toán'" name="payments">
          <payments-tab ref="payments" :me="me" @count="paymentsCount = $event">
            <template #review>
              <el-table :data="receipts" size="small" empty-text="Không có giao dịch chờ đối soát" data-testid="ops-receipts">
                <el-table-column label="Nhận lúc" width="150"><template slot-scope="{row}">{{ time(row.received_at) }}</template></el-table-column>
                <el-table-column label="Nguồn, tham chiếu" min-width="150"><template slot-scope="{row}">{{ row.source }}<br><span class="mono">{{ row.reference }}</span></template></el-table-column>
                <el-table-column label="Số tiền" width="120" align="right"><template slot-scope="{row}"><span class="num">{{ money(row.amount) }}</span></template></el-table-column>
                <el-table-column label="Nội dung chuyển khoản" prop="memo" min-width="160" />
                <el-table-column label="Lý do giữ lại" min-width="180"><template slot-scope="{row}">{{ row.reason }}<span v-if="row.transfer_code"><br>Đơn {{ row.transfer_code }}, còn phải thu {{ money(row.order_left) }}</span></template></el-table-column>
                <el-table-column label="Xử lý" min-width="260">
                  <template slot-scope="{row}">
                    <div v-if="row.case_id" class="case">
                      <p>{{ row.case_action==='allocate' ? 'Đề xuất ghi vào đơn ' + row.case_code : 'Đề xuất hoàn tiền' }}. Căn cứ: {{ row.case_evidence }}</p>
                      <template v-if="me.canApprove && row.case_by !== me.uid">
                        <el-button size="mini" type="primary" :disabled="busy" @click="decideReceipt(row.case_id, true)">Duyệt</el-button>
                        <el-button size="mini" :disabled="busy" @click="decideReceipt(row.case_id, false)">Từ chối</el-button>
                      </template>
                      <span v-else class="muted">Chờ người khác duyệt</span>
                    </div>
                    <el-button v-else size="mini" :disabled="busy" @click="openProposal(row)">Đề xuất xử lý</el-button>
                  </template>
                </el-table-column>
              </el-table>
            </template>
          </payments-tab>
        </el-tab-pane>

        <el-tab-pane v-if="allowed('activations')" label="Kích hoạt" name="activations">
          <el-table :data="activations" size="small" empty-text="Không có đơn chờ kích hoạt" data-testid="ops-activations">
            <el-table-column label="Mã đơn" width="120"><template slot-scope="{row}"><span class="mono">{{ row.transfer_code }}</span></template></el-table-column>
            <el-table-column label="Không gian" prop="workspace_name" min-width="160" />
            <el-table-column label="Gói" min-width="140"><template slot-scope="{row}">{{ row.plan }}, {{ row.months }} tháng ({{ kindText(row.kind) }})</template></el-table-column>
            <el-table-column label="Đủ tiền lúc" width="150"><template slot-scope="{row}">{{ time(row.paid_at) }}</template></el-table-column>
            <el-table-column label="Hiệu lực" width="150"><template slot-scope="{row}">{{ row.effective_at ? time(row.effective_at) : 'Ngay khi đủ tiền' }}</template></el-table-column>
            <el-table-column label="Tình trạng" min-width="200">
              <template slot-scope="{row}">
                <span v-if="row.recovery_hold">Chờ xác nhận khôi phục dữ liệu</span>
                <span v-else-if="isLate(row.paid_at, target('activations'))" class="late">Chậm {{ ageText(minutesSince(row.paid_at)) }}</span>
                <span v-else>Đang chờ</span>
                <p v-if="retryMessage[row.id]" class="muted">{{ retryMessage[row.id] }}</p>
              </template>
            </el-table-column>
            <el-table-column width="110"><template slot-scope="{row}"><el-button size="mini" :disabled="busy" @click="retry(row.id)">Thử lại</el-button></template></el-table-column>
          </el-table>
        </el-tab-pane>

        <el-tab-pane v-if="allowed('invoices')" label="Hóa đơn" name="invoices">
          <p class="tab-help">Chưa kết nối nhà cung cấp hóa đơn điện tử: phát hành trên trang của nhà cung cấp rồi bấm Ghi nhận đã phát hành. Thông tin đã ghi nhận sửa được trong 24 giờ.</p>
          <el-table :data="invoices" size="small" empty-text="Không có hóa đơn chờ phát hành" data-testid="ops-invoices">
            <el-table-column type="expand"><template slot-scope="{row}"><order-mail-log :order-id="row.order_id" /></template></el-table-column>
            <el-table-column label="Mã đơn" width="120"><template slot-scope="{row}"><span class="mono">{{ row.transfer_code }}</span></template></el-table-column>
            <el-table-column label="Bên mua" min-width="200"><template slot-scope="{row}">{{ row.buyer_name }}<br><span class="mono">{{ row.buyer_tax }}</span> {{ row.email }}</template></el-table-column>
            <el-table-column label="Tổng" width="120" align="right"><template slot-scope="{row}"><span class="num">{{ money(row.total) }}</span></template></el-table-column>
            <el-table-column label="Chờ từ" width="150"><template slot-scope="{row}">{{ time(row.created_at) }}</template></el-table-column>
            <el-table-column label="Trạng thái" min-width="190">
              <template slot-scope="{row}">
                <span v-if="row.state==='issued'">Đã ghi nhận {{ row.series }} số {{ row.number }}<br><span class="muted">{{ row.issued_by_name }}, {{ time(row.recorded_at) }}</span></span>
                <span v-else :class="{late: row.state==='error'}">{{ row.state==='error' ? 'Nhà cung cấp báo lỗi' : 'Đang chờ phát hành' }}</span>
              </template>
            </el-table-column>
            <el-table-column min-width="220">
              <template slot-scope="{row}">
                <el-button v-if="row.state==='issued'" size="mini" :disabled="busy" @click="issuing=row">Sửa</el-button>
                <el-button v-else size="mini" type="primary" :disabled="busy" data-testid="invoice-issue" @click="issuing=row">Ghi nhận đã phát hành</el-button>
                <el-button v-if="row.state==='error'" size="mini" :disabled="busy" @click="requeue(row.order_id)">Gửi lại</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <el-tab-pane v-if="allowed('requests')" label="Yêu cầu" name="requests">
          <el-table :data="requests" size="small" empty-text="Không có yêu cầu đang mở" data-testid="ops-requests">
            <el-table-column label="Nhận lúc" width="150"><template slot-scope="{row}">{{ time(row.created_at) }}</template></el-table-column>
            <el-table-column label="Loại" width="150"><template slot-scope="{row}">{{ REQUEST_KINDS[row.kind] || row.kind }}</template></el-table-column>
            <el-table-column label="Khách" min-width="180"><template slot-scope="{row}">{{ row.workspace_name || 'Khách chưa đăng ký' }}<br>{{ row.email }}<span v-if="row.plan">, gói {{ row.plan }}</span></template></el-table-column>
            <el-table-column label="Nội dung" prop="description" min-width="220" />
            <el-table-column label="Trạng thái" width="110"><template slot-scope="{row}">{{ row.state==='open' ? 'Mới' : 'Đang xử lý' }}</template></el-table-column>
            <el-table-column label="Xử lý" min-width="240">
              <template slot-scope="{row}">
                <el-button v-if="row.state==='open'" size="mini" :disabled="busy" @click="step(row, 'working')">Nhận xử lý</el-button>
                <template v-else-if="row.kind==='retention'">
                  <el-button v-if="can('legal')" size="mini" :disabled="busy" @click="openRecover(row)">Xác nhận khôi phục</el-button>
                </template>
                <template v-else-if="row.kind==='handover'">
                  <el-button v-if="can('legal')" size="mini" :disabled="busy" @click="openHandover(row)">Bàn giao sổ</el-button>
                </template>
                <el-button v-else size="mini" :disabled="busy" @click="openResolve(row)">Đóng yêu cầu</el-button>
                <el-button v-if="row.kind==='change' && row.workspace && can('sales')" size="mini" :disabled="busy" @click="openQuote(row)">Lập báo giá</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <el-tab-pane v-if="allowed('books')" label="Mở sổ" name="books">
          <book-queue :rows="books" :me="me" :busy="busy" @run="runAction" @decide="openBook" />
        </el-tab-pane>

        <el-tab-pane v-if="allowed('quotes')" label="Báo giá" name="quotes">
          <div v-if="can('sales')" class="toolbar"><el-button size="small" @click="openQuote(null)">Lập báo giá</el-button></div>
          <el-table :data="quotes" size="small" empty-text="Chưa có báo giá" data-testid="ops-quotes">
            <el-table-column label="Lập lúc" width="150"><template slot-scope="{row}">{{ time(row.created_at) }}</template></el-table-column>
            <el-table-column label="Không gian" prop="workspace_name" min-width="160" />
            <el-table-column label="Nội dung" min-width="200"><template slot-scope="{row}">{{ row.kind==='addon' ? 'Mua thêm' : 'Đổi gói' }} {{ row.from_plan }} sang {{ row.to_plan }}, {{ row.units }} đơn vị, {{ row.seats }} người dùng</template></el-table-column>
            <el-table-column label="Tổng" width="120" align="right"><template slot-scope="{row}"><span class="num">{{ money(row.total) }}</span></template></el-table-column>
            <el-table-column label="Trạng thái" width="120"><template slot-scope="{row}">{{ QUOTE_STATES[row.state] }}</template></el-table-column>
            <el-table-column min-width="170">
              <template slot-scope="{row}">
                <el-button v-if="row.state==='draft' && can('sales_approver') && row.prepared_by !== me.uid" size="mini" type="primary" :disabled="busy" @click="quoteAction(row.id, 'approve')">Duyệt và gửi</el-button>
                <span v-else-if="row.state==='draft'" class="muted">Chờ người khác duyệt</span>
                <el-button v-if="['draft','sent'].includes(row.state) && can('sales')" size="mini" :disabled="busy" @click="quoteAction(row.id, 'withdraw')">Rút</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <el-tab-pane v-if="allowed('plancopy')" label="Mô tả gói" name="plancopy" lazy>
          <plan-copy-editor :me="me" />
        </el-tab-pane>

        <el-tab-pane v-if="allowed('mail')" label="Mẫu thư" name="mail" lazy>
          <mail-templates />
        </el-tab-pane>

        <el-tab-pane v-if="allowed('bank')" label="Tài khoản nhận tiền" name="bank" lazy>
          <bank-accounts :me="me" />
        </el-tab-pane>

        <el-tab-pane v-if="allowed('unitadmins')" label="Quản trị đơn vị" name="unitadmins" lazy>
          <unit-admins />
        </el-tab-pane>

        <el-tab-pane v-if="allowed('staff')" label="Nhân viên" name="staff" lazy>
          <staff-members :me="me" />
        </el-tab-pane>

        <el-tab-pane label="Khách hàng" name="customers" lazy>
          <customer-lookup />
        </el-tab-pane>

        <el-tab-pane label="Nhật ký" name="log">
          <el-table :data="log" size="small" empty-text="Chưa có thao tác" data-testid="ops-log">
            <el-table-column label="Lúc" width="150"><template slot-scope="{row}">{{ time(row.at) }}</template></el-table-column>
            <el-table-column label="Người làm" prop="actor_name" width="160" />
            <el-table-column label="Thao tác" prop="action" width="160" />
            <el-table-column label="Đối tượng" min-width="200"><template slot-scope="{row}"><span class="mono">{{ row.ref }}</span></template></el-table-column>
            <el-table-column label="Chi tiết" prop="detail" min-width="240" />
          </el-table>
        </el-tab-pane>
      </el-tabs>
    </template>

    <el-dialog :visible.sync="form.open" :title="form.title" width="520px" append-to-body>
      <el-form label-position="top" size="small" @submit.native.prevent>
        <template v-if="form.kind==='receipt'">
          <el-form-item label="Cách xử lý">
            <el-radio-group v-model="form.action">
              <el-radio label="allocate">Ghi vào đơn</el-radio>
              <el-radio label="refund">Hoàn tiền cho người chuyển</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item v-if="form.action==='allocate'" label="Mã chuyển khoản của đơn"><el-input v-model="form.transferCode" placeholder="TB..." /></el-form-item>
        </template>
        <template v-if="form.kind==='book' && !form.approve">
          <el-form-item label="Lý do không duyệt (khách đọc được)">
            <el-select v-model="form.declineCode" placeholder="Chọn lý do" data-testid="book-decline-reason">
              <el-option v-for="r in declineReasons" :key="r.code" :label="r.label" :value="r.code" />
            </el-select>
            <p v-if="declineMessage" class="muted reason">Khách sẽ đọc: {{ declineMessage }}</p>
            <p v-else-if="form.declineCode==='other'" class="muted reason">Khách sẽ đọc nguyên văn căn cứ bạn ghi bên dưới.</p>
          </el-form-item>
        </template>
        <template v-if="form.kind==='handover'">
          <el-form-item label="Mã yêu cầu của bên nhận"><el-input v-model="form.receivingCase" /></el-form-item>
          <el-form-item label="MST sổ bàn giao"><el-input v-model="form.mst" /></el-form-item>
        </template>
        <template v-if="form.kind==='quote'">
          <el-form-item label="Mã không gian"><el-input v-model="form.workspace" /></el-form-item>
          <el-form-item label="Loại">
            <el-radio-group v-model="form.quoteKind"><el-radio label="change">Đổi gói</el-radio><el-radio label="addon">Mua thêm</el-radio></el-radio-group>
          </el-form-item>
          <el-form-item label="Gói đích">
            <el-select v-model="form.toPlan"><el-option v-for="p in PLANS" :key="p" :label="p" :value="p" /></el-select>
          </el-form-item>
          <el-form-item label="Số tháng thêm (0 là giữ ngày kết thúc hiện tại)">
            <el-select v-model="form.months"><el-option v-for="m in [0,1,6,12]" :key="m" :label="m + ' tháng'" :value="m" /></el-select>
          </el-form-item>
          <el-form-item label="Ngày hiệu lực"><el-date-picker v-model="form.effectiveAt" type="datetime" /></el-form-item>
          <el-form-item label="Dòng báo giá">
            <div v-for="(line, i) in form.lines" :key="i" class="quote-line">
              <el-input v-model="line.label" placeholder="Nội dung" />
              <el-input-number v-model="line.amount" :min="0" :step="10000" controls-position="right" />
              <el-select v-model="line.taxBps" class="tax"><el-option label="Không thuế" :value="0" /><el-option label="VAT 8%" :value="800" /><el-option label="VAT 10%" :value="1000" /></el-select>
            </div>
            <el-button size="mini" @click="form.lines.push({label:'',amount:0,taxBps:0})">Thêm dòng</el-button>
          </el-form-item>
        </template>
        <el-form-item :label="form.noteLabel"><el-input v-model="form.note" type="textarea" :rows="3" /></el-form-item>
      </el-form>
      <span slot="footer">
        <el-button size="small" @click="form.open=false">Hủy</el-button>
        <el-button size="small" type="primary" :disabled="busy || (form.kind==='book' && !form.approve && !form.declineCode)" @click="submit">{{ form.submit }}</el-button>
      </span>
    </el-dialog>
    <issue-invoice-dialog :row="issuing" @close="issuing=null" @saved="invoiceSaved" />
  </section>
</template>

<script>
import request from '@/utils/request'
import { QUEUES, REQUEST_KINDS, ageText, isLate, minutesSince, targetText } from './queues'
import PlanCopyEditor from './PlanCopyEditor'
import MailTemplates from './MailTemplates'
import PaymentsTab from './PaymentsTab'
import BankAccounts from './BankAccounts'
import UnitAdmins from './UnitAdmins'
import OrderMailLog from './OrderMailLog'
import IssueInvoiceDialog from './IssueInvoiceDialog'
import StaffBell from './StaffBell'
import BookQueue from './BookQueue'
import StaffMembers from './StaffMembers'
import CustomerLookup from './CustomerLookup'

const local = { localErrors: true }
const QUOTE_STATES = { draft: 'Nháp', sent: 'Đã gửi khách', accepted: 'Khách đã chấp thuận', expired: 'Hết hạn', withdrawn: 'Đã rút' }
const PLANS = ['Mini', 'Basic', 'Pro', 'Partner']
// Overview cards and old links name queues; reconciliation now lives in the Payments tab (spec R4.1).
const TABS = ['payments', 'activations', 'invoices', 'requests', 'books', 'quotes', 'plancopy', 'mail', 'bank', 'unitadmins', 'staff', 'customers', 'log']
// Spec P4: the roles that open each tab and queue card. The server checks the same roles on every call.
export const TAB_ROLES = {
  payments: ['ops'], receipts: ['ops'], activations: ['ops'], invoices: ['finance', 'ops'], requests: ['ops', 'sales', 'legal'],
  books: ['legal'], quotes: ['sales', 'admin'], plancopy: ['admin', 'sales'], mail: ['admin'], bank: ['admin', 'ops_approver'],
  unitadmins: ['legal'], staff: ['admin'], customers: null, log: null
}
const ROLE_NAMES = { admin: 'Quản trị hệ thống', ops: 'Vận hành thanh toán', ops_approver: 'Duyệt thanh toán', sales: 'Kinh doanh',
  sales_approver: 'Duyệt báo giá', legal: 'Pháp chế', finance: 'Kế toán nội bộ' }
function tabFor(name) { return name === 'receipts' ? 'payments' : TABS.includes(name) ? name : 'payments' }
const blank = () => ({ open: false, kind: '', title: '', submit: '', noteLabel: 'Căn cứ xử lý', note: '', row: null, approve: true,
  action: 'allocate', transferCode: '', declineCode: '', receivingCase: '', mst: '', workspace: '', requestId: null, quoteKind: 'change',
  toPlan: 'Pro', months: 0, effectiveAt: new Date(), lines: [{ label: '', amount: 0, taxBps: 0 }] })

export default {
  name: 'OpsConsole',
  components: { PlanCopyEditor, MailTemplates, PaymentsTab, BankAccounts, UnitAdmins, OrderMailLog, IssueInvoiceDialog, StaffBell, BookQueue, StaffMembers, CustomerLookup },
  props: { staff: { type: Object, default: null }},
  data() {
    return { QUEUES, REQUEST_KINDS, QUOTE_STATES, PLANS, me: this.staff, denied: false, error: '', busy: false, tab: tabFor(this.$route.query.tab), paymentsCount: 0,
      overview: [], receipts: [], activations: [], invoices: [], requests: [], books: [], quotes: [], log: [],
      retryMessage: {}, form: blank(), issuing: null, declineReasons: [] }
  },
  computed: {
    visibleQueues() { return this.overview.filter(q => this.allowed(q.key)) },
    roleText() {
      const roles = (this.me && this.me.roles) || []
      // An approver role includes its base role; name only the approver.
      return roles.filter(r => !(r === 'ops' && roles.includes('ops_approver')) && !(r === 'sales' && roles.includes('sales_approver')))
        .map(r => ROLE_NAMES[r] || r).join(', ')
    },
    declineMessage() {
      const r = this.declineReasons.find(x => x.code === this.form.declineCode)
      return r ? r.message : ''
    }
  },
  async created() {
    if (!this.me) {
      try {
        this.me = await request.get('/commerce/ops/me', local)
      } catch (e) {
        this.denied = true
        return
      }
    }
    if (!this.allowed(this.tab)) this.tab = TABS.find(t => this.allowed(t))
    await this.refresh()
  },
  methods: {
    ageText, isLate, minutesSince, targetText, tabFor,
    can(...roles) { return Boolean(this.me && (this.me.roles || []).some(r => roles.includes(r))) },
    allowed(tab) { const roles = TAB_ROLES[tab]; return roles === null || (roles !== undefined && this.can(...roles)) },
    runAction(work) { return this.run(async() => { const message = await work(); await this.after(message) }) },
    money(v) { return Number(v || 0).toLocaleString('vi-VN') + ' đ' },
    time(v) { return v ? new Date(v).toLocaleString('vi-VN', { hour12: false }) : '' },
    kindText(k) { return { new: 'mua mới', renew: 'gia hạn', change: 'đổi gói', addon: 'mua thêm' }[k] || k },
    target(key) { const q = this.overview.find(x => x.key === key); return q ? q.targetMinutes : 0 },
    async run(work) {
      if (this.busy) return
      this.busy = true
      this.error = ''
      try { await work() } catch (e) { this.error = (e.response && e.response.data && e.response.data.message) || 'Không thể hoàn tất. Tải lại và kiểm tra trạng thái.' } finally { this.busy = false }
    },
    refresh() { return this.run(async() => { this.overview = await request.get('/commerce/ops/overview', local); await this.fetchTab() }) },
    async refreshOverview() { try { this.overview = await request.get('/commerce/ops/overview', local) } catch (e) { /* next refresh */ } },
    openTab(name) { const tab = tabFor(name); if (this.allowed(tab)) { this.tab = tab; this.loadTab() } },
    async invoiceSaved(message) { this.issuing = null; await this.run(() => this.after(message)) },
    loadTab() { return this.run(() => this.fetchTab()) },
    async fetchTab() {
      // These tabs load their own data; the Payments tab also shows the reconciliation queue.
      if (['plancopy', 'mail', 'bank', 'unitadmins', 'staff', 'customers'].includes(this.tab)) return
      if (this.tab === 'payments') {
        this.receipts = await request.get('/commerce/ops/receipts', local)
        if (this.$refs.payments) await this.$refs.payments.load()
        return
      }
      const paths = { activations: 'activations', invoices: 'invoices', requests: 'requests', books: 'book-reviews', quotes: 'quotes', log: 'log' }
      this[this.tab] = await request.get('/commerce/ops/' + paths[this.tab], local)
    },
    async after(message) {
      this.form.open = false
      this.$message.success(message)
      this.overview = await request.get('/commerce/ops/overview', local)
      await this.fetchTab()
    },
    dialog(kind, title, submit, extra = {}) { this.form = { ...blank(), kind, title, submit, open: true, ...extra } },
    openProposal(row) { this.dialog('receipt', 'Đề xuất xử lý giao dịch ' + row.reference, 'Gửi đề xuất', { row, transferCode: row.transfer_code || '' }) },
    openResolve(row) { this.dialog('resolve', 'Đóng yêu cầu', 'Đóng yêu cầu', { row, noteLabel: 'Kết quả xử lý' }) },
    openRecover(row) { this.dialog('recover', 'Xác nhận khôi phục dữ liệu', 'Xác nhận', { row, noteLabel: 'Bằng chứng đã kiểm tra bản khôi phục' }) },
    openHandover(row) { this.dialog('handover', 'Bàn giao sổ giữa hai không gian', 'Bàn giao', { row }) },
    async openBook(row, approve) {
      if (!approve && !this.declineReasons.length) {
        try { this.declineReasons = await request.get('/commerce/ops/book-reviews/reasons', local) } catch (e) { this.error = 'Không tải được danh sách lý do.'; return }
      }
      this.dialog('book', (approve ? 'Mở sổ cho ' : 'Không duyệt mở sổ ') + row.mst, approve ? 'Mở sổ' : 'Không duyệt', { row, approve, noteLabel: 'Căn cứ kiểm tra (nội bộ)' })
    },
    openQuote(row) { this.dialog('quote', 'Lập báo giá', 'Lưu nháp', { workspace: row ? row.workspace : '', requestId: row ? row.id : null, noteLabel: 'Ghi chú nội bộ' }) },
    decideReceipt(id, approve) { return this.run(async() => { await request.post('/commerce/ops/receipts/cases/' + id, { approve }, local); await this.after(approve ? 'Đã duyệt đề xuất.' : 'Đã từ chối đề xuất.') }) },
    retry(id) {
      return this.run(async() => {
        const r = await request.post('/commerce/ops/activations/' + id + '/retry', {}, local)
        this.$set(this.retryMessage, id, r.done ? '' : r.message)
        await this.after(r.done ? 'Đã kích hoạt.' : 'Chưa kích hoạt được.')
      })
    },
    requeue(id) { return this.run(async() => { await request.post('/commerce/ops/invoices/' + id + '/requeue', {}, local); await this.after('Đã đưa hóa đơn vào hàng gửi lại.') }) },
    step(row, state, note = '') { return this.run(async() => { await request.post('/commerce/ops/requests/' + row.id, { state, note }, local); await this.after('Đã cập nhật yêu cầu.') }) },
    quoteAction(id, action) { return this.run(async() => { await request.post('/commerce/ops/quotes/' + id + '/' + action, {}, local); await this.after(action === 'approve' ? 'Đã duyệt và gửi khách.' : 'Đã rút báo giá.') }) },
    submit() {
      const f = this.form
      const base = '/commerce/ops/'
      const send = {
        receipt: () => request.post(base + 'receipts/propose', { source: f.row.source, reference: f.row.reference, action: f.action, transferCode: f.transferCode, evidence: f.note }, local),
        resolve: () => request.post(base + 'requests/' + f.row.id, { state: 'resolved', note: f.note }, local),
        recover: () => request.post(base + 'requests/' + f.row.id + '/recover', { evidence: f.note }, local),
        handover: () => request.post(base + 'requests/' + f.row.id + '/handover', { receivingCase: f.receivingCase, mst: f.mst, evidence: f.note }, local),
        book: () => request.post(base + 'book-reviews/' + f.row.id, { approve: f.approve, evidence: f.note, declineCode: f.approve ? null : f.declineCode }, local),
        quote: () => request.post(base + 'quotes', { workspace: f.workspace, requestId: f.requestId, kind: f.quoteKind, toPlan: f.toPlan, months: f.months,
          effectiveAt: new Date(f.effectiveAt).toISOString(), lines: f.lines.filter(l => l.label) }, local)
      }[f.kind]
      return this.run(async() => { await send(); await this.after('Đã lưu.') })
    }
  }
}
</script>

<style scoped>
.ops { padding: 24px; color: #101828; }
.ops-head { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 16px; }
.ops-head h1 { margin: 0; font-size: 22px; color: #1B2E6E; }
.ops-head p { margin: 4px 0 0; color: #3D4659; }
.ops-queues { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; margin: 16px 0; }
.queue { display: flex; flex-direction: column; gap: 4px; text-align: left; padding: 12px 14px; background: #fff; border: 1px solid #D5DAE5; border-top: 3px solid #1B2E6E; border-radius: 4px; cursor: pointer; font: inherit; color: inherit; }
.queue.active { background: #F3F5FA; }
.queue.late { border-top-color: #EF5A24; }
.queue strong { font-size: 26px; color: #1B2E6E; }
.queue-name { font-weight: 600; }
.queue-late, .late { color: #C9461C; font-weight: 600; }
.queue-target, .queue-age, .muted { color: #3D4659; font-size: 12px; }
.mono { font-family: 'IBM Plex Mono', monospace; }
.num { font-variant-numeric: tabular-nums; }
.case p { margin: 0 0 6px; }
.toolbar { margin-bottom: 8px; }
.ops-head-actions { display: flex; gap: 8px; align-items: center; }
.tab-help { margin: 0 0 10px; color: #3D4659; font-size: 13px; }
.reason { margin: 6px 0 0; line-height: 1.5; }
.quote-line { display: grid; grid-template-columns: 1fr 150px 120px; gap: 6px; margin-bottom: 6px; }
/* The tab row is the console's main navigation. Like the sidebar, the open tab is an ink-blue fill with a seal-orange rule. */
.ops-tabs ::v-deep > .el-tabs__header { margin: 0 0 18px; background: #E8ECF5; border: 1px solid #D5DAE5; border-radius: 4px; padding: 4px; }
.ops-tabs ::v-deep > .el-tabs__header .el-tabs__nav-wrap { margin-bottom: 0; }
.ops-tabs ::v-deep > .el-tabs__header .el-tabs__nav-wrap::after,
.ops-tabs ::v-deep > .el-tabs__header .el-tabs__active-bar { display: none; }
.ops-tabs ::v-deep > .el-tabs__header .el-tabs__item.is-top,
.ops-tabs ::v-deep > .el-tabs__header .el-tabs__item.is-top:nth-child(2),
.ops-tabs ::v-deep > .el-tabs__header .el-tabs__item.is-top:last-child {
  height: 42px; line-height: 42px; padding: 0 18px; margin-right: 4px; border-radius: 4px;
  font-size: 15px; font-weight: 500; color: #13235A;
}
.ops-tabs ::v-deep > .el-tabs__header .el-tabs__item.is-top:hover { background: #fff; color: #1B2E6E; }
.ops-tabs ::v-deep > .el-tabs__header .el-tabs__item.is-top.is-active {
  background: #1B2E6E; color: #fff; font-weight: 700; box-shadow: inset 0 -3px 0 #EF5A24;
}
.ops-tabs ::v-deep > .el-tabs__header .el-tabs__item.is-top:focus-visible { outline: 2px solid #EF5A24; outline-offset: 1px; }
</style>
