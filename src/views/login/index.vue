<template>
  <main class="login-container">
    <div class="login-shell">
      <div class="login-brand">
        <div class="brand-name"><img :src="brandIcon" alt="">{{ productName }}</div>
        <div class="ledger-art" aria-hidden="true">
          <i class="ledger-cloud el-icon-cloudy" />
          <div class="ledger-page">
            <strong>Sổ kế toán</strong>
            <div class="ledger-columns"><span>Nợ</span><span>Có</span></div>
          </div>
          <div class="ledger-calculator"><i /><span v-for="n in 9" :key="n" /></div>
        </div>
      </div>
      <el-form ref="loginForm" :model="loginForm" :rules="loginRules" class="login-form" label-position="top" @submit.native.prevent="handleLogin">
        <h1>Đăng nhập</h1>
        <router-link to="/goi-dich-vu">Xem gói dịch vụ TrustBook</router-link>
        <div class="login-context">
          <el-form-item label="Mã số thuế" prop="mst" for="login-mst">
            <el-input id="login-mst" ref="mst" v-model="loginForm.mst" placeholder="Mã số thuế" name="mst" prefix-icon="el-icon-office-building" @input="resetYears" @blur="handleMstBlur" />
          </el-form-item>
          <el-form-item label="Năm tài chính" prop="financialYear" for="login-year">
            <el-select id="login-year" v-model="loginForm.financialYear" placeholder="Chọn năm tài chính" :loading="loadingFinancialYears" :disabled="!loginForm.mst.trim()" clearable>
              <el-option v-for="year in financialYears" :key="year.value" :label="year.label" :value="year.value" />
            </el-select>
          </el-form-item>
        </div>
        <el-form-item label="Tên đăng nhập" prop="username" for="login-user">
          <el-input id="login-user" ref="username" v-model="loginForm.username" name="username" autocomplete="username" placeholder="Tên đăng nhập" prefix-icon="el-icon-user" />
        </el-form-item>
        <el-form-item label="Mật khẩu" prop="password" for="login-password">
          <el-tooltip v-model="capsTooltip" content="Caps Lock đang bật" placement="top" manual>
            <el-input id="login-password" ref="password" v-model="loginForm.password" :type="passwordType" name="password" autocomplete="current-password" placeholder="Mật khẩu" prefix-icon="el-icon-lock" @keyup.native="checkCapslock" @blur="capsTooltip = false">
              <button slot="suffix" type="button" class="password-toggle" :aria-label="passwordType === 'password' ? 'Hiện mật khẩu' : 'Ẩn mật khẩu'" @click="showPwd">
                <svg-icon :icon-class="passwordType === 'password' ? 'eye' : 'eye-open'" />
              </button>
            </el-input>
          </el-tooltip>
        </el-form-item>
        <el-button class="login-submit" native-type="submit" :loading="loading" :disabled="loadingFinancialYears" type="primary">Đăng nhập</el-button>
        <details class="login-help">
          <summary>Chưa có tài khoản?</summary>
          <p>Liên hệ đại lý thuế hoặc quản trị viên phụ trách doanh nghiệp của bạn. Cung cấp mã số thuế và email để được cấp tài khoản.</p>
        </details>
      </el-form>
    </div>
  </main>
</template>

<script>
import settings from '@/settings'
import { getFinancialYears } from '@/api/user'

