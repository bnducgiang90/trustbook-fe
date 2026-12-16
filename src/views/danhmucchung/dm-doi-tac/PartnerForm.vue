<template>
  <form class="partner-panel tb-editor" novalidate aria-labelledby="partner-form-title" @submit.prevent="submit(false)" @keydown.esc="$emit('cancel')">
    <h2 id="partner-form-title">{{ partner ? 'Sửa đối tác ' + partner.id : 'Thêm đối tác' }}</h2>

    <div v-if="problem" ref="problem" class="tb-notice partner-problem" role="alert" tabindex="-1" :data-problem="problem.code">
      <p>{{ problem.message }}</p>
      <template v-if="problem.code === 'partner_exists'">
        <ul class="partner-same">
          <li v-for="other in problem.partners" :key="other.id">
            <span><strong class="tb-mst">{{ other.id }}</strong> {{ other.name }}<small v-if="other.address">{{ other.address }}</small><small>{{ rolesOf(other) }}</small></span>
            <button type="button" class="tb-secondary" :data-open="other.id" @click="$emit('open', other.id)">Mở để sửa</button>
          </li>
        </ul>
        <button type="button" class="tb-secondary partner-anyway" :disabled="saving" @click="submit(true)">Đây là chi nhánh hoặc đơn vị khác, vẫn tạo</button>
      </template>
      <button v-else-if="problem.code === 'version_conflict'" type="button" class="tb-secondary" @click="$emit('reload', partner.id)">Tải lại thẻ và bỏ phần vừa nhập</button>
      <button v-else-if="problem.code === 'partner_merged' && problem.kept" type="button" class="tb-secondary" @click="$emit('reload', problem.kept)">Mở đối tác {{ problem.kept }}</button>
    </div>

    <div class="partner-grid">
      <label v-if="!partner">Mã đối tác
        <input ref="id" v-model.trim="form.id" maxlength="15" autocomplete="off">
        <small>Để trống thì hệ thống cấp mã dạng DT00001. Mã không sửa được sau khi lưu.</small>
      </label>
      <label class="partner-wide">Tên đối tác
        <input ref="ten_congty" v-model="form.ten_congty" maxlength="150" required autocomplete="off">
      </label>
      <label>Mã số thuế
        <input ref="mst_kh_ncc" v-model.trim="form.mst_kh_ncc" maxlength="15" autocomplete="off" @change="mstChanged">
      </label>
    </div>

    <fieldset class="partner-roles">
      <legend>Vai trò</legend>
      <label><input ref="khach_hang" v-model="form.khach_hang" type="checkbox"> Khách hàng</label>
      <label><input v-model="form.nha_cungcap" type="checkbox"> Nhà cung cấp</label>
    </fieldset>

    <div class="partner-openings">
      <fieldset>
        <legend>Dư đầu phải thu (VND)</legend>
        <label>Dư Nợ<input ref="du_no" v-model="form.du_no" inputmode="decimal" @blur="formatAmount('du_no')"></label>
        <label>Dư Có<input ref="du_co" v-model="form.du_co" inputmode="decimal" @blur="formatAmount('du_co')"></label>
      </fieldset>
      <fieldset>
        <legend>Dư đầu phải trả (VND)</legend>
        <label>Dư Nợ<input ref="du_no_ncc" v-model="form.du_no_ncc" inputmode="decimal" @blur="formatAmount('du_no_ncc')"></label>
        <label>Dư Có<input ref="du_co_ncc" v-model="form.du_co_ncc" inputmode="decimal" @blur="formatAmount('du_co_ncc')"></label>
      </fieldset>
    </div>

    <div class="partner-grid">
      <label class="partner-wide">Địa chỉ<input v-model="form.dia_chi" maxlength="150"></label>
      <label>Huyện<input v-model="form.huyen" maxlength="50"></label>
      <label>Tỉnh, thành phố<input v-model="form.tinh" maxlength="50"></label>
      <label>Điện thoại<input v-model="form.dien_thoai" maxlength="30" inputmode="tel"></label>
      <label>Email<input ref="email" v-model.trim="form.email" maxlength="254" type="email"></label>
      <label>Giám đốc<input v-model="form.ten_giamdoc" maxlength="30"></label>
      <label>Kế toán<input v-model="form.ten_ketoan" maxlength="30"></label>
      <label>Lĩnh vực kinh doanh<input v-model="form.linh_vuc_kd" maxlength="100"></label>
      <label>Cấp<input v-model="form.cap" type="number" min="1" max="10"></label>
      <label>Số tài khoản<input v-model.trim="form.tai_khoan" maxlength="30"></label>
      <label>Ngân hàng<input v-model.trim="form.ngan_hang" maxlength="100"></label>
    </div>

    <section class="partner-banks" aria-labelledby="partner-banks-title">
      <h3 id="partner-banks-title">Tài khoản ngân hàng khác của đối tác</h3>
      <p v-if="!taxCode" class="tb-help">Nhập mã số thuế để lưu thêm tài khoản ngân hàng.</p>
      <p v-else-if="bankError" class="tb-notice" role="alert">{{ bankError }} <button type="button" class="tb-link" @click="loadBanks">Tải lại</button></p>
      <p v-else-if="!banksReady" class="tb-help" role="status">Đang tải tài khoản đã lưu.</p>
      <p v-if="partner && primaryCode" class="bank-primary">
        <span>Tài khoản {{ primaryCode }} trên thẻ: <strong :class="{ 'bank-off': !inUse(primaryBank) }">{{ inUse(primaryBank) ? 'đang dùng' : 'ngừng dùng' }}</strong></span>
        <label><input type="radio" name="bank-default" :checked="isDefault(primaryBank)" :disabled="!banksReady || !inUse(primaryBank)" @change="chooseDefault(cardBank())"> Mặc định</label>
        <button type="button" class="tb-secondary bank-primary__toggle" :disabled="!banksReady" @click="toggleBank(cardBank())">{{ inUse(primaryBank) ? 'Ngừng dùng' : 'Dùng lại' }}</button>
      </p>
      <div v-for="(bank, index) in otherBanks" :key="index" class="bank-row">
        <label>Số tài khoản<input v-model.trim="bank.code" maxlength="50" :disabled="bank.saved"></label>
        <label>Ngân hàng<input v-model.trim="bank.name" maxlength="150" :disabled="!inUse(bank)"></label>
        <p class="bank-actions">
          <strong v-if="!inUse(bank)" class="bank-off">Ngừng dùng</strong>
          <label><input type="radio" name="bank-default" :checked="isDefault(bank)" :disabled="!inUse(bank)" @change="chooseDefault(bank)"> Mặc định</label>
          <button v-if="bank.saved" type="button" class="tb-secondary" @click="toggleBank(bank)">{{ inUse(bank) ? 'Ngừng dùng' : 'Dùng lại' }}</button>
          <button v-else type="button" class="tb-secondary" @click="additionalBanks.splice(additionalBanks.indexOf(bank), 1)">Bỏ dòng</button>
        </p>
      </div>
      <button type="button" class="tb-secondary bank-add" :disabled="!taxCode || additionalBanks.length >= 50" @click="additionalBanks.push({ code: '', name: '' })">Thêm tài khoản</button>
    </section>

    <div class="tb-actions partner-submit">
      <button type="submit" class="tb-primary" :disabled="saving">{{ saving ? 'Đang lưu' : 'Lưu' }}</button>
      <button type="button" class="tb-secondary" @click="$emit('cancel')">Hủy</button>
    </div>
  </form>
