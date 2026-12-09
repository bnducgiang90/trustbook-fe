<template>
  <el-popover v-model="open" placement="bottom-end" width="360" trigger="click" @show="markRead">
    <div class="bell-list" data-testid="ops-bell-list">
      <p v-if="!items.length" class="muted">Chưa có thông báo.</p>
      <button v-for="n in items" :key="n.id" type="button" :class="['bell-item', { unread: n.unread }]" @click="go(n)">
        <span class="bell-title">{{ n.title }}</span>
        <span class="muted">{{ time(n.created_at) }}</span>
      </button>
    </div>
    <el-badge slot="reference" :value="unread" :hidden="!unread" :max="99">
      <el-button size="small" icon="el-icon-bell" data-testid="ops-bell">Thông báo</el-button>
    </el-badge>
  </el-popover>
</template>

<script>
import request from '@/utils/request'

// Spec P5: new book requests, customer requests and transfer reports reach staff without waiting for mail.
export default {
  name: 'StaffBell',
  data: () => ({ open: false, items: [], unread: 0, timer: null }),
  created() {
    this.load()
    this.timer = setInterval(() => { if (!document.hidden) this.load() }, 60000)
  },
  beforeDestroy() { clearInterval(this.timer) },
  methods: {
    time(v) { return v ? new Date(v).toLocaleString('vi-VN', { hour12: false }) : '' },
    async load() {
      try {
        const r = await request.get('/commerce/ops/notices', { localErrors: true })
        const before = this.unread
        this.items = r.items
        this.unread = r.unread
        if (r.unread > before) this.$emit('arrived')
      } catch (e) { /* the bell stays quiet; the queues above still show the work */ }
    },
    async markRead() {
      if (!this.unread) return
      try { await request.post('/commerce/ops/notices/read', {}, { localErrors: true }); this.unread = 0 } catch (e) { /* tried again next time */ }
    },
    go(n) {
      this.open = false
      const tab = (String(n.link || '').match(/tab=([a-z]+)/) || [])[1]
      if (tab) this.$emit('open', tab)
    }
  }
}
</script>

<style scoped>
.bell-list { display: flex; flex-direction: column; max-height: 360px; overflow-y: auto; }
.bell-item { display: flex; flex-direction: column; gap: 2px; text-align: left; padding: 8px 6px; border: 0; border-bottom: 1px solid #D5DAE5; background: #fff; cursor: pointer; font: inherit; color: #101828; }
.bell-item:hover { background: #F3F5FA; }
.bell-item.unread .bell-title { font-weight: 700; color: #1B2E6E; }
.muted { margin: 0; color: #3D4659; font-size: 12px; }
</style>
