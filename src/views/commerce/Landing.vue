<template>
  <public-layout>
    <div class="plans">
    <section><h1>Bảng giá TrustBook Cloud</h1>
      <label>Chu kỳ thanh toán <select v-model.number="months"><option v-for="n in [1,6,12]" :key="n" :value="n">{{ n }} tháng</option></select></label>
      <p v-if="error" role="alert">{{ error }}</p>
      <div class="cards"><article v-for="s in solutions" :key="s.plan" :class="{selected:s.plan===$route.query.plan}">
        <h2>{{ s.plan }}</h2><h3>{{ s.audience }}</h3><p>{{ s.description }}</p>
        <template v-if="offers[s.plan]">
          <p>{{ offers[s.plan].units }} đơn vị, {{ offers[s.plan].seats }} người dùng</p>
          <strong>{{ money(amount(s.plan).total) }}</strong> trả trước
          <p>{{ money(amount(s.plan).total / months) }}/tháng<template v-if="amount(s.plan).discount">, tiết kiệm {{ money(amount(s.plan).discount) }}</template></p>
          <router-link class="action" :to="{path:$store.getters.token?'/portal/service':'/tai-khoan-dich-vu',query:{plan:s.plan,months:String(months)}}">Đăng ký {{ s.plan }}</router-link>
        </template><p v-else>{{ loading ? 'Đang tải giá…' : 'Chưa công bố giá cho gói này.' }}</p>
        <button v-if="['Pro','Partner'].includes(s.plan)" type="button" class="tb-btn tb-btn--ghost" @click="consult=s.plan;message=''">Yêu cầu tư vấn {{ s.plan }}</button>
      </article></div>
      <form v-if="consult" @submit.prevent="send"><h2>Tư vấn {{ consult }}</h2>
        <label>Email liên hệ <input v-model.trim="email" required type="email"></label>
        <label>Nhu cầu triển khai <input v-model.trim="need" required maxlength="1500"></label>
        <button :disabled="sending">Gửi yêu cầu tư vấn</button></form><p role="status">{{ message }}</p>
    </section>
    </div>
  </public-layout>
</template>
<script>
import request from '@/utils/request'
import { solutions, quote, money } from './offers'
import PublicLayout from './site/PublicLayout'
import { loadCatalog } from './site/catalog'
export default {
  components: { PublicLayout },
  data: () => ({ solutions, offers: {}, months: 1, loading: true, error: '',consult:'',email:'',need:'',message:'',sending:false }),
  async created() {
    try {
      const rows = await loadCatalog()
      this.offers = Object.fromEntries(rows.map(row => [row.plan, row]))
    } catch { this.error = 'Không tải được bảng giá.' } finally { this.loading = false }
  },
  methods: { money, amount(plan) { return quote(this.offers[plan], this.months) },
    async send(){if(this.sending)return;this.sending=true
      try{const r=await request.post('/commerce/consultation',{plan:this.consult,email:this.email,description:this.need},{localErrors:true})
        this.message='Đã nhận yêu cầu '+r.id;this.consult='';this.need=''}catch{this.message='Chưa gửi được yêu cầu.'}finally{this.sending=false}}
  }
}
</script>
<style scoped>
/* Interim styling on the new tokens. The full pricing redesign is step U2-U3 of the UI spec. */
section{max-width:1200px;margin:auto;padding:26px 24px}
h1{font-size:clamp(30px,5vw,48px);margin:24px 0;font-weight:800;letter-spacing:-0.02em}h2{font-size:28px;margin:0}h3{font-size:17px}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px;margin:26px 0}
article{background:#fff;border:1px solid var(--tb-line);border-top:4px solid var(--tb-primary);border-radius:var(--tb-radius);padding:22px;line-height:1.55}
article.selected{border:3px solid var(--tb-seal);border-top-width:8px}
select,.action{padding:9px 13px;border-radius:var(--tb-radius)}.action{display:inline-block;background:var(--tb-primary);color:#fff;text-decoration:none;font-weight:700}
select{border:1px solid var(--tb-line-strong)}
</style>
