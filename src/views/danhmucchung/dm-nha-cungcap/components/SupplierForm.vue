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
      <div v-if="!isEdit || bankAccountsLoaded" class="partner-banks">
        <h4>Tài khoản ngân hàng khác của đối tác</h4>
        <p v-if="isEdit && primaryCode" class="bank-primary">
          <span>Tài khoản {{ primaryCode }} trên thẻ: <strong :class="{ 'bank-off': !inUse(primaryBank) }">{{ inUse(primaryBank) ? 'đang dùng' : 'ngừng dùng' }}</strong></span>
          <label><input type="radio" name="bank-default" :checked="isDefault(primaryBank)" :disabled="!inUse(primaryBank)" @change="chooseDefault(cardBank())"> Mặc định</label>
          <el-button size="mini" class="bank-primary__toggle" @click="toggleBank(cardBank())">{{ inUse(primaryBank) ? 'Ngừng dùng' : 'Dùng lại' }}</el-button>
        </p>
        <div v-for="(bank, index) in otherBanks" :key="index" class="bank-row">
          <el-row :gutter="12">
            <el-col :xs="24" :sm="12">
              <el-form-item label="Số tài khoản">
                <el-input v-model.trim="bank.code" maxlength="50" :disabled="bank.saved" />
              </el-form-item>
            </el-col>
            <el-col :xs="24" :sm="12">
              <el-form-item label="Ngân hàng">
                <el-input v-model.trim="bank.name" maxlength="150" :disabled="!inUse(bank)" />
              </el-form-item>
            </el-col>
          </el-row>
          <p class="bank-actions">
            <strong v-if="!inUse(bank)" class="bank-off">Ngừng dùng</strong>
            <label><input type="radio" name="bank-default" :checked="isDefault(bank)" :disabled="!inUse(bank)" @change="chooseDefault(bank)"> Mặc định</label>
            <el-button v-if="bank.saved" size="mini" @click="toggleBank(bank)">{{ inUse(bank) ? 'Ngừng dùng' : 'Dùng lại' }}</el-button>
            <el-button v-else size="mini" @click="additionalBanks.splice(additionalBanks.indexOf(bank), 1)">Bỏ dòng</el-button>
          </p>
        </div>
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
    primaryCode() { return (this.form.tai_khoan || '').trim() },
    primaryBank() { return this.primaryCode ? this.additionalBanks.find(b => b.code.trim() === this.primaryCode) : undefined },
    otherBanks() { return this.additionalBanks.filter(b => b !== this.primaryBank) },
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
    inUse(bank) { return !bank || bank.active !== false },
    isDefault(bank) { return !!bank && (bank.is_default === true || bank.is_default === 'true') },
    // The account on the partner card gets its own row only once its state is changed here.
    cardBank() {
      if (this.primaryBank) return this.primaryBank
      const bank = { code: this.primaryCode, name: this.form.ngan_hang || '', is_default: false, active: true, saved: true }
      this.additionalBanks.push(bank)
      return bank
    },
    chooseDefault(bank) {
      for (const other of this.additionalBanks) this.$set(other, 'is_default', false)
      this.$set(bank, 'is_default', true)
      this.$set(bank, 'changed', true)
    },
    // Accounts are never removed: they stop being offered and can be used again (SPEC D3).
    toggleBank(bank) {
      const active = !this.inUse(bank)
      this.$set(bank, 'active', active)
      if (!active) this.$set(bank, 'is_default', false)
      this.$set(bank, 'changed', true)
    },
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
            params: { ref, size: 500, status: 'all' }, localErrors: true
          })
          if (this.form !== form || !this.visible) return
          if (!Array.isArray(result.rows) || result.total > result.rows.length) throw new Error('Incomplete bank list')
          this.additionalBanks = result.rows
            .filter(b => !b.partner || b.partner === ref)
            .map(b => ({ code: b.code.trim(), name: b.name || '', is_default: b.is_default === 'true', active: b.active !== 'false', saved: true }))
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
        const banks = this.additionalBanks
          .filter(b => !primary || b.code.trim() !== primary || b.changed)
          .map(b => ({
            code: b.code.trim(),
            name: (primary && b.code.trim() === primary ? payload.ngan_hang : b.name) || '',
            is_default: this.isDefault(b) && this.inUse(b),
            active: this.inUse(b)
          }))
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

.bank-primary,
.bank-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px;
  margin: 0 0 14px;
}

.bank-row {
  border-bottom: 1px solid var(--tb-line);
  margin-bottom: 14px;
}

.bank-off {
  color: #B42318;
}
</style>
