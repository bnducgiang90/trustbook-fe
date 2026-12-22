<template>
  <main class="tb-page"><header class="tb-heading"><div><h1>{{ peopleMode ? 'Người dùng & quyền truy cập' : 'Đơn vị kế toán' }}</h1><p v-if="noUnit">Chưa chọn đơn vị làm việc</p><p v-else>Đơn vị đang làm việc <strong v-if="active" class="tb-mst">MST {{ active }}</strong></p></div>
                          <div v-if="peopleMode && manager" class="tb-actions"><button class="tb-secondary" @click="dialog='grant'">Cấp quyền truy cập</button><button class="tb-primary" @click="dialog='user'">Tạo người dùng</button></div>
                          <button v-else-if="!peopleMode && current && current.create_unit" class="tb-primary" @click="dialog='create'">Tạo đơn vị</button></header>
    <p v-if="notice" class="tb-notice" role="alert" data-testid="unit-notice">{{ notice }}</p>
    <year-reminder v-if="!peopleMode && !noUnit" :unit="current" />
    <p v-if="error" class="tb-notice" role="alert">{{ error }} <button @click="load">Tải lại</button></p>
    <section v-if="peopleMode" class="tb-panel"><el-table v-loading="busy" :data="people"><el-table-column prop="username" label="Tên đăng nhập" /><el-table-column prop="fullname" label="Họ tên" /><el-table-column prop="email" label="Email" min-width="200" /><el-table-column label="Quyền truy cập"><template slot-scope="{row}">{{ roleName(row.role) }}</template></el-table-column>
                                                  <el-table-column v-if="current && current.mode!=='household'" label="Phân công chứng từ" min-width="150"><template slot-scope="{row}">{{ duty(row) }}</template></el-table-column>
                                                  <el-table-column v-if="manager" label="Thao tác" width="140" align="center"><template slot-scope="{row}"><span v-if="row.self" class="tb-muted">Bạn</span><span v-else-if="row.owner" class="tb-muted">Chủ gói dịch vụ</span><row-action v-else-if="!row.home || row.role==='manager'" icon="el-icon-remove-outline" label="Thu hồi quyền" tone="danger" @click="revoke(row)" /></template></el-table-column>
                                                </el-table><p class="tb-help tb-inset">Quản trị đơn vị có thể cấp và thu hồi quyền truy cập. Mỗi người dùng luôn có quyền kế toán tại đơn vị gốc.</p>
      <p v-if="!busy && current && !current.has_manager" class="tb-notice" data-testid="people-no-manager"><strong>Đơn vị chưa có Quản trị đơn vị.</strong> Chưa ai cấp quyền, phân công hay mở kỳ ghi sổ được. Liên hệ TrustBook để cấp quyền quản trị cho người phụ trách của đơn vị.</p>
      <p v-else-if="!busy && !manager" class="tb-help tb-inset" data-testid="people-readonly"><strong>Bạn đang xem với quyền {{ current ? roleName(current.role) : 'Kế toán' }}.</strong> Cấp quyền, tạo người dùng, thu hồi quyền, phân công người lập và người duyệt, mở hoặc khóa kỳ ghi sổ do Quản trị đơn vị thực hiện.</p></section>
    <access-changes v-if="peopleMode && current && !busy" :people="people" :manager="manager" :current="current" @changed="load" />
    <section v-if="!peopleMode && noUnit && !busy" class="tb-panel tb-unit-start">
      <p v-if="units.length"><strong>Chọn đơn vị để bắt đầu.</strong> Bấm Áp dụng ở đơn vị bạn được cấp quyền.</p>
      <p v-else><strong>Tài khoản chưa có đơn vị kế toán.</strong> Đơn vị có mã số thuế thật được mở sau khi gói dịch vụ có hiệu lực và yêu cầu mở sổ được duyệt. Nếu đơn vị đã có trên TrustBook, nhờ quản trị đơn vị cấp quyền cho email này.</p>
      <router-link v-if="!units.length" to="/portal/service" class="tb-primary">Đến Gói dịch vụ</router-link>
    </section>
    <section v-if="!peopleMode && !(noUnit && !units.length)" class="tb-panel"><div class="tb-filters"><label>Tìm đơn vị<input v-model="term" type="search" placeholder="Tên hoặc MST"></label></div><el-table v-loading="busy" :data="filtered">
      <el-table-column prop="name" label="Tên đơn vị" min-width="190" /><el-table-column prop="mst" label="Mã số thuế" />
      <el-table-column label="Vai trò"><template slot-scope="{row}">{{ roleName(row.role) }}</template></el-table-column>
      <el-table-column label="Tình trạng sổ" min-width="220">
        <template slot-scope="{row}">
          <span class="tb-status" :class="'tb-status--' + statusTone[row.access.tone]">{{ row.access.label }}</span>
          <div v-if="row.access.reason" class="tb-muted">{{ row.access.reason }}</div>
        </template>
      </el-table-column>
      <el-table-column label="Năm tài chính"><template slot-scope="{row}"><select v-if="row.years" v-model="years[row.mst]" :aria-label="'Năm của ' + row.mst"><option v-for="y in row.years.split(',')" :key="y">{{ y }}</option></select></template></el-table-column>
      <el-table-column label="Thao tác" width="84" align="center"><template slot-scope="{row}"><row-action v-if="row.mst===active && years[row.mst]===activeYear" icon="el-icon-circle-check" label="Đang làm việc" tone="current" disabled /><row-action v-else :icon="canEnter(row) ? 'el-icon-right' : 'el-icon-lock'" :tone="canEnter(row) ? '' : 'danger'" :label="canEnter(row) ? 'Áp dụng' : 'Hết hạn truy cập sổ'" :disabled="switching" @click="choose(row)" /></template></el-table-column>
    </el-table></section>
    <unit-years v-if="!peopleMode && !noUnit && current" :unit="current" @changed="load" />
    <unit-workload v-if="!peopleMode && activeYear && !noUnit && current && canEnter(current)" :year="activeYear" />
    <section v-if="!peopleMode && current" class="tb-panel"><div class="tb-section"><h2>Không gian làm việc của đơn vị</h2></div>
      <form v-if="manager" class="tb-form" @submit.prevent="saveMode"><label>Loại hình<select v-model="mode" required><option disabled value="">Chọn loại hình</option><option v-for="(label,key) in modes" :key="key" :value="key">{{ label }}</option></select></label><button class="tb-primary" :disabled="saving">Lưu cấu hình</button></form>
      <p v-else class="tb-notice">{{ modes[current.mode] || 'Chưa cấu hình loại hình đơn vị.' }}</p></section>
    <section v-if="peopleMode && manager && current.mode!=='household'" class="tb-panel"><div class="tb-section"><h2>Phân công chứng từ</h2></div>
      <form class="tb-form tb-assign" data-testid="people-assign" @submit.prevent="configure('assignment')">
        <label class="tb-assign-person">Người dùng<select v-model="staff" required @change="pick"><option disabled value="">Chọn người dùng</option><option v-for="p in people" :key="p.username" :value="p.username">{{ p.fullname ? p.fullname + ' (' + p.username + ')' : p.username }}</option></select></label>
        <label>Phân công<select v-model="reviewer"><option :value="false">Người lập</option><option :value="true">Duyệt và ghi sổ</option></select></label>
        <label v-if="reviewer && current.mode==='enterprise'" class="tb-assign-check"><input v-model="signer" type="checkbox">Ký cấp hai cho chứng từ mới</label>
        <button class="tb-primary" :disabled="saving || !staff">Lưu phân công</button></form>
      <dl class="tb-duties"><div><dt>Người lập</dt><dd>Soạn và gửi chứng từ vào tháng đang mở. Không duyệt, không ghi sổ.</dd></div>
        <div><dt>Duyệt và ghi sổ</dt><dd>Duyệt, trả lại hoặc ghi sổ chứng từ do người khác lập. Cũng lập được chứng từ.</dd></div>
        <div v-if="current.mode==='enterprise'"><dt>Ký cấp hai</dt><dd>Ký chứng từ đã duyệt trước khi ghi sổ. Không ký chứng từ do chính mình duyệt.</dd></div></dl>
      <p v-if="!current.uses_review" class="tb-notice" data-testid="people-review-start"><strong>Đơn vị chưa dùng luồng duyệt.</strong> Sau lần phân công hoặc mở kỳ đầu tiên, mọi chứng từ của đơn vị phải do người được phân công lập và chỉ ghi vào tháng đang mở. Hãy phân công cả chính bạn nếu bạn cũng lập hoặc duyệt chứng từ.</p></section>
    <section v-if="peopleMode && current && current.mode!=='household'" class="tb-panel" data-testid="people-periods"><div class="tb-section"><h2>Kỳ ghi sổ</h2>
                                                                                                                        <label v-if="yearList.length" class="tb-period-year">Năm<select v-model="periodYear" @change="loadPeriods"><option v-for="y in yearList" :key="y" :value="y">{{ y }}</option></select></label></div>
      <p v-if="!yearList.length" class="tb-help tb-inset">Đơn vị chưa có năm tài chính.</p>
      <ol v-else class="tb-periods"><li v-for="m in months" :key="m.key" :data-month="m.key">
        <span class="tb-period-name">Tháng {{ m.month }}</span><span :class="['tb-period-state', m.state]">{{ periodText[m.state] }}</span>
        <button v-if="manager" class="tb-link" :disabled="saving" @click="setPeriod(m)">{{ m.state==='open' ? 'Khóa kỳ' : 'Mở kỳ' }}</button></li></ol>
      <p class="tb-help tb-inset">Chứng từ chỉ gửi và ghi sổ được vào tháng đang mở. Tháng chưa mở hoặc đã khóa thì không ai ghi được.</p></section>
    <el-dialog :visible="!!dialog" :title="dialog==='grant' ? 'Cấp quyền truy cập' : dialog==='user' ? 'Tạo người dùng' : 'Tạo đơn vị kế toán'" @close="dialog=''; account.password=''">
      <form class="tb-editor" @submit.prevent="save"><template v-if="dialog==='grant'">
                                                       <label>Tên đăng nhập đã có<input v-model.trim="grant.username" required maxlength="120"></label>
                                                       <label>Quyền<select v-model="grant.role"><option value="accountant">Kế toán</option><option value="manager">Quản trị đơn vị</option></select></label>
                                                     </template><template v-else-if="dialog==='user'"><label>Họ tên<input v-model.trim="account.name" required maxlength="150"></label><label>Tên đăng nhập<input v-model.trim="account.username" required minlength="3" maxlength="80"></label><label>Email<input v-model.trim="account.email" type="email" required></label><label>Mật khẩu (từ 12 ký tự)<input v-model="account.password" type="password" autocomplete="new-password" required minlength="12"></label>
                                                     </template><template v-else><label>Tên đơn vị<input v-model.trim="org.name" required maxlength="150"></label><label>Mã số thuế<input v-model.trim="org.mst" required pattern="[0-9]{10}(-?[0-9]{3})?"></label><label>Email<input v-model.trim="org.email" type="email" required></label><label>Năm tài chính<input v-model.number="org.year" type="number" min="1900" max="2200" required></label></template>
        <button class="tb-primary" :disabled="saving">Lưu</button></form>
    </el-dialog>
  </main>
