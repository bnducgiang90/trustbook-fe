<template>
  <section class="svc-plan" :class="{ 'svc-plan--empty': !space.plan }" aria-labelledby="svc-plan-title">
    <template v-if="space.plan">
      <div class="svc-plan__main">
        <p class="svc-plan__label">Gói hiện tại</p>
        <h2 id="svc-plan-title">{{ space.plan }}<span v-if="space.trial" class="svc-plan__trial">, dùng thử</span></h2>
        <p v-if="space.ends" :class="{ 'svc-plan__late': expired }">{{ expired ? 'Đã hết hạn' : 'Hết hạn' }} {{ time(space.ends) }}</p>
        <p v-if="space.trial" class="svc-plan__note" data-testid="trial-note">{{ expired
          ? 'Hết dùng thử: sổ chỉ đọc. Mua gói trong 30 ngày kể từ ngày hết hạn để giữ dữ liệu và ghi sổ tiếp.'
          : 'Dùng thử 1 đơn vị và 2 người dùng. Mua gói trước khi hết hạn để ghi sổ liên tục, dữ liệu được giữ nguyên.' }}</p>
        <p v-if="!canBill" class="svc-plan__role">{{ space.role === 'member' ? 'Bạn là kế toán đơn vị được giao.' : 'Bạn có quyền xem thông tin dịch vụ.' }}</p>
      </div>
      <div v-if="usage" class="svc-plan__usage">
        <usage-meter label="Đơn vị kế toán" :used="Number(usage.units)" :limit="Number(usage.unitLimit)" />
        <usage-meter label="Người dùng và lời mời đang mở" :used="Number(usage.seats)" :limit="Number(usage.seatLimit)" />
      </div>
      <div v-if="canBill" class="svc-plan__actions">
        <button type="button" class="svc-btn" :disabled="hasOpenOrder" @click="$emit('renew')">{{ space.trial ? 'Mua gói' : 'Gia hạn' }}</button>
        <button type="button" class="svc-btn svc-btn--ghost" @click="$emit('change')">Đổi gói</button>
        <p v-if="hasOpenOrder" class="svc-plan__note">Đang có đơn chờ thanh toán.</p>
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

// R7.2: what the buyer has now and the next action.
export default {
  name: 'PlanStatus',
  components: { UsageMeter },
  props: {
    space: { type: Object, required: true },
    usage: { type: Object, default: null },
    canBill: { type: Boolean, default: false },
    hasOpenOrder: { type: Boolean, default: false }
  },
  computed: { expired() { return Boolean(this.space.ends) && Date.parse(this.space.ends) <= Date.now() } },
  methods: { time }
}
</script>

<style scoped>
.svc-plan { display: grid; grid-template-columns: minmax(200px, 1fr) minmax(220px, 1.2fr) auto; gap: 20px; align-items: start; padding: 20px 22px; margin-bottom: 18px; background: #fff; border: 1px solid var(--tb-line); border-top: 4px solid var(--tb-brand); }
.svc-plan__label { margin: 0; font-size: 13px; color: var(--tb-muted); }
.svc-plan h2 { margin: 2px 0 6px; font-size: 30px; font-weight: 800; color: var(--tb-brand); letter-spacing: -0.02em; }
.svc-plan p { margin: 0 0 4px; }
.svc-plan__late { color: var(--tb-seal-text); font-weight: 700; }
.svc-plan__role, .svc-plan__note { color: var(--tb-muted); font-size: 14px; }
.svc-plan__actions { display: grid; gap: 8px; justify-items: start; }
.svc-btn { min-height: 44px; padding: 8px 18px; background: var(--tb-action); border: 1px solid var(--tb-action); border-radius: var(--tb-radius); color: #fff; font: inherit; font-weight: 600; cursor: pointer; }
.svc-btn:hover:not(:disabled) { background: var(--tb-action-hover); }
.svc-btn:disabled { opacity: .55; cursor: default; }
.svc-btn--ghost { background: #fff; color: var(--tb-brand); border-color: #A9B1C2; }
.svc-btn--ghost:hover:not(:disabled) { background: var(--tb-tint); color: var(--tb-brand); border-color: var(--tb-brand); }
.svc-plan--empty { grid-template-columns: minmax(0, 1fr) auto; }
.svc-plan--empty p { max-width: 640px; }
@media (max-width: 760px) { .svc-plan, .svc-plan--empty { grid-template-columns: 1fr; } }
</style>
