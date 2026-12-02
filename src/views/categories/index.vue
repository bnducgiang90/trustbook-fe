<template>
  <div class="categories-container">
    <vue-element-loading
      :active="isActive"
      spinner="line-wave"
      color="#FF6700"
      text="Đang tải..."
      size="50"
    >
    </vue-element-loading>
    
    <el-card>
      <h3>Tìm kiếm danh mục</h3>
      <el-form label-position="top" @submit.native.prevent="searchRecords">
        <!-- Dropdown chọn danh mục -->
        <div style="margin-bottom: 20px;">
          <div class="category-filters">
              <el-form-item label="Chọn danh mục cần quản lý">
                <el-select
                  v-model="selectedTable"
                  placeholder="Chọn một danh mục"
                  clearable
                  style="width: 100%"
                  @change="fetchMetadata"
                >
                  <el-option
                    v-for="option in tables"
                    :key="option.table_name"
                    :label="option.table_desc"
                    :value="option.table_name"
                  />
                </el-select>
              </el-form-item>
              <el-form-item label="Thông tin tìm kiếm">
                <el-input
                  v-model="searchText"
                  clearable
                  placeholder="Nhập thông tin tìm kiếm (mã, tên ...)"
                  style="width: 100%"
                />
              </el-form-item>
              <el-form-item>
                <el-button
                  type="primary"
                  icon="el-icon-search"
                  native-type="submit"
                  :disabled="!metadata.columns"
                  style="margin-right: 10px;"
                >Tìm kiếm</el-button>
                <el-button
                  type="success"
                  icon="el-icon-plus"
                  :disabled="!metadata.columns"
                  @click="openDialog('create')"
                >Thêm mới</el-button>
              </el-form-item>
          </div>
        </div>
      </el-form>

      <p v-if="loadError" role="alert">{{ loadError }} <el-button type="text" @click="retryLoad">Thử lại</el-button></p>
      <p v-if="!isActive && !loadError && !tables.length">Chưa có danh mục được cấu hình.</p>
      <div v-if="metadata.columns && !loadError">
        <h3>Danh sách kết quả</h3>

        <!-- Bảng sử dụng el-table -->
        <el-table
          :data="paginatedData"
          style="width: 100%; margin-top: 20px"
          border
          v-loading="loading"
          empty-text="Không có dữ liệu"
          max-height="600"
        >
          <el-table-column width="60" type="index" label="STT" align="center" />
          <!-- Vòng lặp qua metadata.columns để tạo cột động -->
          <el-table-column
            v-for="(label, field) in metadata.columns"
            :key="field"
            :prop="field"
            :label="fieldLabel(field, label)"
            min-width="120"
          >
            <template slot-scope="scope">
              {{ displayField(field, scope.row[field]) }}
            </template>
          </el-table-column>

          <!-- Cột hành động -->
          <el-table-column align="center" label="Thao tác" width="280" fixed="right">
            <template slot-scope="scope">
              <el-button
                type="success"
                size="small"
                class="el-icon-info"
                @click="openDetailDialog(scope.row)"
              >Chi tiết</el-button>
              <el-button
                type="primary"
                size="small"
                class="el-icon-edit"
                :disabled="!primaryKeys.length"
                @click="openDialog('update', scope.row)"
              >Sửa</el-button>
              <el-button
                type="danger"
                size="small"
                class="el-icon-delete"
                :disabled="!primaryKeys.length"
                @click="removeRecord(scope.row)"
              >Xóa</el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <!-- Pagination - moved outside conditional div -->
      <div v-if="totalItems > 0" style="margin-top: 20px; text-align: right;">
        <el-pagination
          background
          layout="prev, pager, next, jumper"
          :total="totalItems"
          :page-size="pageSize"
          :current-page.sync="currentPage"
          @current-change="handlePageChange"
        />
      </div>
    </el-card>

    <!-- Dialog cho Edit/Create -->
    <el-dialog
      :title="
        dialogType === 'create' ? 'Thêm danh mục mới' : 'Chỉnh sửa danh mục'
      "
      :visible.sync="dialogVisible"
      width="700px"
    >
      <el-form
        ref="formRef"
        :model="formData"
        :rules="formRules"
        label-width="130px"
        label-position="left"
        class="categories-dialog-form"
      >
        <div v-for="(column, field) in metadata.columns" :key="field">
          <el-form-item :label="fieldLabel(field, column)" :prop="field" class="categories-form-item">
            <!-- Kiểm tra kiểu dữ liệu để chọn component nhập liệu -->
            <!-- Dropdown -->
            <el-select
              v-if="metadata.column_types[field] === 'dropdown'"
              :disabled="locked(field)"
              v-model="formData[field]"
              placeholder="Chọn một giá trị"
              class="categories-form-input"
            >
              <el-option
                v-for="option in dropdownOptions[field]"
                :key="option.id"
                :label="option.name"
                :value="option.id"
              />
            </el-select>

            <!-- Boolean input -->
            <el-switch
              v-else-if="metadata.column_types[field] === 'boolean'"
              :disabled="locked(field)"
              v-model="formData[field]"
              class="categories-form-input"
            />

            <!-- Number input -->
            <el-input-number
              v-else-if="metadata.column_types[field] === 'number'"
              :disabled="locked(field)"
              v-model="formData[field]"
              class="categories-form-input"
            />

            <!-- Date input -->
            <el-date-picker
              v-else-if="metadata.column_types[field] === 'date'"
              v-model="formData[field]"
              :disabled="locked(field)"
              value-format="yyyy-MM-dd"
              type="date"
              :format="'dd/MM/yyyy'"
              placeholder="Chọn ngày"
              class="categories-form-input"
            />

            <!-- Default input (fallback là text nếu không có kiểu dữ liệu xác định) -->
            <el-input v-else v-model="formData[field]" :disabled="locked(field)" type="text" class="categories-form-input" />
          </el-form-item>
        </div>
      </el-form>
      <span slot="footer" class="dialog-footer">
        <el-button @click="dialogVisible = false">Hủy</el-button>
        <el-button type="primary" :loading="saving" @click="handleSubmit">Lưu</el-button>
      </span>
    </el-dialog>

    <!-- Dialog cho Detail -->
    <el-dialog
      custom-class="tb-detail-dialog"
      title="Chi tiết danh mục"
      :visible.sync="detailDialogVisible"
      width="600px"
      @close="closeDetailDialog"
    >
      <dl class="tb-dl">
        <template v-for="(column, field) in metadata.columns">
          <dt :key="field">{{ fieldLabel(field, column) }}</dt>
          <dd :key="field + '-value'">
            {{ displayField(field, detailData[field]) }}
          </dd>
        </template>
      </dl>
      <span slot="footer" class="dialog-footer">
        <el-button @click="detailDialogVisible = false">Đóng</el-button>
      </span>
    </el-dialog>
  </div>