</template>
<script>
import { bookAccessInfo, verifyUnitEntry } from '@/utils/unit-switch'
import request from '@/utils/request'
import { selectedUnit, selectedYear, setUnit, unassigned, defaultYear } from '@/utils/work-unit'
import UnitYears from './UnitYears'
import YearReminder from './YearReminder'
import UnitWorkload from './UnitWorkload'
import AccessChanges from './AccessChanges'
import RowAction from '@/components/RowAction'
export default {
  components: { RowAction, UnitWorkload, AccessChanges, UnitYears, YearReminder },
  props: { peopleMode: Boolean },
  data() {
    return { active: selectedUnit(), notice: '', switching: false, units: [], people: [], term: '', busy: true, saving: false, dialog: '', error: '',
      statusTone: { ok: 'ok', warning: 'warn', danger: 'bad' }, staff: '', signer: false, reviewer: false, periods: [], periodYear: '', periodText: { open: 'Đang mở', locked: 'Đã khóa', none: 'Chưa mở' }, mode: '', modes: { household: 'Hộ kinh doanh, gói Mini', sme: 'Doanh nghiệp nhỏ, gói Basic', enterprise: 'Doanh nghiệp lớn hoặc tập đoàn, gói Pro', agency: 'Đại lý kế toán, thuế, gói Partner' },
      years: {}, activeYear: '', account: { username: '', name: '', password: '', email: '' }, grant: { username: '', role: 'accountant' }, org: { name: '', email: '', mst: '', year: new Date().getFullYear() }}
  },
  computed: {
    noUnit() { return unassigned() },
    current() { return this.units.find(u => u.mst === this.active) }, manager() { return this.current && this.current.role === 'manager' },
    yearList() { return this.current && this.current.years ? this.current.years.split(',') : [] },
    months() {
      const state = {}; for (const p of this.periods)state[p.month] = p.is_open ? 'open' : 'locked'
      return Array.from({ length: 12 }, (_, i) => { const key = this.periodYear + '-' + String(i + 1).padStart(2, '0'); return { key, month: i + 1, state: state[key] || 'none' } })
    },
    filtered() { return this.units.filter(u => (u.name + ' ' + u.mst).toLowerCase().includes(this.term.toLowerCase().trim())).map(u => ({ ...u, access: bookAccessInfo(u) })) }
  },
  created() {
    this.notice = sessionStorage.getItem('tb-unit-notice') || ''
    sessionStorage.removeItem('tb-unit-notice')
    this.load()
  },
  methods: {
    async configure(kind, data) {
      this.saving = true
      try {
        if (kind === 'assignment')data = { username: this.staff, reviewer: this.reviewer, signer: this.current.mode === 'enterprise' && this.reviewer && this.signer }
        await request.put('/portal/voucher-reviews/' + kind, data, { localErrors: true })
        this.$message.success('Đã cập nhật sổ kế toán.')
        await this.load()
      } catch (e) { this.$message.error((e.response && e.response.data && e.response.data.message) || 'Chưa cập nhật được.') } finally { this.saving = false }
    },
    async setPeriod(m) {
      const open = m.state !== 'open'
      if (!open) try { await this.$confirm('Khóa kỳ tháng ' + m.month + '/' + this.periodYear + '? Không ai gửi hay ghi sổ chứng từ vào tháng này cho đến khi mở lại.', 'Khóa kỳ ghi sổ', { confirmButtonText: 'Khóa kỳ', cancelButtonText: 'Hủy' }) } catch { return }
      await this.configure('period', { month: m.key + '-01', open })
    },
    async loadPeriods() {
      if (!this.periodYear) { this.periods = []; return }
      try { this.periods = await request.get('/portal/access/periods', { params: { year: this.periodYear }, localErrors: true }) } catch { this.periods = []; this.$message.error('Không tải được kỳ ghi sổ.') }
    },
    pick() { const p = this.people.find(x => x.username === this.staff); this.reviewer = !!(p && p.reviewer); this.signer = !!(p && p.signer) },
    duty(row) {
      if (row.reviewer === null || row.reviewer === undefined) return 'Chưa phân công'
      return row.reviewer ? (row.signer ? 'Duyệt, ghi sổ và ký cấp hai' : 'Duyệt và ghi sổ') : 'Người lập'
    },
    roleName(role) { return role === 'manager' ? 'Quản trị đơn vị' : 'Kế toán' },
    async load() {
      this.busy = true; this.error = ''
      try {
        this.units = await request.get('/portal/access/units', { localErrors: true })
        this.mode = this.current && this.current.mode || ''
        const session = this.$store.state.user.user.user
        this.activeYear = String(selectedYear() || session.financialYear || '')
        for (const u of this.units) {
          const keep = u.mst === this.active && this.activeYear && (!u.years || u.years.split(',').includes(this.activeYear))
          this.$set(this.years, u.mst, keep ? this.activeYear : String(defaultYear(u) || ''))
        }
        if (this.peopleMode) {
          this.people = await request.get('/portal/access/people', { localErrors: true })
          // The link after adding a year opens the periods of that year.
          const asked = this.$route && this.$route.query.year
          if (this.yearList.includes(asked) && !this.periodYear) this.periodYear = asked
          if (!this.yearList.includes(this.periodYear)) this.periodYear = this.yearList.includes(this.activeYear) ? this.activeYear : (this.yearList[0] || '')
          if (this.current && this.current.mode !== 'household') await this.loadPeriods()
        }
      } catch { this.error = 'Không tải được thông tin quyền hoặc đơn vị.' } finally { this.busy = false }
    },
    canEnter(row) { return bookAccessInfo(row).canEnter },
    async choose(rowOrMst) {
      if (this.switching) return
      const targetMst = typeof rowOrMst === 'string' ? rowOrMst : rowOrMst.mst
      const chosenYear = this.years[targetMst]
      this.switching = true
      try {
        const result = await verifyUnitEntry(targetMst)
        if (result.units) {
          const years = {}
          for (const u of result.units) {
            const available = (u.years || '').split(',')
            const selected = u.mst === targetMst ? chosenYear : this.years[u.mst]
            years[u.mst] = available.includes(selected) ? selected : String(defaultYear(u) || '')
          }
          this.units = result.units
          this.years = years
        }
        if (!result.ok) {
          this.notice = 'Không thể chuyển sang đơn vị ' + targetMst + ': ' + result.reason
          this.$message.warning(this.notice)
          return
        }
        setUnit(targetMst, this.years[targetMst])
        window.location.hash = '/dashboard'
        window.location.reload()
      } finally {
        this.switching = false
      }
    },
    async saveMode() { this.saving = true; try { await request.put('/portal/access/profile', { mode: this.mode }, { localErrors: true }); await this.load(); this.$message.success('Đã lưu loại hình đơn vị') } catch { this.error = 'Chưa lưu được loại hình.' } finally { this.saving = false } },
    async save() {
      this.saving = true
      try {
        if (this.dialog === 'grant') await request.put('/portal/access/people', this.grant, { localErrors: true })
        else if (this.dialog === 'user') await request.post('/portal/access/users', this.account, { localErrors: true })
        else await request.post('/portal/access/units', this.org, { localErrors: true })
        this.dialog = ''; await this.load()
      } catch (e) { this.$message.error((e.response && e.response.data && e.response.data.message) || 'Không lưu được. Kiểm tra quyền, tên đăng nhập hoặc MST.') } finally { this.saving = false }
    },
    async revoke(row) {
      const what = row.home ? 'Quyền Quản trị đơn vị của ' + row.username + ' sẽ bị gỡ, người này còn quyền Kế toán tại đơn vị gốc.' : row.username + ' sẽ không vào được đơn vị này nữa.'
      try { await this.$confirm(what + ' Bạn có chắc muốn thu hồi?', 'Thu hồi quyền', { confirmButtonText: 'Thu hồi', cancelButtonText: 'Hủy', type: 'warning' }) } catch { return }
      try { await request.delete('/portal/access/people', { params: { username: row.username }, localErrors: true }); await this.load() } catch (e) { this.$message.error((e.response && e.response.data && e.response.data.message) || 'Không thể thu hồi quyền này.') }
    }
  }
}
</script>
<style scoped>
.tb-unit-start { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 24px; padding: 18px 20px; }
.tb-unit-start p { flex: 1 1 420px; margin: 0; color: var(--tb-ink); line-height: 1.6; }
.tb-unit-start strong { color: var(--tb-seal-text); }
.tb-unit-start a { text-decoration: none; }
.tb-inset { padding: 0 20px; }
.tb-muted { color: var(--tb-muted); font-size: 13px; }
.tb-panel .tb-notice { margin: 0; border-top: 1px solid var(--tb-line); }
.tb-notice strong { color: var(--tb-seal-text); }
.tb-assign { padding-top: 0; }
.tb-assign select { min-height: 38px; min-width: 180px; }
.tb-assign-person select { min-width: 280px; }
.tb-assign-check { display: flex !important; align-items: center; gap: 8px; min-height: 38px; }
.tb-assign .tb-primary { min-height: 38px; }
.tb-duties { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; margin: 0; padding: 0 20px 18px; }
.tb-duties div { padding: 10px 12px; border-left: 3px solid var(--tb-line); }
.tb-duties dt { font-weight: 600; color: var(--tb-ink); margin-bottom: 4px; }
.tb-duties dd { margin: 0; color: var(--tb-muted); font-size: 13px; line-height: 1.5; }
.tb-period-year { display: flex; align-items: center; gap: 8px; }
.tb-period-year select { min-height: 34px; padding: 4px 8px; border: 1px solid #C3C9D6; border-radius: var(--tb-radius); background: var(--tb-surface); color: var(--tb-ink); }
.tb-periods { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 8px; margin: 0; padding: 0 20px; list-style: none; }
@media (max-width: 1100px) { .tb-periods { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
@media (max-width: 640px) { .tb-periods { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.tb-periods li { display: flex; flex-direction: column; gap: 4px; padding: 10px 12px; background: var(--tb-surface, #fff); border: 1px solid var(--tb-line, #D5DAE5); border-radius: 4px; }
.tb-period-name { font-weight: 600; color: var(--tb-ink); }
.tb-period-state { color: var(--tb-muted, #3D4659); font-size: 13px; }
.tb-period-state.open { color: var(--tb-ink); font-weight: 600; }
.tb-periods li:has(.tb-period-state.open) { border-left: 3px solid var(--tb-brand); }
.tb-periods .tb-link { align-self: flex-start; padding: 0; font-size: 13px; }
</style>
