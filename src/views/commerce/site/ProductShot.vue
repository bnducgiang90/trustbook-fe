<template>
  <figure class="tb-shot">
    <div class="tb-shot__frame">
      <div class="tb-shot__head"><strong>Báo cáo kết quả kinh doanh, tháng 11/2026</strong><span>Dữ liệu mẫu</span></div>
      <div class="tb-shot__body">
        <div class="tb-shot__bars" aria-hidden="true">
          <div v-for="(bar, index) in bars" :key="bar.m" class="tb-shot__bar">
            <span :style="{ height: bar.h + 'px' }" :class="{ 'is-last': index === bars.length - 1 }" />
            <small>{{ bar.m }}</small>
          </div>
        </div>
        <table class="tb-num">
          <tbody>
            <tr><td>Doanh thu bán hàng</td><td class="tb-shot__amount">48.500.000</td></tr>
            <tr class="is-focus"><td>Chi phí mua hàng</td><td class="tb-shot__amount">20.000.000</td></tr>
          </tbody>
        </table>
        <div class="tb-shot__source">
          <span class="tb-shot__label">Chứng từ nguồn</span>
          <span class="tb-shot__row"><span><strong class="tb-mono">PN-1126-008</strong>, phiếu mua chịu, NCC Hưng Phát</span><seal-stamp /></span>
          <span class="tb-shot__label">Người lập: Hà. Người duyệt: Minh. Nợ 156, Có 331.</span>
        </div>
      </div>
    </div>
    <figcaption>Từ chỉ tiêu trên báo cáo mở lại chứng từ nguồn. Hình minh họa bằng dữ liệu mẫu.</figcaption>
  </figure>
</template>

<script>
// Placeholder built in HTML until real product screenshots are produced (UI spec U4).
import SealStamp from './SealStamp'
export default {
  name: 'ProductShot',
  components: { SealStamp },
  data: () => ({ bars: [['T6', 46], ['T7', 58], ['T8', 52], ['T9', 70], ['T10', 64], ['T11', 88]].map(([m, h]) => ({ m, h })) })
}
</script>

<style scoped>
.tb-shot { margin: 0; }
.tb-shot__frame { background: var(--tb-surface); color: var(--tb-ink); border-radius: var(--tb-radius); overflow: hidden; }
.tb-shot__head { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 12px; padding: 12px 18px; border-bottom: 1px solid var(--tb-line); font-size: 14px; }
.tb-shot__head span { color: var(--tb-ink-2); }
.tb-shot__body { padding: 18px; }
.tb-shot__bars { display: flex; align-items: flex-end; gap: 12px; height: 104px; padding: 0 4px; border-bottom: 1px solid var(--tb-line-strong); }
.tb-shot__bar { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 6px; }
.tb-shot__bar span { width: 100%; max-width: 30px; background: #C9D3F0; }
.tb-shot__bar span.is-last { background: var(--tb-primary); }
.tb-shot__bar small { font-size: 12px; color: var(--tb-ink-2); }
table { width: 100%; border-collapse: collapse; margin-top: 14px; font-size: 14px; }
td { padding: 9px 10px; border-bottom: 1px solid var(--tb-line); }
.tb-shot__amount { text-align: right; font-weight: 700; }
tr.is-focus td { background: var(--tb-tint); color: var(--tb-link); font-weight: 700; border-bottom: 0; }
.tb-shot__source { display: flex; flex-direction: column; gap: 6px; margin: 8px 0 0 16px; padding: 10px 12px; border: 1px solid var(--tb-line); border-radius: 4px; font-size: 13.5px; }
.tb-shot__row { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
.tb-shot__label { color: var(--tb-ink-2); }
figcaption { margin-top: 10px; font-size: 14px; color: var(--tb-ink-on-dark); }
</style>
