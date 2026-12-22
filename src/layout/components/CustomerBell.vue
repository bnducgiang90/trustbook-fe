<template>
  <el-popover v-model="open" placement="bottom-end" width="380" trigger="click" popper-class="tb-bell-pop">
    <div class="cb" data-testid="customer-bell-list">
      <div class="cb-head">
        <strong>Thông báo</strong>
        <span class="cb-tools">
          <button type="button" class="cb-link" :disabled="!unread" @click="markRead">Đánh dấu đã đọc tất cả</button>
          <button type="button" class="cb-link" :aria-expanded="settings ? 'true' : 'false'" @click="settings = !settings">Cài đặt</button>
        </span>
      </div>
      <fieldset v-if="settings" class="cb-settings">
        <legend>Hiện trong chuông</legend>
        <label v-for="(label, key) in groups" :key="key"><input type="checkbox" :checked="!muted.includes(key)" @change="toggle(key, $event.target.checked)"> {{ label }}</label>
        <small>Thư giao dịch trả phí qua email vẫn được gửi dù tắt ở đây. Thông báo dùng thử chỉ hiển thị trong ứng dụng (7 mốc).</small>
      </fieldset>
      <p v-if="!items.length" class="cb-muted">Chưa có thông báo.</p>
      <button v-for="(n, i) in items" :key="i" type="button" :class="['cb-item', { unread: n.unread }]" @click="go(n)">
        <span class="cb-group">{{ groups[n.group] }}</span>
        <span class="cb-title">{{ n.title }}</span>
        <span class="cb-muted">{{ time(n.at) }}</span>
      </button>
    </div>
    <button slot="reference" class="identity cb-bell" :aria-label="unread ? 'Thông báo, ' + unread + ' chưa đọc' : 'Thông báo'" data-testid="customer-bell">
      <i class="el-icon-bell" aria-hidden="true" /><span v-if="unread" class="cb-count">{{ unread > 99 ? '99+' : unread }}</span>
    </button>
  </el-popover>
</template>

<script>
import request from '@/utils/request'
const local = { localErrors: true, background: true }

// Spec P13: one bell for the customer: plan and orders, book requests, access changes, vouchers waiting for review.
export default {
  name: 'CustomerBell',
  data: () => ({ open: false, settings: false, items: [], unread: 0, muted: [], groups: {}, timer: null }),
  created() {
    this.load()
    this.timer = setInterval(() => { if (!document.hidden) this.load() }, 120000)
  },
  beforeDestroy() { clearInterval(this.timer) },
  methods: {
    time: v => v ? new Date(v).toLocaleString('vi-VN', { hour12: false }) : '',
    async load() {
      try {
        const r = await request.get('/portal/notices', local)
        this.items = r.items; this.unread = r.unread; this.muted = r.muted; this.groups = r.groups
      } catch (e) { /* the bell stays quiet; each screen still shows its own state */ }
    },
    async markRead() {
      try { await request.post('/portal/notices/read', {}, local); this.unread = 0; this.items = this.items.map(n => ({ ...n, unread: false })) } catch (e) { /* tried again next time */ }
    },
    async toggle(group, shown) {
      const muted = shown ? this.muted.filter(g => g !== group) : [...this.muted, group]
      try { await request.put('/portal/notices/muted', { groups: muted }, local); await this.load() } catch (e) { this.$message.error('Chưa lưu được cài đặt thông báo.') }
    },
    go(n) {
      this.open = false
      if (n.link && this.$route.fullPath !== n.link) this.$router.push(n.link).catch(() => {})
    }
  }
}
</script>

<style scoped>
.cb { display: flex; flex-direction: column; max-height: 440px; overflow-y: auto; }
.cb-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 2px 4px 8px; border-bottom: 1px solid var(--tb-line, #D5DAE5); }
.cb-tools { display: inline-flex; gap: 10px; }
.cb-link { border: 0; background: none; padding: 0; color: var(--tb-brand, #1B2E6E); font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; }
.cb-link:disabled { color: var(--tb-muted, #5B6475); cursor: default; }
.cb-settings { display: grid; gap: 6px; margin: 8px 0; padding: 8px 4px; border: 0; border-bottom: 1px solid var(--tb-line, #D5DAE5); }
.cb-settings legend { font-weight: 600; padding: 0; }
.cb-settings label { display: flex; gap: 6px; align-items: center; }
.cb-settings small { color: var(--tb-muted, #5B6475); }
.cb-item { display: grid; gap: 2px; text-align: left; padding: 8px 4px; border: 0; border-bottom: 1px solid var(--tb-line, #D5DAE5); background: transparent; cursor: pointer; font: inherit; color: var(--tb-ink, #101828); }
.cb-item:hover { background: var(--tb-hover, #F3F5FA); }
.cb-item.unread { box-shadow: inset 3px 0 0 var(--tb-seal, #EF5A24); padding-left: 10px; }
.cb-item.unread .cb-title { font-weight: 700; color: var(--tb-brand, #1B2E6E); }
.cb-group { font-size: 12px; font-weight: 600; color: var(--tb-muted, #5B6475); }
.cb-muted { margin: 0; color: var(--tb-muted, #5B6475); font-size: 12px; }
.cb-bell { position: relative; border: 0; background: transparent; padding: 6px; color: var(--tb-brand, #1B2E6E); font: inherit; font-size: 16px; line-height: 1; cursor: pointer; }
@media (max-width: 480px) { .cb-bell { padding: 5px 3px; } }
.cb-count { position: absolute; top: -2px; right: -6px; min-width: 18px; height: 18px; padding: 0 4px; border-radius: 9px; background: var(--tb-seal, #EF5A24); color: #fff; font-size: 11px; font-weight: 700; line-height: 18px; text-align: center; }
</style>
