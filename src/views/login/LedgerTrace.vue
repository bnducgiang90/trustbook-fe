<template>
  <figure class="trace" aria-label="Minh họa: chỉ tiêu trên báo cáo mở ra chứng từ nguồn">
    <div class="trace__card">
      <span class="trace__caption">Báo cáo kết quả kinh doanh, tháng 11</span>
      <div class="trace__total"><span>Chi phí mua hàng</span><strong>20.000.000</strong></div>
      <div class="trace__source">
        <div class="trace__row"><strong class="trace__code">PN-1126-008</strong><seal-stamp /></div>
        <span>Phiếu mua chịu, NCC Hưng Phát</span>
        <span class="trace__muted">Lập: Hà. Duyệt: Minh. Nợ 156, Có 331.</span>
      </div>
    </div>
    <figcaption>Minh họa bằng dữ liệu mẫu</figcaption>
  </figure>
</template>

<script>
// Login panel illustration: one report figure opened back to its source voucher, the promise shown rather than told.
// Same sample data as the home page product shot; the seal marks a posted voucher (brand guide, section 8).
import SealStamp from '@/views/commerce/site/SealStamp'

export default {
  name: 'LedgerTrace',
  components: { SealStamp }
}
</script>

<style scoped>
.trace { margin: 0; max-width: 330px; }
.trace__card { padding: 14px 16px 16px; background: #fff; color: #101828; border-radius: 6px; font-size: 13.5px; line-height: 1.5; }
.trace__caption { display: block; color: #3D4659; font-size: 12.5px; }
.trace__total { display: flex; justify-content: space-between; gap: 12px; margin-top: 6px; padding-bottom: 6px; border-bottom: 3px double #101828; font-weight: 600; }
.trace__total strong { font-variant-numeric: tabular-nums; }
.trace__source { display: flex; flex-direction: column; gap: 3px; margin: 12px 0 0 14px; padding: 10px 12px; border: 1px solid #D5DAE5; border-radius: 4px; }
.trace__row { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
.trace__code { font-family: var(--tb-mono, 'IBM Plex Mono', monospace); font-weight: 700; }
.trace__muted { color: #3D4659; font-size: 12.5px; }
figcaption { margin-top: 8px; color: #D6DEF5; font-size: 12px; }
</style>
