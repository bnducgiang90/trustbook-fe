<template>
  <section class="svc-plan" :class="{ 'svc-plan--empty': !space.plan }" aria-labelledby="svc-plan-title">
    <template v-if="space.plan">
      <div class="svc-plan__main">
        <p class="svc-plan__label">Gói hiện tại</p>
        <h2 id="svc-plan-title">{{ space.plan }}<span v-if="space.trial" class="svc-plan__trial">, dùng thử</span></h2>
        <p v-if="space.ends" :class="{ 'svc-plan__late': expired }">{{ expired ? 'Đã hết hạn' : 'Hết hạn' }} {{ time(space.ends) }}</p>
        <p v-if="space.trial && trialBadge" class="svc-plan__badge" data-testid="trial-phase-badge">
          <strong>{{ trialBadge }}</strong><span v-if="trialProgressText"> ({{ trialProgressText }})</span>
        </p>
        <p v-if="space.trial" class="svc-plan__note" data-testid="trial-note">{{ trialNoteText }}</p>
        <p v-if="pendingActivationOrder" class="svc-plan__late" data-testid="plan-pending-activation">
          Đã nhận tiền, đang kích hoạt (mã tra cứu: {{ pendingActivationOrder.reference || pendingActivationOrder.transfer_code }}).
        </p>
        <p v-if="extensionNotice" class="svc-plan__note" data-testid="trial-extension-status">{{ extensionNotice }}</p>
        <div v-if="showTrialOnboardingGuide" class="svc-plan__guide" data-testid="trial-onboarding-cta">
          <p class="svc-plan__note">Gói dùng thử {{ space.plan }} có hỗ trợ hướng dẫn 30 phút qua tư vấn triển khai (không gửi dữ liệu sổ kế toán).</p>
          <div class="svc-plan__guide-links">
            <router-link :to="trialSalesRoute" class="svc-btn svc-btn--ghost" data-testid="trial-sales-cta">Đặt lịch hướng dẫn 30 phút</router-link>
            <router-link to="/huong-dan/bat-dau" class="svc-plan__guide-link" data-testid="trial-guide-cta">Xem tài liệu hướng dẫn</router-link>
          </div>
        </div>
        <p v-if="!canBill" class="svc-plan__role">{{ space.role === 'member' ? 'Bạn là kế toán đơn vị được giao.' : 'Bạn có quyền xem thông tin dịch vụ.' }}</p>
      </div>
      <div v-if="usage || trialLimits" class="svc-plan__usage">
        <usage-meter v-if="unitLimitVal != null" label="Đơn vị kế toán" :used="unitUsedVal" :limit="unitLimitVal" />
        <usage-meter v-if="clientLimitVal != null" label="Khách hàng đại lý" :used="clientUsedVal" :limit="clientLimitVal" />
        <usage-meter v-if="seatLimitVal != null" label="Người dùng và lời mời đang mở" :used="seatUsedVal" :limit="seatLimitVal" />
      </div>
      <div v-if="canBill" class="svc-plan__actions">
        <button type="button" class="svc-btn" :disabled="hasOpenOrder || isArchived" data-testid="plan-primary-btn" @click="$emit('renew')">{{ space.trial ? 'Mua gói' : 'Gia hạn' }}</button>
        <button v-if="space.trial && canExtendTrial" type="button" class="svc-btn svc-btn--ghost" :disabled="hasOpenOrder" data-testid="trial-extend-btn" @click="$emit('extend-trial')">Xin gia hạn +7 ngày</button>
        <button v-if="space.trial && canSwitchTrial" type="button" class="svc-btn svc-btn--ghost" :disabled="hasOpenOrder" data-testid="trial-switch-btn" @click="$emit('change-trial-plan')">Đổi gói dùng thử</button>
        <button v-else-if="!space.trial" type="button" class="svc-btn svc-btn--ghost" @click="$emit('change')">Đổi gói</button>
        <button v-if="sampleEntry && space.trial && !isArchived" type="button" class="svc-btn svc-btn--ghost" data-testid="trial-sample-btn" @click="$emit('sample')">Dùng dữ liệu mẫu</button>
        <p v-if="hasOpenOrder" class="svc-plan__note">{{ pendingActivationOrder ? 'Đơn đã nhận tiền, đang kích hoạt.' : 'Đang có đơn chờ thanh toán.' }}</p>
      </div>
    </template>
    <template v-else>
      <div class="svc-plan__main">
        <p class="svc-plan__label">Gói hiện tại</p>
        <h2 id="svc-plan-title">Chưa có gói dịch vụ</h2>
        <p>Chọn gói và chu kỳ, chuyển khoản theo mã đơn. Gói có hiệu lực khi chúng tôi xác nhận đủ tiền.</p>
      </div>
      <div v-if="canBill && !hasOpenOrder" class="svc-plan__actions">
        <button type="button" class="svc-btn" @click="$emit('choose')">Chọn gói</button>
      </div>
    </template>
  </section>
