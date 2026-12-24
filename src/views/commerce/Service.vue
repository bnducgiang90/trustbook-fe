<template>
  <main class="svc">
    <service-header
      :spaces="spaces"
      :signup="signup"
      :selected="selected"
      :busy="busy"
      :notices="details && details.notices || []"
      :read-until="details && details.readUntil || null"
      @select="pickSpace"
      @create="createSpace"
      @read="readNotices"
      @order="goOrder"
    />
    <p v-if="error" class="svc-error" role="alert"><strong>Chưa xong.</strong> {{ error }}</p>
    <section v-if="busy && (!loaded || (selected && !details))" class="svc-loading" role="status">
      <i class="el-icon-loading" aria-hidden="true" />
      <div><strong>Đang tải thông tin dịch vụ</strong><span>Không gian làm việc, gói đang dùng, đơn hàng và thanh toán.</span></div>
    </section>
    <start-steps />
    <checkout-form
      v-if="signupForm"
      ref="signup"
      signup
      :offers="offers"
      :initial-plan="plan"
      :initial-months="months"
      :profile="details && details.profile"
      :busy="busy"
      @submit="place"
      @trial="trial"
    />
    <section v-if="$route.query.invite" class="svc-invite"><h2>Lời mời tham gia không gian</h2>
      <button type="button" class="svc-btn" :disabled="busy" @click="accept">Nhận lời mời bằng tài khoản hiện tại</button>
    </section>
    <template v-if="space && details">
      <plan-status
        :space="space"
        :usage="details.usage || null"
        :trial-info="activeTrialInfo"
        :progress="trialProgress"
        :pending-activation-order="pendingActivationOrder"
        :extension-notice="trialExtensionNotice"
        :can-bill="canBill"
        :has-open-order="Boolean(openOrder)"
        @renew="openCheckout"
        @choose="openCheckout"
        @change="requestChange"
        @extend-trial="extendTrial"
        @change-trial-plan="openTrialPlanSwitch"
        @sample="openTrialSample"
      />
      <section v-if="space.trial && switchingTrialPlan" class="svc-invite" data-testid="trial-plan-switch-box">
        <h2>Đổi gói dùng thử (tối đa một lần, giữ nguyên ngày hết hạn)</h2>
        <div class="svc-orders__bar">
          <label>Chọn gói đích
            <select v-model="targetTrialPlan" data-testid="trial-plan-select">
              <option v-for="p in ['Mini', 'Basic', 'Pro', 'Partner']" :key="p" :value="p" :disabled="p === space.plan">{{ p }}</option>
            </select>
          </label>
          <button type="button" class="svc-btn" :disabled="busy || !targetTrialPlan || targetTrialPlan === space.plan" data-testid="trial-plan-confirm" @click="submitTrialPlan">Xác nhận đổi gói</button>
          <button type="button" class="svc-btn svc-btn--ghost" :disabled="busy" @click="switchingTrialPlan = false">Hủy</button>
        </div>
      </section>
      <section v-if="space.trial && trialProgress" class="svc-invite" data-testid="trial-progress-card">
        <h2>Tiến độ dùng thử ({{ trialMilestonesDone }}/{{ trialProgress.milestonesTotal || 5 }} mốc)</h2>
        <p v-if="trialNextStep(trialProgress)">Bước tiếp theo: <strong>{{ trialNextStep(trialProgress) }}</strong></p>
        <ul v-if="Array.isArray(trialProgress.items) && trialProgress.items.length" data-testid="trial-milestone-items">
          <li v-for="item in trialProgress.items" :key="item.key">
            <strong>{{ item.done ? '[Xong]' : '[Chưa]' }}</strong> {{ trialItemLabel(item) }}
          </li>
        </ul>
        <div v-if="showTrialOnboardingGuide" class="svc-trial-guide" data-testid="trial-onboarding-guidance">
          <p>Đầu mối hướng dẫn triển khai cho gói {{ space.plan }} đã sẵn sàng. Chỉ truyền tên gói, không gửi dữ liệu sổ kế toán.</p>
          <div class="svc-orders__bar">
            <router-link :to="trialSalesRoute" class="svc-btn" data-testid="trial-progress-sales-link">Mở hướng dẫn qua tư vấn (30 phút)</router-link>
            <router-link to="/huong-dan/bat-dau" class="svc-btn svc-btn--ghost" data-testid="trial-progress-doc-link">Xem tài liệu onboarding</router-link>
          </div>
        </div>
        <details>
          <summary>7 mốc thông báo dùng thử trong ứng dụng</summary>
          <ul>
            <li v-for="m in TRIAL_IN_APP_MILESTONES" :key="m.key"><strong>{{ m.offset }}</strong>: {{ m.title }}</li>
          </ul>
        </details>
      </section>
      <service-tabs v-if="space.role !== 'member'" @change="tabChanged">
        <template #orders>
          <div class="svc-orders">
            <div class="svc-orders__bar"><button type="button" class="svc-btn svc-btn--ghost" :disabled="busy" @click="reload">Kiểm tra trạng thái</button></div>
            <pending-payment
              v-if="openOrder"
              :workspace="selected"
              :order="openOrder"
              :claims="details.claims || []"
              :company="company"
              :can-bill="canBill"
              :busy="busy"
              :gateway-enabled="gatewayEnabled"
              @claim="openClaim"
              @cancel="cancel"
              @gateway="gateway"
            />
            <checkout-form
              v-else-if="showCheckout"
              ref="checkout"
              :key="'checkout-' + selected + '-' + checkoutKey"
              :offers="offers"
              :initial-plan="space.plan || plan"
              :initial-months="months"
              :renewing="Boolean(space.plan)"
              :profile="details.profile"
              :busy="busy"
              :closable="Boolean(space.plan)"
              @submit="place"
              @close="checkoutOpen = false"
            />
            <section v-if="latestClosed" class="svc-latest" aria-label="Đơn gần nhất">
              <order-detail
                :workspace="selected"
                :order="latestClosed"
                :details="details"
                :can-recreate="canBill && !openOrder"
                @recreate="recreate"
                @reconcile="reconcile"
              />
            </section>
            <order-history :orders="details.orders" :highlight="drawerOrder ? drawerOrder.id : ''" @open="openOrderDetail" />
          </div>
        </template>
        <template #units><units-tab /></template>
        <template #members><members-tab /></template>
        <template #support><support-tab /></template>
      </service-tabs>
      <units-tab v-else />
    </template>
    <claim-dialog :visible="Boolean(claimOrder)" :workspace="selected" :order="claimOrder" @close="claimOrder = null" @sent="claimSent" />
    <el-drawer :visible.sync="drawer" :title="drawerOrder ? 'Đơn ' + drawerOrder.transfer_code : ''" :size="drawerSize" append-to-body>
      <div class="svc-drawer">
        <order-detail
          v-if="drawerOrder && details"
          :workspace="selected"
          :order="drawerOrder"
          :details="details"
          :can-recreate="canBill && !openOrder"
          @recreate="recreate"
          @reconcile="reconcile"
        />
      </div>
    </el-drawer>
  </main>
