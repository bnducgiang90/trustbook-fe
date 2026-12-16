<template>
  <el-dialog
    custom-class="tb-detail-dialog"
    title="Chi tiết nhà cung cấp"
    :visible.sync="dialogVisible"
    width="1000px"
    :before-close="handleClose"
  >
    <div v-if="supplierData" class="supplier-detail-form">
      <!-- Thông tin chung -->
      <div class="section-title">Thông tin chung</div>
      <div class="form-row">
        <div class="form-label">MST:</div>
        <div class="form-value">{{ supplierData.mst || 'N/A' }}</div>
        <div class="form-label">MST KH NCC:</div>
        <div class="form-value">{{ supplierData.mst_kh_ncc || 'N/A' }}</div>
      </div>
      <div class="form-row">
        <div class="form-label">Tên công ty:</div>
        <div class="form-value" style="grid-column: span 3;">{{ supplierData.ten_congty || 'N/A' }}</div>
      </div>
      <div class="form-row">
        <div class="form-label">Địa chỉ:</div>
        <div class="form-value" style="grid-column: span 3;">{{ supplierData.dia_chi || 'N/A' }}</div>
      </div>
      <div class="form-row">
        <div class="form-label">Huyện:</div>
        <div class="form-value">{{ supplierData.huyen || 'N/A' }}</div>
        <div class="form-label">Tỉnh:</div>
        <div class="form-value">{{ supplierData.tinh || 'N/A' }}</div>
      </div>
      <div class="form-row">
        <div class="form-label">Điện thoại:</div>
        <div class="form-value">{{ supplierData.dien_thoai || 'N/A' }}</div>
        <div class="form-label">Email:</div>
        <div class="form-value">{{ supplierData.email || '-' }}</div>
      </div>

      <!-- Thông tin tài chính -->
      <div class="section-title">Thông tin tài chính</div>
      <div class="form-row">
        <div class="form-label">Dư nợ (VND):</div>
        <div class="form-value amount debit">{{ formatCurrency(supplierData.du_no) }}</div>
        <div class="form-label">Dư có (VND):</div>
        <div class="form-value amount credit">{{ formatCurrency(supplierData.du_co) }}</div>
      </div>
      <div class="form-row">
        <div class="form-label">Tài khoản:</div>
        <div class="form-value">{{ supplierData.tai_khoan || 'N/A' }}{{ bankState(primaryBank) }}</div>
        <div class="form-label">Ngân hàng:</div>
        <div class="form-value">{{ supplierData.ngan_hang || 'N/A' }}</div>
      </div>
      <div class="form-row">
        <div class="form-label">Tài khoản ngân hàng bổ sung:</div>
        <div class="form-value" style="grid-column: span 3;">
          <div v-for="bank in additionalBanks" :key="bank.code">{{ bank.code }} {{ bank.name }}{{ bankState(bank) }}</div>
          <span v-if="!additionalBanks.length">-</span>
        </div>
      </div>
      <div class="form-row">
        <div class="form-label">Cấp:</div>
        <div class="form-value">{{ supplierData.cap || 'N/A' }}</div>
      </div>

      <!-- Thông tin liên hệ -->
      <div class="section-title">Thông tin liên hệ</div>
      <div class="form-row">
        <div class="form-label">Tên giám đốc:</div>
        <div class="form-value">{{ supplierData.ten_giamdoc || 'N/A' }}</div>
        <div class="form-label">Tên kế toán:</div>
        <div class="form-value">{{ supplierData.ten_ketoan || 'N/A' }}</div>
      </div>

      <!-- Thông tin khác -->
      <div class="section-title">Thông tin khác</div>
      <div class="form-row">
        <div class="form-label">Lĩnh vực KD:</div>
        <div class="form-value" style="grid-column: span 3;">{{ supplierData.linh_vuc_kd || 'N/A' }}</div>
      </div>
      <div class="form-row">
        <div class="form-label">Khách hàng:</div>
        <div class="form-value">
          <el-tag :type="supplierData.khach_hang ? 'success' : 'info'">
            {{ supplierData.khach_hang ? 'Có' : 'Không' }}
          </el-tag>
        </div>
        <div class="form-label">Nhà cung cấp:</div>
        <div class="form-value">
          <el-tag :type="supplierData.nha_cungcap ? 'success' : 'info'">
            {{ supplierData.nha_cungcap ? 'Có' : 'Không' }}
          </el-tag>
        </div>
      </div>
      <div class="form-row">
        <div class="form-label">Ngày tạo:</div>
        <div class="form-value">{{ formatDate(supplierData.created_at) }}</div>
        <div class="form-label">Ngày cập nhật:</div>
        <div class="form-value">{{ formatDate(supplierData.updated_at) }}</div>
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
import { formatVndAmount } from '@/utils/amount'
import service from '@/utils/request'
const baseUrl = process.env.VUE_APP_KLKT_APP_BASE_API

export default {
  name: 'SupplierDetail',
  props: {
    visible: {
      type: Boolean,
      default: false
    },
    supplierData: {
      type: Object,
      default: () => ({})
    }
  },
  data() {
    return { additionalBanks: [], primaryBank: null }
  },
  computed: {
    partner() { return this.visible && this.supplierData },
    dialogVisible: {
      get() {
        return this.visible
      },
      set(val) {
        this.$emit('update:visible', val)
      }
    }
  },
  watch: {
    partner: {
      immediate: true,
      async handler(row) {
        this.additionalBanks = []
        this.primaryBank = null
        const ref = row && (row.mst_kh_ncc || '').trim()
        if (!ref) return
        try {
          const result = await service.get(baseUrl + '/portal/partner_banks', {
            params: { ref, size: 500, status: 'all' }, localErrors: true
          })
          if (this.partner !== row) return
          const primary = (row.tai_khoan || '').trim()
          const own = result.rows.filter(b => !b.partner || b.partner === ref)
          this.primaryBank = own.find(b => b.code.trim() === primary) || null
          this.additionalBanks = own.filter(b => b.code.trim() !== primary)
        } catch (error) {
          if (this.partner !== row) return
          const data = error.response && error.response.data
          this.$message.error((data && (data.errorMessage || data.message)) || 'Không tải được tài khoản ngân hàng')
        }
      }
    }
  },
  methods: {
    bankState(bank) {
      if (!bank) return ''
      if (bank.active === 'false') return ' (ngừng dùng)'
      return bank.is_default === 'true' ? ' (mặc định)' : ''
    },
    formatCurrency(value) {
      if (value === null || value === undefined) return '0'
      return formatVndAmount(value)
    },
    formatDate(dateString) {
      if (!dateString) return 'N/A'
      const date = new Date(dateString)
      return date.toLocaleDateString('vi-VN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      })
    },
    handleClose() {
      this.$emit('close')
    }
  }
}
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