export default {
  name: 'Login',
  data() {
    const validatePassword = (rule, value, callback) => {
      if (value.length < 6) {
        callback(new Error('Mật khẩu cần ít nhất 6 ký tự.'))
      } else {
        callback()
      }
    }
    const validateMst = (rule, value, callback) => {
      if (!value || value.trim() === '') {
        callback(new Error('Vui lòng nhập mã số thuế'))
      } else {
        callback()
      }
    }
    const validateFinancialYear = (rule, value, callback) => {
      if (!value) {
        callback(new Error('Vui lòng chọn năm tài chính'))
      } else {
        callback()
      }
    }
    return {
      productName: settings.title,
      loginForm: {
        mst: '',
        financialYear: null,
        username: '',
        password: ''
      },
      loginRules: {
        mst: [{ required: true, trigger: 'blur', validator: validateMst }],
        financialYear: [{ required: true, trigger: 'change', validator: validateFinancialYear }],
        username: [{ required: true, trigger: 'blur', message: 'Vui lòng nhập tên đăng nhập' }],
        password: [{ required: true, trigger: 'blur', validator: validatePassword }]
      },
      passwordType: 'password',
      capsTooltip: false,
      loading: false,
      loadingFinancialYears: false,
      yearRequest: 0,
      financialYears: [],
      brandIcon: process.env.BASE_URL + 'favicon.ico?v=ledger-1',
      redirect: undefined,
      otherQuery: {}
    }
  },
  watch: {
    $route: {
      handler: function(route) {
        const query = route.query
        if (query) {
          this.redirect = query.redirect
          this.otherQuery = this.getOtherQuery(query)
        }
      },
      immediate: true
    }
  },
  created() {
    // window.addEventListener('storage', this.afterQRScan)
  },
  mounted() {
    if (this.loginForm.mst === '') {
      this.$refs.mst.focus()
    } else if (this.loginForm.username === '') {
      this.$refs.username.focus()
    } else if (this.loginForm.password === '') {
      this.$refs.password.focus()
    }
  },
  destroyed() {
    // window.removeEventListener('storage', this.afterQRScan)
  },
  methods: {
    checkCapslock(e) {
      // Chrome autofill sends a plain Event without getModifierState.
      this.capsTooltip = typeof e.getModifierState === 'function' && e.getModifierState('CapsLock')
    },
    showPwd() {
      if (this.passwordType === 'password') {
        this.passwordType = 'text'
      } else {
        this.passwordType = 'password'
      }
      this.$nextTick(() => {
        this.$refs.password.focus()
      })
    },
    handleLogin() {
      if (this.loading || this.loadingFinancialYears) return
      this.$refs.loginForm.validate(valid => {
        if (valid) {
          this.loading = true
          this.$store.dispatch('user/login', this.loginForm)
            .then(() => {
              console.log('login success')
              this.$router.push(this.redirect || { path: '/', query: this.otherQuery })
              this.loading = false
            })
            .catch(() => {
              this.loading = false
            })
        } else {
          console.log('error submit!!')
          return false
        }
      })
    },
    getOtherQuery(query) {
      return Object.keys(query).reduce((acc, cur) => {
        if (cur !== 'redirect') {
          acc[cur] = query[cur]
        }
        return acc
      }, {})
    },
    resetYears() {
      this.yearRequest++
      this.financialYears = []
      this.loginForm.financialYear = null
      this.loadingFinancialYears = false
    },
    async fetchFinancialYears(mst) {
      const request = ++this.yearRequest
      if (!mst || mst.trim() === '') {
        this.financialYears = []
        this.loginForm.financialYear = null
        return
      }

      this.loadingFinancialYears = true
      try {
        const response = await getFinancialYears(mst.trim())
        if (request !== this.yearRequest) return
        // Xử lý response từ API /dm/search với payload {mst}
        // Format response: [{namtc:2021, "ten_namtc":"Năm 2021"}]
        let years = []
        if (response && response.data && response.data.items) {
          years = response.data.items
        } else if (response && response.data) {
          years = response.data
        } else if (Array.isArray(response)) {
          years = response
        } else if (response && response.items) {
          years = response.items
        }

        // Format dữ liệu năm tài chính theo format: [{namtc:2021, "ten_namtc":"Năm 2021"}]
        this.financialYears = years.map(year => {
          if (typeof year === 'object') {
            // Xử lý format: {namtc: 2021, ten_namtc: "Năm 2021"}
            return {
              value: year.namtc || year.nam_tai_chinh || year.value || year.id,
              label: year.ten_namtc || year.ten_nam_tai_chinh || year.label || year.name || `Năm ${year.namtc || year.nam_tai_chinh || year.value || year.id}`
            }
          }
          // Nếu là số hoặc chuỗi, tạo object
          return {
            value: year,
            label: `Năm ${year}`
          }
        })

        // Tự động chọn năm có giá trị lớn nhất nếu chưa có selection
        if (this.financialYears.length > 0) {
          if (!this.loginForm.financialYear || !this.financialYears.find(y => y.value === this.loginForm.financialYear)) {
            this.loginForm.financialYear = this.financialYears.reduce((latest, year) =>
              Number(year.value) > Number(latest.value) ? year : latest).value
          }
        } else {
          this.loginForm.financialYear = null
        }
      } catch (error) {
        if (request !== this.yearRequest) return
        console.error('Error fetching financial years:', error)
        this.$message.error('Không thể tải danh sách năm tài chính')
        this.financialYears = []
        this.loginForm.financialYear = null
      } finally {
        if (request === this.yearRequest) this.loadingFinancialYears = false
      }
    },
    handleMstBlur() {
      // Gọi API khi MST blur và có giá trị
      if (this.loginForm.mst && this.loginForm.mst.trim() !== '') {
        this.fetchFinancialYears(this.loginForm.mst)
      } else {
        this.financialYears = []
        this.loginForm.financialYear = null
      }
    }
    // afterQRScan() {
    //   if (e.key === 'x-admin-oauth-code') {
    //     const code = getQueryObject(e.newValue)
    //     const codeMap = {
    //       wechat: 'code',
    //       tencent: 'code'
    //     }
    //     const type = codeMap[this.auth_type]
    //     const codeName = code[type]
    //     if (codeName) {
    //       this.$store.dispatch('LoginByThirdparty', codeName).then(() => {
    //         this.$router.push({ path: this.redirect || '/' })
    //       })
    //     } else {
    //       alert('第三方登录失败')
    //     }
    //   }
    // }
  }
}
</script>

