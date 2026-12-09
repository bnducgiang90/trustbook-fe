<template>
  <main class="tb-page"><header class="tb-heading"><h1>Thông tin kết nối</h1><router-link class="tb-secondary" to="/portal/receive">Nhận tệp XML</router-link></header>
    <section class="tb-panel"><div class="tb-section"><div><h2>API tiếp nhận hóa đơn</h2><p>POST <code>/api/integrations/invoices</code></p></div><router-link class="tb-link" to="/portal/inbox">Hộp thư hóa đơn</router-link></div>
      <form v-if="manager" class="tb-form" @submit.prevent="create"><label>Tên kết nối<input v-model.trim="title" required maxlength="160" placeholder="Tên nhà cung cấp hoặc hệ thống"></label>
        <label>Số ngày hiệu lực<input v-model.number="days" type="number" required min="1" max="365"></label><button class="tb-primary" :disabled="busy">Tạo khóa tiếp nhận</button></form>
      <el-table :data="connections" empty-text="Chưa có kết nối API"><el-table-column prop="title" label="Hệ thống"/><el-table-column label="Trạng thái"><template slot-scope="{row}"><status-text :text="row.status" /></template></el-table-column><el-table-column prop="expiry" label="Hạn dùng"/><el-table-column prop="received" label="Hóa đơn mới"/><el-table-column prop="last_received" label="Lần nhận gần nhất" min-width="170"/>
        <el-table-column v-if="manager" label="Thao tác" width="84" align="center"><template slot-scope="{row}"><row-action v-if="row.status==='Đang nhận'" icon="el-icon-remove-outline" label="Thu hồi" tone="danger" @click="revoke(row)" /></template></el-table-column></el-table>
    </section>
    <p v-if="error" class="tb-notice" role="alert">{{error}}</p>
    <el-dialog :visible="!!secret" title="Khóa tiếp nhận hóa đơn" width="min(600px,94vw)" @close="secret=''"><p>Khóa chỉ hiển thị một lần. Hệ thống gửi dùng tiêu đề Authorization với giá trị Bearer và khóa này.</p><input aria-label="Khóa tiếp nhận" :value="secret" readonly @focus="$event.target.select()"></el-dialog>
    <router-link class="tb-link" to="/portal/connection-notes">Hồ sơ nhà cung cấp và đầu mối liên hệ</router-link>
  </main>
</template>
<script>
import request from '@/utils/request'
import {selectedUnit} from '@/utils/work-unit'
import RowAction from '@/components/RowAction'
import StatusText from '@/components/StatusText'
export default {
  components: { StatusText, RowAction },
  data(){return {connections:[],manager:false,title:'',days:30,secret:'',error:'',busy:false}},
  created(){this.load()},
  methods:{
    async load(){
      this.error=''
      try {
        const [units,connections]=await Promise.all([request.get('/portal/access/units',{localErrors:true}),request.get('/portal/connections/list',{localErrors:true})])
        this.manager=units.some(u=>u.mst===selectedUnit() && u.role==='manager')
        this.connections=connections
      } catch {this.error='Không tải được danh sách kết nối.'}
    },
    async create(){this.busy=true
      try {const r=await request.post('/portal/connections/keys',{title:this.title,days:this.days},{localErrors:true});this.secret=r.key;this.title='';await this.load()}
      catch {this.error='Không tạo được khóa tiếp nhận.'} finally{this.busy=false}
    },
    async revoke(row){try{await this.$confirm('Thu hồi khóa của '+row.title+'?', 'Xác nhận')}catch{return}
      try {await request.delete('/portal/connections/keys/'+row.id,{localErrors:true});await this.load()}catch{this.error='Không thu hồi được khóa.'}
    }
  }
}
</script>
