<template>
  <div class="staff">
    <header class="staff-bar">
      <router-link to="/noi-bo" class="staff-brand"><span class="staff-mark" aria-hidden="true" />TrustBook nội bộ</router-link>
      <el-dropdown trigger="click" @command="onCommand">
        <button class="staff-person" aria-label="Tài khoản của tôi"><user-avatar :url="profile.avatarUrl" :name="person" :size="28" /> <span>{{ person }}</span> <i class="el-icon-arrow-down" /></button>
        <el-dropdown-menu slot="dropdown">
          <el-dropdown-item command="profile">Hồ sơ của tôi</el-dropdown-item>
          <el-dropdown-item command="portal">Chuyển sang portal kế toán</el-dropdown-item>
          <el-dropdown-item command="logout" divided>Đăng xuất</el-dropdown-item>
        </el-dropdown-menu>
      </el-dropdown>
    </header>

    <main class="staff-main">
      <p v-if="loading" class="staff-note" role="status">Đang kiểm tra quyền vào khu nội bộ.</p>
      <section v-else-if="denied" class="staff-gate" data-testid="staff-denied">
        <h1>Tài khoản không có quyền vào khu nội bộ</h1>
        <p>Khu nội bộ dành cho nhân viên TrustBook. Nếu bạn cần quyền, hãy nhờ quản trị hệ thống thêm email của bạn.</p>
        <router-link to="/">Về portal kế toán</router-link>
      </section>
      <section v-else-if="!me.verified" class="staff-gate" aria-labelledby="staff-code-title" data-testid="staff-code">
        <h1 id="staff-code-title">Xác nhận vào khu nội bộ</h1>
        <p>Mỗi {{ me.passHours || 12 }} giờ, khu nội bộ cần một mã gửi tới email của bạn. Mã có hiệu lực 10 phút.</p>
        <p v-if="error" class="staff-error" role="alert">{{ error }}</p>
        <form v-if="!sentTo" class="staff-code" @submit.prevent="sendCode">
          <label for="staff-code-email">Email nhận mã</label>
          <input id="staff-code-email" v-model.trim="email" type="email" autocomplete="email" maxlength="254" required aria-describedby="staff-code-email-hint">
          <p id="staff-code-email-hint" class="staff-hint">Mặc định là email của tài khoản. Nếu gửi tới email khác, TrustBook báo cho email tài khoản biết.</p>
          <button class="tb-primary" :disabled="busy">Gửi mã tới email</button>
        </form>
        <form v-else class="staff-code" @submit.prevent="verify">
          <p>Mã gồm 6 chữ số đã gửi tới {{ sentTo }}.</p>
          <label for="staff-code-input">Mã xác nhận</label>
          <input id="staff-code-input" v-model.trim="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" required>
          <div class="staff-actions">
            <button class="tb-primary" :disabled="busy">Vào khu nội bộ</button>
            <button type="button" class="tb-link" :disabled="busy" @click="sendCode">Gửi lại mã</button>
            <button type="button" class="tb-link" :disabled="busy" @click="changeEmail">Đổi email nhận mã</button>
          </div>
        </form>
      </section>
      <ops-console v-else :staff="me" />
    </main>
  </div>
</template>

<script>
import request from '@/utils/request'
import UserAvatar from '@/components/UserAvatar'
import { profile, loadProfile, displayName, clearProfile } from '@/utils/profile'
import { setUnit } from '@/utils/work-unit'
import OpsConsole from './OpsConsole'

const local = { localErrors: true }

