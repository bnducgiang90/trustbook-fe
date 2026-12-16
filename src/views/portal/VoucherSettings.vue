<template>
  <main class="tb-page">
    <header class="tb-heading"><h1>Thiết lập chứng từ</h1></header>
    <p v-if="error" role="alert" class="tb-notice">{{ error }} <button v-if="!form" type="button" class="tb-link" @click="load">Tải lại</button></p>
    <p v-if="saved" role="status" class="tb-notice">{{ saved }}</p>
    <p v-if="form && !mayEdit" class="tb-help">Bạn đang xem. Chỉ quản trị đơn vị sửa được thiết lập.</p>
    <section v-if="form" class="tb-panel">
      <form class="vs-form" @submit.prevent="save">
        <fieldset :disabled="!mayEdit || busy">
          <legend>Cấp số chứng từ</legend>
          <label><input v-model="form.numbering" type="radio" name="numbering" value="on_approve"> Khi phiếu được duyệt</label>
          <label><input v-model="form.numbering" type="radio" name="numbering" value="on_create"> Ngay khi lưu nháp lần đầu</label>
          <p class="tb-help">Phiếu đã có số giữ nguyên số khi đổi lựa chọn này. Xóa phiếu đã có số thì số đó bỏ trống.</p>
        </fieldset>
        <fieldset :disabled="!mayEdit || busy">
          <legend>Xuất kho quá số tồn</legend>
          <label><input v-model="form.overstock" type="radio" name="overstock" value="warn"> Cảnh báo, vẫn ghi sổ</label>
          <label><input v-model="form.overstock" type="radio" name="overstock" value="block"> Không cho ghi sổ</label>
          <p class="tb-help">Khi gửi duyệt chỉ cảnh báo, vì phiếu nhập có thể được ghi sau.</p>
        </fieldset>
        <fieldset :disabled="!mayEdit || busy">
          <legend>Hóa đơn bán ra chưa phát hành</legend>
          <label><input v-model="form.pending_invoice" type="checkbox" name="pending_invoice"> Cho ghi sổ khi hóa đơn còn chờ phát hành</label>
          <p class="tb-help">Hỏi người phụ trách thuế trước khi bật. Hóa đơn chờ phát hành chỉ vào bảng kê thuế sau khi điền số và ngày hóa đơn.</p>
        </fieldset>
        <div v-if="mayEdit" class="vs-actions"><button class="tb-primary" :disabled="busy || !changed">Lưu thiết lập</button></div>
      </form>
    </section>
  </main>
</template>

<script>
import request from '@/utils/request'
const local = { localErrors: true }
const pick = data => ({ numbering: data.numbering, overstock: data.overstock, pending_invoice: !!data.pending_invoice })

// SPEC C1, F3, G8: the three voucher settings of the selected unit.
export default {
  name: 'VoucherSettings',
  data: () => ({ form: null, stored: null, version: 0, mayEdit: false, busy: false, error: '', saved: '' }),
  computed: {
    changed() { return JSON.stringify(this.form) !== JSON.stringify(this.stored) }
  },
  created() { this.load() },
  methods: {
    apply(data) {
      this.form = pick(data)
      this.stored = pick(data)
      this.version = data.version
      this.mayEdit = !!data.may_edit
    },
    async load() {
      this.busy = true
      this.error = ''
      try {
        this.apply(await request.get('/portal/settings/vouchers', local))
      } catch {
        this.error = 'Chưa tải được thiết lập.'
      } finally {
        this.busy = false
      }
    },
    async save() {
      if (this.busy || !this.mayEdit || !this.changed) return
      this.busy = true
      this.error = ''
      this.saved = ''
      let stale = false
      try {
        const data = await request.put('/portal/settings/vouchers', { ...this.form, version: this.version }, local)
        this.apply({ may_edit: this.mayEdit, ...data })
        this.saved = 'Đã lưu thiết lập.'
        this.$store.dispatch('vouchers/loadSetting', true)
      } catch (e) {
        const data = (e.response && e.response.data) || {}
        stale = data.code === 'version_conflict'
        this.error = stale ? '' : data.message || 'Chưa lưu được thiết lập. Thử lại sau.'
      } finally {
        this.busy = false
      }
      if (stale) {
        await this.load()
        this.error = this.error || 'Thiết lập vừa được sửa ở nơi khác. Kiểm tra bản mới rồi lưu lại.'
      }
    }
  }
}
</script>

<style scoped>
.vs-form { padding: 4px 20px 16px; }
.vs-form fieldset { margin: 0; padding: 14px 0; border: 0; border-bottom: 1px solid var(--tb-line); min-width: 0; }
.vs-form legend { padding: 0; font-weight: 600; }
.vs-form label { display: flex; align-items: center; gap: 10px; min-height: 36px; }
.vs-form .tb-help { margin: 6px 0 0; }
.vs-actions { display: flex; justify-content: flex-end; padding-top: 14px; }
</style>
