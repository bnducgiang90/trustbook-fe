import axios from 'axios'
import { MessageBox, Message } from 'element-ui'
import store from '@/store'
import { delegatedUnit, selectedYear, setUnit } from '@/utils/work-unit'
import { beginRequest, endRequest } from '@/utils/loading'
import { getSampleHeaderToken } from '@/views/commerce/trial/sample-context'
import { TRIAL_ERROR_MESSAGES } from '@/views/commerce/trial/trial-policy'

let unitRevoked = false

const service = axios.create({
  baseURL: process.env.VUE_APP_BASE_API,
  withCredentials: true,
  headers: { 'X-TrustBook-Session': '1' },
  timeout: 5000
})

// Request interceptor (giữ nguyên)
service.interceptors.request.use(
  config => {
    // Some existing callers already include the configured same-origin API prefix.
    if (config.baseURL && config.baseURL.startsWith('/') &&
        config.url.startsWith(config.baseURL.replace(/\/$/, '') + '/')) {
      config.baseURL = ''
    }
    if (store.getters.token) {
      const discoversUnits = config.method === 'get' && ['/portal/access/units', '/portal/access/workload'].includes(config.url)
      // Catalog screens call `${VUE_APP_KLKT_APP_BASE_API}/dm/...` with the API prefix or a full address included.
      const path = config.url.replace(/^https?:\/\/[^/]+/, '').replace(/^\/api(?=\/)/, '')
      const scoped = !discoversUnits && /^\/(?:portal|dm)\//.test(path)
      const sampleScope = !discoversUnits && /^\/(?:portal|dm|purchases|core)\//.test(path)
      const sampleToken = sampleScope ? getSampleHeaderToken() : ''
      if (sampleToken) {
        // QA-07: in sample mode, send X-Portal-Sample and NEVER attach real MST X-Portal-Unit.
        config.headers['X-Portal-Sample'] = sampleToken
        delete config.headers['X-Portal-Unit']
      } else if (scoped && delegatedUnit()) {
        config.headers['X-Portal-Unit'] = delegatedUnit()
      }
      if (scoped && selectedYear()) config.headers['X-Portal-Year'] = selectedYear()
      // The browser attaches the HttpOnly session cookie.
      // config.headers['X-Token'] = getToken()
    }
    beginRequest(config)
    return config
  },
  error => {
    return Promise.reject(error)
  }
)

// Response interceptor (chỉnh sửa để xử lý HTTP status)
service.interceptors.response.use(
  response => {
    endRequest(response.config)
    // Mọi response có status 2xx đều đi qua đây
    return response.data
  },
  error => {
    endRequest(error.config)
    // Xử lý lỗi HTTP status hoặc lỗi mạng
    const { response } = error
    if (response && response.status === 403 && response.data && response.data.code === 'book_access_archived') {
      const onUnitsPage = /^#?\/portal\/units(?:$|[/?#])/.test(window.location.hash || '')
      if (!onUnitsPage && !unitRevoked) {
        unitRevoked = true
        if (delegatedUnit()) setUnit('')
        sessionStorage.setItem('tb-unit-notice', response.data.message || 'Đã hết thời gian truy cập sổ.')
        window.location.hash = '/portal/units'
        window.location.reload()
      }
      return Promise.reject(error)
    }
    // Spec P7: access to the selected unit was revoked while working. Go back to the unit list once and say why.
    if (response && response.status === 403 && response.data && response.data.code === 'unit_access_revoked') {
      if (!unitRevoked) {
        unitRevoked = true
        setUnit('')
        // The unit list shows the reason after the reload.
        sessionStorage.setItem('tb-unit-notice', response.data.message || 'Quyền vào đơn vị này đã bị thu hồi.')
        window.location.hash = '/portal/units'
        window.location.reload()
      }
      return Promise.reject(error)
    }
    // Spec P4, R4.4: the staff pass ran out; the staff area asks for a new email code.
    const staffCode = response && response.status === 403 && response.data && response.data.message === 'staff_code'
    if (staffCode) window.dispatchEvent(new CustomEvent('tb-staff-code'))
    if (error.config && error.config.localErrors && (!response || response.status !== 401 || error.config.preserveEditor)) {
      return Promise.reject(error)
    }

    // Thông báo lỗi mặc định
    let errorMessage = 'Lỗi không xác định'

    // Lỗi từ phản hồi server (có status code)
    if (response) {
      const status = response.status
      const data = response.data

      // Tùy chỉnh thông báo theo status code
      switch (status) {
        case 400:
          errorMessage = data.message || 'Yêu cầu không hợp lệ'
          break
        case 401:
          errorMessage = 'Phiên đăng nhập hết hạn'
          // Hiển thị dialog yêu cầu đăng nhập lại
          MessageBox.confirm(
            // Spec P8, P15: a password change or "log out all devices" ends the other sessions.
            data && data.error === 'Session ended'
              ? 'Phiên đăng nhập đã kết thúc vì mật khẩu vừa được đổi hoặc tài khoản đã đăng xuất mọi thiết bị. Vui lòng đăng nhập lại.'
              : 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại',
            'Xác nhận đăng xuất',
            {
              confirmButtonText: 'Đăng nhập lại',
              cancelButtonText: 'Hủy',
              type: 'warning'
            }
          ).then(() => {
            store.dispatch('user/resetToken').then(() => {
              location.reload()
            })
          })
          break
        case 403:
          errorMessage = staffCode
            ? 'Nhập mã xác nhận gửi tới email để tiếp tục trong khu nội bộ.'
            : (data && data.code === 'sample_read_only')
              ? (data.message || TRIAL_ERROR_MESSAGES.sample_read_only)
              : (data && data.code === 'trial_read_only')
                ? (data.message || TRIAL_ERROR_MESSAGES.trial_read_only)
                : (data && data.message) || 'Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin.'
          break
        case 404:
          errorMessage = 'Tài nguyên không tồn tại'
          break
        case 409:
          errorMessage = (data && data.code === 'trial_expired')
            ? (data.message || TRIAL_ERROR_MESSAGES.trial_expired)
            : (data && data.message) || 'Dữ liệu đã thay đổi. Tải lại rồi thử lại.'
          break
        case 429:
          errorMessage = (data && data.message) || 'Bạn thao tác quá nhanh. Thử lại sau ít phút.'
          break
        case 500:
          errorMessage = 'Lỗi máy chủ nội bộ'
          break
        default:
          errorMessage = `Lỗi không xác định (${status})`
      }
    } else if (error.request) {
      // Lỗi không có phản hồi (mất mạng, timeout...)
      errorMessage = 'Không kết nối được với máy chủ'
    } else {
      // Lỗi khi thiết lập request
      errorMessage = error.message
    }

    // Hiển thị thông báo lỗi
    Message({
      message: errorMessage,
      type: 'error',
      duration: 5 * 1000
    })

    return Promise.reject(error)
  }
)

export default service
