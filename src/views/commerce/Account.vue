<template><public-layout><div class="account">
  <h1>{{ mode === 'reset' ? 'Đặt lại mật khẩu' : 'Tài khoản mua dịch vụ' }}</h1>
  <p v-if="$route.query.plan && mode !== 'reset'" class="account__plan">Gói {{ $route.query.plan }}, {{ $route.query.months }} tháng</p>
  <div v-if="available && mode !== 'reset'" class="account__tabs" role="tablist" aria-label="Chọn cách vào tài khoản">
    <button id="tab-login" type="button" role="tab" aria-controls="account-panel" :aria-selected="String(mode === 'login')" :class="{ 'is-on': mode === 'login' }" @click="switchMode('login')">Đăng nhập</button>
    <button id="tab-register" type="button" role="tab" aria-controls="account-panel" :aria-selected="String(mode === 'register')" :class="{ 'is-on': mode === 'register' }" @click="switchMode('register')">Tạo tài khoản</button>
  </div>
  <div id="account-panel" :role="available && mode !== 'reset' ? 'tabpanel' : null" :aria-labelledby="available && mode !== 'reset' ? (mode === 'login' ? 'tab-login' : 'tab-register') : null">
    <label>Email<input v-model.trim="email" type="email" autocomplete="email" required></label>

    <form v-if="mode === 'login'" @submit.prevent="login">
      <label>Mật khẩu<input v-model="password" type="password" required autocomplete="current-password"></label>
      <button class="tb-btn tb-btn--primary" :disabled="busy">Đăng nhập để mua gói</button>
      <p v-if="available" class="account__aside">Quên mật khẩu? <button type="button" class="account__link" @click="switchMode('reset')">Đặt lại bằng mã gửi qua email</button></p>
    </form>
    <account-status v-if="mode === 'login'" :feedback="feedback" :failed="failed" :offer-register="offerRegister" @register="switchMode('register')" />

    <template v-else>
      <p class="account__lede">{{ mode === 'reset' ? 'Nhập email của tài khoản rồi bấm Gửi mã. Mã gồm 6 chữ số, có hiệu lực 10 phút.' : 'Nhập email rồi bấm Gửi mã xác thực. Mã gồm 6 chữ số, có hiệu lực 10 phút.' }}</p>
      <button type="button" class="tb-btn" :class="codeSent ? 'tb-btn--ghost' : 'tb-btn--primary'" :disabled="busy || wait > 0" @click="send">{{ sendLabel }}</button>
      <account-status :feedback="feedback" :failed="failed" />
      <form v-if="codeSent" @submit.prevent="confirm">
        <label>Mã từ email<input v-model="code" required inputmode="numeric" maxlength="6" pattern="[0-9]{6}" autocomplete="one-time-code" @input="digits" @paste.prevent="paste"></label>
        <label v-if="mode === 'register'">Họ tên<input v-model.trim="name" required maxlength="100" autocomplete="name"></label>
        <label v-if="mode === 'register'">Số điện thoại (không bắt buộc)<input v-model.trim="phone" type="tel" inputmode="tel" maxlength="15" autocomplete="tel"><small>Để chúng tôi gọi khi cần đối soát thanh toán.</small></label>
        <label>Mật khẩu mới<input v-model="nextPassword" type="password" required minlength="12" autocomplete="new-password" aria-describedby="password-help"><small id="password-help">Ít nhất 12 ký tự, khác email.<span v-if="nextPassword"> Độ mạnh: <strong class="account__strength">{{ strength }}</strong>.</span></small></label>
        <template v-if="mode === 'register'">
          <label class="optin"><input v-model="terms" type="checkbox" required> <span>Tôi đồng ý <router-link to="/dieu-khoan" target="_blank">Điều khoản sử dụng</router-link> và <router-link to="/chinh-sach-du-lieu" target="_blank">Chính sách dữ liệu</router-link></span></label>
          <label class="optin"><input v-model="marketing" type="checkbox"> Nhận thư giới thiệu tính năng và ưu đãi (không bắt buộc, có thể ngừng nhận bất cứ lúc nào)</label>
        </template>
        <button class="tb-btn tb-btn--primary" :disabled="busy">{{ mode === 'reset' ? 'Đặt lại mật khẩu' : 'Xác thực và tiếp tục' }}</button>
      </form>
      <p v-if="mode === 'reset'" class="account__aside"><button type="button" class="account__link" @click="switchMode('login')">Quay lại đăng nhập</button></p>
      <p v-else class="policy">Xem <router-link to="/dieu-khoan">Điều khoản sử dụng</router-link> và <router-link to="/chinh-sach-du-lieu">Chính sách dữ liệu</router-link>.</p>
    </template>

  </div>
  <section v-if="mode !== 'reset'" class="account__alt" aria-label="Tài khoản kế toán">
    <p><strong>Đã có tài khoản kế toán trên TrustBook?</strong> Đăng nhập bằng tên đăng nhập và mã số thuế của đơn vị.</p>
    <router-link class="tb-btn tb-btn--ghost account__alt-btn" :to="{path:'/login',query:{redirect:destination}}">Đăng nhập bằng tài khoản kế toán</router-link>
  </section>
