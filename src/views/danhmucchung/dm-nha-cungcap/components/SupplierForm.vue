<template>
  <el-dialog
    :title="isEdit ? 'Chỉnh sửa nhà cung cấp' : 'Thêm mới nhà cung cấp'"
    :visible.sync="dialogVisible"
    width="800px"
    :before-close="handleClose"
    :close-on-click-modal="false"
  >
    <el-form
      ref="supplierForm"
      :model="form"
      :rules="rules"
      label-width="140px"
      label-position="left"
    >
      <el-row :gutter="20">
        <el-col :span="12">
          <el-form-item label="MST đơn vị" prop="mst">
            <el-input v-model="form.mst" disabled />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="MST đối tác" prop="mst_kh_ncc">
            <el-input v-model="form.mst_kh_ncc" placeholder="Mã số thuế của khách hàng, nhà cung cấp" />
          </el-form-item>
        </el-col>
      </el-row>

      <el-row :gutter="20">
        <el-col :span="24">
          <el-form-item label="Tên đối tác" prop="ten_congty">
            <el-input v-model="form.ten_congty" placeholder="Tên công ty, hộ kinh doanh hoặc cá nhân" />
          </el-form-item>
        </el-col>
      </el-row>

      <el-row :gutter="20">
        <el-col :span="12">
          <el-form-item label="Dư nợ (VND)" prop="du_no">
            <el-input-number
              v-model="form.du_no"
              :controls="false"
              class="catalog-number"
              :precision="0"
              :step="1000"
              style="width: 100%"
              placeholder="Nhập dư nợ"
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="Dư có (VND)" prop="du_co">
            <el-input-number
              v-model="form.du_co"
              :controls="false"
              class="catalog-number"
              :precision="0"
              :step="1000"
              style="width: 100%"
              placeholder="Nhập dư có"
            />
          </el-form-item>
        </el-col>
      </el-row>

      <el-row :gutter="20">
        <el-col :span="24">
          <el-form-item label="Địa chỉ" prop="dia_chi">
            <el-input v-model="form.dia_chi" placeholder="Nhập địa chỉ" />
          </el-form-item>
        </el-col>
      </el-row>

      <el-row :gutter="20">
        <el-col :span="12">
          <el-form-item label="Huyện" prop="huyen">
            <el-input v-model="form.huyen" placeholder="Nhập huyện" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="Tỉnh" prop="tinh">
            <el-input v-model="form.tinh" placeholder="Nhập tỉnh" />
          </el-form-item>
        </el-col>
      </el-row>

      <el-row :gutter="20">
        <el-col :span="12">
          <el-form-item label="Điện thoại" prop="dien_thoai">
            <el-input v-model="form.dien_thoai" placeholder="Nhập số điện thoại" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="Tên giám đốc" prop="ten_giamdoc">
            <el-input v-model="form.ten_giamdoc" placeholder="Nhập tên giám đốc" />
          </el-form-item>
        </el-col>
      </el-row>

      <el-row :gutter="20">
        <el-col :span="12">
          <el-form-item label="Tên kế toán" prop="ten_ketoan">
            <el-input v-model="form.ten_ketoan" placeholder="Nhập tên kế toán" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="Lĩnh vực kinh doanh" prop="linh_vuc_kd">
            <el-input v-model="form.linh_vuc_kd" placeholder="Nhập lĩnh vực kinh doanh" />
          </el-form-item>
        </el-col>
      </el-row>

      <el-row :gutter="20">
        <el-col :span="12">
          <el-form-item label="Khách hàng" prop="khach_hang">
            <el-switch
              v-model="form.khach_hang"
              active-text="Có"
              inactive-text="Không"
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="Nhà cung cấp" prop="nha_cungcap">
            <el-switch
              v-model="form.nha_cungcap"
              active-text="Có"
              inactive-text="Không"
            />
          </el-form-item>
        </el-col>
      </el-row>

      <el-row :gutter="20">
        <el-col :span="12">
          <el-form-item label="Tài khoản" prop="tai_khoan">
            <el-input v-model.trim="form.tai_khoan" maxlength="30" placeholder="Nhập tài khoản" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="Ngân hàng" prop="ngan_hang">
            <el-input v-model.trim="form.ngan_hang" maxlength="100" placeholder="Nhập tên ngân hàng" />
          </el-form-item>
        </el-col>
      </el-row>

      <el-form-item label="Email" prop="email">
        <el-input v-model.trim="form.email" maxlength="254" type="email" />
      </el-form-item>
      <div v-if="!isEdit || bankAccountsLoaded">
        <h4>Tài khoản ngân hàng bổ sung</h4>
        <el-row v-for="(bank, index) in additionalBanks" :key="index" :gutter="12">
          <el-col :span="10">
            <el-form-item label="Số tài khoản">
              <el-input v-model.trim="bank.code" maxlength="50" />
            </el-form-item>
          </el-col>
          <el-col :span="11">
            <el-form-item label="Ngân hàng">
              <el-input v-model.trim="bank.name" maxlength="150" />
            </el-form-item>
          </el-col>
          <el-col :span="3">
            <el-button @click="additionalBanks.splice(index, 1)">Xóa</el-button>
          </el-col>
        </el-row>
        <el-form-item>
          <el-button :disabled="additionalBanks.length >= 50" @click="additionalBanks.push({ code: '', name: '' })">Thêm tài khoản</el-button>
        </el-form-item>
      </div>

      <el-row :gutter="20">
        <el-col :span="12">
          <el-form-item label="Cấp" prop="cap">
            <el-input-number
              v-model="form.cap"
              :controls="false"
              class="catalog-number"
              :min="1"
              :max="10"
              style="width: 100%"
              placeholder="Nhập cấp"
            />
          </el-form-item>
        </el-col>
      </el-row>
    </el-form>

    <div slot="footer" class="dialog-footer">
      <el-button @click="handleClose">Hủy</el-button>
      <el-button type="primary" :loading="loading" @click="handleSubmit">
        {{ isEdit ? 'Cập nhật' : 'Thêm mới' }}
      </el-button>
    </div>
  </el-dialog>
