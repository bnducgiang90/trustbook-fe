<template>
  <span>
    <button type="button" class="tb-secondary" data-testid="template-new" @click="open">Tài khoản mới trong mẫu</button>
    <el-dialog :visible.sync="visible" title="Tài khoản mới trong mẫu" width="640px" append-to-body custom-class="tb-dialog">
      <p class="tb-help">Các tài khoản có trong bộ mẫu {{ template }} mà sổ của đơn vị chưa có. Chọn tài khoản cần dùng rồi bấm Thêm vào sổ. Tài khoản đang có của đơn vị không bị đổi tên hay xóa.</p>
      <el-table v-loading="loading" :data="accounts" max-height="380" size="mini" empty-text="Sổ đã có đủ tài khoản của bộ mẫu" @selection-change="chosen = $event">
        <el-table-column v-if="canAdd" type="selection" width="44" />
        <el-table-column prop="sohieutk" label="Số hiệu" width="110" />
        <el-table-column prop="ten_tk" label="Tên tài khoản" min-width="260" />
        <el-table-column prop="sohieutk_cha" label="Tài khoản cha" width="120" />
      </el-table>
      <p v-if="!canAdd" class="tb-help">Chỉ quản trị đơn vị thêm được tài khoản vào sổ.</p>
      <span slot="footer">
        <button type="button" class="tb-secondary" @click="visible = false">Đóng</button>
        <button v-if="canAdd" type="button" class="tb-primary" :disabled="busy || !chosen.length" @click="add">Thêm vào sổ {{ chosen.length || '' }}</button>
      </span>
    </el-dialog>
  </span>
</template>
<script>
import request from '@/utils/request'
const base = process.env.VUE_APP_KLKT_APP_BASE_API || ''
// Spec R6.4: a newer template never changes a unit by itself; the manager picks the new accounts to add.
export default {
  name: 'TemplateAccounts',
  data() { return { visible: false, loading: false, busy: false, accounts: [], template: '', canAdd: false, chosen: [] } },
  methods: {
    async open() {
      this.visible = true
      this.loading = true
      try {
        const data = await request.get(base + '/dm/accounts/template-new', { localErrors: true })
        Object.assign(this, { accounts: data.accounts, template: data.template, canAdd: data.canAdd, chosen: [] })
      } catch (e) { this.accounts = []; this.$message.error('Chưa tải được bộ mẫu.') } finally { this.loading = false }
    },
    async add() {
      this.busy = true
      try {
        const { added } = await request.post(base + '/dm/accounts/template-new', { codes: this.chosen.map(a => a.sohieutk) }, { localErrors: true })
        this.$message.success('Đã thêm ' + added + ' tài khoản vào sổ.')
        this.visible = false
        this.$emit('done')
      } catch (e) { this.$message.error((e.response && e.response.data && e.response.data.message) || 'Chưa thêm được tài khoản.') } finally { this.busy = false }
    }
  }
}
</script>
