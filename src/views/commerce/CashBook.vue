<template>
  <main class="tb-page cashbook"><router-link class="tb-link" to="/portal/service">Gói dịch vụ</router-link><h1>Sổ thu chi của hộ</h1>
    <p>Đơn vị {{ mst }}</p>
    <year-reminder :mst="mst" />
    <label class="cashbook-month">Tháng <input v-model="month" type="month" @change="load"></label>
    <p v-if="error" role="alert">{{ error }}</p>
    <p v-if="loaded">Tổng thu {{ money(received) }} · Tổng chi {{ money(spent) }} · Chênh lệch {{ money(received-spent) }}</p>
    <form @submit.prevent="save"><label>Loại phiếu<select v-model="direction"><option value="receipt">Thu tiền</option><option value="expense">Chi tiền</option></select></label>
      <label>Thanh toán công nợ<select v-model="dueId"><option value="">Phiếu thông thường</option><option v-for="d in dues.filter(d=>d.direction===direction && Number(d.remaining)>0)" :key="d.id" :value="d.id">{{ d.partner }} · {{ money(d.remaining) }}</option></select></label>
      <label>Ngày giao dịch<input v-model="day" required type="date"></label>
      <label>Số tiền (VND)<input v-model.number="amount" required type="number" min="1" max="1000000000000" step="1"></label>
      <label class="cashbook-wide">Nội dung<input v-model.trim="memo" required maxlength="150"></label>
      <button class="tb-primary" :disabled="busy">Ghi phiếu</button></form>
    <section><h2>Công nợ đến cuối tháng</h2><p v-for="d in dues" :key="d.id">{{ d.partner }} · {{ d.direction==='receipt'?'Phải thu':'Phải trả' }} · Còn {{ money(d.remaining) }}</p>
      <details><summary>Ghi khoản công nợ</summary><form @submit.prevent="addDue"><label>Đối tác<input v-model.trim="partner" required maxlength="150"></label>
        <label>Loại công nợ<select v-model="dueDirection"><option value="receipt">Phải thu</option><option value="expense">Phải trả</option></select></label>
        <label>Ngày ghi nợ<input v-model="dueDay" required type="date"></label><label>Giá trị khoản nợ (VND)<input v-model.number="dueAmount" required min="1" step="1" type="number"></label>
        <button class="tb-primary" :disabled="busy">Ghi công nợ</button></form></details></section>
    <article v-for="r in rows" :key="r.id"><strong>{{ r.direction==='receipt'?'Thu':'Chi' }} {{ money(r.amount) }}</strong>
      <p>{{ r.day }} · {{ r.memo }}</p><small>Mã phiếu {{ r.id }}</small></article>
  </main>
</template>
<script>
import request from '@/utils/request'
import {money} from './offers'
import YearReminder from '@/views/portal/YearReminder'
import { selectedUnit, selectedYear } from '@/utils/work-unit'
// Today, unless the top bar shows another year for this unit (the chosen one, else the year of the sign-in):
// then the end of a past year or the start of a later one.
function workingDay(mst, session) {
  const today = new Date().toLocaleDateString('sv-SE')
  const year = selectedUnit() === mst ? String(selectedYear() || session.financialYear || '') : ''
  if (!year || today.startsWith(year)) return today
  return year + (year < today.slice(0, 4) ? '-12-31' : '-01-01')
}
export default {
  components: { YearReminder },
  data() {
    const session = (this.$store.state.user.user || {}).user || {}
    const day = this.$route.query.day || workingDay(this.$route.params.mst, session)
    return {day,dues:[],dueId:'',dueKey:null,dueDirection:'receipt',dueDay:day,dueAmount:null,partner:'',month:day.slice(0,7), direction:'receipt',amount:null,memo:'',id:null,rows:[],busy:false,loaded:false,error:'',sequence:0}},
  computed:{mst(){return this.$route.params.mst},url(){return '/commerce/cash/'+encodeURIComponent(this.mst)},
    received(){return this.sum('receipt')},spent(){return this.sum('expense')}},
  watch:{mst(){this.id=null;this.load()}},
  created(){this.load()},
  methods:{money,sum(direction){return this.rows.filter(r=>r.direction===direction).reduce((n,r)=>n+Number(r.amount),0)},
    async load(){const seq=++this.sequence;this.dues=[];this.dueId='';this.rows=[];this.loaded=false;this.error=''
      try{const config={params:{month:this.month},localErrors:true};const [rows,dues]=await Promise.all([request.get(this.url,config),request.get(this.url+'/dues',config)]);if(seq===this.sequence){this.rows=rows;this.dues=dues;this.loaded=true}}
      catch{if(seq===this.sequence)this.error='Không tải được sổ của hộ trong kỳ.'}},
    async addDue(){if(this.busy)return;this.busy=true;this.error=''
      try{if(!this.dueKey)this.dueKey=crypto.randomUUID()
        await request.post(this.url+'/dues',{id:this.dueKey,day:this.dueDay,direction:this.dueDirection,amount:this.dueAmount,partner:this.partner},{localErrors:true})
        this.dueKey=null;this.dueAmount=null;this.partner='';this.month=this.dueDay.slice(0,7);await this.load()
      }catch(e){this.error=e.response?.data?.message || 'Chưa lưu được khoản công nợ.'}finally{this.busy=false}},
    async save(){if(this.busy)return;this.busy=true;this.error=''
      try{if(!this.id)this.id=crypto.randomUUID()
        await request.post(this.url,{id:this.id,day:this.day,direction:this.direction,amount:this.amount,memo:this.memo,dueId:this.dueId || null},{localErrors:true})
        this.id=null;this.amount=null;this.memo='';this.month=this.day.slice(0,7);await this.load()
      }catch(e){this.error=e.response?.data?.message || 'Không ghi được phiếu. Kiểm tra kỳ, quyền và trạng thái gói.'}
      finally{this.busy=false}}
  }
}
</script>
<style scoped>
.cashbook { max-width: 760px; }
.cashbook form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px 16px; margin: 20px 0; }
.cashbook label { display: grid; grid-template-columns: minmax(0, 1fr); gap: 6px; }
.cashbook-month { width: fit-content; max-width: 100%; }
.cashbook-wide, .cashbook form button { grid-column: 1 / -1; }
.cashbook form button { justify-self: start; }
.cashbook input[type='number'] { text-align: right; font-variant-numeric: tabular-nums; }
.cashbook article { border-top: 1px solid var(--tb-line); padding: 14px 0; }
.cashbook [role='alert'] { color: var(--tb-debit); }
@media (max-width: 520px) { .cashbook form { grid-template-columns: minmax(0, 1fr); } }
</style>
