<template>
  <form ref="form" class="svc-checkout" aria-labelledby="svc-checkout-title" @submit.prevent="submit">
    <div class="svc-checkout__main">
      <h2 id="svc-checkout-title">{{ renewing ? 'Gia hạn gói ' + plan : withUnit ? 'Thông tin đơn vị và đặt hàng' : 'Đặt gói dịch vụ' }}</h2>
      <fieldset>
        <legend><span class="svc-step">1</span> Gói và chu kỳ</legend>
        <label v-if="!renewing" class="svc-field">Gói
          <select v-model="plan"><option v-for="o in offers" :key="o.plan" :value="o.plan">{{ o.plan }}</option></select>
        </label>
        <div class="svc-seg" role="radiogroup" aria-label="Chu kỳ">
          <label v-for="m in [1, 6, 12]" :key="m" :class="{ 'is-on': months === m }">
            <input v-model.number="months" type="radio" name="svc-months" :value="m">{{ m }} tháng<small v-if="m > 1">giảm {{ m === 6 ? 5 : 10 }}%</small>
          </label>
        </div>
      </fieldset>
      <fieldset v-if="withUnit" data-testid="signup-unit">
        <legend><span class="svc-step">2</span> Đơn vị dùng sổ</legend>
        <div class="svc-row">
          <label class="svc-field">Mã số thuế đơn vị<input v-model.trim="unitMst" required pattern="[0-9]{10}(-?[0-9]{3})?" inputmode="numeric"></label>
          <button type="button" class="svc-btn svc-btn--ghost" :disabled="busy || looking || !unitMst" @click="lookupUnit">Tra cứu</button>
        </div>
        <p class="svc-hint" role="status">{{ unitNote }}</p>
        <p v-if="mstWarning" class="svc-hint svc-hint--warn" data-testid="mst-warning">{{ mstWarning }}</p>
        <label class="svc-field">Tên đơn vị<input v-model.trim="unitName" required maxlength="150" autocomplete="organization"></label>
        <label class="svc-field">Địa chỉ đơn vị<input v-model.trim="unitAddress" required maxlength="300" autocomplete="street-address"></label>
        <div class="svc-row svc-row--two">
          <label class="svc-field">Ngày bắt đầu ghi sổ<input v-model="opened" type="date" required></label>
          <p class="svc-field svc-field--text"><span>Chế độ kế toán</span>{{ regime }}</p>
        </div>
        <label class="svc-check"><input v-model="sameBuyer" type="checkbox"> Đơn vị dùng sổ cũng là bên nhận hóa đơn</label>
        <p v-if="!sameBuyer" class="svc-hint">Bỏ chọn khi một bên khác trả tiền và nhận hóa đơn, ví dụ đại lý mua hộ.</p>
      </fieldset>
      <fieldset>
        <legend><span class="svc-step">{{ withUnit ? 3 : 2 }}</span> {{ withUnit && sameBuyer ? 'Liên hệ nhận hóa đơn' : (signup && plan === 'Partner' ? 'Thông tin đơn vị đại lý thuế chính (không phải sổ khách hàng)' : 'Thông tin xuất hóa đơn') }}</legend>
        <template v-if="!(withUnit && sameBuyer)">
          <div class="svc-kinds" role="radiogroup" aria-label="Loại bên mua">
            <label v-for="k in kinds" :key="k.value"><input v-model="buyerKind" type="radio" name="svc-kind" :value="k.value" required> {{ k.label }}</label>
          </div>
          <div class="svc-row">
            <label class="svc-field">MST bên mua<input v-model.trim="taxCode" :required="buyerKind !== 'person'" pattern="[0-9]{10}(-?[0-9]{3})?" inputmode="numeric"></label>
            <button type="button" class="svc-btn svc-btn--ghost" :disabled="busy || looking || !taxCode" @click="lookup">Tra cứu MST bên mua</button>
          </div>
          <p class="svc-hint" role="status">{{ lookupNote }}</p>
          <label class="svc-field">Bên mua<input v-model.trim="buyer" required maxlength="150" autocomplete="organization"></label>
          <label class="svc-field">Địa chỉ<input v-model.trim="address" required maxlength="300" autocomplete="street-address"></label>
        </template>
        <div class="svc-row svc-row--two">
          <label class="svc-field">Email hóa đơn<input v-model.trim="email" type="email" required maxlength="200" autocomplete="email"></label>
          <label class="svc-field">Số điện thoại liên hệ<input v-model.trim="phone" type="tel" required maxlength="15" inputmode="tel" autocomplete="tel"></label>
        </div>
      </fieldset>
      <fieldset v-if="offer">
        <legend><span class="svc-step">{{ withUnit ? 4 : 3 }}</span> Hợp đồng</legend>
        <p>Hợp đồng phiên bản {{ offer.terms_version }}.
          <button type="button" class="svc-link" @click="$refs.terms.showModal()">Đọc hợp đồng toàn màn hình</button>
          <router-link :to="'/hop-dong/' + encodeURIComponent(offer.terms_version)" target="_blank">Mở ở trang riêng để in hoặc lưu</router-link>
        </p>
        <dialog ref="terms" class="svc-terms">
          <h2>Hợp đồng {{ offer.terms_version }}</h2>
          <dl class="svc-dl"><dt>Bên mua</dt><dd>{{ withUnit && sameBuyer ? unitName : buyer }}</dd><dt>MST</dt><dd>{{ withUnit && sameBuyer ? unitMst : taxCode }}</dd><dt>Gói</dt><dd>{{ plan }}, {{ months }} tháng</dd><dt>Tổng</dt><dd>{{ money(price.total) }}</dd></dl>
          <p class="svc-terms__text">{{ offer.terms }}</p>
          <button type="button" class="svc-btn" @click="$refs.terms.close()">Quay lại đơn hàng</button>
        </dialog>
        <label class="svc-check"><input v-model="consent" type="checkbox" required> Tôi có quyền đặt hàng và đồng ý với hợp đồng này.</label>
      </fieldset>
    </div>
    <order-summary v-if="offer" class="svc-checkout__side" :plan="plan" :months="months" :price="price" :tax-label="offer.tax_label">
      <button class="svc-btn svc-btn--wide" :disabled="busy || !consent">{{ withUnit ? 'Đặt hàng' : 'Đồng ý và tạo đơn' }}</button>
      <template v-if="signup && trialAllowed">
        <button type="button" class="svc-btn svc-btn--ghost svc-btn--wide svc-trial" :disabled="busy || !consent" @click="startTrial">Dùng thử miễn phí 14 ngày</button>
        <p class="svc-hint svc-trial-hint">Dùng thử gói {{ plan }} ({{ trialLimitText }}), không cần thanh toán. Mỗi mã số thuế dùng thử một lần.</p>
      </template>
      <button v-if="closable" type="button" class="svc-link" @click="$emit('close')">Để sau</button>
    </order-summary>
  </form>
