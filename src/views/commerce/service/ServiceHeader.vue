<template>
  <header class="svc-head">
    <div class="svc-head__title">
      <router-link to="/goi-dich-vu" class="svc-head__back">Bảng giá TrustBook</router-link>
      <h1>Gói dịch vụ và thanh toán</h1>
    </div>
    <div class="svc-head__tools">
      <template v-if="spaces.length">
        <label class="svc-head__space">Không gian
          <select :value="selected" @change="$emit('select', $event.target.value)">
            <option v-for="s in spaces" :key="s.id" :value="s.id">{{ s.name }}</option>
          </select>
        </label>
        <button type="button" class="svc-btn svc-btn--ghost" @click="open = true">Tạo không gian mới</button>
      </template>
      <notice-bell v-if="spaces.length" :notices="notices" :read-until="readUntil" @read="$emit('read')" @order="$emit('order', $event)" />
    </div>
    <!-- First visit: the form sits in the page; later it opens in a dialog. -->
    <!-- Spec P3, R3.1: a new customer orders straight away; the workspace is created with the order. -->
    <form v-if="!spaces.length && !signup" class="svc-head__first" @submit.prevent="create">
      <p>Không gian chứa gói dịch vụ, đơn hàng và các đơn vị kế toán của bạn. Đặt tên theo công ty hoặc hộ kinh doanh.</p>
      <label>Tên không gian mới<input v-model.trim="name" required maxlength="150"></label>
      <button class="svc-btn" :disabled="busy">Tạo không gian</button>
    </form>
    <el-dialog :visible.sync="open" title="Tạo không gian mới" width="440px" append-to-body>
      <form class="svc-head__dialog" @submit.prevent="create">
        <label>Tên không gian mới<input v-model.trim="name" required maxlength="150"></label>
        <button class="svc-btn" :disabled="busy">Tạo không gian</button>
      </form>
    </el-dialog>
  </header>
</template>

<script>
import NoticeBell from './NoticeBell'

export default {
  name: 'ServiceHeader',
  components: { NoticeBell },
  props: {
    spaces: { type: Array, required: true },
    signup: { type: Boolean, default: false },
    selected: { type: String, default: '' },
    busy: { type: Boolean, default: false },
    notices: { type: Array, default: () => [] },
    readUntil: { type: String, default: null }
  },
  data: () => ({ open: false, name: '' }),
  methods: {
    create() {
      if (!this.name) return
      this.$emit('create', this.name)
      this.name = ''
      this.open = false
    }
  }
}
</script>

<style scoped>
.svc-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 12px 24px; margin-bottom: 18px; }
.svc-head__back { font-size: 14px; color: var(--tb-muted); }
.svc-head h1 { margin: 4px 0 0; font-size: 28px; font-weight: 700; letter-spacing: -0.02em; color: var(--tb-brand); }
.svc-head__tools { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 10px; }
.svc-head__space { display: grid; gap: 4px; font-size: 13px; color: var(--tb-muted); }
.svc-head__space select { min-width: 220px; min-height: 40px; padding: 6px 10px; border: 1px solid #A9B1C2; border-radius: var(--tb-radius); font: inherit; font-size: 15px; color: var(--tb-ink); background: #fff; }
.svc-head__first { flex-basis: 100%; display: grid; gap: 10px; max-width: 520px; padding: 18px; border: 1px solid var(--tb-line); background: #fff; }
.svc-head__first p { margin: 0; color: var(--tb-muted); }
.svc-head__first label, .svc-head__dialog label { display: grid; gap: 6px; font-weight: 600; }
.svc-head__first input, .svc-head__dialog input { min-height: 40px; padding: 8px 10px; border: 1px solid #A9B1C2; border-radius: var(--tb-radius); font: inherit; }
.svc-head__dialog { display: grid; gap: 14px; }
.svc-btn { min-height: 40px; padding: 8px 16px; background: var(--tb-action); border: 1px solid var(--tb-action); border-radius: var(--tb-radius); color: #fff; font: inherit; font-weight: 600; cursor: pointer; justify-self: start; }
.svc-btn:hover:not(:disabled) { background: var(--tb-action-hover); }
.svc-btn:disabled { opacity: .55; cursor: default; }
.svc-btn--ghost { background: #fff; color: var(--tb-brand); border-color: #A9B1C2; }
.svc-btn--ghost:hover:not(:disabled) { background: var(--tb-tint); }
</style>
