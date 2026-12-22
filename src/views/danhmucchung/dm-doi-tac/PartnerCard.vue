<template>
  <section class="partner-panel" aria-labelledby="partner-card-title" @keydown.esc="$emit('close')">
    <h2 id="partner-card-title" ref="title" tabindex="-1">Đối tác {{ partner.id }}</h2>
    <dl class="partner-facts">
      <div v-for="fact in facts" :key="fact[0]"><dt>{{ fact[0] }}</dt><dd>{{ fact[1] || '-' }}</dd></div>
    </dl>
    <p v-if="bankError" class="tb-notice" role="alert">{{ bankError }}</p>
    <template v-else-if="banks.length">
      <h3>Tài khoản ngân hàng khác của đối tác</h3>
      <ul class="partner-bank-list">
        <li v-for="bank in banks" :key="bank.code">
          <strong>{{ bank.code }}</strong> {{ bank.name }}
          <span v-if="!bank.active" class="bank-off">Ngừng dùng</span><span v-else-if="bank.is_default">Mặc định</span>
        </li>
      </ul>
    </template>
    <div class="tb-actions partner-submit">
      <button type="button" class="tb-primary" @click="$emit('edit')">Sửa</button>
      <button type="button" class="tb-secondary" @click="$emit('close')">Đóng</button>
    </div>
  </section>
</template>

<script>
import { formatVndAmount } from '@/utils/amount'
import { errorText, loadBankAccounts, roleText } from './partner'

const money = value => value === null || value === undefined ? '' : formatVndAmount(value)

export default {
  name: 'PartnerCard',
  props: { partner: { type: Object, required: true }},
  data: () => ({ banks: [], bankError: '' }),
  computed: {
    facts() {
      const p = this.partner
      return [['Tên đối tác', p.ten_congty], ['Mã số thuế', p.mst_kh_ncc], ['Vai trò', roleText(p.khach_hang, p.nha_cungcap)],
        ['Trạng thái', p.trang_thai === 1 ? 'Đang dùng' : 'Ngừng dùng'],
        ['Dư đầu phải thu: Nợ (VND)', money(p.du_no)], ['Dư đầu phải thu: Có (VND)', money(p.du_co)],
        ['Dư đầu phải trả: Nợ (VND)', money(p.du_no_ncc)], ['Dư đầu phải trả: Có (VND)', money(p.du_co_ncc)],
        ['Địa chỉ', p.dia_chi], ['Huyện', p.huyen], ['Tỉnh, thành phố', p.tinh], ['Điện thoại', p.dien_thoai], ['Email', p.email],
        ['Giám đốc', p.ten_giamdoc], ['Kế toán', p.ten_ketoan], ['Lĩnh vực kinh doanh', p.linh_vuc_kd],
        ['Số tài khoản', p.tai_khoan], ['Ngân hàng', p.ngan_hang], ['Cấp', p.cap == null ? '' : String(p.cap)]]
    }
  },
  async created() {
    const ref = (this.partner.mst_kh_ncc || '').trim()
    if (!ref) return
    try {
      const card = (this.partner.tai_khoan || '').trim()
      this.banks = (await loadBankAccounts(ref)).filter(b => b.code !== card)
    } catch (error) { this.bankError = errorText(error, 'Không tải được tài khoản ngân hàng.') }
  }
}
</script>
<style scoped src="./partner.css"></style>