</template>

<script>
import request from '@/utils/request'
import { quote } from '../offers'
import OrderSummary from './OrderSummary'
import { BUYER_KINDS, money } from './format'
import { trialLimitSummary } from '../trial/trial-policy'

const UNIT_MODES = { Mini: 'household', Basic: 'sme', Pro: 'enterprise' }
function firstOfMonth() {
  const d = new Date()
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-01'
}

// The tenth digit of a Vietnamese tax code is 10 minus the weighted sum of the first nine, modulo 11.
export function mstCheckDigit(mst) {
  const d = String(mst || '').replace('-', '')
  if (!/^\d{10}(\d{3})?$/.test(d)) return false
  const sum = [31, 29, 23, 19, 17, 13, 7, 5, 3].reduce((t, w, i) => t + w * Number(d[i]), 0)
  return 10 - sum % 11 === Number(d[9])
}

// R2.1, R2.2: plan and cycle, invoice details (kept as the default for the next order), contract.
export default {
  name: 'CheckoutForm',
  components: { OrderSummary },
  props: {
    offers: { type: Array, required: true },
    initialPlan: { type: String, default: 'Basic' },
    initialMonths: { type: Number, default: 1 },
    renewing: { type: Boolean, default: false },
    profile: { type: Object, default: null },
    busy: { type: Boolean, default: false },
    closable: { type: Boolean, default: false },
    // Spec P3: a new customer gives the unit with the order. Partner keeps the old flow (R3.7).
    signup: { type: Boolean, default: false },
    // Spec P14: offered with the short signup only.
    trialAllowed: { type: Boolean, default: true }
  },
  data() {
    const p = this.profile || {}
    return {
      plan: this.offers.some(o => o.plan === this.initialPlan) ? this.initialPlan : (this.offers[0] || {}).plan,
      months: [1, 6, 12].includes(this.initialMonths) ? this.initialMonths : 1,
      buyerKind: p.buyer_kind || '', taxCode: p.buyer_tax || '', buyer: p.buyer_name || '', address: p.address || '',
      email: p.email || '', phone: p.phone || '', consent: false, looking: false, lookupNote: '', kinds: BUYER_KINDS,
      unitMst: '', unitName: '', unitAddress: '', unitNote: '', sameBuyer: true, opened: firstOfMonth(),
      trialRequestId: ''
    }
  },
  computed: {
    trialLimitText() { return trialLimitSummary(this.plan) },
    // A typo in the tax code is caught here; the order still goes through and staff check it after the book opens.
    mstWarning() {
      const digits = this.unitMst.replace('-', '')
      return /^\d{10}(\d{3})?$/.test(digits) && !mstCheckDigit(digits) ? 'Số cuối của mã số thuế không khớp số kiểm tra. Kiểm tra lại xem có gõ nhầm không.' : ''
    },
    withUnit() { return this.signup && this.plan !== 'Partner' },
    mode() { return UNIT_MODES[this.plan] },
    regime() { return this.mode === 'household' ? 'Sổ thu chi của hộ kinh doanh' : 'Thông tư 99, hệ thống tài khoản mẫu có sẵn khi mở sổ' },
    offer() { return this.offers.find(o => o.plan === this.plan) },
    price() { return this.offer ? quote(this.offer, this.months) : { gross: 0, discount: 0, tax: 0, total: 0 } }
  },
  watch: { plan() { this.consent = false }, months() { this.consent = false } },
  methods: {
    money,
    async lookupUnit() {
      this.looking = true
      try {
        const r = await request.get('/commerce/tax/' + encodeURIComponent(this.unitMst), { localErrors: true })
        this.unitNote = !r.found ? 'Chưa tra được MST. Vui lòng nhập tên và địa chỉ.'
          : r.record.status === 'ceased' ? 'MST đã ngừng hoạt động. Kiểm tra trước khi đặt hàng.' : 'Đã tra cứu. Bạn có thể chỉnh sửa.'
        if (r.found) { this.unitName = r.record.name; this.unitAddress = r.record.address }
      } catch {
        this.unitNote = 'Chưa tra được MST. Vui lòng nhập tên và địa chỉ.'
      } finally { this.looking = false }
    },
    async lookup() {
      this.looking = true
      try {
        const r = await request.get('/commerce/tax/' + encodeURIComponent(this.taxCode), { localErrors: true })
        this.lookupNote = !r.found ? 'Chưa tra được MST. Vui lòng nhập thủ công.'
          : r.record.status === 'ceased' ? 'MST đã ngừng hoạt động. Kiểm tra trước khi tiếp tục.' : 'Đã tra cứu. Bạn có thể chỉnh sửa.'
        if (r.found) { this.buyer = r.record.name; this.address = r.record.address }
      } catch {
        this.lookupNote = 'Chưa tra được MST. Vui lòng nhập thủ công.'
      } finally { this.looking = false }
    },
    startTrial() {
      if (this.$refs.form && !this.$refs.form.reportValidity()) return
      if (!this.trialRequestId) this.trialRequestId = (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : ('trial-' + Date.now())
      const payload = {
        plan: this.plan,
        termsVersion: this.offer.terms_version,
        consent: this.consent,
        phone: this.phone,
        email: this.email,
        requestId: this.trialRequestId
      }
      if (this.withUnit) {
        payload.unit = { mst: this.unitMst, name: this.unitName, address: this.unitAddress, mode: this.mode, opened: this.opened }
      } else {
        payload.buyerKind = this.buyerKind
        payload.taxCode = this.taxCode
        payload.buyer = this.buyer
        payload.address = this.address
        payload.unit = { taxCode: this.taxCode, mst: this.taxCode, name: this.buyer, address: this.address }
      }
      this.$emit('trial', payload)
    },
    submit() {
      if (this.withUnit) {
        const unit = { mst: this.unitMst, name: this.unitName, address: this.unitAddress, mode: this.mode, opened: this.opened }
        if (!this.sameBuyer && !this.buyerKind) { this.lookupNote = 'Chọn loại bên mua.'; return }
        this.$emit('submit', {
          plan: this.plan, months: this.months, version: this.offer.version, termsVersion: this.offer.terms_version, consent: this.consent,
          sameBuyer: this.sameBuyer, unit, buyerKind: this.buyerKind, taxCode: this.taxCode, buyer: this.buyer, address: this.address,
          email: this.email, phone: this.phone, total: this.price.total
        })
        return
      }
      if (!this.buyerKind) { this.lookupNote = 'Chọn loại bên mua.'; return }
      this.$emit('submit', {
        plan: this.plan, months: this.months, version: this.offer.version, termsVersion: this.offer.terms_version, consent: this.consent,
        buyerKind: this.buyerKind, taxCode: this.taxCode, buyer: this.buyer, address: this.address, email: this.email, phone: this.phone,
        total: this.price.total
      })
    }
  }
}
</script>

<style scoped>
.svc-checkout { display: grid; grid-template-columns: minmax(0, 1fr) 300px; gap: 24px; align-items: start; margin: 8px 0 24px; }
.svc-checkout h2 { margin: 0 0 12px; font-size: 22px; color: var(--tb-link); }
fieldset { margin: 0 0 16px; padding: 16px 18px; border: 1px solid var(--tb-line); background: var(--tb-surface); min-width: 0; }
legend { padding: 0 6px; font-weight: 700; font-size: 16px; }
.svc-step { display: inline-grid; place-items: center; width: 24px; height: 24px; margin-right: 6px; border-radius: 50%; background: var(--tb-brand); color: #fff; font-size: 13px; }
.svc-field { display: grid; grid-template-columns: minmax(0, 1fr); gap: 6px; margin: 8px 0; min-width: 0; font-weight: 600; font-size: 14px; }
.svc-field input, .svc-field select { font-weight: 400; }
.svc-row { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 10px; }
.svc-row .svc-field { flex: 1 1 220px; }
/* A button beside a field sits on the field's line: same bottom margin and height as the input. */
.svc-row > .svc-btn { margin: 8px 0; }
.svc-row--two .svc-field { flex: 1 1 240px; }
.svc-seg { display: grid; grid-template-columns: repeat(3, 1fr); border: 2px solid var(--tb-brand); border-radius: var(--tb-radius); overflow: hidden; margin-top: 8px; }
.svc-seg label { display: grid; justify-items: center; align-content: center; min-height: 52px; cursor: pointer; font-weight: 700; color: var(--tb-link); background: var(--tb-surface); }
.svc-seg label + label { border-left: 1px solid var(--tb-line); }
.svc-seg label.is-on { background: var(--tb-brand); color: #fff; }
.svc-seg small { font-weight: 500; font-size: 12px; }
.svc-seg input { position: absolute; opacity: 0; width: 1px; height: 1px; }
.svc-seg label:focus-within { outline: 2px solid var(--tb-focus); outline-offset: -4px; }
.svc-kinds { display: flex; flex-wrap: wrap; gap: 8px 20px; margin: 4px 0 8px; }
.svc-kinds label { display: flex; align-items: center; gap: 6px; min-height: 36px; }
.svc-field--text { margin: 8px 0; }
.svc-field--text span { display: block; margin-bottom: 5px; }
.svc-field--text { font-weight: 400; }
.svc-field--text span { font-weight: 600; }
.svc-hint { margin: 2px 0; min-height: 18px; font-size: 13.5px; color: var(--tb-muted); }
.svc-trial-hint { margin-top: 8px; line-height: 1.5; }
.svc-hint--warn { color: var(--tb-seal-text, #C9461C); font-weight: 600; }
.svc-hint:empty { min-height: 0; margin: 0; }
.svc-trial { margin-top: 10px; }
.svc-check { display: flex; gap: 8px; align-items: flex-start; margin-top: 8px; font-weight: 600; }
.svc-check input { margin-top: 4px; }
.svc-link { padding: 0; border: 0; background: none; color: var(--tb-link); font: inherit; text-decoration: underline; cursor: pointer; margin-right: 10px; }
.svc-dl { display: grid; grid-template-columns: max-content 1fr; gap: 4px 14px; }
.svc-dl dt { color: var(--tb-muted); }
.svc-dl dd { margin: 0; }
.svc-terms { box-sizing: border-box; width: 100vw; max-width: 100vw; height: 100vh; max-height: 100vh; border: 0; padding: clamp(20px, 5vw, 80px); }
.svc-terms__text { white-space: pre-line; }
.svc-btn { display: inline-flex; align-items: center; justify-content: center; min-height: var(--tb-control-height); padding: 9px 16px; background: var(--tb-action); border: 1px solid var(--tb-action); border-radius: var(--tb-radius); color: #fff; font: inherit; font-weight: 600; line-height: 20px; cursor: pointer; }
.svc-btn:hover:not(:disabled) { background: var(--tb-action-hover); }
.svc-btn:disabled { opacity: .55; cursor: default; }
.svc-btn--ghost { background: var(--tb-surface); color: var(--tb-link); border-color: #A9B1C2; }
.svc-btn--ghost:hover:not(:disabled) { background: var(--tb-tint); color: var(--tb-link); border-color: var(--tb-brand); }
.svc-btn--wide { align-self: start; width: 100%; }
.svc-checkout__side { position: sticky; top: 16px; }
@media (max-width: 860px) {
  .svc-checkout { grid-template-columns: 1fr; }
  .svc-checkout__side { position: static; }
}
</style>
