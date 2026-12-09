<template>
  <main class="tb-page tb-profile">
    <header class="tb-heading"><div><h1>Hồ sơ của tôi</h1><p>Thông tin này chỉ thuộc tài khoản của bạn.</p></div></header>
    <p v-if="loadError" class="tb-notice" role="alert">Chưa tải được hồ sơ. <button class="tb-link" @click="load">Tải lại</button></p>

    <template v-if="me">
      <section class="tb-panel" aria-labelledby="profile-picture">
        <div class="tb-section"><h2 id="profile-picture">Ảnh đại diện</h2></div>
        <div class="tb-inset tb-picture">
          <user-avatar :url="profile.avatarUrl" :name="me.fullName || me.email" :size="96" />
          <div>
            <p class="tb-help">PNG, JPG hoặc WebP, tối đa 2 MB. Ảnh được cắt vuông ở giữa.</p>
            <input ref="file" type="file" accept="image/png,image/jpeg,image/webp" class="tb-hidden" aria-label="Chọn ảnh đại diện" @change="upload">
            <button class="tb-secondary" :disabled="busy.picture" @click="$refs.file.click()">Đổi ảnh</button>
            <button v-if="me.avatar" class="tb-link" :disabled="busy.picture" @click="removePicture">Xóa ảnh</button>
          </div>
        </div>
      </section>

      <section class="tb-panel" aria-labelledby="profile-info">
        <div class="tb-section"><h2 id="profile-info">Thông tin</h2></div>
        <form class="tb-form tb-profile-form" @submit.prevent="saveInfo">
          <label>Họ tên<input v-model="info.fullName" required minlength="2" maxlength="100" autocomplete="name"></label>
          <label>Số điện thoại<input v-model="info.phone" type="tel" inputmode="tel" maxlength="15" autocomplete="tel"></label>
          <label>Chức danh<input v-model="info.title" maxlength="100" autocomplete="organization-title"></label>
          <label class="tb-wide">Địa chỉ<input v-model="info.address" maxlength="200" autocomplete="street-address"></label>
          <button class="tb-primary" :disabled="busy.info">Lưu thông tin</button>
        </form>
      </section>

      <section class="tb-panel" aria-labelledby="profile-login">
        <div class="tb-section"><h2 id="profile-login">Đăng nhập</h2></div>
        <dl class="tb-inset tb-facts">
          <div><dt>Email đăng nhập</dt><dd>{{ me.email || 'Chưa có email' }}</dd></div>
          <div><dt>Tên đăng nhập</dt><dd>{{ me.username }}</dd></div>
        </dl>
        <p class="tb-help tb-inset">Bạn đăng nhập bằng email hoặc tên đăng nhập. Muốn đổi email đăng nhập, hãy liên hệ bộ phận hỗ trợ.</p>
      </section>

      <section id="mat-khau" ref="password" class="tb-panel" aria-labelledby="profile-password">
        <div class="tb-section"><h2 id="profile-password">Đổi mật khẩu</h2></div>
        <form class="tb-form tb-profile-form" @submit.prevent="changePassword">
          <label>Mật khẩu hiện tại<input v-model="password.current" type="password" required autocomplete="current-password"></label>
          <label>Mật khẩu mới<input v-model="password.next" type="password" required minlength="12" autocomplete="new-password" aria-describedby="password-rule"></label>
          <label>Nhập lại mật khẩu mới<input v-model="password.again" type="password" required minlength="12" autocomplete="new-password"></label>
          <p id="password-rule" class="tb-help tb-wide">Ít nhất 12 ký tự, khác email và tên đăng nhập. Đổi xong, các thiết bị khác phải đăng nhập lại và bạn nhận thư báo.</p>
          <button class="tb-primary" :disabled="busy.password">Đổi mật khẩu</button>
        </form>
      </section>

      <section class="tb-panel" aria-labelledby="profile-units">
        <div class="tb-section"><h2 id="profile-units">Đơn vị và vai trò</h2></div>
        <el-table :data="units" empty-text="Tài khoản chưa có đơn vị kế toán">
          <el-table-column prop="name" label="Đơn vị" min-width="200" />
          <el-table-column label="Mã số thuế" width="160"><template slot-scope="{row}"><span class="tb-profile-mst">{{ row.mst }}</span></template></el-table-column>
          <el-table-column label="Vai trò" width="160"><template slot-scope="{row}">{{ row.role === 'manager' ? 'Quản trị đơn vị' : 'Kế toán' }}</template></el-table-column>
          <el-table-column label="Thao tác" width="84" align="center"><template slot-scope="{row}"><row-action icon="el-icon-right" label="Vào sổ" :to="'/vao-so/' + row.mst" /></template></el-table-column>
        </el-table>
      </section>

      <section class="tb-panel" aria-labelledby="profile-mail">
        <div class="tb-section"><h2 id="profile-mail">Thông báo qua email</h2></div>
        <div class="tb-inset">
          <label v-if="me.buyer" class="tb-check"><input :checked="me.marketing" type="checkbox" :disabled="busy.mail" @change="saveMarketing($event.target.checked)"> Nhận thư giới thiệu tính năng và ưu đãi</label>
          <p class="tb-help">Thư về mã xác thực, đơn hàng, thanh toán và quyền truy cập luôn được gửi để bảo vệ tài khoản.</p>
        </div>
      </section>

      <section class="tb-panel" aria-labelledby="profile-look">
        <div class="tb-section"><h2 id="profile-look">Giao diện và bảo mật</h2></div>
        <div class="tb-inset tb-look">
          <label class="tb-check"><input :checked="prefs.dark" type="checkbox" @change="toggleTheme"> Dùng nền tối</label>
          <div>
            <button class="tb-secondary" :disabled="busy.sessions" @click="endSessions">Đăng xuất mọi thiết bị</button>
            <p class="tb-help">Kết thúc mọi phiên đăng nhập của tài khoản, kể cả phiên đang dùng.</p>
          </div>
        </div>
      </section>
    </template>
  </main>
