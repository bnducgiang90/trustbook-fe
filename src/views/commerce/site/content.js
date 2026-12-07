// Copy for the public TrustBook pages. Written to UI spec section 11:
// no em/en dashes, arrows or middle dots, no filler words. Checked by tests/unit/site-copy.spec.js.

export const plans = [
  {
    key: 'Mini', icon: 'household', audience: 'Hộ kinh doanh', slug: 'ho-kinh-doanh', unitNoun: 'hộ', consult: false,
    desc: 'Ghi thu chi, mua bán hằng ngày và biết hộ còn bao nhiêu tiền.',
    features: ['Sổ thu chi, mua bán viết theo cách chủ hộ dùng', 'Không cần nhập Nợ, Có', 'Tự làm hoặc mời kế toán, đại lý'],
    link: 'Xem giải pháp cho hộ kinh doanh'
  },
  {
    key: 'Basic', icon: 'document', audience: 'Doanh nghiệp nhỏ và vừa', slug: 'doanh-nghiep-nho-va-vua', unitNoun: 'đơn vị', consult: false,
    desc: 'Hóa đơn, chứng từ, sổ và báo cáo trong một quy trình có duyệt.',
    features: ['Lập chứng từ từ hóa đơn, duyệt rồi mới ghi sổ', 'Công nợ, kho, tài sản và đối chiếu sổ', 'Từ báo cáo mở lại chứng từ gốc'],
    link: 'Xem giải pháp cho doanh nghiệp nhỏ và vừa'
  },
  {
    key: 'Pro', icon: 'structure', audience: 'Doanh nghiệp lớn và tập đoàn', slug: 'doanh-nghiep-lon', unitNoun: 'đơn vị', consult: true,
    desc: 'Nhiều pháp nhân, chi nhánh và phân quyền theo từng đơn vị.',
    features: ['Công ty mẹ, công ty con và chi nhánh', 'Người lập, người duyệt riêng ở từng đơn vị', 'Xem tiến độ ghi sổ của từng đơn vị'],
    link: 'Xem giải pháp cho doanh nghiệp lớn và tập đoàn'
  },
  {
    key: 'Partner', icon: 'people', audience: 'Đại lý kế toán và thuế', slug: 'dai-ly-ke-toan', unitNoun: 'khách hàng', consult: true,
    desc: 'Làm sổ cho nhiều khách hàng trong phạm vi được ủy quyền.',
    features: ['Danh sách khách và người phụ trách từng khách', 'Thiết lập riêng theo loại hình của khách', 'Gửi hồ sơ cho đúng đại diện khách'],
    link: 'Xem giải pháp cho đại lý kế toán và thuế'
  }
]

// Comparison rows. kind: inc (Bao gồm), quote (báo giá riêng hoặc có hạn mức), no (chưa cung cấp), pending (chưa chốt), text.
const all = (t, kind) => [0, 1, 2, 3].map(() => ({ t, kind }))
export const compareGroups = [
  { name: 'Quy mô', rows: [
    { label: 'Đối tượng', cells: plans.map(p => ({ t: p.audience, kind: 'text' })) },
    { label: 'Đơn vị kế toán', limit: 'units' },
    { label: 'Người dùng', limit: 'seats' }
  ] },
  { name: 'Nghiệp vụ và kiểm soát', rows: [
    { label: 'Nhập giao dịch', cells: [{ t: 'Mẫu đơn giản', kind: 'text' }, { t: 'Theo nghiệp vụ kế toán', kind: 'text' }, { t: 'Theo nghiệp vụ kế toán', kind: 'text' }, { t: 'Theo loại hình khách hàng', kind: 'text' }] },
    { label: 'Xử lý chứng từ', cells: [{ t: 'Chủ hộ tự làm hoặc phối hợp kế toán', kind: 'text' }, { t: 'Người lập, người duyệt, người ghi sổ', kind: 'text' }, { t: 'Phân vai theo đơn vị', kind: 'text' }, { t: 'Phân công theo khách hàng', kind: 'text' }] }
  ] },
  { name: 'Báo cáo và dữ liệu', rows: [
    { label: 'Báo cáo và lịch báo cáo', cells: [{ t: 'Mẫu cho hộ kinh doanh', kind: 'text' }, { t: 'Báo cáo tài chính, báo cáo thuế, lịch báo cáo', kind: 'text' }, { t: 'Theo từng đơn vị', kind: 'text' }, { t: 'Theo từng khách hàng', kind: 'text' }] },
    { label: 'Báo cáo hợp nhất có loại trừ', cells: [{ t: 'Chưa cung cấp', kind: 'no' }, { t: 'Chưa cung cấp', kind: 'no' }, { t: 'Cần triển khai thêm', kind: 'quote' }, { t: 'Theo phạm vi thỏa thuận', kind: 'quote' }] },
    { label: 'Mở chứng từ gốc từ báo cáo', cells: all('Bao gồm', 'inc') },
    { label: 'Xuất dữ liệu của bạn', cells: all('Bao gồm', 'inc') }
  ] },
  { name: 'Triển khai và hỗ trợ', rows: [
    { label: 'Dung lượng và thời gian lưu', cells: all('Chưa chốt', 'pending') },
    { label: 'Hình thức hỗ trợ', cells: all('Chưa chốt', 'pending') },
    { label: 'Triển khai', cells: [{ t: 'Tự thiết lập', kind: 'inc' }, { t: 'Tự thiết lập', kind: 'inc' }, { t: 'Báo giá riêng phần đặc thù', kind: 'quote' }, { t: 'Báo giá riêng phần đặc thù', kind: 'quote' }] },
    { label: 'Chuyển dữ liệu, tích hợp riêng', cells: all('Báo giá riêng', 'quote') }
  ] },
  { name: 'Chi phí khác', rows: [
    { label: 'Thuế', cells: all('Chưa chốt, đang tính 0 ₫', 'pending') }
  ] }
]