<style lang="scss">
.login-container {
  min-height: 100vh;
  padding: 32px 20px;
  display: grid;
  place-items: center;
  color: #173934;
  background: radial-gradient(ellipse at 15% 28%, var(--tb-head), transparent 54%), var(--tb-canvas);
  .login-shell {
    width: 100%;
    max-width: 920px;
    display: grid;
    grid-template-columns: 0.88fr 1.12fr;
    border: 1px solid var(--tb-line);
    border-radius: 20px;
    background: white;
    box-shadow: 0 18px 58px rgba(20, 45, 80, 0.12);
    overflow: hidden;
  }
  .login-brand {
    position: relative;
    isolation: isolate;
    overflow: hidden;
    padding: 36px;
    display: flex;
    flex-direction: column;
    color: white;
    background: radial-gradient(ellipse at 70% 50%, #195988, transparent 72%), var(--tb-nav-bg);
    &::before {
      content: '';
      position: absolute;
      inset: 0;
      z-index: -1;
      background-image: linear-gradient(#ffffff0a 1px, transparent 1px), linear-gradient(90deg, #ffffff0a 1px, transparent 1px);
      background-size: 32px 32px;
    }
  }
  .brand-name { display: flex; align-items: center; gap: 10px; font-size: 21px; font-weight: 700; }
  .brand-name img { width: 34px; height: 34px; }
  .ledger-art { position: relative; width: 248px; height: 260px; margin: auto; }
  .ledger-cloud {
    position: absolute; top: 0; right: 12px; font-size: 90px; color: #acdfd3;
  }
  .ledger-page {
    position: absolute; top: 75px; left: 21px; width: 171px; height: 152px; padding: 21px 17px 16px 24px;
    border-radius: 4px 12px 12px 4px; border-left: 9px solid #60c2a5;
    transform: rotate(-9deg); color: #175449; background: #fffdf4;
    box-shadow: 1px 4px #d1dbcc, 3px 8px #639c8b, 0 19px 30px #07393066;
    strong { font-size: 19px; }
  }
  .ledger-columns {
    display: flex; margin-top: 11px; height: 74px; border-top: 2px solid #639e8e;
    background: repeating-linear-gradient(transparent 0 17px, #c9d8ce 17px 18px);
    span { width: 50%; text-align: center; font-size: 11px; line-height: 17px; }
    span + span { border-left: 1px solid #b9cfc1; }
  }
  .ledger-calculator {
    position: absolute; bottom: 11px; right: 11px; width: 70px; padding: 10px; display: grid;
    grid-template-columns: repeat(3, 1fr); gap: 4px; border: 1px solid #528779; border-radius: 9px;
    transform: rotate(8deg); background: #153f3a; box-shadow: 0 5px #072d28;
    i { grid-column: span 3; height: 15px; margin-bottom: 3px; background: #bbdbc9; border-radius: 2px; }
    span { height: 9px; border-radius: 2px; background: #e0e8db; }
    span:last-child { background: #e3b468; }
  }
  .login-form { min-width: 0; padding: 44px clamp(24px, 4vw, 48px) 28px; }
  h1 { margin: 0 0 26px; font-size: 30px; line-height: 1.2; }
  .login-context { display: grid; grid-template-columns: 1.1fr 1fr; gap: 12px; }
  .el-form-item { margin-bottom: 21px; min-width: 0; }
  .el-form-item__label { padding: 0 0 6px; color: #34514b; font-weight: 600; line-height: 20px; }
  .el-input__inner { height: 44px; border-color: #bed1cc; color: #193d35; border-radius: 7px; }
  .el-input__inner::placeholder { color: #6b807a; }
  .el-form-item:not(.is-error) .el-input__inner:focus,
  .el-form-item:not(.is-error) .el-input.is-focus .el-input__inner { border-color: var(--tb-focus); }
  .el-input__icon { line-height: 44px; }
  .el-select { width: 100%; }
  .el-input--suffix input[name=password] { padding-right: 43px; }
  .password-toggle { height: 42px; width: 34px; background: transparent; border: 0; color: #4e7068; cursor: pointer; }
  .login-submit { width: 100%; min-height: 44px; font-weight: 600; border-radius: 7px; }
  .login-submit:not(:disabled) { background: var(--tb-action); border-color: var(--tb-action); }
  .login-submit:not(:disabled):hover,
  .login-submit:not(:disabled):focus-visible { background: var(--tb-action-hover); border-color: var(--tb-action-hover); }
  .login-submit:focus-visible, .login-help summary:focus-visible, .password-toggle:focus-visible {
    outline: 2px solid var(--tb-focus);
    outline-offset: 2px;
  }
  .login-help { margin-top: 23px; padding-top: 17px; border-top: 1px solid #dbe6e2; font-size: 14px; line-height: 1.5; }
  .login-help summary { cursor: pointer; color: var(--tb-link); font-weight: 600; }
  .login-help summary:hover { text-decoration: underline; }
  .login-help p { margin: 8px 0 0; color: #415e56; }
  @media (max-width: 740px) {
    .login-shell { grid-template-columns: 1fr; max-width: 460px; }
    .login-brand { padding: 19px 24px; }
    .ledger-art { display: none; }
    .login-form { padding: 26px 24px; }
  }
  @media (max-width: 400px) {
    padding: 12px;
    .login-context { grid-template-columns: 1fr; gap: 0; }
  }
}
</style>
