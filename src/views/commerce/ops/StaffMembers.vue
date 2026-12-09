<template>
  <div class="members" data-testid="ops-staff">
    <p class="tab-help">Người được thêm phải có tài khoản TrustBook. Mỗi thay đổi ghi vào nhật ký và gửi thư cho người đó. Người ghi nhận tiền không tự duyệt khoản đó, kể cả khi có đủ vai trò.</p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <form class="member-form" @submit.prevent="save">
      <label for="staff-email">Email nhân viên</label>
      <input id="staff-email" v-model.trim="email" type="email" required maxlength="200" autocomplete="off">
      <fieldset>
        <legend>Vai trò</legend>
        <label v-for="(label, key) in roleNames" :key="key" class="role"><input v-model="roles" type="checkbox" :value="key"> {{ label }}</label>
      </fieldset>
      <div class="actions">
        <button class="tb-primary" :disabled="busy || !roles.length">{{ editing ? 'Lưu vai trò' : 'Thêm nhân viên' }}</button>
        <button v-if="editing" type="button" class="tb-link" @click="reset">Hủy sửa</button>
      </div>
    </form>
    <el-table :data="staff" size="small" empty-text="Chưa có nhân viên">
      <el-table-column label="Họ tên" prop="name" min-width="160" />
      <el-table-column label="Email" prop="email" min-width="200" />
      <el-table-column label="Vai trò" min-width="260"><template slot-scope="{row}">{{ row.roles.map(r => roleNames[r] || r).join(', ') }}</template></el-table-column>
      <el-table-column label="Cập nhật" width="150"><template slot-scope="{row}">{{ time(row.updated_at) }}</template></el-table-column>
      <el-table-column label="Thao tác" width="100" align="center">
        <template slot-scope="{row}">
          <span class="row-actions">
            <row-action icon="el-icon-edit" label="Sửa vai trò" :disabled="busy" @click="edit(row)" />
            <row-action v-if="row.user_id !== me.uid" icon="el-icon-delete" label="Gỡ" tone="danger" :disabled="busy" @click="remove(row)" />
          </span>
        </template>
      </el-table-column>
    </el-table>
  </div>
</template>

<script>
import request from '@/utils/request'
import RowAction from '@/components/RowAction'

const local = { localErrors: true }
// Spec P4, R4.3: admin adds staff by email and sets their roles.
export default {
  components: { RowAction },
  name: 'StaffMembers',
  props: { me: { type: Object, required: true }},
  data: () => ({ staff: [], roleNames: {}, email: '', roles: [], editing: false, busy: false, error: '' }),
  created() { this.load() },
  methods: {
    time(v) { return v ? new Date(v).toLocaleString('vi-VN', { hour12: false }) : '' },
    async run(work, done) {
      this.busy = true; this.error = ''
      try { await work(); if (done) this.$message.success(done); await this.load() } catch (e) {
        this.error = (e.response && e.response.data && e.response.data.message) || 'Chưa lưu được. Tải lại và thử lại.'
      } finally { this.busy = false }
    },
    async load() { const r = await request.get('/commerce/ops/staff', local); this.staff = r.staff; this.roleNames = r.roles },
    reset() { this.email = ''; this.roles = []; this.editing = false },
    edit(row) { this.email = row.email; this.roles = [...row.roles]; this.editing = true },
    save() { return this.run(async() => { await request.put('/commerce/ops/staff', { email: this.email, roles: this.roles }, local); this.reset() }, 'Đã lưu vai trò.') },
    async remove(row) {
      try { await this.$confirm('Gỡ ' + row.name + ' khỏi khu nội bộ? Người đó nhận thư báo.', 'Gỡ nhân viên') } catch { return }
      return this.run(() => request.delete('/commerce/ops/staff/' + row.user_id, local), 'Đã gỡ nhân viên.')
    }
  }
}
</script>

<style scoped>
.tab-help { margin: 0 0 12px; color: #3D4659; font-size: 13px; }
.error { color: #B42318; font-weight: 600; }
.member-form { display: grid; gap: 8px; max-width: 640px; margin-bottom: 18px; padding: 14px 16px; background: #fff; border: 1px solid #D5DAE5; }
.member-form > label { font-weight: 600; }
.member-form input[type=email] { min-height: 38px; padding: 6px 10px; border: 1px solid #A9B1C2; border-radius: 6px; font: inherit; }
fieldset { display: flex; flex-wrap: wrap; gap: 6px 18px; margin: 4px 0; padding: 8px 10px; border: 1px solid #D5DAE5; }
legend { padding: 0 4px; font-weight: 600; }
.role { display: inline-flex; align-items: center; gap: 6px; min-height: 30px; }
.actions { display: flex; align-items: center; gap: 14px; }
.tb-primary { min-height: 36px; padding: 6px 14px; border: 1px solid #1B2E6E; border-radius: 6px; background: #1B2E6E; color: #fff; font: inherit; font-weight: 600; cursor: pointer; }
.tb-primary:disabled { opacity: .6; cursor: default; }
.tb-link { padding: 0; border: 0; background: none; color: #1B2E6E; text-decoration: underline; font: inherit; cursor: pointer; }
</style>
