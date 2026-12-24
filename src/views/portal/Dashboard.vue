<template>
  <main class="tb-page">
    <header class="tb-heading tb-dashboard-heading"><div><h1>Tổng quan</h1><p v-if="scope.mst"><strong class="tb-mst">MST {{ scope.mst }}</strong> <span class="tb-period">Kỳ {{ dayRange(scope.from, scope.to) }}</span></p></div><div v-if="!isSampleView" class="tb-actions"><router-link class="tb-primary" to="/portal/drafts?new=1">Lập chứng từ</router-link><router-link class="tb-secondary" to="/portal/drafts">Tiếp tục bản nháp</router-link></div></header>
    <p v-if="isSampleView" class="tb-notice" role="status" data-testid="dashboard-sample-banner">
      <strong>Đang ở chế độ dữ liệu mẫu (chỉ xem/mô phỏng).</strong> Dữ liệu mẫu tách biệt hoàn toàn với đơn vị thật; mọi thao tác ghi vào sổ thật đã bị khóa.
      <button type="button" class="tb-secondary" :disabled="sampleBusy" @click="toggleSample">Quay lại dữ liệu thật</button>
    </p>
    <year-reminder v-if="!isSampleView" :unit="unit" />
    <onboarding-checklist />
    <section v-if="trialStatus && trialStatus.trial" class="tb-panel" data-testid="dashboard-trial-card">
      <div class="tb-section">
        <div>
          <h2>Không gian dùng thử gói {{ trialStatus.plan }}</h2>
          <p class="tb-help">
            Trạng thái: <strong>{{ trialPhaseLabel }}</strong>
            <template v-if="trialBanner && trialBanner.phase === 'active'"> · Còn {{ trialBanner.daysLeft }} ngày</template>
            · Tiến độ {{ trialDoneCount }}/5 mốc
          </p>
        </div>
        <div class="tb-actions">
          <button v-if="sampleContext || sampleEntry" type="button" class="tb-secondary" :disabled="sampleBusy || trialPhaseValue === 'archived'" data-testid="dashboard-sample-toggle" @click="toggleSample">
            {{ sampleContext ? 'Quay lại dữ liệu thật' : 'Mở dữ liệu mẫu' }}
          </button>
          <router-link v-if="trialStatus.canBill && trialPhaseValue !== 'archived'" class="tb-primary" :to="{ path: '/portal/service', query: { workspace: trialStatus.workspace, buy: '1' }}">Giữ không gian này</router-link>
        </div>
      </div>
      <div v-if="trialProgress" class="tb-stats">
        <div class="tb-stat"><span>Mốc hoàn thành</span><strong>{{ trialDoneCount }}/{{ trialTotalCount }}</strong></div>
        <div class="tb-stat"><span>Phiếu ghi sổ</span><strong>{{ trialVouchersPosted }}</strong></div>
        <div class="tb-stat"><span>Báo cáo đã xem</span><strong>{{ trialViewedReports }}</strong></div>
        <div class="tb-stat"><span>Người đã mời</span><strong>{{ trialInvitedPeople }}</strong></div>
      </div>
      <p v-if="nextStep" class="tb-help" data-testid="dashboard-trial-next-step">Bước tiếp theo: <strong>{{ nextStep }}</strong></p>
      <p v-if="sampleError" class="tb-notice" role="alert">{{ sampleError }}</p>
    </section>
    <p v-if="error" role="alert" class="tb-notice">Không tải được tổng quan. {{ errorMessage }} <button @click="load">Thử lại</button></p>
    <div v-else v-loading="loading" class="tb-stats"><router-link v-for="card in cards" :key="card[0]" :to="card[2]" class="tb-stat"><span>{{ card[1] }}</span><strong>{{ money(metrics[card[0]]) }}</strong></router-link></div>
    <div class="tb-dashboard-grid">
      <section class="tb-panel"><div class="tb-section"><h2>Doanh thu và giá vốn (VND)</h2><router-link class="tb-link" to="/portal/income">Xem phát sinh</router-link></div>
        <revenue-cost-chart v-if="monthly.length" :rows="monthly" />
        <p v-else class="tb-notice">{{ loading ? 'Đang tải…' : error ? 'Không tải được dữ liệu.' : 'Chưa có phát sinh doanh thu hoặc giá vốn trong kỳ.' }}</p></section>
      <section class="tb-panel"><div class="tb-section"><h2>Lịch cần xử lý</h2><router-link class="tb-link" to="/portal/schedules">Mở lịch</router-link></div>
        <div v-for="item in upcoming" :key="item.id" class="tb-listrow"><span>{{ item.date }}</span><strong>{{ item.title }}</strong></div>
        <p v-if="!upcoming.length" class="tb-notice">{{ loading ? 'Đang tải…' : error ? 'Không tải được lịch.' : 'Chưa có lịch báo cáo đang thực hiện.' }}</p></section>
    </div>
    <section class="tb-panel"><div class="tb-section"><h2>Chứng từ gần nhất trong kỳ</h2><router-link class="tb-link" to="/portal/documents">Mở sổ chứng từ</router-link></div>
      <el-table v-loading="loading" :data="recent" :empty-text="error ? 'Không tải được dữ liệu' : 'Chưa có chứng từ trong kỳ'">
        <el-table-column prop="date" label="Ngày chứng từ" width="145" /><el-table-column prop="code" label="Ký hiệu" width="120" />
        <el-table-column prop="description" label="Nội dung" min-width="200" />
        <el-table-column label="Thao tác" width="84" align="center"><template slot-scope="{ row }"><row-action icon="el-icon-notebook-2" label="Hạch toán" :to="{path:'/portal/entries', query:{ref:row.document_id}}" /></template></el-table-column>
      </el-table>
    </section>
    <section class="tb-panel"><div class="tb-section"><h2>Báo cáo gần đây</h2><router-link class="tb-link" to="/portal/reports">Mở báo cáo</router-link></div>
      <div v-for="r in recentReports" :key="r.id" class="tb-listrow"><router-link class="tb-link" :to="{path:r.details.form.startsWith('tax-')?'/portal/tax-reports':'/portal/reports',query:{id:r.id}}">{{ r.title }}</router-link><span>{{ r.details.from }} - {{ r.details.to }}</span></div>
      <p v-if="!recentReports.length" class="tb-notice">{{ loading ? 'Đang tải…' : error ? 'Không tải được báo cáo.' : 'Chưa có bản làm việc đã lưu.' }}</p></section>
    <div class="tb-shortcuts"><router-link v-if="mode !== 'agency'" to="/portal/units">Công việc theo đơn vị</router-link><router-link v-for="shortcut in shortcuts" :key="shortcut[0]" :to="shortcut[0]">{{ shortcut[1] }}</router-link></div>
  </main>
