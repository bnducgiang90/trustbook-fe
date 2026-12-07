<template>
  <div class="tb-consult-form">
    <form v-if="!result" @submit.prevent="send">
      <label>Họ tên<input v-model.trim="form.name" required maxlength="100" autocomplete="name"></label>
      <label>Email công việc<input v-model.trim="form.email" type="email" required maxlength="200" autocomplete="email"></label>
      <label>Số điện thoại (không bắt buộc)<input v-model.trim="form.phone" type="tel" maxlength="20" autocomplete="tel"></label>
      <label v-if="askAudience">Bạn là
        <select v-model="form.audience">
          <option v-for="item in audiences" :key="item">{{ item }}</option>
        </select>
      </label>
      <label>Quy mô
        <select v-model="form.scale">
          <option>1-5 đơn vị hoặc khách hàng</option>
          <option>6-20 đơn vị hoặc khách hàng</option>
          <option>Trên 20 đơn vị hoặc khách hàng</option>
        </select>
      </label>
      <label>{{ needLabel }}<textarea v-model.trim="form.need" rows="4" required maxlength="1000" /></label>
      <p v-if="error" role="alert" class="tb-consult-form__error">{{ error }}</p>
      <div class="tb-consult-form__actions">
        <button v-if="cancellable" type="button" class="tb-btn tb-btn--ghost" @click="$emit('cancel')">Hủy</button>
        <button type="submit" class="tb-btn tb-btn--primary" :disabled="sending">{{ sending ? 'Đang gửi' : 'Gửi yêu cầu' }}</button>
      </div>
    </form>
    <div v-else role="status" class="tb-consult-form__done">
      <p class="tb-consult-form__title">Đã nhận yêu cầu.</p>
      <p>Mã yêu cầu: <strong class="tb-mono">{{ result }}</strong>. Bộ phận tư vấn sẽ liên hệ qua email {{ form.email }}.</p>
      <button type="button" class="tb-btn tb-btn--primary" @click="finish">{{ cancellable ? 'Đóng' : 'Gửi yêu cầu khác' }}</button>
    </div>
  </div>
</template>

<script>
import request from '@/utils/request'
const AUDIENCES = ['Hộ kinh doanh', 'Doanh nghiệp nhỏ và vừa', 'Doanh nghiệp lớn hoặc tập đoàn', 'Đại lý kế toán và thuế', 'Khác']
const blank = () => ({ name: '', email: '', phone: '', audience: AUDIENCES[1], scale: '1-5 đơn vị hoặc khách hàng', need: '' })
export default {
  name: 'ConsultForm',
  props: {
    plan: { type: String, default: '' },
    cancellable: { type: Boolean, default: false },
    askAudience: { type: Boolean, default: false },
    needLabel: { type: String, default: 'Nhu cầu triển khai' },
    topic: { type: String, default: '' }
  },
  data: () => ({ form: blank(), audiences: AUDIENCES, sending: false, error: '', result: '' }),
  methods: {
    reset() { this.form = blank(); this.result = ''; this.error = '' },
    finish() { this.reset(); this.$emit('done') },
    async send() {
      if (this.sending) return
      this.sending = true
      this.error = ''
      // The consultation API stores one description; the other fields travel inside it.
      const description = [
        this.topic,
        'Họ tên: ' + this.form.name,
        this.form.phone ? 'Điện thoại: ' + this.form.phone : '',
        this.askAudience ? 'Loại khách: ' + this.form.audience : '',
        'Quy mô: ' + this.form.scale,
        'Nội dung: ' + this.form.need
      ].filter(Boolean).join('\n')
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
form { display: flex; flex-direction: column; gap: 14px; }
label { display: flex; flex-direction: column; gap: 6px; font-size: 14px; font-weight: 700; color: #101828; }
input, select, textarea { padding: 10px 12px; border: 1px solid #A9B1C2; border-radius: 6px; font: inherit; font-weight: 400; background: #fff; }
.tb-consult-form__actions { display: flex; justify-content: flex-end; gap: 10px; }
.tb-consult-form__error { margin: 0; color: #9A3412; font-weight: 600; }
.tb-consult-form__done p { margin: 0 0 12px; color: #101828; }
.tb-consult-form__title { font-size: 17px; font-weight: 800; }
</style>
