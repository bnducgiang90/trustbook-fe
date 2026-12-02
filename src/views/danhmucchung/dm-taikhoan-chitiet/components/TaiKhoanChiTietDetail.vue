<template>
  <el-dialog
    custom-class="tb-detail-dialog"
    title="Chi tiết tài khoản chi tiết"
    :visible.sync="dialogVisible"
    width="1000px"
    :before-close="handleClose"
  >
    <div v-if="accountData" class="account-detail-form">
      <!-- Thông tin chung -->
      <div class="section-title">Thông tin chung</div>
      <div class="form-row">
        <div class="form-label">MST:</div>
        <div class="form-value">{{ accountData.mst || 'N/A' }}</div>
        <div class="form-label">Số hiệu TK:</div>
        <div class="form-value">{{ accountData.sohieutk || 'N/A' }}</div>
      </div>
      <div class="form-row">
        <div class="form-label">Mã chi tiết:</div>
        <div class="form-value">{{ accountData.ma_chitiet || 'N/A' }}</div>
        <div class="form-label">Tên chi tiết:</div>
        <div class="form-value">{{ accountData.ten_chitiet || 'N/A' }}</div>
      </div>

      <!-- Số dư đầu kỳ -->
      <div class="section-title">Số dư đầu kỳ</div>
      <div class="form-row">
        <div class="form-label">Dư nợ đầu kỳ (VND):</div>
        <div class="form-value amount debit">{{ formatCurrency(accountData.du_no_dau_ky) }}</div>
        <div class="form-label">Dư có đầu kỳ (VND):</div>
        <div class="form-value amount credit">{{ formatCurrency(accountData.du_co_dau_ky) }}</div>
      </div>

      <!-- Thông tin khác -->
      <div class="section-title">Thông tin khác</div>
      <div class="form-row">
        <div class="form-label">Trạng thái:</div>
        <div class="form-value">
          <el-tag :type="accountData.trang_thai === 1 ? 'success' : 'danger'">
            {{ accountData.trang_thai === 1 ? 'Hoạt động' : 'Vô hiệu hóa' }}
          </el-tag>
        </div>
        <div class="form-label">Ngày tạo:</div>
        <div class="form-value">{{ formatDate(accountData.created_at) }}</div>
      </div>
      <div class="form-row">
        <div class="form-label">Ngày cập nhật:</div>
        <div class="form-value">{{ formatDate(accountData.updated_at) }}</div>
      </div>
    </div>
    <div v-else class="loading-container">
      <el-empty description="Không có dữ liệu" />
    </div>
    <div slot="footer" class="dialog-footer">
      <el-button @click="handleClose">Đóng</el-button>
    </div>
  </el-dialog>
</template>

<script>
export default {
  name: 'TaiKhoanChiTietDetail',
  props: {
    visible: {
      type: Boolean,
      default: false
    },
    accountData: {
      type: Object,
      default: () => ({})
    }
  },
  computed: {
    dialogVisible: {
      get() {
        return this.visible;
      },
      set(val) {
        this.$emit('update:visible', val);
      }
    }
  },
  methods: {
    formatCurrency(value) {
      if (value === null || value === undefined) return '0 VND';
      return new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND'
      }).format(value);
    },
    formatDate(dateString) {
      if (!dateString) return 'N/A';
      const date = new Date(dateString);
      return date.toLocaleDateString('vi-VN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      });
    },
    handleClose() {
      this.$emit('close');
    }
  }
};
</script>

<style scoped>
.loading-container {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 200px;
}
.dialog-footer {
  text-align: right;
}
</style> 