<template>
  <main class="login-container">
    <div class="login-shell">
      <ledger-paper dark class="login-brand">
        <brand-mark :size="34" reverse wordmark />
        <ledger-trace class="login-trace" />
        <div class="login-promise">
          <h2>Số nào cũng có chứng từ.</h2>
          <p>Mỗi con số trong báo cáo mở ngược được về hóa đơn, người lập và người duyệt.</p>
        </div>
      </ledger-paper>
      <el-form ref="loginForm" :model="loginForm" :rules="loginRules" class="login-form" label-position="top" @submit.native.prevent="handleLogin">
        <h1>Đăng nhập</h1>
        <p class="login-lede">Một trang cho mọi tài khoản TrustBook: tài khoản mua dịch vụ và tài khoản kế toán.</p>
        <el-form-item label="Email hoặc tên đăng nhập" prop="username" for="login-user">
          <el-input id="login-user" ref="username" v-model="loginForm.username" name="username" autocomplete="username" placeholder="Email hoặc tên đăng nhập" prefix-icon="el-icon-user" />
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
        <p class="login-forgot"><router-link :to="{ path: '/dang-ky', query: { ...keptQuery, mode: 'dat-lai' }}">Quên mật khẩu?</router-link></p>
        <fieldset class="login-context">
          <legend>Vào thẳng một đơn vị (không bắt buộc)</legend>
          <el-form-item label="Mã số thuế đơn vị" prop="mst" for="login-mst">
            <el-input id="login-mst" ref="mst" v-model="loginForm.mst" placeholder="Để trống để vào đơn vị gốc" name="mst" prefix-icon="el-icon-office-building" @input="resetYears" @blur="handleMstBlur" />
          </el-form-item>
          <el-form-item label="Năm tài chính" prop="financialYear" for="login-year">
            <el-select id="login-year" v-model="loginForm.financialYear" placeholder="Chọn năm tài chính" :loading="loadingFinancialYears" :disabled="!loginForm.mst.trim()" clearable>
              <el-option v-for="year in financialYears" :key="year.value" :label="year.label" :value="year.value" />
            </el-select>
          </el-form-item>
        </fieldset>
        <el-button class="login-submit" native-type="submit" :loading="loading" :disabled="loadingFinancialYears" type="primary">Đăng nhập</el-button>
        <div class="login-help">
          <p><strong>Chưa có tài khoản?</strong> Doanh nghiệp, hộ kinh doanh mới dùng TrustBook tạo tài khoản bằng email rồi chọn gói.</p>
          <p class="login-help__links">
            <router-link :to="{ path: '/dang-ky', query: keptQuery }">Tạo tài khoản</router-link>
            <router-link to="/goi-dich-vu">Xem gói dịch vụ</router-link>
            <router-link to="/trang-chu">Về trang chủ</router-link>
          </p>
          <p>Kế toán của đơn vị đã dùng TrustBook: nhờ quản trị đơn vị cấp quyền cho email của bạn.</p>
        </div>
      </el-form>
    </div>
  </main>
</template>

<script>
import settings from '@/settings'
import BrandMark from '@/views/commerce/site/BrandMark'
import LedgerPaper from '@/views/commerce/site/LedgerPaper'
import LedgerTrace from './LedgerTrace'
import { getFinancialYears } from '@/api/user'

