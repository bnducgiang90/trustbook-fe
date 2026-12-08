<template>
  <div v-if="banner && !dismissed" class="tb-sub-banner" :class="'is-' + banner.tone" role="status">
    <span v-if="banner.tone === 'warn'">
      <strong class="tb-sub-banner__lede">Sắp hết hạn.</strong> Gói {{ status.plan }} của đơn vị này hết hạn lúc {{ when(banner.ends) }}, còn {{ banner.daysLeft }} ngày.
      Sau thời điểm đó sổ chuyển sang chỉ đọc.
    </span>
    <span v-else-if="banner.exportOpen">
      Gói {{ status.plan }} đã hết hạn lúc {{ when(banner.ends) }}. Sổ đang ở chế độ chỉ đọc.
      Bạn vẫn xuất được dữ liệu tới {{ when(banner.exportUntil) }}.
    </span>
    <span v-else>
      Gói {{ status.plan }} đã hết hạn và đã qua thời gian xuất dữ liệu. Liên hệ hỗ trợ để biết tình trạng dữ liệu.
    </span>
    <span class="tb-sub-banner__actions">
      <router-link v-if="status.canBill" :to="{ path: '/portal/service', query: { workspace: status.workspace }}">{{ banner.tone === 'warn' ? 'Gia hạn' : 'Gia hạn hoặc xuất dữ liệu' }}</router-link>
      <button type="button" aria-label="Ẩn thông báo trong phiên này" @click="dismiss">Ẩn</button>
    </span>
  </div>
</template>

<script>
// G09: subscription expiry banner in the accounting app, for the unit currently open.
// Shown from 15 days before the end; closing it hides it for this browser session only.
import request from '@/utils/request'
import { selectedUnit } from '@/utils/work-unit'
import { expiryBanner } from '@/views/commerce/billing/rules'
export default {
  name: 'SubscriptionBanner',
  data: () => ({ status: null, dismissed: false }),
  computed: {
    mst() { return selectedUnit() },
    banner() { return expiryBanner(this.status) },
    storageKey() { return 'tb-sub-banner-' + this.mst + '-' + (this.status && this.status.ends) }
  },
  async created() {
    if (!this.mst) return
    try {
      this.status = await request.get('/commerce/unit-status', { params: { mst: this.mst }, localErrors: true, background: true })
      this.dismissed = sessionStorage.getItem(this.storageKey) === '1'
    } catch {
      this.status = null
    }
  },
  methods: {
    when(value) { return new Date(value).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) },
    dismiss() { sessionStorage.setItem(this.storageKey, '1'); this.dismissed = true }
  }
}
</script>

<style scoped>
.tb-sub-banner { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 16px; padding: 8px 16px; font-size: 14px; }
.tb-sub-banner.is-warn { background: var(--tb-surface); color: var(--tb-ink); border-bottom: 1px solid var(--tb-line); }
.tb-sub-banner__lede { color: var(--tb-seal-text); font-weight: 700; }
.tb-sub-banner.is-expired { background: #13235A; color: #fff; border-bottom: 3px solid #EF5A24; }
.tb-sub-banner__actions { display: inline-flex; align-items: center; gap: 12px; }
.tb-sub-banner a { font-weight: 700; color: inherit; text-decoration: underline; }
.tb-sub-banner button { padding: 2px 10px; background: transparent; color: inherit; border: 1px solid currentColor; border-radius: 4px; cursor: pointer; }
</style>
