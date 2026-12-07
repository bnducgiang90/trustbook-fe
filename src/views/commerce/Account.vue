<template><public-layout><div class="account">
  <h1>Tài khoản mua dịch vụ</h1>
  <p v-if="$route.query.plan" class="account__plan">Gói {{ $route.query.plan }}, {{ $route.query.months }} tháng</p>
  <div v-if="available" class="account__tabs" role="tablist" aria-label="Chọn cách vào tài khoản">
    <button id="tab-login" type="button" role="tab" aria-controls="account-panel" :aria-selected="String(mode === 'login')" :class="{ 'is-on': mode === 'login' }" @click="switchMode('login')">Đăng nhập</button>
    <button id="tab-register" type="button" role="tab" aria-controls="account-panel" :aria-selected="String(mode === 'register')" :class="{ 'is-on': mode === 'register' }" @click="switchMode('register')">Tạo tài khoản</button>
  </div>
  <div id="account-panel" :role="available ? 'tabpanel' : null" :aria-labelledby="available ? (mode === 'login' ? 'tab-login' : 'tab-register') : null">
    <label>Email<input v-model.trim="email" type="email" autocomplete="email" required></label>

    <form v-if="mode === 'login'" @submit.prevent="login">
      <label>Mật khẩu<input v-model="password" type="password" required autocomplete="current-password"></label>
      <button class="tb-btn tb-btn--primary" :disabled="busy">Đăng nhập để mua gói</button>
      <p v-if="available" class="account__aside">Quên mật khẩu? <button type="button" class="account__link" @click="switchMode('register')">Đặt lại bằng mã gửi qua email</button></p>
    </form>
    <account-status v-if="mode === 'login'" :feedback="feedback" :failed="failed" :offer-register="offerRegister" @register="switchMode('register')" />

    <template v-else>
      <p class="account__lede">Nhập email rồi bấm Gửi mã xác thực. Mã có hiệu lực 15 phút. Nếu email đã có tài khoản, các bước này dùng để đặt lại mật khẩu.</p>
      <button type="button" class="tb-btn" :class="codeSent ? 'tb-btn--ghost' : 'tb-btn--primary'" :disabled="busy" @click="send">{{ codeSent ? 'Gửi lại mã' : 'Gửi mã xác thực' }}</button>
      <account-status :feedback="feedback" :failed="failed" />
      <form v-if="codeSent" @submit.prevent="confirm">
        <label>Mã từ email<input v-model.trim="code" required autocomplete="one-time-code"></label>
        <label>Họ tên<input v-model.trim="name" required maxlength="100" autocomplete="name"></label>
        <label>Mật khẩu mới<input v-model="nextPassword" type="password" required minlength="12" autocomplete="new-password"><small>Ít nhất 12 ký tự.</small></label>
        <label class="optin"><input v-model="marketing" type="checkbox"> Nhận thư giới thiệu tính năng và ưu đãi (không bắt buộc, có thể ngừng nhận bất cứ lúc nào)</label>
        <button class="tb-btn tb-btn--primary" :disabled="busy">Xác thực và tiếp tục</button>
      </form>
      <p class="policy">Xem <router-link to="/dieu-khoan">Điều khoản sử dụng</router-link> và <router-link to="/chinh-sach-du-lieu">Chính sách dữ liệu</router-link>.</p>
    </template>

  </div>
  <router-link class="account__alt" :to="{path:'/login',query:{redirect:destination}}">Đăng nhập bằng tài khoản kế toán</router-link>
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
      email: '', password: '', nextPassword: '', code: '', name: '', marketing: false,
      codeSent: false, feedback: '', failed: false, offerRegister: false
    }
  },
  computed: { destination() { return this.$router.resolve({ path: '/portal/service', query: { plan: this.$route.query.plan, months: this.$route.query.months, invite: this.$route.query.invite }}).route.fullPath } },
  async created() {
    try { this.available = (await request.get('/commerce/registration', { localErrors: true })).available } catch { this.say('Chưa tải được dịch vụ đăng ký. Tải lại trang sau ít phút.', true) }
    if (!this.available) this.mode = 'login'
  },
  methods: {
    say(text, failed = false, offerRegister = false) { this.feedback = text; this.failed = failed; this.offerRegister = offerRegister },
    switchMode(mode) { this.mode = mode; this.say('') },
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
        await request.post('/commerce/registration/code', { email: this.email }, { localErrors: true })
        this.codeSent = true
        this.say('Kiểm tra hộp thư ' + this.email + ' để lấy mã. Mã có hiệu lực 15 phút.')
      })
    },
    confirm() {
      return this.action(async() => {
        await request.post('/commerce/registration/confirm', { email: this.email, code: this.code, name: this.name, password: this.nextPassword, marketing: this.marketing }, { localErrors: true })
        await this.authenticate(this.nextPassword); await this.$router.push(this.destination)
      })
    }
  }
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
.account__alt{display:inline-block;margin-top:24px}
</style>