</template>

<script>
import request from '@/utils/request'
import { selectedUnit } from '@/utils/work-unit'
import moment from 'moment'
import VueElementLoading from 'vue-element-loading'


export default {
  components: {
    VueElementLoading
  },
  data() {
    return {
      dialogVisible: false,
      dialogType: '', // Loại hành động: create/update
      detailDialogVisible: false, // Dialog cho detail
      detailData: {}, // Dữ liệu cho detail dialog
      loadError: '',
      loadVersion: 0,
      searchVersion: 0,
      saving: false,
      loading: false,

      tables: [], // Danh sách các bảng danh mục
      selectedTable: '', // Bảng danh mục được chọn
      dropdownOptions: {}, // Giá trị dropdown từ metadata
      metadata: {}, // Metadata của bảng
      searchText: '',
      records: [], // Dữ liệu kết quả tìm kiếm
      currentPage: 1, // Trang hiện tại
      pageSize: 10, // Số lượng item trên mỗi trang
      formData: {},
      formRules: {}, // Các rules validate động
      isActive: false
    }
  },
  computed: {
    // Tính toán tổng số lượng item
    totalItems() {
      return this.records.length
    },
    primaryKeys() { return this.metadata.column_primarys || [] },
    paginatedData() {
      const start = (this.currentPage - 1) * this.pageSize
      const end = start + this.pageSize
      return this.records.slice(start, end)
    }
  },
  mounted() {
    // Lấy danh sách bảng khi component được tải
    this.fetchTables()
  },
  methods: {
    fieldLabel(field, label) {
      const monetary = ['du_no', 'du_co', 'du_no_dau_ky', 'du_co_dau_ky', 'dongia', 'nguyengia', 'haomon_luyke', 'giatri_conlai', 'gia_tri_dau_ky', 'muctrich']
      return monetary.includes(field) && !/\((?:VND|VNĐ|₫)\)/i.test(label) ? label + ' (VND)' : label
    },
    displayField(field, value) {
      if (value == null || value === '') return '-'
      switch (this.metadata.column_types[field]) {
        case 'boolean': return value ? 'Có' : 'Không'
        case 'date': return this.formatDate(value)
        case 'dropdown': return this.getDropdownLabel(field, value)
        default: return value
      }
    },
    // Hàm xử lý khi thay đổi trang
    handlePageChange(page) {
      this.currentPage = page
    },
    // Hàm format ngày với moment.js
    formatDate(dateString) {
      if (!dateString) return '';
      return moment(dateString).format('DD/MM/YYYY')
    },
    // Hàm xây dựng form validation rules dựa vào validationRules trả về từ API
    buildFormValidationRules(validationRules) {
      const rules = {}
      Object.keys(validationRules || {}).forEach((field) => {
        const fieldRules = []

        if (validationRules[field].required) {
          fieldRules.push({
            required: true,
            message: `${this.metadata.columns[field]} là bắt buộc`,
            trigger: 'blur'
          })
        }

        rules[field] = fieldRules
      })
      this.formRules = rules
    },

    // Hàm để lấy giá trị text tương ứng từ dropdownValues
    getDropdownLabel(field, value) {
      const dropdown = this.dropdownOptions[field]
      if (!dropdown) return value // Nếu không có dropdownValues cho field này, trả lại giá trị gốc

      // Tìm label tương ứng với giá trị id (value)
      const found = dropdown.find((item) => item.id === value)
      return found ? found.name : value // Nếu tìm thấy, trả về label, nếu không, trả về giá trị gốc
    },
    async fetchTables() {
      this.isActive = true
      this.loadError = ''
      try {
        this.tables = await request.get('/cate/get-tables', { localErrors: true })
      } catch {
        this.loadError = 'Không tải được danh sách danh mục.'
      } finally {
        this.isActive = false
      }
    },
    retryLoad() {
      if (!this.selectedTable) return this.fetchTables()
      return this.metadata.columns ? this.searchRecords() : this.fetchMetadata()
    },
    async fetchMetadata() {
      const table = this.selectedTable
      const version = ++this.loadVersion
      this.searchVersion++
      this.metadata = {}
      this.records = []
      this.dropdownOptions = {}
      this.formRules = {}
      this.loadError = ''
      this.currentPage = 1
      this.searchText = ''
      this.loading = false
      this.isActive = Boolean(table)
      if (!table) return
      try {
        const data = await request.get('/cate/metadata/' + encodeURIComponent(table), { localErrors: true })
        if (version !== this.loadVersion) return
        this.metadata = data.metadata
        this.dropdownOptions = data.dropdownValues || {}
        this.buildFormValidationRules(this.metadata.column_validations)
        await this.searchRecords()
      } catch {
        if (version === this.loadVersion) this.loadError = 'Không tải được cấu hình danh mục.'
      } finally {
        if (version === this.loadVersion) this.isActive = false
      }
    },
    async searchRecords() {
      if (!this.metadata.columns) return
      const version = ++this.searchVersion
      this.loading = true
      this.loadError = ''
      try {
        const rows = await request.post('/cate/search/' + encodeURIComponent(this.selectedTable),
          { query: this.searchText.trim() }, { localErrors: true })
        if (version !== this.searchVersion) return
        this.records = rows
        this.currentPage = 1
      } catch {
        if (version === this.searchVersion) this.loadError = 'Không tải được dữ liệu danh mục.'
      } finally {
        if (version === this.searchVersion) this.loading = false
      }
    },
    locked(field) {
      return field === 'mst' || (this.dialogType === 'update' && this.primaryKeys.includes(field))
    },
    async removeRecord(record) {
      const table = this.selectedTable
      const keys = Object.fromEntries(this.primaryKeys.map(key => [key, record[key]]))
      try {
        await this.$confirm('Xóa bản ghi đã chọn khỏi danh mục?', 'Xác nhận xóa', {
          confirmButtonText: 'Xóa', cancelButtonText: 'Hủy', type: 'warning'
        })
      } catch { return }
      this.isActive = true
      try {
        const result = await request.delete('/cate/remove/' + encodeURIComponent(table), { data: keys, localErrors: true })
        if (result === 'Deleted') this.$message.success('Đã xóa bản ghi.')
        else this.$message.warning('Bản ghi không còn trong danh mục.')
        if (this.selectedTable === table) await this.searchRecords()
      } catch {
        this.$message.error('Không xóa được bản ghi.')
      } finally {
        this.isActive = false
      }
    },
    openDialog(type, record = {}) {
      if (!this.metadata.columns) return
      this.dialogType = type
      this.formData = Object.fromEntries(Object.keys(this.metadata.columns).map(field => [
        field, field === 'mst' ? selectedUnit() : record[field]
      ]))
      this.dialogVisible = true
      this.$nextTick(() => this.$refs.formRef.clearValidate())
    },
    openDetailDialog(record) {
      this.detailData = record
      this.detailDialogVisible = true
    },
    closeDetailDialog() {
      this.detailDialogVisible = false
      this.detailData = {}
    },
    async handleSubmit() {
      if (this.saving) return
      this.saving = true
      try {
        const valid = await this.$refs.formRef.validate().catch(() => false)
        if (!valid) return
        const table = encodeURIComponent(this.selectedTable)
        if (this.dialogType === 'create') {
          await request.post('/cate/create/' + table, this.formData, { localErrors: true })
        } else {
          const result = await request.put('/cate/edit/' + table, this.formData, { localErrors: true })
          if (result !== 'Updated') {
            this.$message.warning('Bản ghi không còn trong danh mục.')
            return
          }
        }
        this.dialogVisible = false
        this.$message.success('Đã lưu bản ghi.')
        await this.searchRecords()
      } catch {
        this.$message.error('Không lưu được bản ghi. Kiểm tra mã và các trường bắt buộc.')
      } finally {
        this.saving = false
      }
    }
  }
}
</script>

