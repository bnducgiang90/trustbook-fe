import Vue from 'vue'
import Router from 'vue-router'

Vue.use(Router)

/* Layout */
import Layout from '@/layout'

/**
 * Note: sub-menu only appear when route children.length >= 1
 * Detail see: https://panjiachen.github.io/vue-element-admin-site/guide/essentials/router-and-nav.html
 *
 * hidden: true                   if set true, item will not show in the sidebar(default is false)
 * alwaysShow: true               if set true, will always show the root menu
 *                                if not set alwaysShow, when item has more than one children route,
 *                                it will becomes nested mode, otherwise not show the root menu
 * redirect: noRedirect           if set noRedirect will no redirect in the breadcrumb
 * name:'router-name'             the name is used by <keep-alive> (must set!!!)
 * meta : {
    roles: ['admin','editor']    control the page roles (you can set multiple roles)
    title: 'title'               the name show in sidebar and breadcrumb (recommend set)
    icon: 'svg-name'/'el-icon-x' the icon show in the sidebar
    noCache: true                if set true, the page will no be cached(default is false)
    affix: true                  if set true, the tag will affix in the tags-view
    breadcrumb: false            if set false, the item will hidden in breadcrumb(default is true)
    activeMenu: '/example/list'  if set path, the sidebar will highlight the path you set
  }
 */

/**
 * constantRoutes
 * a base page that does not have permission requirements
 * all roles can be accessed
 */
import { views as portalViews, groups as portalGroups } from '@/views/portal/catalog'
const portalTable = () => import('@/views/portal/PortalTable')
const reportForms = () => import('@/views/portal/Reports')
const workRecords = () => import('@/views/portal/Records')
// Portal pages with their own screen. The document ledger has one address per voucher kind (SPEC A4).
const ownPortalPages = {
  units: { path: '/portal/units', component: () => import('@/views/portal/Units') },
  documents: { path: '/portal/documents/:kind?', component: () => import('@/views/portal/Documents') }
}
const workRoutes = [
  // Spec P10, P12: opening balances and the monthly lock of the books.
  ['Khởi tạo và khóa sổ', 'el-icon-lock', [
    ['opening', 'Số dư đầu kỳ', () => import('@/views/portal/OpeningBalances')],
    ['stock-cost', 'Tính giá vốn', () => import('@/views/portal/StockCost')],
    ['renumber', 'Đánh số lại chứng từ', () => import('@/views/portal/VoucherRenumber')],
    ['periods', 'Khóa sổ theo kỳ', () => import('@/views/portal/BookPeriods')]
  ]],
  ['Báo cáo và lịch', 'el-icon-date', [
    ['reports', 'Báo cáo tài chính', reportForms], ['tax-reports', 'Báo cáo thuế', reportForms, { tax: true }],
    ['schedules', 'Lịch báo cáo', workRecords], ['reconciliations', 'Lịch sử đối chiếu', workRecords],
    ['share', 'Xuất báo cáo & chia sẻ', () => import('@/views/portal/Share')]
  ]],
  ['Kết nối & quản trị', 'el-icon-setting', [
    ['receive', 'Nhận hóa đơn XML', () => import('@/views/portal/InvoiceImport')], ['imports', 'Lịch sử nhận hóa đơn', workRecords],
    ['connections', 'Thông tin kết nối', () => import('@/views/portal/Connections')], ['policies', 'Nguyên tắc hạch toán', workRecords],
    ['people', 'Người dùng & quyền truy cập', () => import('@/views/portal/Units'), { peopleMode: true }]
  ]]
]