export const pricingFaqs = [
  { q: 'Trả trước 6 hoặc 12 tháng được giảm bao nhiêu?', a: 'Trả trước 6 tháng giảm 5%, 12 tháng giảm 10% trên thuê bao cơ sở. Mức giảm không áp dụng cho phí triển khai hay phí bên thứ ba.' },
  { q: 'Giá mỗi tháng có phải số tiền trả ngay không?', a: 'Không. Bạn thanh toán trước cả kỳ. Số tiền phải trả ngay ghi dưới giá mỗi tháng của từng gói.' },
  { q: 'Giá và thuế trên trang đã áp dụng để bán thật chưa?', a: 'Khi trang còn dải "Giá minh họa" thì chưa. Thuế đang tính 0 ₫ cho tới khi bộ phận tài chính xác nhận cách tính.' },
  { q: 'Phí triển khai và tích hợp có nằm trong giá gói không?', a: 'Không. Chuyển dữ liệu, thiết lập nhiều đơn vị và tích hợp riêng có báo giá và nghiệm thu riêng.' },
  { q: 'Khi nào bắt đầu tính thời gian sử dụng?', a: 'Từ lúc dịch vụ sẵn sàng sau khi đã nhận đủ tiền, không tính từ lúc tạo đơn.' }
]

export const homeFaqs = [
  { q: 'TrustBook Cloud dùng cho những ai?', a: 'Hộ kinh doanh, doanh nghiệp nhỏ và vừa, doanh nghiệp lớn và tập đoàn, đại lý kế toán và thuế. Mỗi nhóm có gói và cách thiết lập riêng.' },
  { q: 'Tôi có thể tự làm hoặc mời kế toán cùng làm không?', a: 'Có. Chủ hộ hoặc chủ doanh nghiệp mời kế toán, đại lý vào sổ theo quyền. Người được mời không phải mua thêm gói.' },
  { q: 'Có quản lý nhiều đơn vị kế toán được không?', a: 'Gói Pro quản lý nhiều đơn vị và phân quyền theo đơn vị. Gói Partner quản lý nhiều khách hàng theo phạm vi ủy quyền.' },
  { q: 'Dữ liệu của tôi có xuất ra được không?', a: 'Có. Gói nào cũng cho xuất dữ liệu, kể cả trong thời gian xuất dữ liệu sau khi hết hạn theo chính sách đã công bố.' }
]

export const workflow = [
  { t: 'Hóa đơn', d: 'Nhận XML, kiểm MST và hóa đơn trùng' },
  { t: 'Chứng từ', d: 'Lập nháp từ hóa đơn, gợi ý định khoản' },
  { t: 'Duyệt', d: 'Người duyệt khác người lập, trả lại có lý do' },
  { t: 'Ghi sổ', d: 'Chỉ chứng từ đã duyệt mới vào sổ' },
  { t: 'Báo cáo', d: 'Mở từng chỉ tiêu về chứng từ nguồn' }
]

