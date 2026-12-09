import router from './router'
import store from './store'
import { Message } from 'element-ui'
import NProgress from 'nprogress' // progress bar
import 'nprogress/nprogress.css' // progress bar style
import { getToken } from '@/utils/auth' // get token from cookie
import { delegatedUnit, unassigned, unitPath, UNASSIGNED_PATHS, setUnit } from '@/utils/work-unit'
import getPageTitle from '@/utils/get-page-title'
import request from '@/utils/request'

NProgress.configure({ showSpinner: false }) // NProgress Configuration

const whiteList = ['/login', '/auth-redirect', '/goi-dich-vu', '/tai-khoan-dich-vu']

/**
 * Spec P2: right after signing in, an account with exactly one unit goes straight into its books.
 * Runs once per browser session, so choosing the service page later stays possible.
 */
async function enterOnlyUnit(to) {
  if (!['/', '/dashboard', '/portal/service'].includes(to.path) || Object.keys(to.query || {}).length) return false
  if (sessionStorage.getItem('tb-auto-unit')) return false
  sessionStorage.setItem('tb-auto-unit', '1')
  let units
  try { units = await request.get('/portal/access/units', { localErrors: true }) } catch (e) { return false }
  if (!units || units.length !== 1) return false
  const unit = units[0]
  const year = (unit.years || '').split(',')[0]
  setUnit(unit.mst, year ? Number(year) : undefined)
  window.location.hash = unit.mode === 'household' ? '/portal/thu-chi/' + unit.mst : '/dashboard'
  window.location.reload()
  return true
}

router.beforeEach(async(to, from, next) => {
  // start progress bar
  NProgress.start()

  // set page title
  document.title = getPageTitle(to.meta.title)

  // determine whether the user has logged in
  const hasToken = getToken()
  if (!hasToken && to.redirectedFrom === '/') {
    next('/trang-chu')
    return
  }
  if (!hasToken && to.path === '/portal/service' && to.query.invite) {
    next({ path: '/tai-khoan-dich-vu', query: { invite: to.query.invite }})
    return
  }

  if (hasToken) {
    // Print pages of an order belong to the buyer area and open whatever unit is selected (spec R2.8).
    if (unassigned() && !to.meta.publicCommerce && !to.meta.buyerArea && await enterOnlyUnit(to)) {
      next(false)
      NProgress.done()
      return
    }
    if (unassigned() && !to.meta.publicCommerce && !to.meta.buyerArea && !UNASSIGNED_PATHS.includes(to.path)) {
      next({ path: '/portal/service', query: to.path === '/portal/service' ? to.query : {}})
      NProgress.done()
      return
    }
    if (delegatedUnit() && to.path.startsWith('/nhap/') && to.matched.some(record => record.name && record.name.startsWith('nhap'))) {
      next({ path: '/portal/drafts', query: { kind: to.path.split('/').pop() }})
      return
    }
    if (delegatedUnit() && !to.meta.publicCommerce && !to.meta.buyerArea && !unitPath(to.path) && !to.path.startsWith('/portal/')) {
      Message.info('Màn quản lý này dùng đơn vị gốc. Chọn lại đơn vị để tiếp tục.')
      next('/portal/units')
      return
    }
    if (to.path === '/login') {
      // if is logged in, redirect to the home page
      next({ path: '/' })
      NProgress.done() // hack: https://github.com/PanJiaChen/vue-element-admin/pull/2939
    } else {
      // determine whether the user has obtained his permission roles through getInfo
      const hasRoles = store.getters.roles && store.getters.roles.length > 0
      if (hasRoles) {
        next()
      } else {
        try {
          // get user info
          // note: roles must be a object array! such as: ['admin'] or ,['developer','editor']
          const { roles } = await store.dispatch('user/getInfo')

          // generate accessible routes map based on roles
          const accessRoutes = await store.dispatch('permission/generateRoutes', roles)

          // dynamically add accessible routes
          router.addRoutes(accessRoutes)

          // hack method to ensure that addRoutes is complete
          // set the replace: true, so the navigation will not leave a history record
          next({ ...to, replace: true })
        } catch (error) {
          console.log('error PERMISSION: ', error)
          // remove token and go to login page to re-login
          await store.dispatch('user/resetToken')
          Message.error(error || 'Has Error')
          next({ path: '/login', query: { redirect: to.fullPath }})
          NProgress.done()
        }
      }
    }
  } else {
    /* has no token*/

    if (to.meta.publicCommerce || whiteList.indexOf(to.path) !== -1) {
      // in the free login whitelist, go directly
      next()
    } else {
      // Links in customer mail (service page, print pages) go to the buyer sign-in and come back afterwards (spec R5.2.8).
      if (/^\/(portal\/service|don-hang\/|vao-so\/)/.test(to.path)) next({ path: '/tai-khoan-dich-vu', query: { redirect: to.fullPath }})
      // other pages that do not have permission to access are redirected to the login page.
      else next({ path: '/login', query: { redirect: to.fullPath }})
      NProgress.done()
    }
  }
})

router.afterEach(() => {
  // finish progress bar
  NProgress.done()
})
