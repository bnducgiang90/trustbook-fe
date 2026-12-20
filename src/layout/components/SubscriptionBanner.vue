<template>
  <div v-if="(banner && !dismissed) || sample" class="tb-sub-banner" :class="'is-' + (banner ? banner.tone : 'warn')" role="status" data-testid="subscription-banner">
    <span v-if="sample" class="tb-sub-banner__sample" data-testid="sample-mode-banner">
      <strong>Đang ở không gian dữ liệu mẫu ({{ sample.plan || 'Dùng thử' }}).</strong>
      Dữ liệu mẫu tách biệt hoàn toàn với đơn vị thật.
      <button type="button" @click="leaveSample">Quay lại dữ liệu thật</button>
    </span>
    <template v-if="banner && !dismissed">
      <span v-if="banner.trial && banner.phase === 'active'" data-testid="trial-banner-active">
        <strong class="tb-sub-banner__lede">Dùng thử gói {{ status.plan }}.</strong>
        Còn {{ banner.daysLeft }} ngày (hết hạn {{ when(banner.ends) }}), tiến độ {{ banner.milestonesDone }}/{{ banner.milestonesTotal }} mốc.
        Tệp in/xuất mang dấu Bản dùng thử.
      </span>
      <span v-else-if="banner.trial && banner.phase === 'readonly'" data-testid="trial-banner-readonly">
        <strong>Dùng thử gói {{ status.plan }} đã hết hạn lúc {{ when(banner.ends) }}.</strong>
        Sổ đang chỉ đọc; bạn vẫn xem và xuất dữ liệu có dấu Bản dùng thử tới {{ when(banner.exportUntil) }}.
      </span>
      <span v-else-if="banner.trial && banner.phase === 'archived'" data-testid="trial-banner-archived">
        <strong>Không gian dùng thử gói {{ status.plan }} đã chuyển lưu trữ.</strong>
        Sổ tạm khóa đọc và xuất dữ liệu; liên hệ hỗ trợ để kiểm tra tình trạng dữ liệu.
      </span>
      <span v-else-if="banner.tone === 'warn'">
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
        <router-link v-if="status.canBill && banner.trial && banner.phase !== 'archived'" :to="{ path: '/portal/service', query: { workspace: status.workspace, buy: '1' }}">Giữ không gian này</router-link>
        <router-link v-else-if="status.canBill" :to="{ path: '/portal/service', query: { workspace: status.workspace }}">{{ banner.tone === 'warn' ? 'Gia hạn' : 'Gia hạn hoặc xuất dữ liệu' }}</router-link>
        <button type="button" aria-label="Ẩn thông báo trong phiên này" @click="dismiss">Ẩn</button>
      </span>
    </template>
  </div>
</template>

<script>
// G09 & F-04/F-10: subscription & trial expiry banner in the accounting app, for the unit currently open.
// Paid plans show from 15 days before end (Q06); trial shows T/E/A phase, days left, and milestones/5.
import request from '@/utils/request'
import { selectedUnit } from '@/utils/work-unit'
import { expiryBanner } from '@/views/commerce/billing/rules'
import { getSampleContext, switchSampleMode } from '@/views/commerce/trial/sample-context'
import { setCurrentTrialFlag, applyPrintWatermark } from '@/utils/trial-watermark'
export default {
  name: 'SubscriptionBanner',
  data: () => ({ status: null, dismissed: false, sample: getSampleContext() }),
  computed: {
    mst() { return selectedUnit() },
    banner() { return expiryBanner(this.status) },
    storageKey() { return 'tb-sub-banner-' + this.mst + '-' + (this.status && this.status.ends) + '-' + (this.status && this.status.trial ? 't' : 'p') }
  },
  async created() {
    this.sample = getSampleContext()
    if (!this.mst) return
    try {
      this.status = await request.get('/commerce/unit-status', { params: { mst: this.mst }, localErrors: true, background: true })
      const isTrial = Boolean(this.status && this.status.trial)
      setCurrentTrialFlag(isTrial)
      applyPrintWatermark(isTrial)
      this.dismissed = sessionStorage.getItem(this.storageKey) === '1'
    } catch {
      this.status = null
    }
  },
  methods: {
    when(value) { return value ? new Date(value).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) : '' },
    dismiss() { sessionStorage.setItem(this.storageKey, '1'); this.dismissed = true },
    async leaveSample() {
      const res = await switchSampleMode({ toSample: false })
      if (res.switched) {
        this.sample = null
        window.location.reload()
      }
    }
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
