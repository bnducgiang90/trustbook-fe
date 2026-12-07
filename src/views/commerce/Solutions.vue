<template>
  <public-layout>
    <div class="solutions">
    <section v-if="current">
      <router-link to="/trang-chu">Tất cả giải pháp</router-link>
      <h1>{{ current.audience }}</h1><p class="intro">{{ current.description }}</p>
      <h2>Bắt đầu với {{ current.plan }}</h2>
      <ol><li v-for="step in current.steps" :key="step">{{ step }}</li></ol>
      <router-link class="action" :to="{path:'/goi-dich-vu',query:{plan:current.plan}}">Xem giá gói {{ current.plan }}</router-link>
    </section>
    <section v-else>
      <h1>Giải pháp kế toán theo mô hình kinh doanh</h1>
      <div class="options"><router-link v-for="item in items" :key="item.slug" :to="'/giai-phap/'+item.slug">
        <small>{{ item.plan }}</small><h2>{{ item.audience }}</h2><p>{{ item.description }}</p>
      </router-link></div>
    </section>
    </div>
  </public-layout>
</template>
<script>
import { solutions } from './offers'
import PublicLayout from './site/PublicLayout'
const steps = [
  ['Mở sổ cho hộ và chọn ngày bắt đầu.', 'Ghi khoản thu, khoản chi và kiểm tra chênh lệch trong tháng.'],
  ['Phân công người lập và người duyệt, mở kỳ kế toán.', 'Ghi sổ phiếu mua chịu, thanh toán nhà cung cấp và đối chiếu công nợ.'],
  ['Chọn đơn vị hạch toán và giao quyền cho kế toán phụ trách.', 'Chạy thử một kỳ, kiểm tra số phiếu đã ghi sổ tại từng đơn vị.'],
  ['Khai báo công ty mẹ, công ty con và chi nhánh.', 'Chọn đơn vị chạy thử, đối chiếu tiến độ các đơn vị trong phạm vi được giao.'],
  ['Khai riêng bên mua dịch vụ và từng khách hàng được ủy quyền.', 'Giao người phụ trách từng sổ và gửi báo cáo cho đúng đại diện khách hàng.']
]
const items = [
  { ...solutions[0],slug:'ho-kinh-doanh' },{ ...solutions[1],slug:'doanh-nghiep-nho-va-vua' },
  { ...solutions[2],slug:'doanh-nghiep-lon',audience:'Doanh nghiệp lớn' },
  { ...solutions[2],slug:'tap-doan',audience:'Tập đoàn',description:'Quản lý cấu trúc công ty mẹ, công ty con và theo dõi tiến độ ghi sổ từng đơn vị.' },
  { ...solutions[3],slug:'dai-ly-ke-toan' }
].map((item,i)=>({...item,steps:steps[i]}))
export default {
  components: { PublicLayout },
  data:()=>({items}),
  computed:{ current(){return items.find(item=>item.slug===this.$route.params.audience)} }
}
</script>
<style scoped>
/* Interim styling on the new tokens. Home and solution pages are redesigned in steps U4-U5 of the UI spec. */
section{max-width:1200px;margin:auto;padding:26px 24px}
h1{max-width:780px;font-size:clamp(32px,5vw,52px);line-height:1.1;font-weight:800;letter-spacing:-0.02em}h2{font-size:22px}
.options{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:16px}
.options a{display:block;background:#fff;border:1px solid var(--tb-line);border-top:4px solid var(--tb-primary);padding:22px;border-radius:var(--tb-radius);color:var(--tb-ink);text-decoration:none}
.options a:hover{border-color:var(--tb-ink-2);border-top-color:var(--tb-seal)}
p,li{line-height:1.6}.intro{font-size:20px;max-width:760px;color:var(--tb-ink-2)}.action{display:inline-block;background:var(--tb-primary);color:#fff;padding:12px 18px;border-radius:var(--tb-radius);margin-top:12px;text-decoration:none;font-weight:700}
</style>
