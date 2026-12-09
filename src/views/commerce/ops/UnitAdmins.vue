<template>
  <div class="admins" data-testid="ops-unit-admins">
    <p class="admins-intro">Đơn vị chuyển từ hệ thống cũ có thể chưa có ai giữ quyền Quản trị đơn vị, nên không ai cấp quyền hay phân công được. Tra mã số thuế, rồi cấp quyền quản trị cho người dùng của đơn vị theo yêu cầu đã xác minh.</p>
    <el-alert v-if="error" type="error" :closable="true" :title="error" show-icon @close="error=''" />
    <el-form inline size="small" @submit.native.prevent="find">
      <el-form-item label="Mã số thuế"><el-input v-model.trim="mst" maxlength="20" data-testid="unit-admins-mst" /></el-form-item>
      <el-button size="small" type="primary" native-type="submit" :disabled="busy || !mst">Tra cứu</el-button>
    </el-form>
    <template v-if="unit">
      <h3>{{ unit.name }} <span class="mono">{{ unit.mst }}</span></h3>
      <p v-if="!hasManager" class="admins-warn"><strong>Chưa có Quản trị đơn vị.</strong> Người dùng của đơn vị chỉ xem được, chưa ai phân công hay mở kỳ được.</p>
      <el-table :data="unit.users" size="small" empty-text="Đơn vị chưa có người dùng">
        <el-table-column label="Tên đăng nhập" min-width="150"><template slot-scope="{row}"><span class="mono">{{ row.username }}</span></template></el-table-column>
        <el-table-column label="Họ tên" prop="fullname" min-width="160" />
        <el-table-column label="Email" prop="email" min-width="180" />
        <el-table-column label="Quan hệ với đơn vị" min-width="150"><template slot-scope="{row}">{{ row.home ? 'Người dùng của đơn vị' : 'Được cấp quyền' }}</template></el-table-column>
        <el-table-column label="Quyền" width="140"><template slot-scope="{row}">{{ row.role === 'manager' ? 'Quản trị đơn vị' : 'Kế toán' }}</template></el-table-column>
        <el-table-column label="Thao tác" width="84" align="center"><template slot-scope="{row}">
          <row-action v-if="row.role !== 'manager'" icon="el-icon-key" label="Cấp quyền quản trị" :disabled="busy" @click="open(row)" />
        </template></el-table-column>
      </el-table>
    </template>
    <el-dialog :visible.sync="dialog" :title="target ? 'Cấp quyền Quản trị đơn vị cho ' + target.username : ''" width="480px" append-to-body>
      <p class="admins-intro">Người này sẽ cấp và thu hồi quyền, phân công người lập và người duyệt, mở và khóa kỳ ghi sổ của đơn vị {{ unit && unit.mst }}. Thao tác được ghi vào nhật ký vận hành.</p>
      <el-form label-position="top" size="small" @submit.native.prevent>
        <el-form-item label="Căn cứ cấp quyền (yêu cầu của đơn vị, người xác nhận)"><el-input v-model="evidence" type="textarea" :rows="3" maxlength="500" /></el-form-item>
      </el-form>
      <span slot="footer">
        <el-button size="small" @click="dialog=false">Hủy</el-button>
        <el-button size="small" type="primary" :disabled="busy || evidence.trim().length < 5" @click="grant">Cấp quyền</el-button>
      </span>
    </el-dialog>
  </div>
</template>

<script>
import request from '@/utils/request'
import RowAction from '@/components/RowAction'

const local = { localErrors: true }

// The first manager of a unit carried over from the older system is granted here, with evidence in the ops log.
export default {
  components: { RowAction },
  name: 'UnitAdmins',
  data: () => ({ mst: '', unit: null, busy: false, error: '', dialog: false, target: null, evidence: '' }),
  computed: { hasManager() { return this.unit && this.unit.users.some(u => u.role === 'manager') } },
  methods: {
    async run(work) {
      this.busy = true
      this.error = ''
      try { await work() } catch (e) { this.error = (e.response && e.response.data && e.response.data.message) || 'Không thể hoàn tất. Kiểm tra mã số thuế và thử lại.' } finally { this.busy = false }
    },
    find() { return this.run(async() => { this.unit = null; this.unit = await request.get('/commerce/ops/unit-admins', { params: { mst: this.mst }, ...local }) }) },
    open(row) { this.target = row; this.evidence = ''; this.dialog = true },
    grant() {
      return this.run(async() => {
        await request.post('/commerce/ops/unit-admins', { mst: this.unit.mst, username: this.target.username, evidence: this.evidence }, local)
        this.dialog = false
        this.$message.success('Đã cấp quyền Quản trị đơn vị.')
        this.unit = await request.get('/commerce/ops/unit-admins', { params: { mst: this.unit.mst }, ...local })
      })
    }
  }
}
</script>

<style scoped>
.admins-intro { color: #3D4659; max-width: 760px; line-height: 1.6; }
.admins h3 { color: #1B2E6E; margin: 12px 0 8px; }
.admins-warn { background: #fff; border: 1px solid #D5DAE5; padding: 10px 12px; border-radius: 4px; }
.admins-warn strong { color: #C9461C; }
.mono { font-family: 'IBM Plex Mono', monospace; }
</style>
