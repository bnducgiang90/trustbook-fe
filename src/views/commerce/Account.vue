<template><public-layout><div class="account">
  <h1>Tài khoản mua dịch vụ</h1>
  <p v-if="$route.query.plan">Gói {{ $route.query.plan }}, {{ $route.query.months }} tháng</p>
  <label>Email<input v-model.trim="email" type="email" autocomplete="email" required></label>
  <form @submit.prevent="login"><label>Mật khẩu<input v-model="password" type="password" required autocomplete="current-password"></label><button :disabled="busy">Đăng nhập để mua gói</button></form>
  <details v-if="available" :open="register" @toggle="register=$event.target.open"><summary>Tạo tài khoản hoặc đặt lại mật khẩu</summary>
    <p>Nhận mã xác thực qua email rồi đặt mật khẩu cho tài khoản mua dịch vụ.</p>
    <button :disabled="busy" @click="send">Gửi mã xác thực</button>
    <form @submit.prevent="confirm"><label>Mã từ email<input v-model.trim="code" required></label>
      <label>Họ tên<input v-model.trim="name" required maxlength="100"></label>
      <label>Mật khẩu mới<input v-model="nextPassword" type="password" required minlength="12" autocomplete="new-password"></label>
      <label class="optin"><input v-model="marketing" type="checkbox"> Nhận thư giới thiệu tính năng và ưu đãi (không bắt buộc, có thể ngừng nhận bất cứ lúc nào)</label>
      <button :disabled="busy">Xác thực và tiếp tục</button></form>
    <p class="policy">Xem <router-link to="/dieu-khoan">Điều khoản sử dụng</router-link> và <router-link to="/chinh-sach-du-lieu">Chính sách dữ liệu</router-link>.</p>
  </details>
  <p role="status">{{ feedback }}</p>
  <router-link :to="{path:'/login',query:{redirect:destination}}">Đăng nhập bằng tài khoản kế toán</router-link>
</div></public-layout></template>
<script>
import request from '@/utils/request'
import PublicLayout from './site/PublicLayout'
export default {
  components: { PublicLayout },
  data: () => ({ available: false, busy: false, email: '', password: '', nextPassword: '', code: '', name: '', feedback: '', marketing: false, register: false }),
  computed: { destination() { return this.$router.resolve({ path: '/portal/service', query: { plan: this.$route.query.plan, months: this.$route.query.months, invite: this.$route.query.invite }}).route.fullPath } },
  async created() { try { this.available = (await request.get('/commerce/registration', { localErrors: true })).available } catch { this.feedback = 'Chưa tải được dịch vụ đăng ký.' } },
  methods: {
    async action(work) {
      if (this.busy) return; this.busy = true; this.feedback = ''
      try { await work() } catch (e) { this.feedback = e.response?.data?.message || 'Không hoàn tất yêu cầu. Kiểm tra thông tin hoặc thử lại.' } finally { this.busy = false }
    },
    authenticate(password) { return this.$store.dispatch('user/login', { username: this.email, password, financialYear: new Date().getFullYear() }) },
    login() {
      return this.action(async() => {
        try { await this.authenticate(this.password) } catch (e) {
          // A wrong password and an unknown email look the same on purpose; point new buyers to sign-up.
          if (![401, 403].includes(e.response?.status)) throw e
          this.register = true
          this.feedback = 'Email hoặc mật khẩu chưa đúng. Nếu chưa có tài khoản, dùng mục Tạo tài khoản bên dưới để nhận mã xác thực.'
          return
        }
        await this.$router.push(this.destination)
      })
    },
    send() { return this.action(async() => { await request.post('/commerce/registration/code', { email: this.email }, { localErrors: true }); this.feedback = 'Kiểm tra hộp thư để nhận mã có hiệu lực 15 phút.' }) },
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
.account{max-width:460px;margin:6vh auto;padding:24px}.account h1{font-weight:800;letter-spacing:-0.02em}.account form,.account label{display:grid;gap:8px;margin:14px 0;font-weight:600}.account input{padding:10px 12px;border:1px solid var(--tb-line-strong);border-radius:var(--tb-radius);font:inherit;font-weight:400}.account button{min-height:44px;padding:10px 16px;background:var(--tb-primary);color:#fff;border:0;border-radius:var(--tb-radius);font:inherit;font-weight:700;cursor:pointer}.account summary{cursor:pointer;padding:12px 0;font-weight:600}.account .optin{display:flex;align-items:flex-start;gap:8px;font-weight:400;font-size:14px}.account .optin input{margin-top:4px}.account .policy{font-size:14px}
</style>