// Spec P4: the staff area. Its own bar in ink blue, the code gate of R4.4, then the console with the tabs of the person's roles.
export default {
  name: 'StaffArea',
  components: { OpsConsole, UserAvatar },
  data() { return { loading: true, denied: false, me: null, busy: false, error: '', sentTo: '', code: '', email: '', profile } },
  computed: { person() { return displayName(this.profile.data) || (this.me && this.me.name) || '' } },
  created() {
    loadProfile().catch(() => {})
    this.load()
    window.addEventListener('tb-staff-code', this.expired)
  },
  beforeDestroy() { window.removeEventListener('tb-staff-code', this.expired) },
  methods: {
    async load() {
      this.loading = true
      try { this.me = await request.get('/commerce/ops/me', local); if (!this.email) this.email = this.me.email || '' } catch (e) { this.denied = true } finally { this.loading = false }
    },
    expired() { if (this.me && this.me.verified) { this.me = { ...this.me, verified: false }; this.sentTo = ''; this.code = '' } },
    message(e, fallback) { return (e.response && e.response.data && e.response.data.message) || fallback },
    async sendCode() {
      this.busy = true; this.error = ''
      try { this.sentTo = (await request.post('/commerce/ops/verify/code', this.email ? { email: this.email } : {}, local)).sentTo; this.code = '' } catch (e) { this.error = this.message(e, 'Chưa gửi được mã. Thử lại sau ít phút.') } finally { this.busy = false }
    },
    changeEmail() { this.sentTo = ''; this.code = ''; this.error = '' },
    async verify() {
      this.busy = true; this.error = ''
      try {
        await request.post('/commerce/ops/verify', { code: this.code }, local)
        sessionStorage.removeItem('tb-operator')
        await this.load()
      } catch (e) { this.error = this.message(e, 'Chưa xác nhận được mã.') } finally { this.busy = false }
    },
    async onCommand(command) {
      if (command === 'profile') return this.$router.push('/ho-so')
      if (command === 'portal') return this.$router.push('/')
      setUnit('')
      sessionStorage.removeItem('tb-operator')
      await this.$store.dispatch('user/logout')
      clearProfile()
      this.$router.replace('/dang-nhap')
    }
  }
}
</script>

<style scoped>
.staff { min-height: 100vh; background: var(--tb-page, #F5F6F8); color: var(--tb-ink, #101828); }
.staff-bar { position: sticky; top: 0; z-index: 10; display: flex; align-items: center; justify-content: space-between; gap: 12px; height: 52px; padding: 0 18px; background: #1B2E6E; border-bottom: 3px solid #EF5A24; }
.staff-brand { display: inline-flex; align-items: center; gap: 10px; color: #fff; font-weight: 700; font-size: 17px; text-decoration: none; }
.staff-mark { width: 14px; height: 14px; border: 2px solid #fff; border-radius: 2px; box-shadow: inset 0 -4px 0 #EF5A24; }
.staff-person { display: inline-flex; align-items: center; gap: 8px; padding: 4px 8px; border: 1px solid transparent; border-radius: 6px; background: transparent; color: #fff; font: inherit; cursor: pointer; }
.staff-person:hover, .staff-person:focus-visible { border-color: #8C9CD0; outline: none; }
.staff-main { max-width: 1500px; margin: 0 auto; }
.staff-note { padding: 24px; }
.staff-gate { max-width: 460px; margin: 48px auto; padding: 24px; background: #fff; border: 1px solid var(--tb-line, #D5DAE5); }
.staff-gate h1 { margin: 0 0 10px; font-size: 22px; color: #1B2E6E; }
.staff-gate p { margin: 0 0 14px; line-height: 1.55; }
.staff-code label { display: block; margin-bottom: 6px; font-weight: 600; }
.staff-hint { margin: 6px 0 14px !important; color: #475467; font-size: 13px; }
#staff-code-email { letter-spacing: normal; font-size: 16px; }
.staff-code input { box-sizing: border-box; width: 100%; min-height: 44px; padding: 8px 12px; border: 1px solid #A9B1C2; border-radius: 6px; font: inherit; font-size: 20px; letter-spacing: 6px; font-variant-numeric: tabular-nums; }
.staff-actions { display: flex; align-items: center; gap: 14px; margin-top: 14px; }
.staff-error { color: #B42318; font-weight: 600; }
.tb-primary { min-height: 40px; padding: 8px 16px; border: 1px solid #1B2E6E; border-radius: 6px; background: #1B2E6E; color: #fff; font: inherit; font-weight: 600; cursor: pointer; }
.tb-primary:disabled { opacity: .6; cursor: default; }
.tb-link { padding: 0; border: 0; background: none; color: #1B2E6E; font: inherit; text-decoration: underline; cursor: pointer; }
@media (max-width: 560px) { .staff-person > span:not(.tb-avatar) { display: none; } .staff-gate { margin: 16px; } }
</style>
