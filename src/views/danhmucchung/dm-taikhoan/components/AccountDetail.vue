<template>
  <el-dialog
    custom-class="tb-detail-dialog"
    title="Chi tiết tài khoản"
    :visible.sync="dialogVisible"
    width="1000px"
    :before-close="handleClose"
  >
    <div v-if="accountData" class="account-detail-form">
      <div class="section-title">Thông tin tài khoản</div>
      <div class="form-row">
        <div class="form-label">MST:</div>
        <div class="form-value">{{ accountData.mst || 'N/A' }}</div>
        <div class="form-label">Số hiệu TK:</div>
        <div class="form-value">{{ accountData.sohieutk || 'N/A' }}</div>
      </div>
      <div class="form-row">
        <div class="form-label">Tên tài khoản:</div>
        <div class="form-value">{{ accountData.ten_tk || 'N/A' }}</div>
        <div class="form-label">Tên tài khoản TA:</div>
        <div class="form-value">{{ accountData.ten_tk_ta || 'N/A' }}</div>
      </div>
      <div class="section-title">Số dư đầu kỳ</div>
      <div class="form-row">
        <div class="form-label">Dư nợ đầu kỳ (VND):</div>
        <div class="form-value amount debit">{{ formatCurrency(accountData.du_no_dau_ky) }}</div>
        <div class="form-label">Dư có đầu kỳ (VND):</div>
        <div class="form-value amount credit">{{ formatCurrency(accountData.du_co_dau_ky) }}</div>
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
  name: 'AccountDetail',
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