export const constantRoutes = [
  { path: '/trang-chu', component: () => import('@/views/commerce/Home'), hidden: true, meta: { title: 'TrustBook Cloud, phần mềm kế toán', publicCommerce: true }},
  { path: '/lien-he', component: () => import('@/views/commerce/Contact'), hidden: true, meta: { title: 'Liên hệ TrustBook Cloud', publicCommerce: true }},
  { path: '/dieu-khoan', component: () => import('@/views/commerce/Legal'), hidden: true, meta: { title: 'Điều khoản sử dụng', publicCommerce: true, doc: 'terms' }},
  { path: '/chinh-sach-du-lieu', component: () => import('@/views/commerce/Legal'), hidden: true, meta: { title: 'Chính sách dữ liệu', publicCommerce: true, doc: 'data' }},
  { path: '/hop-dong/:version', component: () => import('@/views/commerce/Contract'), hidden: true, meta: { title: 'Hợp đồng dịch vụ TrustBook', publicCommerce: true }},
  { path: '/giai-phap/:audience', component: () => import('@/views/commerce/Solutions'), hidden: true, meta: { title: 'Giải pháp TrustBook', publicCommerce: true }},
  // Spec P9: one sign-in page for every account. The old doors keep working as redirects.
  { path: '/dang-ky', component: () => import('@/views/commerce/Account'), hidden: true, meta: { title: 'Tạo tài khoản TrustBook' }},
  { path: '/tai-khoan-dich-vu', hidden: true, redirect: to => {
    const { mode, ...query } = to.query
    return mode === 'dang-ky' ? { path: '/dang-ky', query } : { path: '/dang-nhap', query }
  } },
  // Spec P4: the staff area has its own layout so it is never mistaken for a customer's books. /van-hanh is kept for one release.
  { path: '/noi-bo', component: () => import('@/views/commerce/ops/StaffArea'), name: 'StaffArea', hidden: true, meta: { title: 'TrustBook nội bộ', buyerArea: true, noCache: true }},
  { path: '/van-hanh', hidden: true, redirect: to => ({ path: '/noi-bo', query: to.query }) },
  { path: '/goi-dich-vu', component: () => import('@/views/commerce/Landing'), hidden: true, meta: { title: 'Gói kế toán TrustBook' }},
  { path: '/don-hang/:workspace/:order/in', component: () => import('@/views/commerce/OrderPrint'), hidden: true, meta: { title: 'In chứng từ đơn hàng', buyerArea: true }},
  { path: '/dich-vu', component: Layout, children: [
    { path: '/portal/thu-chi/:mst', component: () => import('@/views/commerce/CashBook'), hidden: true, meta: { title: 'Sổ thu chi của hộ', noCache: true }},
    { path: '/portal/service', component: () => import('@/views/commerce/Service'), name: 'ServiceBilling', meta: { title: 'Gói dịch vụ và thanh toán', icon: 'shopping', noCache: true }},
    // Spec P2: mail and buttons open the books of one unit; works before any unit is selected.
    { path: '/vao-so/:mst', component: () => import('@/views/portal/EnterBook'), name: 'EnterBook', hidden: true, meta: { title: 'Vào sổ kế toán', buyerArea: true, noCache: true }},
    // Spec P16: help pages and the read-only sample unit, open to every signed-in account.
    { path: '/huong-dan/:topic?', component: () => import('@/views/help/Help'), name: 'Help', hidden: true, meta: { title: 'Hướng dẫn', buyerArea: true, noCache: true }},
    { path: '/don-vi-mau', component: () => import('@/views/help/SampleUnit'), name: 'SampleUnit', hidden: true, meta: { title: 'Đơn vị mẫu', buyerArea: true, noCache: true }},
    // Spec P8: every account, with or without a unit, reaches its own profile.
    { path: '/ho-so', component: () => import('@/views/profile/index'), name: 'Profile', hidden: true, meta: { title: 'Hồ sơ của tôi', buyerArea: true, noCache: true }}
  ] },
  {
    path: '/redirect',
    component: Layout,
    hidden: true,
    children: [
      {
        path: '/redirect/:path(.*)',
        component: () => import('@/views/redirect/index')
      }
    ]
  },
  {
    path: '/dang-nhap',
    component: () => import('@/views/login/index'),
    hidden: true,
    meta: { title: 'Đăng nhập' }
  },
  { path: '/login', hidden: true, redirect: to => ({ path: '/dang-nhap', query: to.query }) },
  {
    path: '/auth-redirect',
    component: () => import('@/views/login/auth-redirect'),
    hidden: true
  },
  {
    path: '/404',
    component: () => import('@/views/error-page/404'),
    hidden: true
  },
  {
    path: '/401',
    component: () => import('@/views/error-page/401'),
    hidden: true
  },
  {
    path: '/',
    component: Layout,
    redirect: '/dashboard',
    children: [
      {
        path: 'dashboard',
        component: () => import('@/views/portal/Dashboard'),
        name: 'Dashboard',
        meta: { title: 'Tổng quan', icon: 'dashboard', affix: true }
      }
    ]
  },

  { path: '/profile', hidden: true, redirect: '/ho-so' },
  { path: '/profile/index', hidden: true, redirect: '/ho-so' }
]