export default {
  name: 'Login',
  components: { BrandMark, LedgerPaper, LedgerTrace },
  data() {
    const validatePassword = (rule, value, callback) => {
      if (value.length < 6) {
        callback(new Error('Mật khẩu cần ít nhất 6 ký tự.'))
      } else {
        callback()
      }
    }
    // The unit is optional. When a tax code is typed it must look like one.
    const validateMst = (rule, value, callback) => {
      const mst = (value || '').trim()
      if (mst && !/^[0-9]{10}(-?[0-9]{3})?$/.test(mst)) callback(new Error('Mã số thuế gồm 10 chữ số, hoặc thêm 3 chữ số chi nhánh'))
      else callback()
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
        mst: [{ trigger: 'blur', validator: validateMst }],
        username: [{ required: true, trigger: 'blur', message: 'Vui lòng nhập email hoặc tên đăng nhập' }],
        password: [{ required: true, trigger: 'blur', validator: validatePassword }]
      },
      passwordType: 'password',
      capsTooltip: false,
      loading: false,
      loadingFinancialYears: false,
      yearRequest: 0,
      financialYears: [],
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
  computed: {
    // Plan, invite and return address travel between sign-in, sign-up and reset.
    keptQuery() {
      const query = {}
      for (const key of ['redirect', 'plan', 'months', 'invite']) if (this.$route.query[key]) query[key] = this.$route.query[key]
      return query
    },
    destination() {
      const back = this.redirect
      if (typeof back === 'string' && back.startsWith('/') && !back.startsWith('//')) return back
      const { plan, months, invite } = this.$route.query
      if (plan || invite) return { path: '/portal/service', query: { plan, months, invite }}
      return { path: '/', query: this.otherQuery }
    }
  },
  mounted() {
    if (this.loginForm.username === '') {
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
              this.$router.push(this.destination)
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
        if (!['redirect', 'plan', 'months', 'invite'].includes(cur)) {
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

        // Chọn năm mặc định của máy chủ, máy chủ cũ không trả thì lấy năm lớn nhất
        const preferred = Number(response && response.data && response.data.default_year)
        if (this.financialYears.length > 0) {
          if (!this.loginForm.financialYear || !this.financialYears.find(y => y.value === this.loginForm.financialYear)) {
            this.loginForm.financialYear = (this.financialYears.find(y => Number(y.value) === preferred) ||
              this.financialYears.reduce((latest, year) => Number(year.value) > Number(latest.value) ? year : latest)).value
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
  color: var(--tb-ink);
  background: var(--tb-canvas);
  .login-shell {
    width: 100%;
    max-width: 920px;
    display: grid;
    grid-template-columns: 0.88fr 1.12fr;
    border: 1px solid var(--tb-line);
    border-radius: var(--tb-radius);
    background: #fff;
    overflow: hidden;
  }
  // Brand panel: ruled ink-blue paper, the promise, and the double "chốt sổ" rule (brand guide, sections 1 and 8).
  .login-brand {
    padding: 36px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 28px;
    border-bottom: 6px double #EF5A24;
  }
  .login-promise h2 { margin: 0 0 12px; font-size: 28px; line-height: 1.25; font-weight: 700; letter-spacing: -0.02em; color: #fff; text-wrap: balance; }
  .login-promise p { margin: 0; font-size: 15px; line-height: 1.6; color: #D6DEF5; max-width: 30ch; }
  .login-form { min-width: 0; padding: 44px clamp(24px, 4vw, 48px) 28px; }
  h1 { margin: 0 0 8px; font-size: 30px; line-height: 1.2; font-weight: 700; letter-spacing: -0.02em; color: var(--tb-brand); }
  .login-lede { margin: 0 0 22px; color: var(--tb-muted); font-size: 14px; line-height: 1.5; }
  .login-forgot { margin: -12px 0 16px; text-align: right; font-size: 14px; }
  .login-forgot a, .login-help a { color: var(--tb-link); font-weight: 600; text-decoration: underline; text-underline-offset: 3px; }
  .login-context { display: grid; grid-template-columns: 1.1fr 1fr; gap: 12px; margin: 0 0 8px; padding: 12px 0 0; border: 0; border-top: 1px solid var(--tb-line); }
  .login-context legend { padding: 0 8px 0 0; color: var(--tb-muted); font-size: 13px; font-weight: 600; }
  .el-form-item { margin-bottom: 21px; min-width: 0; }
  .el-form-item__label { padding: 0 0 6px; color: var(--tb-ink); font-weight: 600; line-height: 20px; }
  .el-input__inner { height: 44px; border-color: #C3C9D6; color: var(--tb-ink); border-radius: var(--tb-radius); }
  .el-input__inner::placeholder { color: #6B7385; }
  #login-mst { font-family: var(--tb-mono); }
  #login-mst::placeholder { font-family: 'Be Vietnam Pro', 'Segoe UI', sans-serif; }
  .el-form-item:not(.is-error) .el-input__inner:focus,
  .el-form-item:not(.is-error) .el-input.is-focus .el-input__inner { border-color: var(--tb-focus); }
  .el-input__icon { line-height: 44px; }
  .el-select { width: 100%; }
  .el-input--suffix input[name=password] { padding-right: 43px; }
  .password-toggle { height: 42px; width: 34px; background: transparent; border: 0; color: var(--tb-muted); cursor: pointer; }
  .login-submit { width: 100%; min-height: 44px; font-weight: 700; font-size: 15px; border-radius: var(--tb-radius); }
  .login-submit:not(:disabled) { background: var(--tb-action); border-color: var(--tb-action); }
  .login-submit:not(:disabled):hover,
  .login-submit:not(:disabled):focus-visible { background: var(--tb-action-hover); border-color: var(--tb-action-hover); }
  .login-submit:focus-visible, .password-toggle:focus-visible {
    outline: 2px solid var(--tb-focus);
    outline-offset: 2px;
  }
  .login-help { margin-top: 23px; padding-top: 17px; border-top: 1px solid var(--tb-line); font-size: 14px; line-height: 1.5; }
  .login-help p { margin: 8px 0 0; color: var(--tb-muted); }
  .login-help strong { color: var(--tb-ink); font-weight: 600; }
  .login-help__links { display: flex; flex-wrap: wrap; gap: 6px 18px; }
  .login-help__links a { color: var(--tb-link); font-weight: 600; text-decoration: underline; text-underline-offset: 3px; }
  @media (max-width: 740px) {
    .login-shell { grid-template-columns: 1fr; max-width: 460px; }
    .login-brand { padding: 20px 24px; gap: 16px; }
    .login-promise h2 { font-size: 20px; margin-bottom: 4px; }
    .login-promise p, .login-trace { display: none; }
    .login-form { padding: 26px 24px; }
  }
  @media (max-width: 400px) {
    padding: 12px;
    .login-context { grid-template-columns: 1fr; gap: 0; }
  }
}
</style>
