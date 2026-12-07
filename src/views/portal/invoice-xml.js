export function invoiceFromXml(xml, mst) {
  if (/<!DOCTYPE/i.test(xml)) throw new Error('Định dạng XML không được hỗ trợ.')
  const doc = new DOMParser().parseFromString(xml, 'application/xml')
  const nodes = (element, name) => element ? [...element.getElementsByTagNameNS('*', name)] : []
  const payloads = nodes(doc, 'DLHDon')
  if (nodes(doc,'parsererror').length || payloads.length !== 1) throw new Error('Tệp cần chứa một hóa đơn XML có phần DLHDon.')
  const block = (element, name) => nodes(element,name)[0]
  const value = (element,name) => { const n = block(element,name); return n ? n.textContent.trim() : '' }
  const payload = payloads[0]
  const header = block(payload,'TTChung')
  const seller = block(payload,'NBan')
  const buyer = block(payload,'NMua')
  const sums = block(payload,'TToan')
  const sellerId = value(seller,'MST')
  const buyerId = value(buyer,'MST')
  if (sellerId !== mst && buyerId !== mst) throw new Error('MST người mua hoặc người bán phải trùng đơn vị hiện tại.')
  function decimal(field) {
    const data = value(sums,field)
    if (!data) return null
    if (!/^-?\d+(?:\.\d+)?$/.test(data)) throw new Error('Số tiền trên XML không hợp lệ.')
    return data
  }
  const lines = nodes(block(payload,'DSHHDVu'),'HHDVu').map(line => ({
    code: value(line,'MHHDVu'), name: value(line,'THHDVu'), unit: value(line,'DVTinh'),
    quantity: value(line,'SLuong'), price: value(line,'DGia'), net: value(line,'ThTien'), taxRate: value(line,'TSuat')
  }))
  return { lines, seller: sellerId, buyer: buyerId, form: value(header,'KHMSHDon'), series: value(header,'KHHDon'),
    number: value(header,'SHDon'), date: value(header,'NLap'), currency: value(header,'DVTTe'),
    partner: value(sellerId === mst ? buyer : seller,'Ten'), net: decimal('TgTCThue'), tax: decimal('TgTThue'), gross: decimal('TgTTTBSo') }
}