<style scoped>
.categories-container {
  padding: 24px;
}

.el-card {
  margin-bottom: 20px;
}

/* Thanh tìm kiếm và nút thêm mới trên cùng */
.categories-search-bar {
  margin-bottom: 20px;
  display: flex;
  gap: 10px;
  align-items: center;
  justify-content: space-between;
}

.categories-search-left {
  display: flex;
  gap: 10px;
  align-items: center;
  flex: 1;
}

.el-form-item {
  margin-bottom: 0;
}

.el-form-item__label {
  font-weight: 500;
  color: #606266;
}

.el-input,
.el-select,
.el-input-number,
.el-date-picker {
  width: 100%;
}

.el-table {
  font-size: 12px;
}

.el-table .cell {
  padding: 8px 0;
}

.el-button {
  margin-right: 8px;
}

.el-button:last-child {
  margin-right: 0;
}

.el-pagination {
  margin-top: 20px;
  padding: 10px 0;
  background-color: #fff;
  border-top: 1px solid #ebeef5;
}

.el-pagination .el-pager li {
  margin: 0 2px;
}

.el-pagination .btn-prev,
.el-pagination .btn-next {
  margin: 0 5px;
}

h3 {
  margin-bottom: 20px;
  color: var(--tb-ink);
  font-weight: 600;
}

/* Responsive adjustments for better visibility */
@media screen and (max-width: 1200px) {
  .categories-container {
    padding: 16px;
  }
  .el-table {
    font-size: 11px;
  }
  .el-table .cell {
    padding: 6px 0;
  }
}

/* Tối ưu hiển thị form popup */
.el-dialog {
  max-width: 98vw;
  min-width: 320px;
}
.el-dialog__body {
  padding-top: 10px;
  padding-bottom: 10px;
  padding-left: 24px;
  padding-right: 24px;
}

.categories-dialog-form {
  margin-top: 10px;
}

.categories-form-item {
  margin-bottom: 18px !important;
}

.categories-form-input {
  width: 100%;
  min-width: 120px;
  max-width: 480px;
}

@media (max-width: 600px) {
  .el-dialog {
    width: 98vw !important;
    min-width: unset;
    max-width: 98vw;
  }
  .el-dialog__body {
    padding-left: 8px;
    padding-right: 8px;
  }
  .categories-form-input {
    max-width: 100%;
    min-width: 80px;
  }
  .categories-dialog-form {
    margin-top: 0;
  }
}
</style>
