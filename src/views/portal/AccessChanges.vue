<template>
  <div>
    <section class="tb-panel" data-testid="people-access-changes">
      <div class="tb-section"><h2>Chuyển quyền và rời đơn vị</h2></div>
      <div class="tb-inset tb-change-row">
        <div v-if="manager">
          <p class="tb-help">Chuyển quyền quản trị cho một thành viên đang có quyền kế toán. Mã xác nhận gửi tới email của bạn. Sau khi chuyển, bạn chọn giữ quyền kế toán hoặc rời đơn vị.</p>
          <button class="tb-secondary" :disabled="!candidates.length" @click="openTransfer">Chuyển quyền quản trị</button>
          <p v-if="!candidates.length" class="tb-help">Đơn vị chưa có thành viên nào khác có quyền kế toán.</p>
        </div>
        <div>
          <p v-if="me && me.home" class="tb-help">Đây là đơn vị gốc của tài khoản nên bạn không rời được.</p>
          <p v-else-if="me && me.owner" class="tb-help">Bạn là chủ gói dịch vụ của đơn vị. Muốn rời, hãy đổi chủ gói ở mục Gói dịch vụ trước.</p>
          <template v-else-if="me">
            <p class="tb-help">Rời đơn vị thì bạn không vào được sổ của đơn vị này nữa. Quản trị cuối cùng cần chuyển quyền trước khi rời.</p>
            <button class="tb-link tb-danger" :disabled="busy" @click="leave">Rời đơn vị</button>
          </template>
        </div>
      </div>
    </section>

    <section v-if="manager" class="tb-panel" data-testid="people-history">
      <div class="tb-section"><h2>Lịch sử phân quyền</h2><button class="tb-link" :disabled="loadingHistory" @click="loadHistory">Tải lại</button></div>
      <el-table v-loading="loadingHistory" :data="history" empty-text="Chưa có thay đổi nào">
        <el-table-column label="Thời điểm" width="160"><template slot-scope="{row}">{{ when(row.at) }}</template></el-table-column>
        <el-table-column prop="actor" label="Người thực hiện" min-width="160" />
        <el-table-column prop="target" label="Người được thay đổi" min-width="160" />
        <el-table-column label="Thay đổi" min-width="220"><template slot-scope="{row}">{{ describe(row) }}</template></el-table-column>
      </el-table>
    </section>

    <el-dialog :visible="dialog" title="Chuyển quyền quản trị" width="480px" @close="close">
      <form v-if="!sentTo" class="tb-editor" @submit.prevent="sendCode">
        <label>Người nhận quyền quản trị
          <select v-model="target" required><option disabled value="">Chọn thành viên</option>
            <option v-for="p in candidates" :key="p.username" :value="p.username">{{ p.fullname ? p.fullname + ' (' + p.username + ')' : p.username }}</option></select>
        </label>
        <fieldset class="tb-choice"><legend>Sau khi chuyển, bạn</legend>
          <label><input v-model="after" type="radio" value="accountant"> Giữ quyền kế toán</label>
          <label><input v-model="after" type="radio" value="leave" :disabled="!mayLeave"> Rời đơn vị</label>
          <small v-if="!mayLeave">Bạn không rời được đơn vị gốc hoặc đơn vị mà bạn là chủ gói dịch vụ.</small>
        </fieldset>
        <button class="tb-primary" :disabled="busy || !target">Gửi mã xác nhận</button>
      </form>
      <form v-else class="tb-editor" @submit.prevent="transfer">
        <p class="tb-help">Mã gồm 6 chữ số đã gửi tới {{ sentTo }}, có hiệu lực 10 phút.</p>
        <label>Mã xác nhận<input v-model="code" required inputmode="numeric" maxlength="6" pattern="[0-9]{6}" autocomplete="one-time-code" @input="code = code.replace(/\D/g, '').slice(0, 6)"></label>
        <button class="tb-primary" :disabled="busy">Chuyển quyền</button>
        <button type="button" class="tb-link" :disabled="busy" @click="sentTo = ''">Đổi người nhận hoặc gửi lại mã</button>
      </form>
    </el-dialog>
  </div>