</template>

<script>
import { selectedUnit } from '@/utils/work-unit'
import service from '@/utils/request'
const baseUrl = process.env.VUE_APP_KLKT_APP_BASE_API

export default {
  name: 'SupplierForm',
  props: {
    visible: {
      type: Boolean,
      default: false
    },
    isEdit: {
      type: Boolean,
      default: false
    },
    supplierData: {
      type: Object,
      default: () => ({})
    }
  },
  data() {
    return {
      loading: false,
      additionalBanks: [],
      bankAccountsLoaded: false,
      form: {
        mst: selectedUnit(),
        mst_kh_ncc: '',
        ten_congty: '',
        du_no: 0,
        du_co: 0,
        dia_chi: '',
        huyen: '',
        tinh: '',
        dien_thoai: '',
        ten_giamdoc: '',
        ten_ketoan: '',
        linh_vuc_kd: '',
        khach_hang: false,
        nha_cungcap: true,
        email: '',
        tai_khoan: '',
        ngan_hang: '',
        cap: 1
      },
      rules: {
        email: [{ type: 'email', max: 254, message: 'Email không hợp lệ', trigger: 'blur' }],
        mst: [
          { required: true, message: 'Vui lòng nhập MST', trigger: 'blur' }
        ],
        ten_congty: [
          { required: true, message: 'Vui lòng nhập tên công ty', trigger: 'blur' }
        ],
        dia_chi: [
          { required: true, message: 'Vui lòng nhập địa chỉ', trigger: 'blur' }
        ]
      }
    }
  },
  computed: {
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
    visible: {
      immediate: true,
      handler(val) {
        if (val) this.initForm()
      }
    }
  },
  methods: {
    async initForm() {
      this.additionalBanks = []
      this.bankAccountsLoaded = false
      if (this.isEdit && this.supplierData) {
        this.form = {
          email: '',
          ...this.supplierData,
          khach_hang: Boolean(this.supplierData.khach_hang),
          nha_cungcap: Boolean(this.supplierData.nha_cungcap),
          du_no: this.supplierData.du_no || 0,
          du_co: this.supplierData.du_co || 0,
          cap: this.supplierData.cap || 1
        }
        const form = this.form
        const ref = (form.mst_kh_ncc || '').trim()
        if (!ref) return
        try {
          const result = await service.get(baseUrl + '/portal/partner_banks', {
            params: { ref, size: 500 }, localErrors: true
          })
          if (this.form !== form || !this.visible) return
          if (!Array.isArray(result.rows) || result.total > result.rows.length) throw new Error('Incomplete bank list')
          const primary = (this.supplierData.tai_khoan || '').trim()
          this.additionalBanks = result.rows
            .filter(b => (!b.partner || b.partner === ref) && b.code.trim() !== primary)
            .map(b => ({ code: b.code.trim(), name: b.name || '', is_default: b.is_default === 'true' }))
          this.bankAccountsLoaded = true
        } catch (error) {
          if (this.form !== form || !this.visible) return
          const data = error.response && error.response.data
          this.$message.error((data && (data.errorMessage || data.message)) || 'Không tải được tài khoản ngân hàng')
        }
      } else {
        this.resetForm()
      }
    },
    resetForm() {
      this.form = {
        mst: selectedUnit(),
        mst_kh_ncc: '',
        ten_congty: '',
        du_no: 0,
        du_co: 0,
        dia_chi: '',
        huyen: '',
        tinh: '',
        dien_thoai: '',
        ten_giamdoc: '',
        ten_ketoan: '',
        linh_vuc_kd: '',
        khach_hang: false,
        nha_cungcap: true,
        email: '',
        tai_khoan: '',
        ngan_hang: '',
        cap: 1
      }
      this.$nextTick(() => {
        this.$refs.supplierForm && this.$refs.supplierForm.clearValidate()
      })
    },
    async handleSubmit() {
      try {
        const valid = await this.$refs.supplierForm.validate()
        if (!valid) return

        this.loading = true
        const payload = {
          table_code: 'tbldmnhacungcap',
          ...this.form
        }

        delete payload.bank_accounts
        if (this.isEdit) payload.id = this.supplierData.id
        const primary = (payload.tai_khoan || '').trim()
        const banks = this.additionalBanks.filter(b => b.code.trim() !== primary || !primary)
        if (this.bankAccountsLoaded || (!this.isEdit && banks.length)) payload.bank_accounts = banks
        await service.post(baseUrl + '/dm/upsert', payload, { localErrors: true })

        this.$emit('success', this.form)
        this.handleClose()
      } catch (error) {
        if (!error.response && !this.loading) return
        const data = error.response && error.response.data
        this.$message.error((data && (data.errorMessage || data.message)) || 'Có lỗi xảy ra khi lưu dữ liệu')
      } finally {
        this.loading = false
      }
    },
    handleClose() {
      this.$emit('close')
      this.resetForm()
    }
  }
}
</script>

<style scoped>
.dialog-footer {
  text-align: right;
}

.el-form-item {
  margin-bottom: 18px;
}
</style>
