<template>
  <main class="tb-page"><header class="tb-heading"><div><h1>{{ peopleMode ? 'Người dùng & quyền truy cập' : 'Đơn vị kế toán' }}</h1><p v-if="noUnit">Chưa chọn đơn vị làm việc</p><p v-else>Đơn vị đang làm việc <strong v-if="active" class="tb-mst">MST {{ active }}</strong></p></div>
    <div v-if="peopleMode && manager" class="tb-actions"><button class="tb-secondary" @click="dialog='grant'">Cấp quyền truy cập</button><button class="tb-primary" @click="dialog='user'">Tạo người dùng</button></div>
    <button v-else-if="!peopleMode && current && current.create_unit" class="tb-primary" @click="dialog='create'">Tạo đơn vị</button></header>
    <p v-if="error" class="tb-notice" role="alert">{{error}} <button @click="load">Tải lại</button></p>
    <section v-if="peopleMode" class="tb-panel"><el-table v-loading="busy" :data="people"><el-table-column prop="username" label="Tên đăng nhập"/><el-table-column prop="fullname" label="Họ tên"/><el-table-column prop="email" label="Email"/><el-table-column label="Quyền truy cập"><template slot-scope="{row}">{{ roleName(row.role) }}</template></el-table-column>
      <el-table-column v-if="manager" label=""><template slot-scope="{row}"><button v-if="!row.home || row.role==='manager'" class="tb-link" @click="revoke(row)">Thu hồi quyền được cấp</button></template></el-table-column>
    </el-table><p class="tb-help">Quản trị đơn vị có thể cấp và thu hồi quyền truy cập. Mỗi người dùng luôn có quyền kế toán tại đơn vị gốc.</p>
      <p v-if="!busy && !manager" class="tb-help" data-testid="people-readonly"><strong>Bạn đang xem với quyền {{ current ? roleName(current.role) : 'Kế toán' }}.</strong> Cấp quyền, tạo người dùng, thu hồi quyền, phân công người lập và người duyệt, mở hoặc khóa kỳ ghi sổ do Quản trị đơn vị thực hiện.</p></section>
    <section v-if="!peopleMode && noUnit && !busy" class="tb-panel tb-unit-start">
      <p v-if="units.length"><strong>Chọn đơn vị để bắt đầu.</strong> Bấm Áp dụng ở đơn vị bạn được cấp quyền.</p>
      <p v-else><strong>Tài khoản chưa có đơn vị kế toán.</strong> Đơn vị có mã số thuế thật được mở sau khi gói dịch vụ có hiệu lực và yêu cầu mở sổ được duyệt. Nếu đơn vị đã có trên TrustBook, nhờ quản trị đơn vị cấp quyền cho email này.</p>
      <router-link v-if="!units.length" to="/portal/service" class="tb-primary">Đến Gói dịch vụ</router-link>
    </section>
    <section v-if="!peopleMode && !(noUnit && !units.length)" class="tb-panel"><div class="tb-filters"><label>Tìm đơn vị<input v-model="term" type="search" placeholder="Tên hoặc MST"></label></div><el-table v-loading="busy" :data="filtered">
      <el-table-column prop="name" label="Tên đơn vị" min-width="190"/><el-table-column prop="mst" label="Mã số thuế"/><el-table-column label="Quyền"><template slot-scope="{row}">{{roleName(row.role)}}</template></el-table-column>
      <el-table-column label="Năm tài chính"><template slot-scope="{row}"><select v-if="row.years" v-model="years[row.mst]" :aria-label="'Năm của ' + row.mst"><option v-for="y in row.years.split(',')" :key="y">{{y}}</option></select></template></el-table-column>
      <el-table-column><template slot-scope="{row}"><button class="tb-link" :disabled="row.mst===active && years[row.mst]===activeYear" @click="choose(row.mst)">{{row.mst===active && years[row.mst]===activeYear ? 'Đang làm việc' : 'Áp dụng'}}</button></template></el-table-column>
    </el-table></section>
    <unit-workload v-if="!peopleMode && activeYear && !noUnit" :year="activeYear" />
    <section v-if="!peopleMode && current" class="tb-panel"><div class="tb-section"><h2>Không gian làm việc của đơn vị</h2></div>
      <form v-if="manager" class="tb-form" @submit.prevent="saveMode"><label>Loại hình<select v-model="mode" required><option disabled value="">Chọn loại hình</option><option v-for="(label,key) in modes" :key="key" :value="key">{{label}}</option></select></label><button class="tb-primary" :disabled="saving">Lưu cấu hình</button></form>
      <p v-else class="tb-notice">{{modes[current.mode] || 'Chưa cấu hình loại hình đơn vị.'}}</p></section>
    <section v-if="peopleMode && manager && current.mode!=='household'" class="tb-panel"><h2>Phân công và kỳ ghi sổ</h2>
      <form class="tb-filters" @submit.prevent="configure('assignment')"><label>Tên đăng nhập trong sổ<input v-model.trim="staff" required></label>
        <label>Phân công<select v-model="reviewer"><option :value="false">Người lập</option><option :value="true">Duyệt và ghi sổ</option></select></label><label v-if="reviewer && current.mode==='enterprise'"><input v-model="signer" type="checkbox">Người ký cấp hai cho chứng từ mới</label><button :disabled="saving">Lưu phân công</button></form>
      <form class="tb-filters" @submit.prevent="configure('period')"><label>Tháng kế toán<input v-model="period" type="month" required></label>
        <label>Quyền ghi<select v-model="periodOpen"><option :value="true">Mở kỳ</option><option :value="false">Khóa kỳ</option></select></label><button :disabled="saving">Lưu trạng thái kỳ</button></form></section>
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
import request from '@/utils/request'
import { selectedUnit, selectedYear, setUnit, unassigned } from '@/utils/work-unit'
import UnitWorkload from './UnitWorkload'
export default {
  components: { UnitWorkload },
  props: { peopleMode:Boolean },
  data() { return { active:selectedUnit(), units:[],people:[],term:'',busy:true,saving:false,dialog:'',error:'',
    staff:'',signer:false,reviewer:false,period:'',periodOpen:true,mode:'',modes:{household:'Hộ kinh doanh · Mini',sme:'Doanh nghiệp nhỏ · Basic',enterprise:'Doanh nghiệp lớn / tập đoàn · Pro',agency:'Đại lý kế toán / thuế · Partner'},
    years:{},activeYear:'',account:{username:'',name:'',password:'',email:''},grant:{username:'',role:'accountant'},org:{name:'',email:'',mst:'',year:new Date().getFullYear()} } },
  computed: {
    noUnit() { return unassigned() },
    current() { return this.units.find(u=>u.mst===this.active) }, manager() {return this.current && this.current.role==='manager'},
    filtered() { return this.units.filter(u=>(u.name+' '+u.mst).toLowerCase().includes(this.term.toLowerCase().trim())) }
  },
  created() { this.load() },
  methods: {
    async configure(kind) {
      this.saving=true
      try {
        const data=kind==='period'?{month:this.period+'-01',open:this.periodOpen}:{username:this.staff,reviewer:this.reviewer,signer:this.current.mode==='enterprise' && this.reviewer && this.signer}
        await request.put('/portal/voucher-reviews/'+kind,data,{localErrors:true})
        this.$message.success('Đã cập nhật sổ kế toán.')
      } catch(e){ this.error=(e.response && e.response.data.message) || 'Chưa cập nhật được.' } finally {this.saving=false}
    },
    roleName(role) {return role==='manager'?'Quản trị đơn vị':'Kế toán'},
    async load() {
      this.busy=true;this.error=''
      try {
        this.units=await request.get('/portal/access/units',{localErrors:true})
        this.mode=this.current && this.current.mode || ''
        const session=this.$store.state.user.user.user
        this.activeYear=String(selectedYear() || session.financialYear || '')
        for (const u of this.units) this.$set(this.years,u.mst,u.mst===this.active && this.activeYear ? this.activeYear : (u.years || '').split(',')[0])
        if(this.peopleMode)this.people=await request.get('/portal/access/people',{localErrors:true})
      } catch {this.error='Không tải được thông tin quyền hoặc đơn vị.'} finally {this.busy=false}
    },
    choose(mst) {setUnit(mst,this.years[mst]); window.location.hash='/dashboard'; window.location.reload()},
    async saveMode() {this.saving=true;try{await request.put('/portal/access/profile',{mode:this.mode},{localErrors:true});await this.load();this.$message.success('Đã lưu loại hình đơn vị')}catch{this.error='Chưa lưu được loại hình.'}finally{this.saving=false}},
    async save() {this.saving=true
      try {
        if(this.dialog==='grant') await request.put('/portal/access/people',this.grant,{localErrors:true})
        else if(this.dialog==='user') await request.post('/portal/access/users',this.account,{localErrors:true})
        else await request.post('/portal/access/units',this.org,{localErrors:true})
        this.dialog='';await this.load()
      } catch {this.$message.error('Không lưu được. Kiểm tra quyền, tên đăng nhập hoặc MST.')} finally {this.saving=false}
    },
    async revoke(row) {try {await this.$confirm('Thu hồi quyền đã cấp cho '+row.username+'?', 'Xác nhận')} catch{return}
      try {await request.delete('/portal/access/people',{params:{username:row.username},localErrors:true});await this.load()} catch{this.$message.error('Không thể thu hồi quyền này.')} }
  }
}
</script>
<style scoped>
.tb-unit-start { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 24px; padding: 18px 20px; }
.tb-unit-start p { flex: 1 1 420px; margin: 0; color: var(--tb-ink); line-height: 1.6; }
.tb-unit-start strong { color: var(--tb-seal-text); }
.tb-unit-start a { text-decoration: none; }
</style>
