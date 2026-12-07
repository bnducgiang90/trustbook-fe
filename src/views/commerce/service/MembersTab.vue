<template>
  <div class="svc-tab">
    <section v-if="s.details.usage" class="svc-box">
      <h3>Người dùng</h3>
      <p>Đang dùng {{ s.details.usage.seats }} trên {{ s.details.usage.seatLimit || 0 }} chỗ, gồm thành viên và lời mời đang mở.</p>
    </section>
    <section v-if="s.space.role === 'owner' && !s.expired && s.space.plan" class="svc-box">
      <h3>Mời thành viên</h3>
      <form class="svc-form" @submit.prevent="s.invite">
        <label>Email người nhận<input v-model.trim="s.inviteEmail" required type="email"></label>
        <label>Quyền được mời<select v-model="s.inviteRole"><option value="member">Kế toán đơn vị</option><option value="billing">Quản lý thanh toán</option><option value="viewer">Xem hóa đơn</option></select></label>
        <label v-if="s.inviteRole === 'member'">Đơn vị được giao<select v-model="s.inviteUnit" required><option v-for="u in s.details.units" :key="u.mst" :value="u.mst">{{ u.name }}</option></select></label>
        <button class="svc-btn" :disabled="s.busy">Tạo lời mời</button>
        <div v-if="s.inviteLink" class="svc-copy" role="status">
          <p v-if="s.inviteMailed">Thư mời đã gửi tới email {{ s.invitedEmail }}. Bạn cũng có thể gửi liên kết dưới đây.</p>
          <label>Liên kết gửi cho người được mời<input readonly :value="s.inviteLink"></label>
        </div>
      </form>
    </section>
    <p v-else class="svc-tab__empty">Chỉ chủ không gian có gói đang hiệu lực mới mời được thành viên.</p>
  </div>
</template>

<script>
export default { name: 'MembersTab', inject: { s: 'svc' }}
</script>

<style scoped src="./tab.css"></style>
