// Shared navigation data for the public TrustBook pages.
export const audiences = [
  { slug: 'ho-kinh-doanh', title: 'Hộ kinh doanh', plan: 'Mini', line: 'Thu chi, mua bán và số còn lại của hộ' },
  { slug: 'doanh-nghiep-nho-va-vua', title: 'Doanh nghiệp nhỏ và vừa', plan: 'Basic', line: 'Lập, duyệt, ghi sổ và báo cáo' },
  { slug: 'doanh-nghiep-lon', title: 'Doanh nghiệp lớn', plan: 'Pro', line: 'Nhiều đơn vị, phân quyền theo đơn vị' },
  { slug: 'tap-doan', title: 'Tập đoàn', plan: 'Pro', line: 'Công ty mẹ, công ty con, chi nhánh' },
  { slug: 'dai-ly-ke-toan', title: 'Đại lý kế toán và thuế', plan: 'Partner', line: 'Nhiều khách theo phạm vi ủy quyền' }
]

// A route exists when it matches something other than the catch-all 404 route.
export function routeExists(router, path) {
  const matched = router.resolve(path).route.matched
  return matched.length > 0 && matched[matched.length - 1].path !== '*'
}
