<template><main class="account"><router-link to="/goi-dich-vu">Bảng giá TrustBook</router-link>
  <h1>Tài khoản mua dịch vụ</h1>
  <p v-if="$route.query.plan">{{ $route.query.plan }} · {{ $route.query.months }} tháng</p>
  <label>Email<input v-model.trim="email" type="email" autocomplete="email" required></label>
  <form @submit.prevent="login"><label>Mật khẩu<input v-model="password" type="password" required autocomplete="current-password"></label><button :disabled="busy">Đăng nhập để mua gói</button></form>
  <details v-if="available"><summary>Tạo tài khoản hoặc đặt lại mật khẩu</summary>
    <p>Nhận mã xác thực qua email rồi đặt mật khẩu cho tài khoản mua dịch vụ.</p>
    <button :disabled="busy" @click="send">Gửi mã xác thực</button>
    <form @submit.prevent="confirm"><label>Mã từ email<input v-model.trim="code" required></label>
      <label>Họ tên<input v-model.trim="name" required maxlength="100"></label>
      <label>Mật khẩu mới<input v-model="nextPassword" type="password" required minlength="12" autocomplete="new-password"></label>
      <button :disabled="busy">Xác thực và tiếp tục</button></form>
  </details>
  <p role="status">{{ feedback }}</p>
  <router-link :to="{path:'/login',query:{redirect:destination}}">Đăng nhập bằng tài khoản kế toán</router-link>
</main></template>
<script>
import request from '@/utils/request'
export default {
  data:()=>({available:false,busy:false,email:'',password:'',nextPassword:'',code:'',name:'',feedback:''}),
  computed:{destination(){return this.$router.resolve({path:'/portal/service',query:{plan:this.$route.query.plan,months:this.$route.query.months,invite:this.$route.query.invite}}).route.fullPath}},
  async created(){try{this.available=(await request.get('/commerce/registration',{localErrors:true})).available}catch{this.feedback='Chưa tải được dịch vụ đăng ký.'}},
  methods:{
    async action(work){if(this.busy)return;this.busy=true;this.feedback=''
      try{await work()}catch(e){this.feedback=e.response?.data?.message || 'Không hoàn tất yêu cầu. Kiểm tra thông tin hoặc thử lại.'}finally{this.busy=false}},
    authenticate(password){return this.$store.dispatch('user/login',{username:this.email,password,financialYear:new Date().getFullYear()})},
    login(){return this.action(async()=>{await this.authenticate(this.password);await this.$router.push(this.destination)})},
    send(){return this.action(async()=>{await request.post('/commerce/registration/code',{email:this.email},{localErrors:true});this.feedback='Kiểm tra hộp thư để nhận mã có hiệu lực 15 phút.'})},
    confirm(){return this.action(async()=>{await request.post('/commerce/registration/confirm',{email:this.email,code:this.code,name:this.name,password:this.nextPassword},{localErrors:true})
      await this.authenticate(this.nextPassword);await this.$router.push(this.destination)})}
  }
}
</script>
<style scoped>
.account{max-width:460px;margin:5vh auto;padding:24px}.account form,.account label{display:grid;gap:8px;margin:14px 0}.account input,.account button{padding:10px}.account button{background:#155bc4;color:white;border:0}.account summary{cursor:pointer;padding:12px 0}
</style>