// Solution pages, one per slug. Content from onboarding_monetization_trusted_book.md sections 3.1 and 6.2.
export const audiencePages = {
  'ho-kinh-doanh': {
    plan: 'Mini', title: 'Hộ kinh doanh',
    need: 'Biết mỗi tháng thu bao nhiêu, chi bao nhiêu mà không phải học định khoản.',
    result: 'một khoản thu chi thật được ghi và thấy ngay số còn lại của hộ.',
    steps: [
      { t: 'Khai thông tin hộ', d: 'Tên hộ, mã số thuế, ngày bắt đầu ghi sổ.' },
      { t: 'Chọn cách làm', d: 'Tự ghi hoặc mời kế toán, đại lý vào sổ.' },
      { t: 'Ghi giao dịch đầu tiên', d: 'Khoản thu, khoản chi, mua hoặc bán bằng mẫu đơn giản.' }
    ],
    roles: [
      { t: 'Chủ hộ', d: 'Ghi thu chi, xem số còn lại theo tháng.' },
      { t: 'Kế toán hoặc đại lý được mời', d: 'Kiểm tra số liệu, chuẩn bị hồ sơ kê khai.' }
    ],
    faqs: [
      { q: 'Tôi không biết kế toán có dùng được không?', a: 'Được. Mẫu nhập của gói Mini không hỏi Nợ, Có. Hệ thống tự kiểm số phía sau.' },
      { q: 'Có làm được hồ sơ kê khai cho hộ không?', a: 'Có mẫu báo cáo cho hộ kinh doanh. Phạm vi kê khai cụ thể ghi trong hợp đồng.' }
    ]
  },
  'doanh-nghiep-nho-va-vua': {
    plan: 'Basic', title: 'Doanh nghiệp nhỏ và vừa',
    need: 'Có người lập, người duyệt, và báo cáo lấy số từ chứng từ đã ghi sổ.',
    result: 'chứng từ đầu tiên được duyệt, ghi sổ và mở lại được từ báo cáo.',
    steps: [
      { t: 'Mở đơn vị và sổ', d: 'Chọn chế độ kế toán và năm tài chính.' },
      { t: 'Danh mục và số dư đầu kỳ', d: 'Tài khoản, khách hàng, nhà cung cấp, hàng hóa.' },
      { t: 'Mời người làm', d: 'Người lập, người duyệt, người ghi sổ.' },
      { t: 'Chứng từ đầu tiên', d: 'Lập từ hóa đơn, gửi duyệt, ghi sổ.' },
      { t: 'Xem kết quả', d: 'Sổ cái, công nợ, báo cáo và chứng từ gốc.' }
    ],
    roles: [
      { t: 'Người lập', d: 'Lập chứng từ nháp từ hóa đơn.' },
      { t: 'Người duyệt', d: 'Duyệt hoặc trả lại có lý do.' },
      { t: 'Người ghi sổ', d: 'Ghi sổ chứng từ đã duyệt.' },
      { t: 'Kế toán trưởng', d: 'Đối chiếu, khóa kỳ, lập báo cáo.' }
    ],
    faqs: [
      { q: 'Thiếu người duyệt thì sao?', a: 'Hệ thống hướng dẫn phân công. Người lập không tự duyệt được chứng từ của mình.' },
      { q: 'Kỳ đã khóa có sửa được không?', a: 'Không ghi thêm vào kỳ đã khóa. Muốn điều chỉnh phải mở lại kỳ theo quyền.' }
    ]
  },
  'doanh-nghiep-lon': {
    plan: 'Pro', title: 'Doanh nghiệp lớn', group: true,
    need: 'Nhiều đơn vị hạch toán, mỗi đơn vị có người phụ trách và quyền riêng.',
    result: 'một đơn vị chạy thử xong một kỳ kế toán, quản trị xem được quyền và tiến độ.',
    steps: [
      { t: 'Xác định cấu trúc', d: 'Pháp nhân, chi nhánh, đơn vị hạch toán.' },
      { t: 'Chốt phạm vi', d: 'Gói, hợp đồng và phần triển khai riêng nếu có.' },
      { t: 'Chọn đơn vị chạy thử', d: 'Một đơn vị đi hết một kỳ trước.' },
      { t: 'Lập ma trận quyền', d: 'Ai lập, ai duyệt, ai ghi sổ ở từng đơn vị.' },
      { t: 'Nghiệm thu rồi mở rộng', d: 'Đối chiếu kết quả chạy thử trước khi thêm đơn vị.' }
    ],
    roles: [
      { t: 'Quản trị', d: 'Dựng cấu trúc và cấp quyền.' },
      { t: 'Kế toán đơn vị', d: 'Lập và ghi sổ trong đơn vị được giao.' },
      { t: 'Người duyệt từng cấp', d: 'Duyệt theo phạm vi đơn vị.' },
      { t: 'Giám đốc tài chính', d: 'Xem tiến độ ghi sổ của các đơn vị.' }
    ],
    faqs: [
      { q: 'Có báo cáo hợp nhất có loại trừ không?', a: 'Cần triển khai thêm theo phạm vi riêng. Bộ phận tư vấn báo giá sau khi xem cấu trúc của bạn.' },
      { q: 'Người ở đơn vị này có xem được số đơn vị khác không?', a: 'Không. Quyền đọc, sửa theo từng đơn vị được giao.' }
    ]
  },
  'tap-doan': {
    plan: 'Pro', title: 'Tập đoàn', group: true,
    need: 'Công ty mẹ, công ty con và chi nhánh, cần theo dõi tiến độ ghi sổ từng nơi.',
    result: 'một đơn vị chạy thử xong một kỳ kế toán, quản trị xem được quyền và tiến độ.',
    steps: [
      { t: 'Xác định cấu trúc', d: 'Công ty mẹ, công ty con, chi nhánh.' },
      { t: 'Chốt phạm vi', d: 'Gói, hợp đồng và phần triển khai riêng nếu có.' },
      { t: 'Chọn đơn vị chạy thử', d: 'Một đơn vị đi hết một kỳ trước.' },
      { t: 'Lập ma trận quyền', d: 'Ai lập, ai duyệt, ai ghi sổ ở từng đơn vị.' },
      { t: 'Nghiệm thu rồi mở rộng', d: 'Đối chiếu kết quả chạy thử trước khi thêm đơn vị.' }
    ],
    roles: [
      { t: 'Quản trị tập đoàn', d: 'Dựng cấu trúc và cấp quyền.' },
      { t: 'Kế toán công ty con', d: 'Lập và ghi sổ trong đơn vị được giao.' },
      { t: 'Người duyệt từng cấp', d: 'Duyệt theo phạm vi đơn vị.' },
      { t: 'Giám đốc tài chính', d: 'Xem tiến độ ghi sổ của các đơn vị.' }
    ],
    faqs: [
      { q: 'Có báo cáo hợp nhất có loại trừ không?', a: 'Cần triển khai thêm theo phạm vi riêng. Bộ phận tư vấn báo giá sau khi xem cấu trúc của bạn.' },
      { q: 'Gói Pro có bao nhiêu đơn vị?', a: 'Hạn mức đơn vị và người dùng ghi trên bảng giá. Cần thêm thì gửi yêu cầu tư vấn.' }
    ]
  },
  'dai-ly-ke-toan': {
    plan: 'Partner', title: 'Đại lý kế toán và thuế',
    need: 'Làm sổ cho nhiều khách, mỗi khách một phạm vi ủy quyền và một người phụ trách.',
    result: 'hồ sơ đầu tiên của khách được hoàn thành và gửi đúng đại diện khách.',
    steps: [
      { t: 'Tạo không gian đại lý', d: 'Thông tin đại lý là bên mua dịch vụ.' },
      { t: 'Thêm khách đầu tiên', d: 'Nhận ủy quyền và xác nhận cấu hình của khách.' },
      { t: 'Giao người phụ trách', d: 'Mỗi khách có kế toán phụ trách riêng.' },
      { t: 'Xử lý hồ sơ', d: 'Hóa đơn, chứng từ, sổ và báo cáo của khách.' },
      { t: 'Gửi cho đúng người', d: 'Chia sẻ hồ sơ cho đại diện khách được chỉ định.' }
    ],
    roles: [
      { t: 'Quản lý đại lý', d: 'Thêm khách, phân công nhân viên.' },
      { t: 'Kế toán phụ trách', d: 'Xử lý hồ sơ của khách được giao.' },
      { t: 'Đại diện khách', d: 'Nhận hồ sơ và báo cáo của doanh nghiệp mình.' }
    ],
    faqs: [
      { q: 'Khách này có thấy dữ liệu khách khác không?', a: 'Không. Danh sách, báo cáo, liên kết chia sẻ và bản xuất đều theo từng khách.' },
      { q: 'Khách muốn tự mua và tự quản sổ thì sao?', a: 'Có quy trình bàn giao sổ sang không gian của khách, kèm thu hồi quyền cũ.' }
    ]
  }
}