</div></public-layout></template>
<script>
import request from '@/utils/request'
import PublicLayout from './site/PublicLayout'
// One live region per tab, placed right under the button that caused the message.
const AccountStatus = {
  props: { feedback: String, failed: Boolean, offerRegister: Boolean },
  render(h) {
    const note = this.feedback && h('p', { class: ['account__note', { 'is-error': this.failed }] }, [
      this.failed && h('strong', 'Chưa xong.'), ' ' + this.feedback,
      this.offerRegister && h('button', { class: 'account__link', attrs: { type: 'button' }, on: { click: () => this.$emit('register') }}, 'Tạo tài khoản với email này')
    ])
    return h('div', { class: 'account__status', attrs: { role: 'status' }}, [note])
  }
}
export default {
  components: { PublicLayout, AccountStatus },
  data() {
    return {
      available: false, busy: false, mode: this.$route.query.mode === 'dang-ky' ? 'register' : 'login',
      email: '', password: '', nextPassword: '', code: '', name: '', phone: '', marketing: false, terms: false,
      codeSent: false, feedback: '', failed: false, offerRegister: false, wait: 0, timer: null
    }
  },
  computed: {
    destination() {
      // Only pages of the buyer area are accepted as a return address.
      const back = this.$route.query.redirect
      if (typeof back === 'string' && /^\/(portal\/service|don-hang\/|vao-so\/)/.test(back)) return back
      return this.$router.resolve({ path: '/portal/service', query: { plan: this.$route.query.plan, months: this.$route.query.months, invite: this.$route.query.invite }}).route.fullPath
    },
    sendLabel() {
      const label = this.codeSent ? 'Gửi lại mã' : this.mode === 'reset' ? 'Gửi mã' : 'Gửi mã xác thực'
      return this.wait > 0 ? label + ' sau ' + this.wait + ' giây' : label
    },
    strength() { return passwordStrength(this.nextPassword) }
  },
  async created() {
    try { this.available = (await request.get('/commerce/registration', { localErrors: true })).available } catch { this.say('Chưa tải được dịch vụ đăng ký. Tải lại trang sau ít phút.', true) }
    if (!this.available) this.mode = 'login'
  },
  beforeDestroy() { clearInterval(this.timer) },
  methods: {
    say(text, failed = false, offerRegister = false) { this.feedback = text; this.failed = failed; this.offerRegister = offerRegister },
    switchMode(mode) { this.mode = mode; this.codeSent = false; this.code = ''; this.say('') },
    digits() { this.code = this.code.replace(/\D/g, '').slice(0, 6) },
    paste(event) { this.code = (event.clipboardData || window.clipboardData).getData('text').replace(/\D/g, '').slice(0, 6) },
    countdown() {
      clearInterval(this.timer)
      this.wait = 60
      this.timer = setInterval(() => { this.wait -= 1; if (this.wait <= 0) clearInterval(this.timer) }, 1000)
    },
    async action(work) {
      if (this.busy) return; this.busy = true; this.say('')
      try { await work() } catch (e) { this.say(e.response?.data?.message || 'Không hoàn tất yêu cầu. Kiểm tra thông tin hoặc thử lại.', true) } finally { this.busy = false }
    },
    authenticate(password) { return this.$store.dispatch('user/login', { username: this.email, password, financialYear: new Date().getFullYear(), quiet: true }) },
    login() {
      return this.action(async() => {
        try { await this.authenticate(this.password) } catch (e) {
          // A wrong password and an unknown email look the same on purpose; point new buyers to sign-up.
          if (![401, 403].includes(e.response?.status)) throw e
          this.say('Email hoặc mật khẩu chưa đúng. Nếu chưa có tài khoản mua dịch vụ, hãy tạo tài khoản trước.', true, this.available)
          return
        }
        await this.$router.push(this.destination)
      })
    },
    send() {
      return this.action(async() => {
        await request.post('/commerce/registration/code', { email: this.email, purpose: this.mode === 'reset' ? 'reset' : 'signup' }, { localErrors: true })
        this.codeSent = true
        this.countdown()
        // The same answer for every address (spec R1.3).
        this.say('Nếu email hợp lệ, mã đã được gửi tới ' + this.email + '. Kiểm tra cả thư mục Quảng cáo hoặc Thư rác.')
      })
    },
    confirm() {
      if (this.mode === 'register' && !this.terms) { this.say('Cần đồng ý Điều khoản sử dụng và Chính sách dữ liệu.', true); return }
      return this.action(async() => {
        const body = { email: this.email, code: this.code, password: this.nextPassword }
        if (this.mode === 'register') {
          const months = Number(this.$route.query.months)
          Object.assign(body, { name: this.name, phone: this.phone, marketing: this.marketing, terms: this.terms,
            plan: this.$route.query.plan || null, months: Number.isInteger(months) && months > 0 ? months : null })
        }
        await request.post('/commerce/registration/confirm', body, { localErrors: true })
        await this.authenticate(this.nextPassword); await this.$router.push(this.destination)
      })
    }
  }
}
// Shown as a word only; special characters are not required (spec R1.5).
function passwordStrength(value) {
  const text = value || ''
  const kinds = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter(r => r.test(text)).length
  if (text.length < 12) return 'Yếu'
  if (text.length >= 16 && kinds >= 3) return 'Mạnh'
  return 'Được'
}
</script>
<style scoped>
.account{max-width:460px;margin:6vh auto;padding:24px}
.account h1{font-weight:800;letter-spacing:-0.02em;text-wrap:balance}
.account__plan{margin:-4px 0 20px;color:var(--tb-ink-2)}
.account__tabs{display:grid;grid-template-columns:1fr 1fr;margin:20px 0 8px;border:2px solid var(--tb-primary);border-radius:var(--tb-radius);overflow:hidden}
.account__tabs button{min-height:44px;border:0;background:#fff;color:var(--tb-ink);font:inherit;font-weight:700;cursor:pointer}
.account__tabs button+button{border-left:1px solid var(--tb-line)}
.account__tabs button.is-on{background:var(--tb-primary);color:#fff}
.account form,.account label{display:grid;gap:8px;margin:14px 0;font-weight:600}
.account input{padding:10px 12px;border:1px solid var(--tb-line-strong);border-radius:var(--tb-radius);font:inherit;font-weight:400}
.account small{font-weight:400;font-size:14px;color:var(--tb-ink-2)}
.account__lede{margin:14px 0;color:var(--tb-ink-2)}
.account__aside{margin:4px 0 0;font-weight:400;font-size:14px}
.account__link{padding:0;border:0;background:none;color:var(--tb-primary);font:inherit;font-weight:600;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
.account .optin{display:flex;align-items:flex-start;gap:8px;font-weight:400;font-size:14px}
.account .optin input{margin-top:4px}
.account .policy{font-size:14px}
.account__status ::v-deep .account__note{margin:16px 0 0;padding:12px 14px;border:1px solid var(--tb-line);border-left:3px solid var(--tb-primary);background:#fff;color:var(--tb-ink)}
.account__status ::v-deep .account__note.is-error{border-left-color:var(--tb-seal)}
.account__status ::v-deep strong{color:var(--tb-seal-text)}
.account__status ::v-deep .account__link{display:block;margin-top:8px;padding:0;border:0;background:none;color:var(--tb-primary);font:inherit;font-weight:600;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
.account__alt{margin-top:28px;padding-top:20px;border-top:1px solid var(--tb-line)}
.account__alt p{margin:0 0 12px;color:var(--tb-ink-2);font-size:15px}
.account__alt strong{color:var(--tb-ink)}
.account__alt-btn{display:flex;align-items:center;justify-content:center;width:100%;min-height:48px;border:2px solid var(--tb-primary);color:var(--tb-primary);font-weight:700;text-decoration:none}
.account__alt-btn:hover{background:var(--tb-primary);color:#fff}
.account__strength{color:var(--tb-ink)}
.account .optin span{font-weight:400}
</style>
