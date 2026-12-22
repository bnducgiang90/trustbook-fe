// Spec P16: short help pages, one per main screen. Plain steps, no marketing words.
export const TOPICS = {
  'bat-dau': {
    title: 'Bắt đầu với sổ mới',
    steps: [
      'Kiểm tra hệ thống tài khoản ở Quản lý danh mục. Sổ mới đã có tài khoản mẫu theo Thông tư 99, thêm tài khoản chi tiết nếu cần.',
      'Thêm đối tác (khách hàng, nhà cung cấp), kho và vật tư. Có thể nhập từ Excel bằng tệp mẫu của từng danh mục.',
      'Nhập số dư đầu kỳ ở Khởi tạo và khóa sổ, Số dư đầu kỳ. Khi tổng Nợ bằng tổng Có và chi tiết khớp, quản trị đơn vị bấm Chốt số dư.',
      'Phân công người lập và người duyệt chứng từ ở Người dùng và quyền truy cập, rồi mở kỳ ghi sổ.',
      'Lập chứng từ đầu tiên ở Sổ chứng từ. Xem đơn vị mẫu nếu muốn thấy một tháng sổ sách hoàn chỉnh trước.'
    ]
  },
  'chung-tu': {
    title: 'Lập và sửa chứng từ',
    steps: [
      'Chọn loại chứng từ trong nhóm Sổ chứng từ ở menu, điền ngày, nội dung và tên đối tác. Khách lẻ thì ghi Khách lẻ.',
      'Ở tab Hạch toán, mỗi dòng có tài khoản Nợ, tài khoản Có và số tiền. Dùng phím mũi tên và Enter để chọn nhanh trong danh sách.',
      'Bấm Gửi duyệt. Người duyệt ghi sổ hoặc trả lại kèm lý do. Mạng chậm thì bấm Gửi duyệt lại, phiếu không bị tạo hai lần.',
      'Số chứng từ được cấp khi duyệt hoặc khi lưu nháp lần đầu, tùy Thiết lập chứng từ. Số đã cấp không dùng lại.',
      'Phiếu xuất kho có cột Tồn. Thuế mua vào không được khấu trừ thì đánh dấu Không khấu trừ trên dòng hóa đơn.',
      'Đơn vị bật Chờ phát hành thì hóa đơn bán ra được để trống cả số và ngày, điền sau khi ghi sổ ở màn Duyệt chứng từ.',
      'Chứng từ đã ghi vẫn sửa được khi kỳ còn mở. Mỗi lần sửa được lưu, xem ở tab Lịch sử của chứng từ.',
      'Tháng đã khóa sổ không nhận chứng từ mới hay sửa chứng từ cũ.'
    ]
  },
  'so-du-dau-ky': {
    title: 'Số dư đầu kỳ',
    steps: [
      'Ghi số dư vào tài khoản chi tiết nhất. Tài khoản tổng hợp tự cộng từ tài khoản con.',
      'Công nợ theo khách hàng, nhà cung cấp ghi ở tab Công nợ chi tiết. Tổng chi tiết phải bằng số dư tài khoản.',
      'Tồn kho ghi theo vật tư và kho, tài sản cố định ghi nguyên giá và hao mòn lũy kế.',
      'Có thể sửa trực tiếp trong bảng rồi bấm Lưu thay đổi, hoặc dùng Nhập từ Excel với tệp mẫu.',
      'Khi phần Kiểm tra trước khi chốt không còn dòng nào, quản trị đơn vị bấm Chốt số dư. Muốn sửa sau đó phải Mở lại, kèm lý do.'
    ]
  },
  'khoa-so': {
    title: 'Khóa sổ theo kỳ',
    steps: [
      'Sau khi đối chiếu xong một tháng, quản trị đơn vị bấm Khóa sổ ở tháng đó.',
      'Tháng đã khóa không nhận thêm, sửa hay xóa chứng từ ở mọi màn nhập.',
      'Cần sửa thì bấm Mở khóa và ghi lý do. Mỗi lần khóa, mở khóa đều có trong nhật ký.'
    ]
  },
  'danh-muc': {
    title: 'Danh mục',
    steps: [
      'Mỗi đơn vị có danh mục riêng. Thêm, sửa ngay trên bảng của từng danh mục.',
      'Khách hàng và nhà cung cấp dùng chung danh mục Đối tác. Một đối tác có thể có cả hai vai trò, dư đầu phải thu và phải trả ghi riêng.',
      'Có đối tác trùng thì mở Đối tác, chọn Ghép đối tác trùng và so sánh trước khi ghép. Chỉ quản trị đơn vị ghép và hoàn tác được, sổ đã ghi không bị sửa.',
      'Nhập từ Excel: tải tệp mẫu, điền từ dòng thứ hai, chọn tệp và xem trước. Có dòng lỗi thì chưa dòng nào được ghi.',
      'Chép từ đơn vị khác chỉ thêm các dòng còn thiếu và không chép số dư.'
    ]
  },
  'bao-cao': {
    title: 'Báo cáo',
    steps: [
      'Chọn kỳ báo cáo, rồi xem bảng cân đối tài khoản, báo cáo tài chính và báo cáo thuế.',
      'Nếu có cảnh báo số dư đầu kỳ chưa cân, sửa số dư đầu kỳ trước khi lập báo cáo.',
      'Xuất báo cáo và chia sẻ tạo liên kết có hạn cho người trong đơn vị.'
    ]
  },
  'nguoi-dung': {
    title: 'Người dùng và quyền truy cập',
    steps: [
      'Quản trị đơn vị cấp quyền Kế toán hoặc Quản trị đơn vị cho tài khoản đã có.',
      'Không tự thu hồi quyền của chính mình. Muốn rời vai trò quản trị, dùng Chuyển quyền quản trị.',
      'Người được cấp hoặc thu hồi quyền nhận thư báo.'
    ]
  },
  'goi-dich-vu': {
    title: 'Gói dịch vụ và thanh toán',
    steps: [
      'Chọn gói và chu kỳ, điền đơn vị dùng sổ rồi bấm Đặt hàng. Hoặc bấm Dùng thử miễn phí 14 ngày.',
      'Chuyển khoản đúng số tiền và nội dung có mã đơn. Gói có hiệu lực khi TrustBook xác nhận đủ tiền, thường dưới 2 giờ trong giờ làm việc.',
      'Hết hạn, sổ chuyển sang chỉ đọc và còn xem, xuất được 30 ngày. Gia hạn trong thời gian này để giữ dữ liệu và ghi sổ tiếp.'
    ]
  }
}

// Which help page a screen points to.
export function topicFor(path) {
  const p = String(path || '')
  if (p.startsWith('/nhap/') || p.startsWith('/portal/documents') || p.startsWith('/portal/voucher-') || p.startsWith('/portal/drafts')) return 'chung-tu'
  if (p.startsWith('/portal/opening')) return 'so-du-dau-ky'
  if (p.startsWith('/portal/periods')) return 'khoa-so'
  if (p.startsWith('/dm-') || p === '/portal/partners' || p === '/portal/items' || p === '/portal/assets') return 'danh-muc'
  if (p.startsWith('/portal/reports') || p.startsWith('/portal/tax-reports') || p.startsWith('/portal/trial') || p.startsWith('/portal/balance') || p.startsWith('/portal/share')) return 'bao-cao'
  if (p.startsWith('/portal/people') || p.startsWith('/portal/units')) return 'nguoi-dung'
  if (p.startsWith('/portal/service')) return 'goi-dich-vu'
  if (p.startsWith('/dashboard') || p === '/') return 'bat-dau'
  return ''
}