/**
 * asyncRoutes
 * the routes that need to be dynamically loaded based on user roles
 */
export const asyncRoutes = [
  ...portalGroups.map(([title, icon, keys]) => ({
    path: '/portal-' + keys[0], component: Layout, alwaysShow: true, meta: { title, icon },
    children: keys.map(key => {
      // The partner list lives in the catalog screen now; the old portal address keeps working.
      if (key === 'partners') return { path: '/portal/partners', hidden: true, redirect: to => ({ path: '/dm-doi-tac', query: to.query }) }
      const own = ownPortalPages[key]
      return { path: own ? own.path : '/portal/' + key, name: 'portal-' + key, component: own ? own.component : portalTable, props: own ? {} : { view: key },
        meta: { title: portalViews[key].title, portal: key, noCache: true }}
    })
  })),
  ...workRoutes.map(([title, icon, items]) => ({
    path: '/workspace-' + items[0][0], component: Layout, alwaysShow: true, meta: { title, icon },
    children: items.map(([key, label, component, props]) => ({
      path: '/portal/' + key, name: 'work-' + key, component, props: props || (component === workRecords ? { category: key } : {}),
      meta: { title: label, noCache: true }
    }))
  })),
  { path: '/portal', component: Layout, hidden: true, children: [
    { path: 'unlisted', name: 'unlisted-invoices', component: portalTable, props: { view: 'unlisted' }, meta: { title: 'Hóa đơn chưa có trong bảng kê', portal: 'unlisted', activeMenu: '/portal/inbox', noCache: true }},
    { path: 'voucher-settings', name: 'voucher-settings', component: () => import('@/views/portal/VoucherSettings'), meta: { title: 'Thiết lập chứng từ', noCache: true }},
    { path: 'connection-notes', name: 'connection-notes', component: workRecords, props: { category: 'connections' }, meta: { title: 'Hồ sơ nhà cung cấp', noCache: true }},
    { path: 'voucher-reviews', name: 'voucher-reviews', component: () => import('@/views/portal/VoucherReviews'), meta: { title: 'Duyệt chứng từ', activeMenu: '/portal/documents', noCache: true }},
    { path: 'drafts', name: 'voucher-drafts', component: () => import('@/views/portal/Drafts'), meta: { title: 'Chứng từ nháp', activeMenu: '/portal/documents', noCache: true }},
    { path: 'entries', name: 'portal-entries', component: portalTable, props: { view: 'entries' },
      meta: { title: portalViews.entries.title, portal: 'entries', activeMenu: '/portal/documents', noCache: true }}
  ] },
  {
    path: '/mua-hang',
    component: Layout,
    children: [{
      path: 'nhap-kho',
      component: () => import('@/views/purchases/index'),
      name: 'PurchaseWorkspace',
      meta: { title: 'Mua hàng nhập kho', icon: 'el-icon-s-order', noCache: true }
    }]
  },
  // {
  //   path: "/categories",
  //   component: Layout,
  //   children: [
  //     {
  //       path: "index",
  //       component: () => import("@/views/categories/index"),
  //       name: "Danh mục chung",
  //       meta: { title: "Danh mục chung", icon: "documentation", noCache: true },
  //     },
  //   ],
  // },
  {
    path: '/dm',
    component: Layout,
    name: 'Danh mục',
    meta: {
      title: 'Quản lý danh mục',
      icon: 'el-icon-s-help'
    },
    children: [
      {
        path: '/dm-tai-khoan',
        component: () => import('@/views/danhmucchung/dm-taikhoan/AccountLookup'),
        name: 'tbldmtaikhoan',
        meta: {
          title: 'Danh mục tài khoản',
          icon: 'documentation',
          noCache: true
        }
      },
      {
        path: '/dm-tai-khoan/quan-ly',
        component: () => import('@/views/danhmucchung/dm-taikhoan/index'),
        name: 'AccountMaintenance',
        hidden: true,
        meta: { title: 'Quản lý tài khoản', activeMenu: '/dm-tai-khoan', noCache: true }
      },
      // {
      //   path: "/dm-tai-khoan-chi-tiet",
      //   component: () =>
      //     import("@/views/danhmucchung/dm-taikhoan-chitiet/index"),
      //   name: "tbldmtaikhoanchitiet",
      //   meta: {
      //     title: "Danh mục tài khoản chi tiết",
      //     icon: "documentation",
      //     noCache: true,
      //   },
      // },

      {
        path: '/dm-chiphi-tratruoc',
        component: () =>
          import('@/views/danhmucchung/dm-chiphi-tratruoc/index'),
        name: 'tbldmchiphi_tratruoc',
        meta: {
          title: 'Danh mục chi phí trả trước',
          icon: 'documentation',
          noCache: true
        }
      },
      {
        path: '/dm-nhan-vien',
        component: () => import('@/views/danhmucchung/dm-nhan-vien/index'),
        name: 'tbldmcanbo141',
        meta: { title: 'Danh mục nhân viên', icon: 'documentation', noCache: true }
      },
      {
        path: '/dm-doi-tac',
        component: () => import('@/views/danhmucchung/dm-doi-tac/index'),
        name: 'tblkhachhang_nhacungcap',
        meta: { title: 'Đối tác', icon: 'documentation', noCache: true }
      },
      {
        path: '/dm-doi-tac/ghep',
        component: () => import('@/views/danhmucchung/dm-doi-tac/ghep'),
        name: 'partner-merge',
        hidden: true,
        meta: { title: 'Ghép đối tác trùng', activeMenu: '/dm-doi-tac', noCache: true }
      },
      // Saved links of the two former catalogs open the partner catalog with that role (FEAT-PARTNER-MERGE-01).
      { path: '/dm-khach-hang', name: 'tbldmkhachhang', hidden: true, redirect: to => ({ path: '/dm-doi-tac', query: { ...to.query, role: 'customer' }}) },
      { path: '/dm-nha-cung-cap', name: 'tbldmnhacungcap', hidden: true, redirect: to => ({ path: '/dm-doi-tac', query: { ...to.query, role: 'supplier' }}) },
      {
        path: '/dm-tai-san',
        component: () => import('@/views/danhmucchung/dm-taisan/index'),
        name: 'tbldmtaisan',
        meta: {
          title: 'Danh mục tài sản',
          icon: 'documentation',
          noCache: true
        }
      },
      {
        path: '/dm-vatu-hanghoa',
        component: () => import('@/views/danhmucchung/dm-vattu-hanghoa/index'),
        name: 'tbldmvattu_hanghoa',
        meta: {
          title: 'Danh mục vật tư hàng hóa',
          icon: 'documentation',
          noCache: true
        }
      },
      {
        path: '/dm-kho-hang',
        component: () =>
          import('@/views/danhmucchung/dm-khohang/index'),
        name: 'tbldmkhohang',
        meta: {
          title: 'Danh mục kho hàng',
          icon: 'documentation',
          noCache: true
        }
      },
      {
        path: '/dm-others',
        component: () => import('@/views/categories/index'),
        name: 'dm_others',
        meta: {
          title: 'Danh mục khác',
          icon: 'documentation',
          noCache: true
        }
      }
    ]
  },
  {
    path: '/nhap',
    component: Layout,
    name: 'Nhập chứng từ',
    meta: {
      title: 'Nhập chứng từ',
      icon: 'el-icon-s-help'
    },
    children: [
      ...[['tangtaisan', 'Tăng tài sản'], ['giamtaisan', 'Giảm tài sản'], ['khauhaotaisan', 'Khấu hao tài sản'], ['phieuxuatvattucongcu', 'Phiếu xuất kho']].map(([path, title]) => ({
        // Names start with nhap so that delegated sessions keep these routes.
        path, name: 'nhap' + path, component: () => import('@/views/portal/Drafts'), meta: { title, noCache: true }
      })),
      {
        path: 'phieuthutienmat',
        component: () => import('@/views/portal/Drafts'),
        name: 'nhapphieuthutienmat',
        meta: {
          title: 'Phiếu thu tiền mặt',
          icon: 'documentation',
          noCache: true
        }
      },
      {
        path: 'phieuchitienmat',
        component: () => import('@/views/portal/Drafts'),
        name: 'nhapphieuchitienmat',
        meta: {
          title: 'Phiếu chi tiền mặt',
          icon: 'documentation',
          noCache: true
        }
      },
      {
        path: 'phieunhapvattucongcu',
        component: () => import('@/views/portal/Drafts'),
        name: 'nhapphieunhapvattucongcu',
        meta: {
          title: 'Phiếu nhập Vật tư - Công cụ',
          icon: 'documentation',
          noCache: true
        }
      },
      {
        path: 'banhangthutiensau',
        component: () => import('@/views/portal/Drafts'),
        name: 'nhapbanhangthutiensau',
        meta: {
          title: 'Bán hàng thu tiền sau',
          icon: 'documentation',
          noCache: true
        }
      },
      {
        path: 'chungtunganhang',
        component: () => import('@/views/portal/Drafts'),
        name: 'nhapchungtunganhang',
        meta: {
          title: 'Chứng từ ngân hàng',
          icon: 'documentation',
          noCache: true
        }
      },
      {
        path: 'chungtughiso',
        component: () => import('@/views/portal/Drafts'),
        name: 'nhapchungtughiso',
        meta: {
          title: 'Chứng từ ghi sổ',
          icon: 'documentation',
          noCache: true
        }
      },
      {
        path: 'chungtuluuchuyennoibo',
        component: () => import('@/views/portal/Drafts'),
        name: 'nhapchungtuluuchuyennoibo',
        meta: {
          title: 'Chứng từ lưu chuyển nội bộ',
          icon: 'documentation',
          noCache: true
        }
      },
      {
        path: 'cu/:kind(phieuthutienmat|phieuchitienmat|phieunhapvattucongcu|banhangthutiensau|chungtunganhang|chungtughiso|chungtuluuchuyennoibo)',
        component: () => import('@/views/nhapchungtu/index'),
        hidden: true,
        meta: { title: 'Màn nhập chứng từ cũ', noCache: true }
      },
      {
        path: 'test',
        component: () => import('@/views/test/index'),
        name: 'testview',
        meta: {
          title: 'Test view',
          icon: 'documentation',
          noCache: true
        }
      }
    ]
  },
  // {
  //   path: "/nhap/phieuthutienmat",
  //   component: Layout,
  //   children: [
  //     {
  //       path: "index",
  //       component: () => import("@/views/portal/Drafts"),
  //       name: "nhapphieuthutienmat",
  //       meta: {
  //         title: "Nhập phiếu thu tiền mặt",
  //         icon: "documentation",
  //         noCache: true,
  //       },
  //     },
  //   ],
  // },
  // {
  //   path: "/nhap/phieuchitienmat",
  //   component: Layout,
  //   children: [
  //     {
  //       path: "index",
  //       component: () => import("@/views/portal/Drafts"),
  //       name: "nhapphieuchitienmat",
  //       meta: {
  //         title: "Nhập phiếu chi tiền mặt",
  //         icon: "documentation",
  //         noCache: true,
  //       },
  //     },
  //   ],
  // },
  // {
  //   path: "/nhap/phieunhapvattucongcu",
  //   component: Layout,
  //   children: [
  //     {
  //       path: "index",
  //       component: () => import("@/views/portal/Drafts"),
  //       name: "nhapphieunhapvattucongcu",
  //       meta: {
  //         title: "Nhập phiếu nhập Vật tư - Công cụ",
  //         icon: "documentation",
  //         noCache: true,
  //       },
  //     },
  //   ],
  // },
  // {
  //   path: "/nhap/banhangthutiensau",
  //   component: Layout,
  //   children: [
  //     {
  //       path: "index",
  //       component: () => import("@/views/portal/Drafts"),
  //       name: "nhapbanhangthutiensau",
  //       meta: {
  //         title: "Nhập bán hàng thu tiền sau",
  //         icon: "documentation",
  //         noCache: true,
  //       },
  //     },
  //   ],
  // },
  // {
  //   path: "/nhap/chungtunganhang",
  //   component: Layout,
  //   children: [
  //     {
  //       path: "index",
  //       component: () => import("@/views/portal/Drafts"),
  //       name: "nhapchungtunganhang",
  //       meta: {
  //         title: "Nhập chứng từ ngân hàng",
  //         icon: "documentation",
  //         noCache: true,
  //       },
  //     },
  //   ],
  // },
  // {
  //   path: "/nhap/chungtughiso",
  //   component: Layout,
  //   children: [
  //     {
  //       path: "index",
  //       component: () => import("@/views/portal/Drafts"),
  //       name: "nhapchungtughiso",
  //       meta: {
  //         title: "Nhập chứng từ ghi sổ",
  //         icon: "documentation",
  //         noCache: true,
  //       },
  //     },
  //   ],
  // },
  // {
  //   path: "/nhap/chungtuluuchuyennoibo",
  //   component: Layout,
  //   children: [
  //     {
  //       path: "index",
  //       component: () => import("@/views/portal/Drafts"),
  //       name: "nhapchungtuluuchuyennoibo",
  //       meta: {
  //         title: "Nhập chứng từ lưu chuyển nội bộ",
  //         icon: "documentation",
  //         noCache: true,
  //       },
  //     },
  //   ],
  // },
  // {
  //   path: '/permission',
  //   component: Layout,
  //   redirect: '/permission/page',
  //   alwaysShow: true, // will always show the root menu
  //   name: 'Permission',
  //   meta: {
  //     title: 'Permission',
  //     icon: 'lock',
  //     roles: ['admin', 'editor'] // you can set roles in root nav
  //   },
  //   children: [
  //     {
  //       path: 'page',
  //       component: () => import('@/views/permission/page'),
  //       name: 'PagePermission',
  //       meta: {
  //         title: 'Page Permission',
  //         roles: ['admin'] // or you can only set roles in sub nav
  //       }
  //     },
  //     {
  //       path: 'directive',
  //       component: () => import('@/views/permission/directive'),
  //       name: 'DirectivePermission',
  //       meta: {
  //         title: 'Directive Permission'
  //         // if do not set roles, means: this page does not require permission
  //       }
  //     },
  //     {
  //       path: 'role',
  //       component: () => import('@/views/permission/role'),
  //       name: 'RolePermission',
  //       meta: {
  //         title: 'Role Permission',
  //         roles: ['admin']
  //       }
  //     }
  //   ]
  // },

  // {
  //   path: '/icon',
  //   component: Layout,
  //   children: [
  //     {
  //       path: 'index',
  //       component: () => import('@/views/icons/index'),
  //       name: 'Icons',
  //       meta: { title: 'Icons', icon: 'icon', noCache: true }
  //     }
  //   ]
  // },

  // /** when your routing map is too long, you can split it into small modules **/

  // {
  //   path: '/example',
  //   component: Layout,
  //   redirect: '/example/list',
  //   name: 'Example',
  //   meta: {
  //     title: 'Example',
  //     icon: 'el-icon-s-help'
  //   },
  //   children: [
  //     {
  //       path: 'create',
  //       component: () => import('@/views/example/create'),
  //       name: 'CreateArticle',
  //       meta: { title: 'Create Article', icon: 'edit' }
  //     },
  //     {
  //       path: 'edit/:id(\\d+)',
  //       component: () => import('@/views/example/edit'),
  //       name: 'EditArticle',
  //       meta: { title: 'Edit Article', noCache: true, activeMenu: '/example/list' },
  //       hidden: true
  //     },
  //     {
  //       path: 'list',
  //       component: () => import('@/views/example/list'),
  //       name: 'ArticleList',
  //       meta: { title: 'Article List', icon: 'list' }
  //     }
  //   ]
  // },

  // {
  //   path: '/tab',
  //   component: Layout,
  //   children: [
  //     {
  //       path: 'index',
  //       component: () => import('@/views/tab/index'),
  //       name: 'Tab',
  //       meta: { title: 'Tab', icon: 'tab' }
  //     }
  //   ]
  // },

  // {
  //   path: '/error',
  //   component: Layout,
  //   redirect: 'noRedirect',
  //   name: 'ErrorPages',
  //   meta: {
  //     title: 'Error Pages',
  //     icon: '404'
  //   },
  //   children: [
  //     {
  //       path: '401',
  //       component: () => import('@/views/error-page/401'),
  //       name: 'Page401',
  //       meta: { title: '401', noCache: true }
  //     },
  //     {
  //       path: '404',
  //       component: () => import('@/views/error-page/404'),
  //       name: 'Page404',
  //       meta: { title: '404', noCache: true }
  //     }
  //   ]
  // },

  // {
  //   path: '/error-log',
  //   component: Layout,
  //   children: [
  //     {
  //       path: 'log',
  //       component: () => import('@/views/error-log/index'),
  //       name: 'ErrorLog',
  //       meta: { title: 'Error Log', icon: 'bug' }
  //     }
  //   ]
  // },

  // {
  //   path: '/excel',
  //   component: Layout,
  //   redirect: '/excel/export-excel',
  //   name: 'Excel',
  //   meta: {
  //     title: 'Excel',
  //     icon: 'excel'
  //   },
  //   children: [
  //     {
  //       path: 'export-excel',
  //       component: () => import('@/views/excel/export-excel'),
  //       name: 'ExportExcel',
  //       meta: { title: 'Export Excel' }
  //     },
  //     {
  //       path: 'export-selected-excel',
  //       component: () => import('@/views/excel/select-excel'),
  //       name: 'SelectExcel',
  //       meta: { title: 'Export Selected' }
  //     },
  //     {
  //       path: 'export-merge-header',
  //       component: () => import('@/views/excel/merge-header'),
  //       name: 'MergeHeader',
  //       meta: { title: 'Merge Header' }
  //     },
  //     {
  //       path: 'upload-excel',
  //       component: () => import('@/views/excel/upload-excel'),
  //       name: 'UploadExcel',
  //       meta: { title: 'Upload Excel' }
  //     }
  //   ]
  // },

  // {
  //   path: '/zip',
  //   component: Layout,
  //   redirect: '/zip/download',
  //   alwaysShow: true,
  //   name: 'Zip',
  //   meta: { title: 'Zip', icon: 'zip' },
  //   children: [
  //     {
  //       path: 'download',
  //       component: () => import('@/views/zip/index'),
  //       name: 'ExportZip',
  //       meta: { title: 'Export Zip' }
  //     }
  //   ]
  // },

  // {
  //   path: '/pdf',
  //   component: Layout,
  //   redirect: '/pdf/index',
  //   children: [
  //     {
  //       path: 'index',
  //       component: () => import('@/views/pdf/index'),
  //       name: 'PDF',
  //       meta: { title: 'PDF', icon: 'pdf' }
  //     }
  //   ]
  // },
  // {
  //   path: '/pdf/download',
  //   component: () => import('@/views/pdf/download'),
  //   hidden: true
  // },

  // {
  //   path: '/theme',
  //   component: Layout,
  //   children: [
  //     {
  //       path: 'index',
  //       component: () => import('@/views/theme/index'),
  //       name: 'Theme',
  //       meta: { title: 'Theme', icon: 'theme' }
  //     }
  //   ]
  // },

  // {
  //   path: '/clipboard',
  //   component: Layout,
  //   children: [
  //     {
  //       path: 'index',
  //       component: () => import('@/views/clipboard/index'),
  //       name: 'ClipboardDemo',
  //       meta: { title: 'Clipboard', icon: 'clipboard' }
  //     }
  //   ]
  // },

  // {
  //   path: 'external-link',
  //   component: Layout,
  //   children: [
  //     {
  //       path: 'https://github.com/PanJiaChen/vue-element-admin',
  //       meta: { title: 'External Link', icon: 'link' }
  //     }
  //   ]
  // },

  // 404 page must be placed at the end !!!
  { path: '*', redirect: '/404', hidden: true }
]

const createRouter = () =>
  new Router({
    // mode: 'history', // require service support
    scrollBehavior: () => ({ y: 0 }),
    routes: constantRoutes
  })

const router = createRouter()

// Detail see: https://github.com/vuejs/vue-router/issues/1234#issuecomment-357941465
export function resetRouter() {
  const newRouter = createRouter()
  router.matcher = newRouter.matcher // reset router
}

export default router