</template>

<script>
import UsageMeter from '../billing/UsageMeter'
import { time } from './format'
import { TRIAL_SAMPLE, trialLimitSummary, trialPhase } from '../trial/trial-policy'

// R7.2, F-04, F-10/Q06: current plan status, trial T/E/A phase, limits, and paid early renewal.
export default {
  name: 'PlanStatus',
  components: { UsageMeter },
  props: {
    space: { type: Object, required: true },
    usage: { type: Object, default: null },
    trialInfo: { type: Object, default: null },
    progress: { type: Object, default: null },
    pendingActivationOrder: { type: Object, default: null },
    extensionNotice: { type: String, default: '' },
    canBill: { type: Boolean, default: false },
    hasOpenOrder: { type: Boolean, default: false }
  },
  computed: {
    info() { return this.trialInfo || this.space.trialInfo || this.space.trial_info || null },
    sampleEntry() { return TRIAL_SAMPLE.entry },
    phase() { return trialPhase({ ...this.space, trialInfo: this.info }) },
    expired() { return Boolean(this.space.ends) && Date.parse(this.space.ends) <= Date.now() },
    isArchived() { return this.space.trial && this.phase === 'archived' },
    trialLimits() { return (this.info && this.info.limits) || null },
    trialUsage() { return (this.info && this.info.usage) || null },
    unitLimitVal() {
      if (this.trialLimits) return this.trialLimits.units != null ? Number(this.trialLimits.units) : null
      return this.usage && this.usage.unitLimit != null ? Number(this.usage.unitLimit) : null
    },
    unitUsedVal() {
      if (this.trialUsage && this.trialUsage.units != null) return Number(this.trialUsage.units)
      return this.usage ? Number(this.usage.units || 0) : 0
    },
    clientLimitVal() {
      if (this.trialLimits) return this.trialLimits.clients != null ? Number(this.trialLimits.clients) : null
      return this.usage && this.usage.clientLimit != null ? Number(this.usage.clientLimit) : null
    },
    clientUsedVal() {
      if (this.trialUsage && this.trialUsage.clients != null) return Number(this.trialUsage.clients)
      return this.usage ? Number(this.usage.clients || 0) : 0
    },
    seatLimitVal() {
      if (this.trialLimits) return this.trialLimits.seats != null ? Number(this.trialLimits.seats) : null
      return this.usage && this.usage.seatLimit != null ? Number(this.usage.seatLimit) : null
    },
    seatUsedVal() {
      if (this.trialUsage && this.trialUsage.seats != null) return Number(this.trialUsage.seats)
      return this.usage ? Number(this.usage.seats || 0) : 0
    },
    trialBadge() {
      if (!this.space.trial || !this.info) return ''
      if (this.phase === 'archived') return 'Đã lưu trữ (khóa đọc và xuất)'
      if (this.phase === 'readonly') return 'Hết hạn dùng thử (chế độ chỉ đọc)'
      const days = this.info.daysRemaining != null
        ? Number(this.info.daysRemaining)
        : this.info.daysLeft != null
          ? Number(this.info.daysLeft)
          : Math.max(0, Math.ceil((Date.parse(this.space.ends) - Date.now()) / 86400000))
      return 'Đang dùng thử, còn ' + days + ' ngày'
    },
    trialProgressText() {
      const p = this.progress != null ? this.progress : (this.info && this.info.milestones)
      if (p == null) return ''
      const total = (this.progress && this.progress.milestonesTotal) || (this.info && this.info.milestonesTotal) || 5
      if (typeof p === 'number') return p + '/' + total + ' mốc'
      if (typeof p.milestones === 'number') return p.milestones + '/' + total + ' mốc'
      if (Array.isArray(p.items)) return p.items.filter(m => m && m.done).length + '/' + total + ' mốc'
      if (Array.isArray(p)) return p.filter(m => m && m.done).length + '/' + total + ' mốc'
      if (p.completed != null) return p.completed + '/' + total + ' mốc'
      return ''
    },
    trialNoteText() {
      if (this.isArchived) {
        return 'Không gian dùng thử đã chuyển lưu trữ sau 30 ngày chỉ đọc. Không thể tạo đơn mới tự động; liên hệ hỗ trợ để kiểm tra tình trạng dữ liệu.'
      }
      if (this.expired || this.phase === 'readonly') {
        return 'Hết dùng thử: sổ chỉ đọc. Mua gói trong 30 ngày kể từ ngày hết hạn để giữ dữ liệu và ghi sổ tiếp.'
      }
      if (!this.info) {
        return 'Dùng thử 1 đơn vị và 2 người dùng. Mua gói trước khi hết hạn để ghi sổ liên tục, dữ liệu được giữ nguyên.'
      }
      return 'Dùng thử gói ' + this.space.plan + ' (' + trialLimitSummary(this.space.plan, this.trialLimits) + '). Mua gói trước khi hết hạn để ghi sổ liên tục, dữ liệu được giữ nguyên.'
    },
    canExtendTrial() {
      if (!this.space.trial || this.phase !== 'active') return false
      if (this.info && typeof this.info.canExtend === 'boolean') return this.info.canExtend
      return Boolean(this.info && !this.info.extended)
    },
    canSwitchTrial() {
      if (!this.space.trial || this.phase !== 'active') return false
      if (this.info && typeof this.info.canChangePlan === 'boolean') return this.info.canChangePlan
      return Boolean(this.info && !this.info.switched)
    },
    showTrialOnboardingGuide() {
      return Boolean(
        this.space &&
        this.space.trial &&
        ['Pro', 'Partner'].includes(this.space.plan) &&
        ((this.progress && this.progress.leadCreated === true) || (this.info && this.info.leadCreated === true))
      )
    },
    trialSalesRoute() {
      return { path: '/lien-he', query: { plan: this.space.plan, source: 'trial-onboarding' }}
    }
  },
  methods: { time }
}
</script>

