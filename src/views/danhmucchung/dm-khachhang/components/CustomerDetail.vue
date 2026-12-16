<template>
  <el-dialog
    custom-class="tb-detail-dialog"
    title="Chi tiết khách hàng"
    :visible.sync="dialogVisible"
    width="1000px"
    :before-close="handleClose"
  >
    <div class="customer-detail-form">
      <!-- Thông tin chung -->
      <div class="section-title">Thông tin chung</div>
      <div class="form-row">
        <div class="form-label">ID:</div>
        <div class="form-value">{{ customerData.id || '-' }}</div>
        <div class="form-label">MST:</div>
        <div class="form-value">{{ customerData.mst || '-' }}</div>
      </div>
      <div class="form-row">
        <div class="form-label">MST KH NCC:</div>
        <div class="form-value">{{ customerData.mst_kh_ncc || '-' }}</div>
        <div class="form-label">Tên công ty:</div>
        <div class="form-value">{{ customerData.ten_congty || '-' }}</div>
      </div>
      <div class="form-row">
        <div class="form-label">Địa chỉ:</div>
        <div class="form-value" style="grid-column: span 3;">{{ customerData.dia_chi || '-' }}</div>
      </div>
      <div class="form-row">
        <div class="form-label">Huyện:</div>
        <div class="form-value">{{ customerData.huyen || '-' }}</div>
        <div class="form-label">Tỉnh:</div>
        <div class="form-value">{{ customerData.tinh || '-' }}</div>
      </div>
      <div class="form-row">
        <div class="form-label">Điện thoại:</div>
        <div class="form-value">{{ customerData.dien_thoai || '-' }}</div>
        <div class="form-label">Email:</div>
        <div class="form-value">{{ customerData.email || '-' }}</div>
      </div>

      <!-- Thông tin tài chính -->
      <div class="section-title">Thông tin tài chính</div>
      <div class="form-row">
        <div class="form-label">Dư nợ (VND):</div>
        <div class="form-value amount">{{ formatCurrency(customerData.du_no) }}</div>
        <div class="form-label">Dư có (VND):</div>
        <div class="form-value amount">{{ formatCurrency(customerData.du_co) }}</div>
      </div>
      <div class="form-row">
        <div class="form-label">Tài khoản:</div>
        <div class="form-value">{{ customerData.tai_khoan || '-' }}{{ bankState(primaryBank) }}</div>
        <div class="form-label">Ngân hàng:</div>
        <div class="form-value">{{ customerData.ngan_hang || '-' }}</div>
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
        <div class="form-value">{{ formatNumber(customerData.cap) }}</div>
      </div>

      <!-- Thông tin liên hệ -->
      <div class="section-title">Thông tin liên hệ</div>
      <div class="form-row">
        <div class="form-label">Tên giám đốc:</div>
        <div class="form-value">{{ customerData.ten_giamdoc || '-' }}</div>
        <div class="form-label">Tên kế toán:</div>
        <div class="form-value">{{ customerData.ten_ketoan || '-' }}</div>
      </div>

      <!-- Thông tin khác -->
      <div class="section-title">Thông tin khác</div>
      <div class="form-row">
        <div class="form-label">Lĩnh vực KD:</div>
        <div class="form-value" style="grid-column: span 3;">{{ customerData.linh_vuc_kd || '-' }}</div>
      </div>
      <div class="form-row">
        <div class="form-label">Khách hàng:</div>
        <div class="form-value">
          <el-tag :type="customerData.khach_hang ? 'success' : 'info'" size="small">
            {{ customerData.khach_hang ? 'Có' : 'Không' }}
          </el-tag>
        </div>
        <div class="form-label">Nhà cung cấp:</div>
        <div class="form-value">
          <el-tag :type="customerData.nha_cungcap ? 'success' : 'info'" size="small">
            {{ customerData.nha_cungcap ? 'Có' : 'Không' }}
          </el-tag>
        </div>
      </div>
      <div class="form-row">
        <div class="form-label">Trạng thái:</div>
        <div class="form-value">
          <el-tag :type="customerData.trang_thai === 1 ? 'success' : 'danger'" size="small">
            {{ customerData.trang_thai === 1 ? 'Hoạt động' : 'Vô hiệu' }}
          </el-tag>
        </div>
      </div>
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
  name: 'CustomerDetail',
  props: {
    visible: {
      type: Boolean,
      default: false
    },
    customerData: {
      type: Object,
      default: () => ({})
    }
  },
  data() {
    return { additionalBanks: [], primaryBank: null }
  },
  computed: {
    partner() { return this.visible && this.customerData },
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
    formatNumber(value) {
      if (value === null || value === undefined) return '-'
      return new Intl.NumberFormat('vi-VN').format(value)
    },
    formatCurrency(value) {
      if (value === null || value === undefined) return '-'
      return formatVndAmount(value)
    },
    handleClose() {
      this.$emit('close')
    }
  }
}
</script>

<style scoped>
.dialog-footer {
  text-align: right;
}
</style>