</template>
<script>
import { verifyUnitEntry } from '@/utils/unit-switch'
import request from '@/utils/request'
import { setUnit, unassigned, defaultYear } from '@/utils/work-unit'
import { money, quote, solutions } from './offers'
import { usageLevel } from './billing/rules'
import { parseCostError } from '@/views/portal/stock-cost'
import {
  TRIAL_IN_APP_MILESTONES,
  findBlockingOrder,
  isPaidPendingActivation,
  parseTrialError,
  trialPhase,
  requestTrialExtension,
  changeTrialPlan,
  fetchTrialProgress,
  trialNextStep,
  trialItemLabel
} from './trial/trial-policy'
import { switchSampleMode } from './trial/sample-context'
import { SERVER_ERROR_TEXT, isServerError } from '@/utils/server-error'
import ServiceHeader from './service/ServiceHeader'
import StartSteps from './service/StartSteps'
import PlanStatus from './service/PlanStatus'
import ServiceTabs, { replaceQuery } from './service/ServiceTabs'
import CheckoutForm from './service/CheckoutForm'
import PendingPayment from './service/PendingPayment'
import ClaimDialog from './service/ClaimDialog'
import OrderHistory from './service/OrderHistory'
import OrderDetail from './service/OrderDetail'
import UnitsTab from './service/UnitsTab'
import MembersTab from './service/MembersTab'
import SupportTab from './service/SupportTab'
import { date as day, orderTitle as titleOf, time as clock } from './service/format'
const local = { localErrors: true }
export default {
  components: { ServiceHeader, StartSteps, PlanStatus, ServiceTabs, CheckoutForm, PendingPayment, ClaimDialog, OrderHistory, OrderDetail, UnitsTab, MembersTab, SupportTab },
  // The tab components read the shared state and call the methods of this page.
  provide() { return { svc: this } },
  data() {
    return { busy: false, error: '', loaded: false, noUnit: unassigned(), spaces: [], selected: this.$route.query.workspace || '', name: '', details: null, offers: [], books: [],
      plan: this.$route.query.plan || 'Basic', months: [1, 6, 12].includes(Number(this.$route.query.months)) ? Number(this.$route.query.months) : 1,
      buyer: '', taxCode: '', address: '', email: '', consent: false, requestId: null, mst: '', opened: '', mode: '', authority: false,
      inviteRole: 'member', inviteUnit: '', inviteEmail: '', inviteLink: '', inviteMailed: false, invitedEmail: '',
      company: {}, checkoutOpen: false, checkoutKey: 0, claimOrder: null, drawer: false, drawerOrder: null, drawerSize: '560px',
      draftVersion: 0, newBook: { name: '', mst: '', email: '', opened: '', address: '', authorized: false },
      gatewayEnabled: false, buyerLookup: '', unitLookup: '',
      invoiceOrder: '', caseType: 'reconcile', caseEmail: '', caseNotes: {}, caseText: '',
      taskUnit: '', taskMonth: '', taskEmail: '', reviewer: false,
      structure: 'company', parent: '', structures: { company: 'Doanh nghiệp lớn', group: 'Công ty mẹ tập đoàn', subsidiary: 'Công ty con', branch: 'Chi nhánh' },
      payMethods: { bank: 'Chuyển khoản', gateway: 'Cổng thanh toán', 'uat-bank-manual': 'Chuyển khoản (thử)', 'uat-gateway': 'Cổng thanh toán (thử)' },
      TRIAL_IN_APP_MILESTONES,
      trialProgress: null,
      trialExtensionNotice: '',
      switchingTrialPlan: false,
      targetTrialPlan: 'Pro',
      trialActionRequestId: '' }
  },
  computed: {
    postedCount() { return this.details.units.reduce((total, unit) => total + Number(unit.posted), 0) },
    nearLimit() {
      const u = this.details && this.details.usage
      return Boolean(u) && [usageLevel(Number(u.units), Number(u.unitLimit)), usageLevel(Number(u.seats), Number(u.seatLimit))].some(l => l !== 'is-ok')
    },
    space() { return this.spaces.find(s => s.id === this.selected) },
    // Shown only to a buyer without any accounting unit; the first unfinished step is the current one (spec P3, R3.6).
    steps() {
      const s = this.space; const d = this.details
      const active = Boolean(s && s.plan && !this.expired)
      const order = d && d.orders.find(o => ['pending', 'confirming'].includes(o.state))
      const book = this.bookRequest
      const owner = !s || s.role === 'owner' || s.role === 'billing'
      const bookHint = !book ? 'Điền tên và mã số thuế thật của đơn vị ở mục Mở sổ cho đơn vị mới trong tab Đơn vị kế toán. TrustBook xác minh rồi mở sổ, bạn là quản trị đơn vị.'
        : book.status === 'need_info' ? 'TrustBook cần bổ sung thông tin cho ' + book.name + ' (' + book.mst + '). Xem nội dung cần bổ sung và trả lời ở tab Đơn vị kế toán.'
          : book.status === 'declined' ? 'Yêu cầu mở sổ cho ' + book.name + ' chưa được duyệt. Kiểm tra lại thông tin rồi gửi yêu cầu mới.'
            : book.status === 'awaiting_payment' ? 'Sổ của ' + book.name + ' (' + book.mst + ') mở ngay khi TrustBook xác nhận thanh toán. Bạn là quản trị đơn vị và vào sổ được luôn.'
              : 'TrustBook đang xác minh đơn vị ' + book.name + ' (' + book.mst + '). Khi xong, đơn vị hiện ở trang Đơn vị kế toán và có nút Vào sổ.'
      const bookAction = book && book.status === 'need_info' ? { label: 'Xem yêu cầu bổ sung', run: () => this.setTab('units') }
        : (!book || book.status === 'declined') && s && s.role === 'owner' && active ? { label: 'Mở biểu mẫu mở sổ', run: this.openNewBook } : null
      return [
        { key: 'plan', title: 'Chọn gói', done: true },
        { key: 'account', title: 'Tạo tài khoản', done: true },
        { key: 'order', title: 'Thông tin đơn vị và đặt hàng', done: Boolean(order || active),
          hint: owner ? 'Điền mã số thuế, tên và địa chỉ đơn vị dùng sổ ở biểu mẫu bên dưới rồi bấm Đặt hàng. Không gian làm việc được tạo cùng đơn hàng.' : 'Chủ không gian cần đặt hàng.' },
        { key: 'pay', title: 'Thanh toán', done: active,
          hint: order ? 'Đơn ' + order.transfer_code + ' đang chờ thanh toán. Quét QR hoặc chuyển khoản đúng số tiền và nội dung ở tab Đơn hàng và thanh toán. Chờ xác nhận thanh toán (thường dưới 2 giờ trong giờ làm việc).' : 'Đặt hàng để nhận thông tin chuyển khoản.',
          action: order ? { label: 'Xem thông tin chuyển khoản', run: () => this.goOrder(order.id) } : null },
        { key: 'book', title: 'TrustBook mở sổ', done: false, hint: bookHint, action: bookAction }
      ]
    },
    // The request that matters most to the buyer: one that waits for them first, then one in progress.
    bookRequest() {
      const list = (this.details && this.details.requests) || []
      return ['need_info', 'in_review', 'pending', 'awaiting_payment', 'declined'].map(st => list.find(r => r.status === st)).find(Boolean) || null
    },
    stepNow() { const i = this.steps.findIndex(s => !s.done); return i < 0 ? this.steps.length - 1 : i },
    managedBooks() { return this.details ? this.details.units.filter(u => this.books.some(b => b.mst === u.mst && b.role === 'manager')) : [] },
    canBill() { return this.space && ['owner', 'billing'].includes(this.space.role) },
    pending() { return Boolean(this.openOrder) },
    openOrder() { return this.details && findBlockingOrder(this.details.orders) },
    pendingActivationOrder() { return this.openOrder && isPaidPendingActivation(this.openOrder) ? this.openOrder : null },
    activeTrialInfo() { return (this.details && (this.details.trialInfo || this.details.trial_info)) || (this.space && (this.space.trialInfo || this.space.trial_info)) || null },
    isTrialArchived() { return Boolean(this.space && this.space.trial && trialPhase({ ...this.space, trialInfo: this.activeTrialInfo }) === 'archived') },
    trialMilestonesDone() {
      const p = this.trialProgress
      if (!p) return 0
      if (typeof p.milestones === 'number') return p.milestones
      if (Array.isArray(p.items)) return p.items.filter(m => m && m.done).length
      if (Array.isArray(p.milestones)) return p.milestones.filter(m => m && m.done).length
      return Number(p.completed || 0)
    },
    showTrialOnboardingGuide() {
      return Boolean(
        this.space &&
        this.space.trial &&
        ['Pro', 'Partner'].includes(this.space.plan) &&
        ((this.trialProgress && this.trialProgress.leadCreated === true) || (this.activeTrialInfo && this.activeTrialInfo.leadCreated === true))
      )
    },
    trialSalesRoute() {
      return { path: '/lien-he', query: { plan: this.space.plan, source: 'trial-onboarding' }}
    },
    // The newest order when it is paid and activated: its period, seal and invoice stay in view (R7.7).
    latestClosed() { const o = this.details && (this.details.orders || [])[0]; return o && !this.openOrder && o.state === 'paid' ? o : null },
    showCheckout() { return Boolean(this.canBill && !this.openOrder && this.offers.length && (!this.space.plan || this.checkoutOpen) && !this.signupForm) },
    // Spec P3: an account without any unit or plan orders with the unit in one step; the workspace comes with the order.
    signup() { return this.loaded && !this.books.length && !this.spaces.some(s => s.plan) },
    signupForm() { return Boolean(this.signup && this.offers.length && !this.openOrder && (!this.space || this.space.role === 'owner')) },
    offer() { return this.offers.find(o => o.plan === this.plan) },
    price() { return this.offer && quote(this.offer, this.months) },
    modes() { return solutions.filter(s => this.space.plan === 'Partner' ? s.plan !== 'Partner' : s.plan === this.space.plan) },
    expired() { return Date.parse(this.space.ends) <= Date.now() },
    url() { return '/commerce/workspaces/' + this.selected }
  },
  watch: {
    plan() { this.consent = false },
    months() { this.consent = false },
    // A link to another workspace or order while this page is open (mail link in the same tab, notice bell).
    '$route.query.workspace'(id) { if (id && id !== this.selected) this.pickSpace(id) },
    '$route.query.order'(id) { if (id && this.details) this.goOrder(id) },
    '$route.query.buy'(val) { if (val === '1' && this.details && this.canBill && !this.openOrder && !this.isTrialArchived) this.openCheckout() }
  },
  created() { this.reload(); this.fitDrawer(); window.addEventListener('resize', this.fitDrawer) },
  beforeDestroy() { window.removeEventListener('resize', this.fitDrawer) },
  methods: {
    trialNextStep,
    trialItemLabel,
    fitDrawer() { this.drawerSize = window.innerWidth < 640 ? '100%' : '560px' },
    setTab(tab) { if (this.$route.query.tab !== tab) replaceQuery(this.$router, { ...this.$route.query, tab }) },
    tabChanged() { this.error = '' },
    // A notice or mail link to an order: the open order is shown in the orders tab, a closed one opens in the side panel.
    goOrder(id) {
      this.setTab('orders')
      const order = this.details && this.details.orders.find(o => o.id === id)
      if (!order) return
      if (this.openOrder && this.openOrder.id === id) return this.$nextTick(() => document.getElementById('order-' + id)?.scrollIntoView())
      this.openOrderDetail(order)
    },
    openOrderDetail(order) { this.drawerOrder = order; this.drawer = true },
    openNewBook() { this.setTab('units'); this.$nextTick(() => { const box = document.getElementById('svc-new-book'); if (box) { box.open = true; box.scrollIntoView() } }) },
    openCheckout() { this.checkoutOpen = true; this.checkoutKey++; this.setTab('orders'); this.$nextTick(() => this.$refs.checkout?.$el.scrollIntoView()) },
    openClaim(order) { this.claimOrder = order },
    claimSent() { this.claimOrder = null; this.$message.success('Đã gửi thông tin chuyển khoản. Chúng tôi sẽ xác nhận ' + (this.company.sla || 'trong giờ làm việc') + '.'); return this.run(() => this.load()) },
    readNotices() {
      if (!this.details) return; const now = new Date().toISOString()
      request.post(this.url + '/notices/read', {}, local).then(() => { if (this.details) this.$set(this.details, 'readUntil', now) }).catch(() => {})
    },
    requestChange() {
      const u = this.details.usage || {}
      this.openSupport('change', 'Yêu cầu đổi gói ' + this.space.plan + ': đang dùng ' + u.units + '/' + u.unitLimit + ' đơn vị, ' + u.seats + '/' + u.seatLimit + ' người dùng.')
    },
    orderTitle(o) { return titleOf(o) },
    // G02: accept a quote; the server creates the change order at the quoted price.
    acceptQuote({ id, keepUnits }) {
      return this.run(async() => {
        const order = await request.post(this.url + '/quotes/' + id + '/accept', { consent: true, keepUnits }, local)
        await this.load(); this.setTab('orders'); this.$nextTick(() => document.getElementById('order-' + order.id)?.scrollIntoView())
      })
    },
    // G06: an expired order is recreated through the normal form, so price and consent are confirmed again.
    recreate(o) {
      if (!this.space.plan) this.plan = o.plan; this.months = o.months; this.consent = false; this.requestId = null; this.drawer = false
      this.openCheckout()
    },
    openSupport(kind, text) {
      this.caseType = kind; this.caseText = text; this.setTab('support')
      this.$nextTick(() => { const box = document.getElementById('svc-support'); if (box) { box.open = true; box.scrollIntoView() } })
    },
    // G11: start a reconciliation case pre-filled with the receipt reference.
    reconcile(p) { this.drawer = false; this.openSupport('reconcile', 'Tra soát giao dịch ' + p.reference + ', số tiền ' + money(p.amount) + (p.transfer_code ? ', đơn ' + p.transfer_code : '')) },
    // G03: limit reached or near; plan changes go through a quote (G02).
    requestUpgrade() {
      const u = this.details.usage
      this.openSupport('change', 'Yêu cầu nâng gói ' + this.space.plan + ': đang dùng ' + u.units + '/' + u.unitLimit + ' đơn vị, ' + u.seats + '/' + u.seatLimit + ' người dùng.')
    },
    money, date(v) { return clock(v) || day(v) },
    async run(work) {
      if (this.busy) return; this.busy = true; this.error = ''
      try { await work() } catch (e) {
        const costParsed = parseCostError(e, '')
        const trialParsed = parseTrialError(e, '')
        this.error = costParsed.isCostCloseBlocker
          ? costParsed.message + (costParsed.blockers.length > 1 ? ' (' + costParsed.blockers.map(b => b.message).join('; ') + ')' : '')
          : trialParsed.code && trialParsed.message
            ? trialParsed.message
            : (e.response && e.response.data && e.response.data.message) ||
              (isServerError(e) ? SERVER_ERROR_TEXT : 'Không thể hoàn tất. Kiểm tra quyền, dữ liệu và trạng thái đơn.')
      } finally { this.busy = false }
    },
    // spaces is passed when the caller already asked for the list together with its other requests.
    async load(spaces) {
      this.spaces = spaces || await request.get('/commerce/workspaces', local)
      if (!this.spaces.some(s => s.id === this.selected)) { this.selected = this.spaces[0]?.id || ''; this.details = null }
      if (!this.space) { this.details = null; return }
      // The setup draft only depends on the workspace row, so it is asked for together with the details.
      const owner = this.space.plan && this.space.role === 'owner' && Date.parse(this.space.ends) > Date.now()
      const [details, draft, progress] = await Promise.all([
        request.get(this.url, local),
        owner ? request.get(this.url + '/setup-draft', local) : null,
        this.space.trial ? fetchTrialProgress(this.selected).catch(() => null) : null
      ])
      this.details = details
      this.trialProgress = progress
      const order = this.$route.query.order
      if (order && this.details.orders.some(o => o.id === order)) this.$nextTick(() => this.goOrder(order))
      else if (this.$route.query.buy === '1' && this.canBill && !this.openOrder && !this.isTrialArchived) {
        this.checkoutOpen = true
        this.setTab('orders')
      }
      if (this.space.plan) this.plan = this.space.plan
      this.mode = this.modes[0]?.mode || ''
      this.draftVersion = 0
      this.newBook = { name: '', mst: '', email: '', opened: '', address: '', authorized: false }
      this.unitLookup = ''
      if (draft) {
        this.draftVersion = draft.version
        if (draft.version) {
          for (const key of ['name', 'mst', 'email', 'opened', 'address']) this.newBook[key] = draft[key]
          if (this.modes.some(m => m.mode === draft.mode)) this.mode = draft.mode
        }
      }
    },
    reload() {
      return this.run(async() => {
        // One round of independent requests, then the selected workspace's details.
        const [offers, books, channels, company, spaces] = await Promise.all([request.get('/commerce/catalog', local), request.get('/portal/access/units', local),
          request.get('/commerce/channels', local), request.get('/commerce/company', local).catch(() => ({})), request.get('/commerce/workspaces', local)])
        this.offers = offers; this.books = books; this.gatewayEnabled = channels.gateway; this.company = company; await this.load(spaces); this.loaded = true
      })
    },
    gateway(o) { return this.run(async() => { const result = await request.post(this.url + '/orders/' + o.id + '/gateway', {}, local); window.location.assign(result.url) }) },
    lookup(unit) {
      return this.run(async() => {
        const code = unit ? this.newBook.mst : this.taxCode
        const r = await request.get('/commerce/tax/' + encodeURIComponent(code), local)
        this[unit ? 'unitLookup' : 'buyerLookup'] = !r.found ? 'Chưa tra được MST. Vui lòng nhập thủ công.' : r.record.status === 'ceased' ? 'MST đã ngừng hoạt động. Kiểm tra trước khi tiếp tục.' : 'Đã tra cứu. Bạn có thể chỉnh sửa.'
        if (r.found) { if (unit) { this.newBook.name = r.record.name; this.newBook.address = r.record.address } else { this.buyer = r.record.name; this.address = r.record.address } }
      })
    },
    pickSpace(id) { this.selected = id; return this.selectSpace() },
    selectSpace() { this.details = null; this.checkoutOpen = false; this.drawer = false; this.drawerOrder = null; this.invoiceOrder = ''; this.requestId = null; this.consent = false; this.buyer = ''; this.address = ''; this.email = ''; this.taxCode = ''; this.mst = ''; this.authority = false; this.inviteLink = ''; this.inviteUnit = ''; return this.reload() },
    createSpace(name) { return this.run(async() => { const s = await request.post('/commerce/workspaces', { name: name || this.name }, local); this.selected = s.id; this.name = ''; this.consent = false; this.requestId = null; this.checkoutOpen = false; await this.load() }) },
    // The request id is kept until the order is created, so a retry after a lost answer cannot create a second order.
    place(form) {
      return this.run(async() => {
        if (!this.requestId) this.requestId = crypto.randomUUID()
        if (form.unit) {
          const r = await request.post('/commerce/signup/orders', { requestId: this.requestId, ...form }, local)
          this.selected = r.workspace
        } else await request.post(this.url + '/orders', { requestId: this.requestId, ...form }, local)
        this.requestId = null; this.checkoutOpen = false; await this.load(); this.setTab('orders')
      })
    },
    // Spec P14 & Trial 02: trial starts directly with no payment step for Mini, Basic, Pro, or Partner.
    trial(form) {
      return this.run(async() => {
        if (!this.requestId) this.requestId = form.requestId || crypto.randomUUID()
        const r = await request.post('/commerce/signup/trial', { ...form, requestId: this.requestId }, local)
        this.requestId = null
        this.selected = r.workspace
        this.books = await request.get('/portal/access/units', local)
        await this.load(); this.setTab('units')
        this.$message.success(r.status === 'approved' ? 'Đã bắt đầu dùng thử. Sổ đã mở, bấm Vào sổ để bắt đầu.' : 'Đã bắt đầu dùng thử. TrustBook đang xác minh đơn vị trước khi mở sổ.')
      })
    },
    extendTrial() {
      return this.run(async() => {
        const info = this.activeTrialInfo || {}
        const requestId = this.trialActionRequestId || crypto.randomUUID()
        this.trialActionRequestId = requestId
        const res = await requestTrialExtension(this.selected, { version: info.version || 0, requestId })
        this.trialActionRequestId = ''
        if (res && res.state === 'pending' && !res.extended) {
          this.trialExtensionNotice = 'Yêu cầu gia hạn dùng thử đang chờ bộ phận vận hành duyệt (mã yêu cầu: ' + (res.id || res.requestId) + ').'
          this.$message.success(this.trialExtensionNotice)
        } else {
          this.trialExtensionNotice = 'Đã tự động gia hạn dùng thử thêm 7 ngày.'
          this.$message.success(this.trialExtensionNotice)
        }
        await this.load()
      })
    },
    openTrialPlanSwitch() {
      const choices = ['Mini', 'Basic', 'Pro', 'Partner'].filter(p => p !== this.space.plan)
      this.targetTrialPlan = choices[0] || 'Pro'
      this.switchingTrialPlan = true
      this.trialActionRequestId = ''
    },
    submitTrialPlan() {
      return this.run(async() => {
        const info = this.activeTrialInfo || {}
        const requestId = this.trialActionRequestId || crypto.randomUUID()
        this.trialActionRequestId = requestId
        await changeTrialPlan(this.selected, { version: info.version || 0, requestId, plan: this.targetTrialPlan })
        this.trialActionRequestId = ''
        this.switchingTrialPlan = false
        this.$message.success('Đã đổi gói dùng thử sang ' + this.targetTrialPlan + '. Ngày hết hạn và dữ liệu được giữ nguyên.')
        await this.load()
      })
    },
    openTrialSample() {
      return this.run(async() => {
        const res = await switchSampleMode({ toSample: true, workspaceId: this.selected })
        if (!res.switched) return
        this.$message.success('Đã chuyển sang không gian dữ liệu mẫu tách biệt.')
        window.location.hash = '/dashboard'
        window.location.reload()
      })
    },
    // Spec P5: the customer answers a request for more papers, and may attach up to 3 files to a book request.
    replyBook(r, message) {
      return this.run(async() => { await request.post(this.url + '/book-requests/' + r.id + '/reply', { message }, local); await this.load(); this.$message.success('Đã gửi bổ sung. TrustBook xử lý tiếp yêu cầu mở sổ.') })
    },
    attachBook(r, file) {
      return this.run(async() => {
        const body = new FormData(); body.append('file', file)
        await request.post(this.url + '/book-requests/' + r.id + '/files', body, local)
        await this.load()
      })
    },
    async cancel(o) {
      try { await this.$confirm('Hủy đơn ' + o.transfer_code + '?', 'Xác nhận hủy đơn') } catch { return }
      return this.run(async() => { await request.delete(this.url + '/orders/' + o.id, local); await this.load() })
    },
    setup() { return this.run(async() => { await request.post(this.url + '/units', { mst: this.mst, opened: this.opened, mode: this.mode, authorized: this.authority, structure: this.structure, parent: this.parent }, local); await this.load() }) },
    assignBook() { return this.run(async() => { await request.put(this.url + '/units/' + this.taskUnit + '/assignment', { email: this.taskEmail, month: this.taskMonth, reviewer: this.reviewer }, local); this.$message.success('Đã lưu phân công') }) },
    async lockPeriod(locked) {
      try { await this.$confirm((locked ? 'Khóa' : 'Mở') + ' kỳ ' + this.taskMonth + ' cho ' + this.taskUnit + '?') } catch { return }
      return this.run(async() => { await request.put(this.url + '/units/' + this.taskUnit + '/period', { month: this.taskMonth, locked }, local); this.$message.success('Đã cập nhật kỳ') })
    },
    exportBook(u) {
      return this.run(async() => {
        if (this.space && this.space.trial && this.$message && this.$message.info) {
          this.$message.info('Bản dùng thử: gói xuất ZIP NDJSON mang dấu Bản dùng thử và tệp manifest mô tả.')
        }
        const blob = await request.get(this.url + '/units/' + u.mst + '/export', { ...local, responseType: 'blob', timeout: 120000 })
        const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'TrustBook-' + u.mst + (this.space && this.space.trial ? '-ban-dung-thu.zip' : '.zip'); a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
      })
    },
    updateCase(c) {
      return this.run(async() => {
        await request.post(this.url + '/requests/' + c.id, { state: { open: 'working', working: 'resolved', resolved: 'open' }[c.state], note: this.caseNotes[c.id] }, local)
        this.$delete(this.caseNotes, c.id)
        await this.load()
      })
    },
    support() { return this.run(async() => { await request.post(this.url + '/requests', { email: this.caseEmail, kind: this.caseType, description: this.caseText, plan: this.space.plan, orderId: this.caseType === 'invoice' ? this.invoiceOrder : null }, local); this.caseText = ''; await this.load() }) },
    saveSetup() {
      return this.run(async() => {
        const r = await request.put(this.url + '/setup-draft', { name: this.newBook.name, mst: this.newBook.mst, email: this.newBook.email,
          opened: this.newBook.opened, address: this.newBook.address, mode: this.mode, version: this.draftVersion }, local)
        this.draftVersion = r.version
      })
    },
    applyBook() { return this.run(async() => { await request.post(this.url + '/book-requests', { ...this.newBook, mode: this.mode, draftVersion: this.draftVersion }, local); this.newBook = { name: '', mst: '', email: '', opened: '', address: '', authorized: false }; await this.load() }) },
    invite() {
      return this.run(async() => {
        this.inviteLink = ''; const result = await request.post(this.url + '/invitations', { email: this.inviteEmail, role: this.inviteRole, mst: this.inviteUnit }, local)
        this.inviteMailed = Boolean(result.mailed); this.invitedEmail = this.inviteEmail
        this.inviteLink = window.location.href.split('#')[0] + '#/portal/service?invite=' + result.id
      })
    },
    accept() {
      return this.run(async() => {
        const result = await request.post('/commerce/invitations/' + encodeURIComponent(this.$route.query.invite) + '/accept', {}, local)
        this.selected = result.workspace; this.books = await request.get('/portal/access/units', local)
        await this.$router.replace('/portal/service'); await this.load()
      })
    },
    async openBook(u) {
      const result = await verifyUnitEntry(u.mst)
      if (result.units) this.books = result.units
      if (!result.ok) return this.$message.warning(result.reason)
      const year = defaultYear(result.unit)
      setUnit(u.mst, year)
      if (u.mode === 'household') {
        // The opening date is only kept inside the year being entered; otherwise the cash book picks the day.
        const inYear = year && u.opened && u.opened.startsWith(String(year))
        return this.$router.push({ path: '/portal/thu-chi/' + u.mst, query: inYear ? { day: u.opened } : {}})
      }
      window.location.hash = '/dashboard'; window.location.reload()
    }
  }
}
</script>
<style scoped>
.svc { max-width: 1040px; margin: auto; padding: 24px; color: var(--tb-ink); }
.svc-error { margin: 0 0 14px; padding: 10px 14px; border: 1px solid var(--tb-line); background: var(--tb-surface); }
.svc-loading { display: flex; gap: 12px; align-items: flex-start; margin: 0 0 14px; padding: 14px 16px; border: 1px solid var(--tb-line); background: var(--tb-surface); color: var(--tb-ink, #1B2E6E); }
.svc-loading > i { font-size: 20px; margin-top: 2px; }
.svc-loading strong { display: block; }
.svc-loading span { color: var(--tb-muted); font-size: 14px; }
.svc-error strong { color: var(--tb-seal-text); }
.svc-invite { padding: 16px 18px; margin-bottom: 16px; border: 1px solid var(--tb-line); background: var(--tb-surface); }
.svc-invite h2 { margin: 0 0 10px; font-size: 18px; }
.svc-orders__bar { display: flex; justify-content: flex-end; align-items: end; flex-wrap: wrap; gap: 8px; margin-bottom: 8px; }
.svc-orders__bar > label { display: grid; gap: 6px; }
.svc-latest { padding: 16px 18px; margin-bottom: 18px; background: var(--tb-surface); border: 1px solid var(--tb-line); }
.svc-drawer { padding: 0 20px 24px; }
.svc-btn { min-height: 40px; padding: 8px 16px; background: var(--tb-action); border: 1px solid var(--tb-action); border-radius: var(--tb-radius); color: #fff; font: inherit; font-weight: 600; cursor: pointer; }
.svc-btn:disabled { opacity: .55; cursor: default; }
.svc-btn--ghost { background: var(--tb-surface); color: var(--tb-link); border-color: #A9B1C2; }
.svc-btn--ghost:hover:not(:disabled) { background: var(--tb-tint); color: var(--tb-link); border-color: var(--tb-brand); }
@media (max-width: 640px) { .svc { padding: 14px; } }
</style>
