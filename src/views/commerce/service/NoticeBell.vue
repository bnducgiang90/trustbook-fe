<template>
  <el-popover v-model="open" placement="bottom-end" width="340" trigger="click" @show="$emit('read')">
    <div class="svc-bell__list" role="list" aria-label="Thông báo mới nhất">
      <p v-if="!latest.length" class="svc-bell__empty">Chưa có thông báo.</p>
      <div v-for="n in latest" :key="n.title + n.created_at" role="listitem" class="svc-bell__item" :class="{ 'is-new': isNew(n) }">
        <strong>{{ n.title }}</strong>
        <span>{{ time(n.created_at) }}</span>
        <button v-if="n.order_id" type="button" class="svc-bell__link" @click="open = false; $emit('order', n.order_id)">Xem đơn</button>
      </div>
    </div>
    <button slot="reference" type="button" class="svc-bell" :aria-label="unread ? 'Thông báo, ' + unread + ' chưa đọc' : 'Thông báo'">
      Thông báo<span v-if="unread" class="svc-bell__count">{{ unread }}</span>
    </button>
  </el-popover>
</template>

<script>
import { time } from './format'

// R8.3: the same events as the mails, newest ten, with the unread count since the last opening.
export default {
  name: 'NoticeBell',
  props: { notices: { type: Array, default: () => [] }, readUntil: { type: String, default: null }},
  data: () => ({ open: false }),
  computed: {
    latest() { return this.notices.slice(0, 10) },
    unread() { return this.notices.filter(this.isNew).length }
  },
  methods: {
    time,
    isNew(n) { return !this.readUntil || Date.parse(n.created_at) > Date.parse(this.readUntil) }
  }
}
</script>

<style scoped>
.svc-bell { min-height: 40px; padding: 8px 14px; background: var(--tb-surface); border: 1px solid #A9B1C2; border-radius: var(--tb-radius); font: inherit; font-weight: 600; color: var(--tb-link); cursor: pointer; }
.svc-bell__count { display: inline-block; margin-left: 8px; min-width: 22px; padding: 0 6px; border-radius: 11px; background: var(--tb-seal-text); color: #fff; font-size: 13px; line-height: 22px; text-align: center; }
.svc-bell__empty { margin: 0; color: var(--tb-muted); }
.svc-bell__item { display: grid; gap: 2px; padding: 8px 0; border-bottom: 1px solid var(--tb-line); }
.svc-bell__item:last-child { border-bottom: 0; }
.svc-bell__item span { font-size: 13px; color: var(--tb-muted); }
.svc-bell__item.is-new strong { color: var(--tb-link); }
.svc-bell__link { justify-self: start; padding: 0; border: 0; background: none; color: var(--tb-link); font: inherit; font-size: 13px; text-decoration: underline; cursor: pointer; }
</style>
