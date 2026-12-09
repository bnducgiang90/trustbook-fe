<template>
  <section v-if="visible" class="tb-panel start" data-testid="onboarding">
    <div class="tb-section"><h2>Bắt đầu với sổ mới</h2>
      <button type="button" class="tb-link" data-testid="onboarding-hide" :disabled="busy" @click="mark('hidden')">Ẩn khung này</button></div>
    <p class="start-progress">Đã xong {{ done }} trên {{ steps.length }} bước.</p>
    <ol class="start-steps">
      <li v-for="s in steps" :key="s.key" :class="{ done: state.steps[s.key] }" :data-step="s.key">
        <span class="start-mark" aria-hidden="true" />
        <div><strong>{{ s.title }}</strong><span v-if="state.steps[s.key]" class="start-done">Đã xong</span><p>{{ s.text }}</p>
          <div v-if="!state.steps[s.key]" class="start-actions">
            <router-link class="tb-link" :to="s.to">{{ s.action }}</router-link>
            <button v-if="s.skip" type="button" class="tb-link" :disabled="busy" @click="mark(s.key)">{{ s.skip }}</button>
          </div></div>
      </li>
    </ol>
  </section>
</template>
<script>
import request from '@/utils/request'

// Spec P2: five steps that take a new unit from empty books to its first voucher.
const STEPS = [
  { key: 'accounts', title: 'Hệ thống tài khoản', text: 'Kiểm tra danh mục tài khoản. Sổ mới được nạp sẵn hệ thống tài khoản theo Thông tư 99.', to: '/dm-tai-khoan', action: 'Mở danh mục tài khoản' },
  { key: 'balances', title: 'Số dư đầu kỳ', text: 'Nhập số dư đầu kỳ nếu đơn vị chuyển từ sổ khác sang.', to: '/dm-tai-khoan/quan-ly', action: 'Nhập số dư', skip: 'Đơn vị mới, không có số dư' },
  { key: 'partners', title: 'Khách hàng và nhà cung cấp', text: 'Thêm những đối tác thường giao dịch để chọn nhanh khi lập chứng từ.', to: '/dm-khach-hang', action: 'Thêm khách hàng', skip: 'Để sau' },
  { key: 'invite', title: 'Mời người cùng làm', text: 'Cấp quyền cho kế toán viên hoặc người duyệt chứng từ.', to: '/portal/people', action: 'Cấp quyền truy cập', skip: 'Tôi làm một mình' },
  { key: 'voucher', title: 'Chứng từ đầu tiên', text: 'Lập phiếu thu, phiếu chi hoặc hóa đơn đầu tiên của kỳ.', to: '/portal/drafts?new=1', action: 'Lập chứng từ' }
]

export default {
  name: 'OnboardingChecklist',
  data: () => ({ state: null, busy: false, steps: STEPS }),
  computed: {
    done() { return this.state ? this.steps.filter(s => this.state.steps[s.key]).length : 0 },
    visible() { return !!this.state && !this.state.hidden && this.state.mode !== 'household' && this.done < this.steps.length }
  },
  created() { this.load() },
  methods: {
    async load() {
      try { this.state = await request.get('/portal/onboarding', { localErrors: true }) } catch (e) { this.state = null }
    },
    async mark(step) {
      this.busy = true
      try { this.state = await request.post('/portal/onboarding/steps/' + step, {}, { localErrors: true }) } catch (e) {
        this.$message.error('Chưa lưu được. Thử lại sau ít phút.')
      } finally { this.busy = false }
    }
  }
}
</script>
<style scoped>
.start { margin-bottom: 16px; }
.start-progress { margin: 0; padding: 0 20px; color: var(--tb-muted); }
.start-steps { list-style: none; margin: 0; padding: 8px 20px 16px; display: grid; gap: 10px; }
.start-steps li { display: flex; gap: 12px; align-items: flex-start; padding: 10px 0; border-bottom: 1px solid var(--tb-line); }
.start-steps li:last-child { border-bottom: 0; }
.start-steps p { margin: 2px 0 6px; color: var(--tb-muted); line-height: 1.5; }
.start-mark { position: relative; flex: 0 0 22px; height: 22px; border: 2px solid var(--tb-line); border-radius: 50%; }
.done .start-mark { background: var(--tb-brand); border-color: var(--tb-brand); }
.done .start-mark::after { content: ''; position: absolute; left: 6px; top: 2px; width: 5px; height: 10px; border: solid #fff; border-width: 0 2px 2px 0; transform: rotate(45deg); }
.start-done { margin-left: 8px; font-size: 12px; color: var(--tb-ok); }
.done strong { color: var(--tb-muted); }
.start-actions { display: flex; gap: 16px; flex-wrap: wrap; }
</style>