</template>
<script>
import request from '@/utils/request'
import { setUnit } from '@/utils/work-unit'
const ROLES = { manager: 'quản trị đơn vị', accountant: 'kế toán' }
// Spec P7 part 2: transfer of the manager role with a mailed code, leaving a unit, and the history of changes.
export default {
  name: 'AccessChanges',
  props: { people: { type: Array, default: () => [] }, manager: Boolean, current: { type: Object, default: null }},
  data() { return { history: [], loadingHistory: false, dialog: false, target: '', after: 'accountant', sentTo: '', code: '', busy: false } },
  computed: {
    me() { return this.people.find(p => p.self) },
    candidates() { return this.people.filter(p => !p.self && p.role === 'accountant') },
    mayLeave() { return !!this.me && !this.me.home && !this.me.owner }
  },
  watch: { manager: { immediate: true, handler(on) { if (on) this.loadHistory() } } },
  methods: {
    message(e, fallback) { return (e.response && e.response.data && e.response.data.message) || fallback },
    when(at) { return at ? new Date(at).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) : '' },
    describe(row) {
      const from = ROLES[row.old_role] || 'chưa có quyền'
      const to = ROLES[row.new_role] || ''
      if (row.action === 'grant') return 'Cấp quyền ' + to
      if (row.action === 'revoke') return 'Thu hồi quyền ' + from
      if (row.action === 'transfer') return 'Nhận chuyển quyền quản trị đơn vị'
      if (row.action === 'leave') return 'Rời đơn vị'
      return 'Đổi từ ' + from + ' sang ' + to
    },
    async loadHistory() {
      this.loadingHistory = true
      try { this.history = await request.get('/portal/access/history', { localErrors: true }) } catch (e) { this.history = [] } finally { this.loadingHistory = false }
    },
    openTransfer() { this.dialog = true; this.target = ''; this.after = 'accountant'; this.sentTo = ''; this.code = '' },
    close() { this.dialog = false; this.sentTo = ''; this.code = '' },
    async sendCode() {
      this.busy = true
      try {
        this.sentTo = (await request.post('/portal/access/transfer/code', { username: this.target }, { localErrors: true })).sentTo
      } catch (e) { this.$message.error(this.message(e, 'Chưa gửi được mã. Thử lại sau ít phút.')) } finally { this.busy = false }
    },
    async transfer() {
      this.busy = true
      try {
        const result = await request.post('/portal/access/transfer', { username: this.target, code: this.code, after: this.after }, { localErrors: true })
        this.dialog = false
        if (result.left) return this.goBack('Đã chuyển quyền quản trị và rời đơn vị ' + (this.current ? this.current.name : '') + '.')
        this.$message.success('Đã chuyển quyền quản trị. Bạn còn quyền kế toán.')
        this.$emit('changed')
        this.loadHistory()
      } catch (e) { this.$message.error(this.message(e, 'Chưa chuyển được quyền quản trị.')) } finally { this.busy = false }
    },
    goBack(notice) {
      sessionStorage.setItem('tb-unit-notice', notice)
      setUnit('')
      window.location.hash = '/portal/units'
      window.location.reload()
    },
    async leave() {
      const name = this.current ? this.current.name : 'đơn vị này'
      try { await this.$confirm('Bạn sẽ không vào được sổ của ' + name + ' nữa. Muốn vào lại phải nhờ quản trị đơn vị cấp quyền.', 'Rời đơn vị', { confirmButtonText: 'Rời đơn vị', cancelButtonText: 'Hủy', type: 'warning' }) } catch { return }
      this.busy = true
      try {
        await request.post('/portal/access/leave', {}, { localErrors: true })
        this.goBack('Bạn đã rời ' + name + '.')
      } catch (e) { this.$message.error(this.message(e, 'Chưa rời được đơn vị.')) } finally { this.busy = false }
    }
  }
}
</script>
<style scoped>
.tb-inset { padding: 0 20px 16px; }
.tb-change-row { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px 32px; }
.tb-change-row p { margin: 0 0 10px; }
.tb-choice { border: 0; padding: 0; margin: 0; display: grid; gap: 6px; }
.tb-choice legend { font-weight: 600; margin-bottom: 6px; }
.tb-choice label { display: flex; align-items: center; gap: 8px; font-weight: 400; }
.tb-choice small { color: var(--tb-muted); }
.tb-danger { color: var(--tb-seal-text); }
</style>
