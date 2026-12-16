<template>
  <catalog-page
    title="Nhân viên"
    subtitle="Dùng làm chi tiết cho tài khoản 141"
    add-label="Thêm nhân viên"
    placeholder="Nhập mã, tên, bộ phận hoặc chức vụ"
    :query.sync="keyword"
    :total="total"
    @search="search"
    @add="startNew"
  >
    <p v-if="error" role="alert" class="tb-notice">{{ error }}</p>
    <form v-if="form" ref="form" class="tb-form employee-form" @submit.prevent="save" @keydown.esc="form = null">
      <label>Mã nhân viên<input ref="code" v-model.trim="form.ma" name="ma" maxlength="20" pattern="[0-9A-Za-z._\-]{1,20}" title="Chữ không dấu, số, dấu chấm, gạch dưới hoặc gạch nối" :disabled="!form.is_new" required></label>
      <label>Họ và tên<input ref="name" v-model.trim="form.ten" name="ten" maxlength="100" required></label>
      <label>Bộ phận<input v-model.trim="form.bo_phan" name="bo_phan" maxlength="100"></label>
      <label>Chức vụ<input v-model.trim="form.chuc_vu" name="chuc_vu" maxlength="100"></label>
      <div class="tb-actions">
        <button class="tb-primary" :disabled="busy">{{ form.is_new ? 'Lưu nhân viên' : 'Lưu thay đổi' }}</button>
        <button type="button" class="tb-secondary" :disabled="busy" @click="form = null">Hủy</button>
      </div>
    </form>
    <el-table v-loading="loading" :data="rows" border empty-text="Chưa có nhân viên">
      <el-table-column prop="ma" label="Mã" width="140" />
      <el-table-column prop="ten" label="Họ và tên" min-width="200" />
      <el-table-column prop="bo_phan" label="Bộ phận" min-width="160" />
      <el-table-column prop="chuc_vu" label="Chức vụ" min-width="140" />
      <el-table-column label="Trạng thái" width="140">
        <template slot-scope="{ row }">
          <span :class="['catalog-state', { 'catalog-state--off': !active(row) }]">{{ active(row) ? 'Đang làm việc' : 'Ngừng dùng' }}</span>
        </template>
      </el-table-column>
      <el-table-column label="Thao tác" width="190">
        <template slot-scope="{ row }">
          <button type="button" class="tb-link" :aria-label="'Sửa ' + row.ten" @click="edit(row)">Sửa</button>
          <button type="button" class="tb-link employee-status" :aria-label="(active(row) ? 'Ngừng dùng ' : 'Dùng lại ') + row.ten" :disabled="busy" @click="toggle(row)">{{ active(row) ? 'Ngừng dùng' : 'Dùng lại' }}</button>
        </template>
      </el-table-column>
    </el-table>
    <table-pager :page="page" :page-size="pageSize" :total="total" @change="turn" />
  </catalog-page>
</template>

<script>
import CatalogPage from '@/components/CatalogPage'
import TablePager from '@/components/TablePager'
import request from '@/utils/request'

const table_code = 'tbldmcanbo_141'
const local = { localErrors: true }
const reason = (e, fallback) => {
  const data = (e.response && e.response.data) || {}
  return data.errorMessage || data.message || fallback
}

// SPEC E4: employees of the unit, the detail of account 141. Codes never change and nothing is deleted.
export default {
  name: 'DmNhanVien',
  components: { CatalogPage, TablePager },
  data: () => ({ rows: [], total: 0, page: 1, pageSize: 10, keyword: '', loading: false, busy: false, error: '', form: null, sequence: 0 }),
  created() { this.load() },
  methods: {
    active: row => Number(row.trang_thai) === 1,
    async load() {
      const sequence = ++this.sequence
      this.loading = true
      this.error = ''
      try {
        const query = { table_code, page: this.page, pageSize: this.pageSize }
        if (this.keyword.trim()) query.keyword = this.keyword.trim()
        const result = await request.post('/dm/search', query, local)
        if (sequence !== this.sequence) return
        this.rows = result.data.items || []
        this.total = Number(result.data.total || 0)
      } catch (e) {
        if (sequence !== this.sequence) return
        this.rows = []
        this.total = 0
        this.error = 'Chưa tải được danh mục nhân viên.'
      } finally {
        if (sequence === this.sequence) this.loading = false
      }
    },
    search() {
      this.page = 1
      return this.load()
    },
    turn(page) {
      this.page = page
      this.load()
    },
    startNew() {
      this.error = ''
      this.form = { is_new: true, ma: '', ten: '', bo_phan: '', chuc_vu: '', trang_thai: '1' }
      this.$nextTick(() => this.$refs.code && this.$refs.code.focus())
    },
    edit(row) {
      this.error = ''
      this.form = { is_new: false, ma: row.ma, ten: row.ten, bo_phan: row.bo_phan || '', chuc_vu: row.chuc_vu || '', trang_thai: String(row.trang_thai) }
      this.$nextTick(() => this.$refs.name && this.$refs.name.focus())
    },
    async send(item, done) {
      if (this.busy) return false
      this.busy = true
      this.error = ''
      try {
        await request.post('/dm/upsert', { table_code, ...item }, local)
        this.$message.success(done)
        return true
      } catch (e) {
        this.error = reason(e, 'Chưa lưu được nhân viên. Thử lại sau.')
        return false
      } finally {
        this.busy = false
      }
    },
    async save() {
      if (!this.form.ma || !this.form.ten) return
      if (await this.send(this.form, 'Đã lưu nhân viên')) {
        this.form = null
        await this.load()
      }
    },
    async toggle(row) {
      const item = { is_new: false, ma: row.ma, ten: row.ten, bo_phan: row.bo_phan || '', chuc_vu: row.chuc_vu || '', trang_thai: this.active(row) ? '0' : '1' }
      if (await this.send(item, this.active(row) ? 'Đã ngừng dùng nhân viên' : 'Đã dùng lại nhân viên')) await this.load()
    }
  }
}
</script>

<style scoped>
.employee-form { border-bottom: 1px solid var(--tb-line); }
.employee-form label { flex: 1 1 180px; }
.employee-status { margin-left: 14px; }
</style>