</template>
<script>
import { dayRange } from '@/utils/day-range'
import RevenueCostChart from './RevenueCostChart'
import OnboardingChecklist from './OnboardingChecklist'
import request from '@/utils/request'
import { displayValue } from './catalog'
import { readWork } from './work'
import RowAction from '@/components/RowAction'
import YearReminder from './YearReminder'
import { expiryBanner } from '@/views/commerce/billing/rules'
import { TRIAL_SAMPLE, trialNextStep, fetchTrialProgress, trialPhase, parseTrialError } from '@/views/commerce/trial/trial-policy'
import { getSampleContext, switchSampleMode } from '@/views/commerce/trial/sample-context'
export default {
  name: 'WorkspaceOverview',
  components: { RowAction, RevenueCostChart, OnboardingChecklist, YearReminder },
  data() {
    return { scope: {}, metrics: {}, recent: [], monthly: [], upcoming: [], recentReports: [], mode: '', unit: null, error: false, errorMessage: '', loading: true,
      trialStatus: null, trialProgress: null, sampleContext: getSampleContext(), sampleBusy: false, sampleError: '',
      cards: [['documents', 'Chứng từ trong kỳ', '/portal/documents'], ['linked_documents', 'Chứng từ có phát sinh sổ', '/portal/ledger'],
        ['supplier_credit', 'Dư Có NCC theo danh mục (VND)', '/dm-doi-tac?role=supplier'], ['stock_opening', 'Giá trị tồn đầu năm (VND)', '/portal/items']] }
  },
  computed: {
    isSampleView() { return Boolean(this.sampleContext || (this.scope && this.scope.isSample)) },
    sampleEntry() { return TRIAL_SAMPLE.entry },
    nextStep() { return trialNextStep(this.trialProgress) },
    trialBanner() { return expiryBanner(this.trialStatus) },
    trialPhaseValue() { return trialPhase(this.trialStatus) },
    trialPhaseLabel() {
      return { active: 'Đang dùng thử', readonly: 'Chỉ đọc sau hết hạn', archived: 'Đã lưu trữ' }[this.trialPhaseValue] || 'Đang dùng thử'
    },
    trialTotalCount() {
      return (this.trialProgress && this.trialProgress.milestonesTotal) || (this.trialBanner && this.trialBanner.milestonesTotal) || 5
    },
    trialDoneCount() {
      if (this.trialProgress) {
        if (typeof this.trialProgress.milestones === 'number') return this.trialProgress.milestones
        if (Array.isArray(this.trialProgress.items)) return this.trialProgress.items.filter(m => m && m.done).length
        if (Array.isArray(this.trialProgress.milestones)) return this.trialProgress.milestones.filter(m => m && m.done).length
        if (this.trialProgress.completed != null) return Number(this.trialProgress.completed)
      }
      return this.trialBanner ? this.trialBanner.milestonesDone : 0
    },
    trialVouchersPosted() {
      const p = this.trialProgress || {}
      return p.vouchersPosted != null ? p.vouchersPosted : (p.postedVouchers != null ? p.postedVouchers : 0)
    },
    trialViewedReports() {
      const p = this.trialProgress || {}
      return p.viewedReports != null ? p.viewedReports : (p.reportsViewed != null ? p.reportsViewed : 0)
    },
    trialInvitedPeople() {
      const p = this.trialProgress || {}
      return p.invitedPeople != null ? p.invitedPeople : (p.invitedUsers != null ? p.invitedUsers : 0)
    },
    shortcuts() {
      const lists = {
        household: [['/portal/drafts', 'Lập chứng từ nháp'], ['/portal/inbox', 'Hộp thư hóa đơn'], ['/portal/tax-reports', 'Báo cáo thuế']],
        agency: [['/portal/units', 'Đơn vị phụ trách'], ['/portal/schedules', 'Lịch báo cáo'], ['/portal/share', 'Chia sẻ báo cáo']],
        enterprise: [['/portal/trial', 'Bảng cân đối tài khoản'], ['/portal/reports', 'Báo cáo tài chính'], ['/portal/reconciliation', 'Đối chiếu sổ và chứng từ']]
      }
      return lists[this.mode] || [['/portal/ledger', 'Sổ tài khoản'], ['/portal/reconciliation', 'Đối chiếu sổ và chứng từ'], ['/portal/vat', 'Tổng hợp thuế GTGT']]
    }
  },
  created() { this.load() },
  methods: {
    dayRange,
    money(value) { return displayValue('amount', value) },
    async load() {
      this.error = false
      this.errorMessage = ''
      this.loading = true
      try {
        const [scope, docs, monthly, tasks, reports, units] = await Promise.all([
          request.get('/portal/dashboard', { localErrors: true }), request.get('/portal/documents', { params: { size: 5 }, localErrors: true }),
          request.get('/portal/performance', { params: { size: 500 }, localErrors: true }), readWork('schedules'), readWork('reports'), request.get('/portal/access/units', { localErrors: true })
        ])
        this.scope = scope
        this.unit = units.find(u => u.mst === scope.mst) || null
        this.mode = (this.unit || {}).mode
        this.metrics = scope.rows[0]
        this.recent = docs.rows
        this.monthly = monthly.rows
        this.upcoming = tasks.filter(t => t.details.status !== 'Hoàn thành').sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5)
        this.recentReports = reports.slice(0, 5)
        if (scope && scope.mst) {
          this.trialStatus = await request.get('/commerce/unit-status', { params: { mst: scope.mst }, localErrors: true, background: true }).catch(() => null)
          if (this.trialStatus && this.trialStatus.trial && this.trialStatus.workspace) {
            this.trialProgress = await fetchTrialProgress(this.trialStatus.workspace).catch(() => null)
          }
        }
      } catch (e) {
        this.error = true
        this.errorMessage = (e.response && e.response.data && e.response.data.message) || ''
      } finally { this.loading = false }
    },
    async toggleSample() {
      if (this.sampleBusy || !this.trialStatus) return
      this.sampleBusy = true
      this.sampleError = ''
      try {
        const res = await switchSampleMode({
          toSample: !this.sampleContext,
          workspaceId: this.trialStatus.workspace,
          clearCaches: () => { this.recent = []; this.monthly = []; this.recentReports = [] }
        })
        if (res.switched) {
          this.sampleContext = res.context
          await this.load()
        }
      } catch (e) {
        this.sampleError = parseTrialError(e, 'Không chuyển được chế độ dữ liệu mẫu.').message
      } finally {
        this.sampleBusy = false
      }
    }
  }
}
</script>
