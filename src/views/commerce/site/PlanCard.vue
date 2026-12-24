<template>
  <article class="tb-plan" :data-plan="plan.key" :class="{ 'is-recommended': recommended, selected: selected }">
    <span v-if="recommended" class="tb-plan__tag">Gói gợi ý</span>
    <div class="tb-plan__audience"><plan-icon :name="plan.icon" /><span>{{ plan.audience }}</span></div>
    <h2 class="tb-plan__name">{{ plan.key }}</h2>
    <p class="tb-plan__desc">{{ plan.desc }}</p>

    <template v-if="price">
      <div class="tb-plan__price tb-num"><span class="tb-plan__amount">{{ money(price.perMonth) }}</span> <span class="tb-plan__unit">/tháng</span></div>
      <p class="tb-plan__total tb-num">
        {{ months === 1 ? 'Thanh toán' : 'Trả trước' }}
        <strong data-testid="plan-total" class="tb-plan__total-value">{{ money(price.total) }}</strong>
        cho {{ months }} tháng
      </p>
      <p class="tb-plan__saving tb-num">{{ price.discount > 0 ? 'Tiết kiệm ' + money(price.discount) : '' }}</p>
    </template>
    <p v-else class="tb-plan__missing">{{ loading ? 'Đang tải giá.' : 'Chưa tải được giá.' }}</p>

    <hr class="tb-plan__rule">
    <ul class="tb-plan__features">
      <li v-for="item in plan.features" :key="item">{{ item }}</li>
    </ul>
    <p v-if="offer" class="tb-plan__limits">{{ offer.units }} {{ plan.unitNoun }}, {{ offer.seats }} người dùng</p>

    <div class="tb-plan__actions">
      <router-link
        v-if="offer"
        class="tb-btn"
        :class="recommended ? 'tb-btn--seal' : 'tb-btn--primary'"
        :to="signedIn ? { path: '/portal/service', query: { plan: plan.key, months: String(months) }} : { path: '/dang-ky', query: { plan: plan.key, months: String(months) }}"
      >Đăng ký {{ plan.key }}</router-link>
      <router-link
        v-if="offer"
        class="tb-btn tb-btn--ghost"
        data-testid="plan-trial-cta"
        :to="signedIn ? { path: '/portal/service', query: { plan: plan.key, trial: '1' }} : { path: '/dang-ky', query: { plan: plan.key, trial: '1' }}"
      >Dùng thử 14 ngày</router-link>
      <button v-if="plan.consult" type="button" class="tb-btn tb-btn--ghost" @click="$emit('consult', plan.key)">
        <plan-icon name="calendar" :size="18" />Đặt lịch tư vấn
      </button>
      <router-link :to="'/giai-phap/' + plan.slug" class="tb-plan__link">{{ plan.link }}</router-link>
    </div>
  </article>
</template>

<script>
import PlanIcon from './PlanIcon'
import { quote, money } from '../offers'
export default {
  name: 'PlanCard',
  components: { PlanIcon },
  props: {
    plan: { type: Object, required: true },
    offer: { type: Object, default: null },
    months: { type: Number, required: true },
    recommended: { type: Boolean, default: false },
    selected: { type: Boolean, default: false },
    loading: { type: Boolean, default: false },
    signedIn: { type: Boolean, default: false }
  },
  computed: {
    price() {
      if (!this.offer) return null
      const q = quote(this.offer, this.months)
      return { ...q, perMonth: Math.round(q.total / this.months) }
    }
  },
  methods: { money }
}
</script>

<style scoped>
.tb-plan { display: flex; flex-direction: column; background: var(--tb-surface); border: 1px solid var(--tb-line); border-top: 4px solid var(--tb-primary); border-radius: var(--tb-radius); padding: 24px 22px 22px; }
.tb-plan:hover { border-color: var(--tb-ink-2); border-top-color: var(--tb-primary); }
.tb-plan.is-recommended { border: 3px solid var(--tb-seal); border-top-width: 8px; }
.tb-plan.selected { outline: 3px solid var(--tb-primary); outline-offset: 3px; }
.tb-plan__tag { align-self: flex-start; margin-bottom: 12px; padding: 3px 10px; border-radius: 4px; background: var(--tb-seal); color: var(--tb-ink); font-size: 13px; font-weight: 800; }
.tb-plan__audience { display: flex; align-items: center; gap: 8px; color: var(--tb-link); font-size: 15px; font-weight: 700; }
.tb-plan__name { margin: 6px 0 0; font-size: 28px; line-height: 1.2; font-weight: 800; }
.tb-plan__desc { margin: 6px 0 0; min-height: 48px; color: var(--tb-ink-2); font-size: 15px; }
.tb-plan__price { margin-top: 20px; display: flex; align-items: baseline; flex-wrap: wrap; gap: 4px; }
.tb-plan__amount { font-size: 30px; font-weight: 800; letter-spacing: -0.015em; line-height: 1.1; white-space: nowrap; }
.tb-plan__unit { color: var(--tb-ink-2); font-size: 15px; }
.tb-plan__total { display: inline-block; align-self: flex-start; margin: 8px 0 0; padding-bottom: 2px; border-bottom: 4px double var(--tb-ink); font-size: 14px; }
.tb-plan__total-value { font-weight: 700; }
.tb-plan__saving { margin: 6px 0 0; min-height: 22px; color: var(--tb-ok); font-size: 14px; font-weight: 700; }
.tb-plan__missing { margin: 20px 0 0; color: var(--tb-ink-2); }
.tb-plan__rule { width: 100%; border: 0; border-top: 1px solid var(--tb-line); margin: 16px 0; }
.tb-plan__features { flex-grow: 1; margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 8px; font-size: 15px; }
.tb-plan__limits { margin: 14px 0 0; color: var(--tb-ink-2); font-size: 14px; }
.tb-plan__actions { margin-top: 20px; display: flex; flex-direction: column; gap: 8px; }
.tb-plan__actions .tb-btn { width: 100%; }
.tb-plan__link { padding: 4px 0; font-size: 14px; font-weight: 600; }
</style>