</template>

<script>
import request from '@/utils/request'
import { moneyText, parseAmount } from '@/views/portal/voucher-fields'
import { TABLE, api, errorCode, errorText, unknownOutcome, roleText, loadBankAccounts } from './partner'

const TEXT = ['mst_kh_ncc', 'ten_congty', 'dia_chi', 'huyen', 'tinh', 'dien_thoai', 'email', 'ten_giamdoc', 'ten_ketoan', 'linh_vuc_kd', 'tai_khoan', 'ngan_hang']
const AMOUNTS = ['du_no', 'du_co', 'du_no_ncc', 'du_co_ncc']
const amountText = value => value === null || value === undefined ? '' : moneyText(String(value))

function formOf(partner, role) {
  const card = partner || {}
  const form = { id: '', khach_hang: partner ? !!card.khach_hang : role !== 'supplier', nha_cungcap: partner ? !!card.nha_cungcap : role === 'supplier',
    cap: partner ? (card.cap == null ? '' : String(card.cap)) : '1' }
  for (const key of TEXT) form[key] = card[key] || ''
  for (const key of AMOUNTS) form[key] = amountText(card[key])
  return form
}

export default {
  name: 'PartnerForm',
  props: {
    // The card as /dm/search returned it; null when adding.
    partner: { type: Object, default: null },
    // The list filter in use, so that a new partner starts with that role.
    role: { type: String, default: '' }
  },
  data() {
    const form = formOf(this.partner, this.role)
    return { form, baseline: JSON.stringify(form), saving: false, problem: null,
      additionalBanks: [], bankRef: null, bankLoaded: false, bankError: '' }
  },
  computed: {
    taxCode() { return this.form.mst_kh_ncc.trim() },
    banksReady() { return !!this.taxCode && this.bankLoaded && this.bankRef === this.taxCode },
    primaryCode() { return this.form.tai_khoan.trim() },
    primaryBank() { return this.primaryCode ? this.additionalBanks.find(b => b.code.trim() === this.primaryCode) : undefined },
    otherBanks() { return this.additionalBanks.filter(b => b !== this.primaryBank) },
    dirty() {
      return JSON.stringify(this.form) !== this.baseline || this.additionalBanks.some(b => !b.saved || b.changed)
    }
  },
  watch: {
    // The list of another tax code must never be saved under this one.
    taxCode() { this.problem = null }
  },
  created() { this.loadBanks() },
  methods: {
    rolesOf(other) {
      const roles = other.roles || []
      return roleText(roles.includes('customer'), roles.includes('supplier'))
    },
    inUse(bank) { return !bank || bank.active !== false },
    isDefault(bank) { return !!bank && (bank.is_default === true || bank.is_default === 'true') },
    // The account on the partner card gets its own row only once its state is changed here.
    cardBank() {
      if (this.primaryBank) return this.primaryBank
      const bank = { code: this.primaryCode, name: this.form.ngan_hang || '', is_default: false, active: true, saved: true }
      this.additionalBanks.push(bank)
      return bank
    },
    chooseDefault(bank) {
      for (const other of this.additionalBanks) this.$set(other, 'is_default', false)
      this.$set(bank, 'is_default', true)
      this.$set(bank, 'changed', true)
    },
    // Accounts are never removed: they stop being offered and can be used again (SPEC D3).
    toggleBank(bank) {
      const active = !this.inUse(bank)
      this.$set(bank, 'active', active)
      if (!active) this.$set(bank, 'is_default', false)
      this.$set(bank, 'changed', true)
    },
    mstChanged() {
      if (this.bankRef !== this.taxCode) return this.loadBanks()
    },
    async loadBanks() {
      const ref = this.taxCode
      const added = this.additionalBanks.filter(b => !b.saved)
      this.additionalBanks = added
      this.bankRef = ref
      this.bankLoaded = false
      this.bankError = ''
      if (!ref) return
      try {
        const saved = await loadBankAccounts(ref)
        if (this.bankRef !== ref) return
        const known = new Set(saved.map(b => b.code))
        this.additionalBanks = saved.concat(this.additionalBanks.filter(b => !b.saved && !known.has(b.code.trim())))
        this.bankLoaded = true
      } catch (error) {
        if (this.bankRef === ref) this.bankError = errorText(error, 'Không tải được tài khoản ngân hàng.')
      }
    },
    formatAmount(key) {
      const value = parseAmount(this.form[key], 4)
      if (value !== null) this.form[key] = moneyText(value)
    },
    invalid() {
      const form = this.form
      if (!form.ten_congty.trim()) return ['ten_congty', 'Nhập tên đối tác.']
      if (!form.khach_hang && !form.nha_cungcap) return ['khach_hang', 'Chọn ít nhất một vai trò: khách hàng hoặc nhà cung cấp.']
      if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) return ['email', 'Email không hợp lệ.']
      const amount = AMOUNTS.find(key => form[key].trim() && parseAmount(form[key], 4) === null)
      if (amount) return [amount, 'Số dư đầu chưa đúng. Ví dụ 1.500.000']
      if (this.additionalBanks.some(b => !b.saved && !b.code.trim())) return ['tai_khoan', 'Nhập số tài khoản cho dòng ngân hàng vừa thêm, hoặc bỏ dòng đó.']
      // Rows typed here would be dropped silently while the saved list is unknown.
      if (this.taxCode && !this.banksReady && this.additionalBanks.some(b => !b.saved)) {
        return ['mst_kh_ncc', 'Chưa tải được tài khoản đã lưu của mã số thuế này. Tải lại rồi lưu.']
      }
      return null
    },
    payload(allowDuplicate) {
      const form = this.form
      const payload = { table_code: TABLE, khach_hang: form.khach_hang, nha_cungcap: form.nha_cungcap }
      for (const key of TEXT) payload[key] = form[key].trim()
      if (String(form.cap).trim()) payload.cap = Number(form.cap)
      // Amounts that were not touched are left out, so the stored value cannot be rounded by this screen.
      const before = JSON.parse(this.baseline)
      for (const key of AMOUNTS) {
        if (this.partner ? form[key] === before[key] : !form[key].trim()) continue
        payload[key] = form[key].trim() ? parseAmount(form[key], 4) : null
      }
      if (this.partner) {
        payload.id = this.partner.id
        payload.version = this.partner.version
      } else {
        payload.is_new = true
        if (form.id) payload.id = form.id
      }
      if (allowDuplicate) payload.allow_duplicate = true
      if (this.banksReady) {
        const primary = this.primaryCode
        const banks = this.additionalBanks
          .filter(b => !primary || b.code.trim() !== primary || b.changed)
          .map(b => ({
            code: b.code.trim(),
            name: (primary && b.code.trim() === primary ? form.ngan_hang : b.name) || '',
            is_default: this.isDefault(b) && this.inUse(b),
            active: this.inUse(b)
          }))
        if (this.partner || banks.length) payload.bank_accounts = banks
      }
      return payload
    },
    show(problem) {
      this.problem = problem
      this.$nextTick(() => this.$refs.problem && this.$refs.problem.focus())
    },
    async submit(allowDuplicate) {
      if (this.saving) return
      const wrong = this.invalid()
      if (wrong) {
        this.show({ code: 'validation_failed', message: wrong[1] })
        this.$nextTick(() => this.$refs[wrong[0]] && this.$refs[wrong[0]].focus())
        return
      }
      this.saving = true
      this.problem = null
      try {
        await request.post(api('/dm/upsert'), this.payload(allowDuplicate), { localErrors: true, timeout: 30000 })
        this.$emit('saved', this.form.ten_congty.trim())
      } catch (error) {
        if (unknownOutcome(error)) {
          this.show({ code: 'unknown', message: 'Chưa biết thẻ đã lưu hay chưa. Tìm lại đối tác trong danh sách trước khi lưu lần nữa.' })
        } else {
          const data = error.response.data || {}
          const first = (data.errors && data.errors[0]) || {}
          this.show({ code: errorCode(error), message: errorText(error, 'Chưa lưu được đối tác.'), partners: data.partners || [], kept: first.kept_code })
        }
      } finally { this.saving = false }
    }
  }
}
</script>
<style scoped src="./partner.css"></style>
