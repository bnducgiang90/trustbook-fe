<template>
  <el-dialog :visible="visible" :title="title" width="520px" custom-class="tb-consult" append-to-body @close="close">
    <form v-if="!result" class="tb-consult__form" @submit.prevent="send">
      <label>Họ tên<input v-model.trim="form.name" required maxlength="100" autocomplete="name"></label>
      <label>Email công việc<input v-model.trim="form.email" type="email" required maxlength="200" autocomplete="email"></label>
      <label>Số điện thoại (không bắt buộc)<input v-model.trim="form.phone" type="tel" maxlength="20" autocomplete="tel"></label>
      <label>Quy mô
        <select v-model="form.scale">
          <option>1-5 đơn vị hoặc khách hàng</option>
          <option>6-20 đơn vị hoặc khách hàng</option>
          <option>Trên 20 đơn vị hoặc khách hàng</option>
        </select>
      </label>
      <label>Nhu cầu triển khai<textarea v-model.trim="form.need" rows="3" required maxlength="1000" /></label>
      <p v-if="error" role="alert" class="tb-consult__error">{{ error }}</p>
      <div class="tb-consult__actions">
        <button type="button" class="tb-btn tb-btn--ghost" @click="close">Hủy</button>
        <button type="submit" class="tb-btn tb-btn--primary" :disabled="sending">{{ sending ? 'Đang gửi' : 'Gửi yêu cầu' }}</button>
      </div>
    </form>
    <div v-else role="status" class="tb-consult__done">
      <p class="tb-consult__done-title">Đã nhận yêu cầu tư vấn.</p>
      <p>Mã yêu cầu: <strong class="tb-mono">{{ result }}</strong>. Bộ phận tư vấn sẽ liên hệ qua email {{ form.email }}.</p>
      <button type="button" class="tb-btn tb-btn--primary" @click="close">Đóng</button>
    </div>
  </el-dialog>
</template>

<script>
import request from '@/utils/request'
const blank = () => ({ name: '', email: '', phone: '', scale: '1-5 đơn vị hoặc khách hàng', need: '' })
export default {
  name: 'ConsultDialog',
  props: {
    visible: { type: Boolean, default: false },
    plan: { type: String, default: '' }
  },
  data: () => ({ form: blank(), sending: false, error: '', result: '' }),
  computed: {
    title() { return this.plan ? 'Đặt lịch tư vấn gói ' + this.plan : 'Gửi nhu cầu tư vấn' }
  },
  watch: {
    visible(open) { if (open) { this.result = ''; this.error = '' } }
  },
  methods: {
    close() {
      this.$emit('update:visible', false)
      if (this.result) this.form = blank()
    },
    async send() {
      if (this.sending) return
      this.sending = true
      this.error = ''
      // The consultation API stores one description; name, phone and scale travel inside it.
      const description = ['Họ tên: ' + this.form.name, this.form.phone ? 'Điện thoại: ' + this.form.phone : '', 'Quy mô: ' + this.form.scale, 'Nhu cầu: ' + this.form.need]
        .filter(Boolean).join('\n')
      try {
        const response = await request.post('/commerce/consultation', { plan: this.plan || null, email: this.form.email, description }, { localErrors: true })
        this.result = response.id
      } catch (error) {
        this.error = (error.response && error.response.data && error.response.data.message) || 'Chưa gửi được yêu cầu. Kiểm tra email và thử lại.'
      } finally {
        this.sending = false
      }
    }
  }
}
</script>

<style scoped>
.tb-consult__form { display: flex; flex-direction: column; gap: 14px; }
.tb-consult__form label { display: flex; flex-direction: column; gap: 6px; font-size: 14px; font-weight: 700; color: #101828; }
.tb-consult__form input, .tb-consult__form select, .tb-consult__form textarea { padding: 10px 12px; border: 1px solid #A9B1C2; border-radius: 6px; font: inherit; font-weight: 400; background: #fff; }
.tb-consult__actions { display: flex; justify-content: flex-end; gap: 10px; }
.tb-consult__error { margin: 0; color: #9A3412; font-weight: 600; }
.tb-consult__done p { margin: 0 0 12px; color: #101828; }
.tb-consult__done-title { font-size: 17px; font-weight: 800; }
</style>