<style scoped>
.svc-plan { display: grid; grid-template-columns: minmax(200px, 1fr) minmax(220px, 1.2fr) auto; gap: 20px; align-items: start; padding: 20px 22px; margin-bottom: 18px; background: var(--tb-surface); border: 1px solid var(--tb-line); border-top: 4px solid var(--tb-brand); }
.svc-plan__label { margin: 0; font-size: 13px; color: var(--tb-muted); }
.svc-plan h2 { margin: 2px 0 6px; font-size: 30px; font-weight: 800; color: var(--tb-link); letter-spacing: -0.02em; }
.svc-plan p { margin: 0 0 4px; }
.svc-plan__late { color: var(--tb-seal-text); font-weight: 700; }
.svc-plan__role, .svc-plan__note { color: var(--tb-muted); font-size: 14px; }
.svc-plan__actions { display: grid; gap: 8px; justify-items: start; }
.svc-btn { min-height: var(--tb-control-height); padding: 8px 18px; background: var(--tb-action); border: 1px solid var(--tb-action); border-radius: var(--tb-radius); color: #fff; font: inherit; font-weight: 600; cursor: pointer; }
.svc-btn:hover:not(:disabled) { background: var(--tb-action-hover); }
.svc-btn:disabled { opacity: .55; cursor: default; }
.svc-btn--ghost { background: var(--tb-surface); color: var(--tb-link); border-color: #A9B1C2; }
.svc-btn--ghost:hover:not(:disabled) { background: var(--tb-tint); color: var(--tb-link); border-color: var(--tb-brand); }
.svc-plan--empty { grid-template-columns: minmax(0, 1fr) auto; }
.svc-plan--empty p { max-width: 640px; }
.svc-plan__guide { margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--tb-line); }
.svc-plan__guide-links { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-top: 8px; }
.svc-plan__guide-link { color: var(--tb-link); font-weight: 600; text-decoration: underline; }
@media (max-width: 760px) { .svc-plan, .svc-plan--empty { grid-template-columns: 1fr; } }
</style>
