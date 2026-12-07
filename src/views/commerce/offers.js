export const solutions = [
  { plan: 'Mini', audience: 'Hộ kinh doanh', description: 'Ghi thu chi hằng ngày và theo dõi số tiền còn lại của hộ.', mode: 'household' },
  { plan: 'Basic', audience: 'Doanh nghiệp nhỏ và vừa', description: 'Lập chứng từ, theo dõi công nợ và đối chiếu sổ kế toán.', mode: 'sme' },
  { plan: 'Pro', audience: 'Doanh nghiệp lớn và tập đoàn', description: 'Tổ chức sổ theo đơn vị và phân công người phụ trách.', mode: 'enterprise' },
  { plan: 'Partner', audience: 'Đại lý kế toán và thuế', description: 'Quản lý hồ sơ của từng khách hàng theo phạm vi được ủy quyền.', mode: 'agency' }
]
export function quote(offer, months) {
  const gross = offer.monthly * months
  const discount = Math.floor((gross * ({ 1: 0, 6: 5, 12: 10 }[months]) + 50) / 100)
  const net = gross - discount
  // Split before multiplication so the numerator stays within JS integer precision.
  const tax = Math.floor(net / 10000) * offer.tax_bps + Math.floor(((net % 10000) * offer.tax_bps + 5000) / 10000)
  return { gross, discount, tax, total: net + tax }
}
export const money = v => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(v)