</template>
<script>
import request from '@/utils/request'
import UserAvatar from '@/components/UserAvatar'
import { profile, loadProfile, setProfile, clearProfile } from '@/utils/profile'
import { preferences } from '@/layout/components/Sidebar/navigation'
import { setUnit } from '@/utils/work-unit'
import RowAction from '@/components/RowAction'

// The JDK on the server reads PNG and JPEG; WebP is turned into PNG here before it is sent.
export function toPng(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = image.naturalWidth
      canvas.height = image.naturalHeight
      canvas.getContext('2d').drawImage(image, 0, 0)
      URL.revokeObjectURL(url)
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('png')), 'image/png')
    }
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('image')) }
    image.src = url
  })
}

export default {
  name: 'Profile',
  components: { RowAction, UserAvatar },
  data() {
    return {
      profile, prefs: preferences, loadError: false, units: [],
      info: { fullName: '', phone: '', title: '', address: '' },
      password: { current: '', next: '', again: '' },
      busy: { picture: false, info: false, password: false, mail: false, sessions: false }
    }
  },
  computed: { me() { return this.profile.data } },
  watch: { '$route.query.muc'() { this.focusSection() } },
  created() { this.load() },
  methods: {
    problem(e, fallback) { return (e && e.response && e.response.data && e.response.data.message) || fallback },
    fill(data) { this.info = { fullName: data.fullName, phone: data.phone, title: data.title, address: data.address } },
    async load() {
      this.loadError = false
      try {
        this.fill(await loadProfile(true))
        this.focusSection()
      } catch (e) { this.loadError = true }
      try { this.units = await request.get('/portal/access/units', { localErrors: true }) } catch (e) { this.units = [] }
    },
    focusSection() {
      if (this.$route.query.muc !== 'mat-khau') return
      this.$nextTick(() => {
        const box = this.$refs.password
        if (!box) return
        box.scrollIntoView({ block: 'start' })
        const first = box.querySelector('input')
        if (first) first.focus()
      })
    },
    async upload(event) {
      const file = event.target.files && event.target.files[0]
      event.target.value = ''
      if (!file) return
      if (file.size > 2 * 1024 * 1024) { this.$message.error('Ảnh tối đa 2 MB.'); return }
      this.busy.picture = true
      try {
        const body = new FormData()
        const png = file.type === 'image/webp' ? await toPng(file) : file
        body.append('file', png, file.type === 'image/webp' ? 'anh.png' : file.name)
        await setProfile(await request.put('/account/avatar', body, { localErrors: true, timeout: 30000 }))
        this.$message.success('Đã đổi ảnh đại diện.')
      } catch (e) { this.$message.error(this.problem(e, 'Chưa đổi được ảnh. Chọn ảnh PNG, JPG hoặc WebP khác.')) } finally { this.busy.picture = false }
    },
    async removePicture() {
      this.busy.picture = true
      try { await setProfile(await request.delete('/account/avatar', { localErrors: true })) } catch (e) { this.$message.error('Chưa xóa được ảnh.') } finally { this.busy.picture = false }
    },
    async saveInfo() {
      this.busy.info = true
      try {
        const data = await request.put('/account/profile', { ...this.info }, { localErrors: true })
        await setProfile(data)
        this.fill(data)
        this.$message.success('Đã lưu thông tin.')
      } catch (e) { this.$message.error(this.problem(e, 'Chưa lưu được thông tin.')) } finally { this.busy.info = false }
    },
    async saveMarketing(on) {
      this.busy.mail = true
      try { await setProfile(await request.put('/account/profile', { ...this.info, marketing: on }, { localErrors: true })) } catch (e) { this.$message.error(this.problem(e, 'Chưa lưu được lựa chọn.')) } finally { this.busy.mail = false }
    },
    async changePassword() {
      if (this.password.next !== this.password.again) { this.$message.error('Hai lần nhập mật khẩu mới chưa khớp.'); return }
      this.busy.password = true
      try {
        await request.put('/account/password', { current: this.password.current, next: this.password.next }, { localErrors: true })
        this.password = { current: '', next: '', again: '' }
        this.$message.success('Đã đổi mật khẩu. Các thiết bị khác cần đăng nhập lại.')
      } catch (e) { this.$message.error(this.problem(e, 'Chưa đổi được mật khẩu.')) } finally { this.busy.password = false }
    },
    toggleTheme() {
      this.prefs.dark = !this.prefs.dark
      document.documentElement.classList.toggle('tb-dark', this.prefs.dark)
      localStorage.setItem('tb-theme', this.prefs.dark ? 'dark' : 'light')
    },
    async endSessions() {
      try { await this.$confirm('Mọi thiết bị, kể cả thiết bị này, sẽ phải đăng nhập lại.', 'Đăng xuất mọi thiết bị', { confirmButtonText: 'Đăng xuất', cancelButtonText: 'Hủy', type: 'warning' }) } catch { return }
      this.busy.sessions = true
      try {
        await request.post('/account/sessions/end', {}, { localErrors: true })
        setUnit('')
        clearProfile()
        await this.$store.dispatch('user/resetToken')
        this.$router.replace('/dang-nhap')
      } catch (e) { this.$message.error('Chưa đăng xuất được. Thử lại.') } finally { this.busy.sessions = false }
    }
  }
}
</script>
<style scoped>
.tb-inset { padding: 0 20px 16px; }
.tb-picture { display: flex; align-items: center; gap: 24px; flex-wrap: wrap; }
.tb-picture p { margin: 0 0 10px; }
.tb-picture button + button { margin-left: 12px; }
.tb-hidden { display: none; }
.tb-profile-form { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 12px 20px; align-items: end; }
.tb-profile-form .tb-wide { grid-column: 1 / -1; }
.tb-profile-form > button { justify-self: start; }
.tb-facts { display: flex; flex-wrap: wrap; gap: 12px 48px; margin: 0; }
.tb-facts dt { color: var(--tb-muted); font-size: 13px; }
.tb-facts dd { margin: 2px 0 0; font-weight: 600; }
.tb-check { display: flex; align-items: center; gap: 8px; font-weight: 400; }
.tb-look { display: flex; flex-wrap: wrap; gap: 16px 48px; align-items: flex-start; }
.tb-look p { margin: 8px 0 0; }
.tb-profile-mst { font-family: var(--tb-mono); }
</style>
