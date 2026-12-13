<template>
  <catalog-page
    class="nhacungcap-container"
    title="Nhà cung cấp"
    back="/portal/partners"
    back-label="Danh sách đối tác"
    add-label="Thêm nhà cung cấp"
    placeholder="Nhập MST hoặc tên nhà cung cấp"
    :query.sync="searchQuery"
    :total="pagination.total"
    transfer="suppliers"
    copy-group="partners"
    @imported="handleSearch"
    @search="handleSearch"
    @add="openCreateDialog"
  >
    <el-table
      v-loading="loading"
      :data="suppliers"
      border
      style="width: 100%"
      empty-text="Không có dữ liệu"
    >
      <el-table-column
        label="STT"
        type="index"
        width="60"
        :index="indexMethod"
        align="center"
      />
      <el-table-column align="center" label="Thao tác" width="120">
        <template slot-scope="scope">
          <catalog-row-actions
            :active="scope.row.trang_thai === 1"
            @detail="openDetailDialog(scope.row)"
            @edit="openEditDialog(scope.row)"
            @change-status="scope.row.trang_thai === 1 ? handleDisable(scope.row) : handleEnable(scope.row)"
          />
        </template>
      </el-table-column>
      <el-table-column v-if="false" prop="mst" label="MST" width="120" />
      <el-table-column prop="mst_kh_ncc" label="MST đối tác" width="120" />
      <el-table-column prop="ten_congty" label="Tên đối tác" min-width="200" />
      <el-table-column prop="du_no" label="Dư nợ (VND)" width="120" align="right">
        <template slot-scope="scope">
          {{ formatCurrency(scope.row.du_no) }}
        </template>
      </el-table-column>
      <el-table-column prop="du_co" label="Dư có (VND)" width="120" align="right">
        <template slot-scope="scope">
          {{ formatCurrency(scope.row.du_co) }}
        </template>
      </el-table-column>
      <el-table-column prop="dia_chi" label="Địa chỉ" min-width="150" />
      <el-table-column prop="huyen" label="Huyện" width="100" />
      <el-table-column prop="tinh" label="Tỉnh" width="100" />
      <el-table-column prop="dien_thoai" label="Điện thoại" width="120" />
      <el-table-column prop="ten_giamdoc" label="Tên giám đốc" width="120" />
      <el-table-column prop="ten_ketoan" label="Tên kế toán" width="120" />
      <el-table-column prop="linh_vuc_kd" label="Lĩnh vực kinh doanh" min-width="150" />
      <el-table-column prop="khach_hang" label="Khách hàng" width="100" align="center">
        <template slot-scope="scope">
          <span :class="['catalog-state', { 'catalog-state--off': !(scope.row.khach_hang) }]">{{ scope.row.khach_hang ? 'Có' : 'Không' }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="nha_cungcap" label="Nhà cung cấp" width="120" align="center">
        <template slot-scope="scope">
          <span :class="['catalog-state', { 'catalog-state--off': !(scope.row.nha_cungcap) }]">{{ scope.row.nha_cungcap ? 'Có' : 'Không' }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="tai_khoan" label="Tài khoản" width="120" />
      <el-table-column prop="ngan_hang" label="Ngân hàng" min-width="150" />
      <el-table-column prop="cap" label="Cấp" width="80" align="center">
        <template slot-scope="scope">
          {{ formatNumber(scope.row.cap) }}
        </template>
      </el-table-column>
      <el-table-column prop="trang_thai" label="Trạng thái" width="100" align="center">
        <template slot-scope="scope">
          <span :class="['catalog-state', { 'catalog-state--off': !(scope.row.trang_thai === 1) }]">{{ scope.row.trang_thai === 1 ? 'Hoạt động' : 'Ngừng sử dụng' }}</span>
        </template>
      </el-table-column>
    </el-table>
    <table-pager :page="pagination.page" :page-size="pagination.pageSize" :total="pagination.total" @change="handlePageChange" />
    <!-- Popup Form -->
    <SupplierForm
      :visible.sync="formDialog.visible"
      :is-edit="formDialog.isEdit"
      :supplier-data="formDialog.supplierData"
      @success="handleFormSuccess"
      @close="handleFormClose"
    />
    <!-- Popup Detail -->
    <SupplierDetail
      :visible.sync="detailDialog.visible"
      :supplier-data="detailDialog.supplierData"
      @close="handleDetailClose"
    />
  </catalog-page>
</template>

<script>
import { formatVndAmount } from '@/utils/amount'
import TablePager from '@/components/TablePager'
import CatalogPage from '@/components/CatalogPage'
import CatalogRowActions from '@/components/CatalogRowActions'
import service from '@/utils/request'
import SupplierForm from './components/SupplierForm.vue'
import SupplierDetail from './components/SupplierDetail.vue'
const baseUrl = process.env.VUE_APP_KLKT_APP_BASE_API

export default {
  name: 'DmNhaCungCapList',
  components: {
    CatalogPage,
    TablePager,
    CatalogRowActions,
    SupplierForm,
    SupplierDetail
  },
  data() {
    return {
      searchQuery: '',
      requestSeq: 0,
      suppliers: [],
      loading: false,
      pagination: {
        page: 1,
        pageSize: 10,
        total: 0
      },
      formDialog: {
        visible: false,
        isEdit: false,
        supplierData: {}
      },
      detailDialog: {
        visible: false,
        supplierData: {}
      }
    }
  },
  created() {
    this.fetchSuppliers()
  },
  methods: {
    async fetchSuppliers() {
      const seq = ++this.requestSeq
      this.loading = true
      try {
        const payload = {
          table_code: 'tbldmnhacungcap',
          page: this.pagination.page,
          pageSize: this.pagination.pageSize
        }
        const keyword = (this.searchQuery || '').trim()
        if (keyword) payload.keyword = keyword
        const res = await service.post(`${baseUrl}/dm/search`, payload)
        if (seq !== this.requestSeq) return
        const items = res.data.items || []
        const total = Number(res.data.total || 0)
        if (this.pagination.page > 1 && items.length === 0 && total === 0) {
          this.pagination.page = 1
          return this.fetchSuppliers()
        }
        this.suppliers = items
        this.pagination.total = total
      } catch (e) {
        if (seq !== this.requestSeq) return
        this.suppliers = []
        this.pagination.total = 0
        this.$message.error('Có lỗi xảy ra khi tải dữ liệu')
      } finally {
        if (seq === this.requestSeq) this.loading = false
      }
    },
    handleSearch() {
      this.pagination.page = 1
      return this.fetchSuppliers()
    },
    handlePageChange(page) {
      this.pagination.page = page
      this.fetchSuppliers()
    },
    indexMethod(index) {
      return (this.pagination.page - 1) * this.pagination.pageSize + index + 1
    },
    formatNumber(value) {
      if (value === null || value === undefined) return ''
      return new Intl.NumberFormat('vi-VN').format(value)
    },
    formatCurrency(value) {
      if (value === null || value === undefined) return ''
      return formatVndAmount(value)
    },
    openCreateDialog() {
      this.formDialog = {
        visible: true,
        isEdit: false,
        supplierData: {}
      }
    },
    openEditDialog(row) {
      this.formDialog = {
        visible: true,
        isEdit: true,
        supplierData: { ...row }
      }
    },
    handleFormSuccess() {
      this.fetchSuppliers()
      this.$message.success(this.formDialog.isEdit ? 'Cập nhật thành công' : 'Thêm mới thành công')
    },
    handleFormClose() {
      this.formDialog = {
        visible: false,
        isEdit: false,
        supplierData: {}
      }
    },
    openDetailDialog(row) {
      this.detailDialog = {
        visible: true,
        supplierData: { ...row }
      }
    },
    handleDetailClose() {
      this.detailDialog = {
        visible: false,
        supplierData: {}
      }
    },
    async handleDisable(row) {
      try {
        await this.$confirm(
          `Bạn có chắc chắn muốn Hủy kích hoạt nhà cung cấp "${row.ten_congty}" (MST: ${row.mst})?`,
          'Xác nhận Hủy kích hoạt',
          {
            confirmButtonText: 'Hủy kích hoạt',
            cancelButtonText: 'Hủy',
            type: 'warning',
            confirmButtonClass: 'el-button--danger'
          }
        )
        this.loading = true
        const payload = {
          table_code: 'tbldmnhacungcap',
          id: row.id,
          mst: row.mst,
          trang_thai: 0
        }
        await service.post(`${baseUrl}/dm/update-status`, payload)
        this.$message.success('Hủy kích hoạt nhà cung cấp thành công')
        this.fetchSuppliers()
      } catch (error) {
        if (error !== 'cancel') {
          this.$message.error('Có lỗi xảy ra khi Hủy kích hoạt nhà cung cấp')
        }
      } finally {
        this.loading = false
      }
    },
    async handleEnable(row) {
      try {
        await this.$confirm(
          `Bạn có chắc chắn muốn kích hoạt nhà cung cấp "${row.ten_congty}" (MST: ${row.mst})?`,
          'Xác nhận kích hoạt',
          {
            confirmButtonText: 'Kích hoạt',
            cancelButtonText: 'Hủy',
            type: 'warning',
            confirmButtonClass: 'el-button--success'
          }
        )
        this.loading = true
        const payload = {
          table_code: 'tbldmnhacungcap',
          id: row.id,
          mst: row.mst,
          trang_thai: 1
        }
        await service.post(`${baseUrl}/dm/update-status`, payload)
        this.$message.success('Kích hoạt nhà cung cấp thành công')
        this.fetchSuppliers()
      } catch (error) {
        if (error !== 'cancel') {
          this.$message.error('Có lỗi xảy ra khi kích hoạt nhà cung cấp')
        }
      } finally {
        this.loading = false
      }
    }
  }
}
</script>

<style scoped>

/* Responsive adjustments for better visibility */
@media screen and (max-width: 1200px) {
  }
</style>
