<template>
  <el-dialog :visible="!!row" :title="title" width="560px" append-to-body data-testid="ops-invoice-issue" @close="$emit('close')">
    <el-alert v-if="error" type="error" :closable="true" :title="error" show-icon @close="error=''" />
    <p v-if="row" class="lead">Đơn <span class="mono">{{ row.transfer_code }}</span>, {{ row.buyer_name }}<span v-if="row.buyer_tax">, MST <span class="mono">{{ row.buyer_tax }}</span></span>.
      Phát hành hóa đơn trên trang của nhà cung cấp hóa đơn điện tử trước, rồi chép thông tin vào đây. Khách nhận thư hóa đơn ngay sau khi lưu.</p>
    <el-form label-position="top" size="small" @submit.native.prevent>
      <div class="pair">
        <el-form-item label="Ký hiệu"><el-input v-model.trim="series" placeholder="1C26TTB" maxlength="7" data-testid="invoice-series" /></el-form-item>
        <el-form-item label="Số hóa đơn"><el-input v-model.trim="number" inputmode="numeric" maxlength="8" data-testid="invoice-number" /></el-form-item>
      </div>
      <el-form-item label="Ngày phát hành">
        <el-date-picker v-model="issuedOn" type="date" value-format="yyyy-MM-dd" format="dd/MM/yyyy" :picker-options="{ disabledDate }" data-testid="invoice-date" />
      </el-form-item>
      <el-form-item label="Đường dẫn tra cứu"><el-input v-model.trim="lookupUrl" placeholder="https://" data-testid="invoice-url" /></el-form-item>
      <el-form-item label="Mã tra cứu (nếu có)"><el-input v-model.trim="lookupCode" maxlength="60" data-testid="invoice-code" /></el-form-item>
      <el-form-item label="Bản PDF của hóa đơn (không bắt buộc, tối đa 5 MB)">
        <input ref="file" type="file" accept="application/pdf,.pdf" data-testid="invoice-file" @change="pick">
        <p v-if="row && row.has_file && !file" class="muted">Đã có bản PDF. Chọn file mới nếu muốn thay.</p>
      </el-form-item>
    </el-form>
    <span slot="footer">
      <el-button size="small" @click="$emit('close')">Hủy</el-button>
      <el-button size="small" type="primary" :loading="busy" :disabled="!ready" data-testid="invoice-save" @click="save">{{ editing ? 'Lưu sửa đổi' : 'Lưu và gửi khách' }}</el-button>
    </span>
  </el-dialog>
</template>

<script>
import request from '@/utils/request'

const SERIES = /^[0-9][CK][0-9]{2}[A-Z]{3}$/
const MAX = 5 * 1024 * 1024

// Spec P1: staff record a service invoice issued on the provider's site; the owner gets E14 with the PDF.
export default {
  name: 'IssueInvoiceDialog',
  props: { row: { type: Object, default: null }},
  data: () => ({ series: '', number: '', issuedOn: '', lookupUrl: '', lookupCode: '', file: null, busy: false, error: '' }),
  computed: {
    editing() { return !!(this.row && this.row.state === 'issued') },
    title() { return this.editing ? 'Sửa thông tin hóa đơn đã ghi nhận' : 'Ghi nhận hóa đơn đã phát hành' },
    ready() { return SERIES.test(this.series.toUpperCase()) && /^[0-9]{1,8}$/.test(this.number) && !!this.issuedOn && /^https:\/\/\S+$/i.test(this.lookupUrl) }
  },
  watch: {
    row: {
      immediate: true,
      handler(r) {
        this.error = ''
        this.file = null
        if (this.$refs.file) this.$refs.file.value = ''
        this.series = (r && r.series) || ''
        this.number = (r && r.number) || ''
        this.issuedOn = r && r.issued_at ? this.day(r.issued_at) : this.day(new Date())
        this.lookupUrl = (r && r.lookup_url) || ''
        this.lookupCode = (r && r.lookup_code) || ''
      }
    }
  },
  methods: {
    day(v) {
      const d = new Date(v)
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
    },
    disabledDate(d) {
      const paid = this.row && this.row.paid_at ? new Date(this.row.paid_at) : null
      if (paid) paid.setHours(0, 0, 0, 0)
      return d > new Date() || (paid && d < paid)
    },
    pick(e) {
      const f = e.target.files && e.target.files[0]
      this.error = ''
      if (f && f.size > MAX) { this.error = 'File PDF tối đa 5 MB.'; e.target.value = ''; this.file = null; return }
      this.file = f || null
    },
    async save() {
      this.busy = true
      this.error = ''
      const form = new FormData()
      form.append('series', this.series.toUpperCase())
      form.append('number', this.number)
      form.append('issuedOn', this.issuedOn)
      form.append('lookupUrl', this.lookupUrl)
      form.append('lookupCode', this.lookupCode)
      if (this.file) form.append('file', this.file)
      try {
        await request.post('/commerce/ops/invoices/' + this.row.order_id + '/issue', form, { localErrors: true, timeout: 60000 })
        this.$emit('saved', this.editing ? 'Đã sửa thông tin hóa đơn.' : 'Đã ghi nhận hóa đơn. Thư hóa đơn đang được gửi cho khách.')
      } catch (e) {
        this.error = (e.response && e.response.data && e.response.data.message) || 'Chưa lưu được hóa đơn.'
      } finally { this.busy = false }
    }
  }
}
</script>

<style scoped>
.lead { margin: 0 0 12px; color: #3D4659; line-height: 1.5; }
.pair { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.mono { font-family: 'IBM Plex Mono', monospace; }
.muted { margin: 4px 0 0; color: #3D4659; font-size: 12px; }
</style>
