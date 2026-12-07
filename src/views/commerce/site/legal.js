// Draft legal copy (BA spec G08, G25). Written from onboarding_monetization_trusted_book.md sections 5, 7, 9 and 11.
// Must be reviewed by legal counsel before launch; the page shows a "draft" label until then.
export const documents = {
  terms: {
    title: 'Điều khoản sử dụng',
    updated: '07/12/2026',
    sections: [
      { h: 'Phạm vi', p: ['Điều khoản này áp dụng cho việc sử dụng TrustBook Cloud qua trang web và ứng dụng. Hợp đồng dịch vụ của từng đơn hàng ghi gói, hạn mức, thời hạn và giá đã chấp thuận; khi hợp đồng và điều khoản này khác nhau, hợp đồng của đơn hàng được áp dụng.'] },
      { h: 'Tài khoản và không gian làm việc', p: ['Mỗi tài khoản đăng nhập có thể là thành viên của nhiều không gian làm việc. Chủ không gian và người quản lý thanh toán được tạo đơn, xem hợp đồng, hóa đơn và gia hạn. Người được mời làm kế toán không mặc nhiên có quyền mua, hủy hay đổi gói.', 'Bạn giữ bí mật mật khẩu của mình và báo cho chúng tôi khi nghi ngờ tài khoản bị dùng trái phép.'] },
      { h: 'Đơn hàng và thanh toán', p: ['Giá, chu kỳ, thuế và phiên bản hợp đồng được chốt trong đơn khi bạn chấp thuận. Đơn chờ thanh toán có hạn 24 giờ. Thay đổi bảng giá sau đó không sửa đơn đã chấp thuận.', 'Tiền chỉ được ghi nhận khi ngân hàng hoặc cổng thanh toán xác nhận. Khoản chuyển thiếu, thừa, trùng, sai nội dung hoặc đến sau khi đơn hết hạn được đưa vào đối soát và không tự cộng thời gian sử dụng.'] },
      { h: 'Thời gian sử dụng và gia hạn', p: ['Thời gian sử dụng bắt đầu khi dịch vụ sẵn sàng sau khi đã nhận đủ tiền. Gia hạn trước hạn nối tiếp kỳ cũ. Gia hạn sau hạn bắt đầu từ lúc quyền được khôi phục.', 'Đổi gói giữa kỳ thực hiện qua yêu cầu và báo giá. Hạ gói có hiệu lực từ kỳ tiếp theo.'] },
      { h: 'Khi hết hạn', p: ['Sau ngày hết hạn, không gian chuyển sang chế độ chỉ đọc: tạm dừng ghi mới, ghi sổ và tác vụ chạy nền. Bạn vẫn đăng nhập, mở trang thanh toán, gia hạn và xuất dữ liệu trong thời gian xuất dữ liệu ghi trong hợp đồng.'] },
      { h: 'Dữ liệu của bạn', p: ['Dữ liệu kế toán bạn nhập thuộc về đơn vị kế toán của bạn. Gói nào cũng cho xuất dữ liệu. Cách lưu giữ và xử lý dữ liệu ghi trong Chính sách dữ liệu.'] },
      { h: 'Hỗ trợ và khiếu nại', p: ['Yêu cầu đối soát, hoàn tiền, điều chỉnh hóa đơn và bàn giao được gửi trong trang Gói dịch vụ và thanh toán. Mỗi yêu cầu có mã, trạng thái và lịch sử xử lý.'] }
    ]
  },
  data: {
    title: 'Chính sách dữ liệu',
    updated: '07/12/2026',
    sections: [
      { h: 'Ba nhóm dữ liệu', p: ['Dữ liệu nghiệp vụ: chứng từ, sổ, báo cáo, tệp đính kèm của đơn vị kế toán. Hồ sơ thương mại: hợp đồng, đơn hàng, giao dịch và hóa đơn dịch vụ. Dữ liệu cá nhân: thông tin tài khoản và liên hệ.', 'Mỗi nhóm có mục đích và thời gian lưu riêng; hết thuê bao không có nghĩa là xóa mọi nhóm cùng lúc.'] },
      { h: 'Ai được xem', p: ['Người dùng chỉ thấy dữ liệu của đơn vị được giao. Đại diện khách của đại lý chỉ thấy hồ sơ của khách mình. Máy chủ kiểm tra quyền ở mọi thao tác, kể cả khi gọi thẳng vào hệ thống.'] },
      { h: 'Sau khi hết hạn', p: ['Không gian chuyển sang chỉ đọc. Trong thời gian xuất dữ liệu ghi trong hợp đồng, người có quyền vẫn xuất được toàn bộ dữ liệu nghiệp vụ. Sau thời gian đó, dữ liệu được xử lý theo hợp đồng và nghĩa vụ pháp luật áp dụng.', 'Việc bảo quản tài liệu kế toán theo thời hạn luật định là trách nhiệm của đơn vị kế toán. Hãy xuất và lưu bản sao trước khi hết thời gian xuất dữ liệu.'] },
      { h: 'Hồ sơ thương mại', p: ['Hợp đồng, đơn hàng, giao dịch và hóa đơn dịch vụ được lưu theo nghĩa vụ tương ứng, với quyền truy cập hạn chế, kể cả khi không gian đã hết hạn.'] },
      { h: 'Dữ liệu cá nhân', p: ['Chúng tôi dùng thông tin tài khoản để xác thực, gửi thông báo dịch vụ và hỗ trợ. Thư khuyến mãi chỉ gửi khi bạn chọn nhận; bạn có thể ngừng nhận bất cứ lúc nào. Bạn có thể yêu cầu xem, sửa hoặc xóa dữ liệu cá nhân, trừ phần phải giữ theo pháp luật.'] },
      { h: 'Sao lưu và yêu cầu xóa', p: ['Bản sao lưu được quay vòng theo lịch. Dữ liệu đã xóa khỏi hệ thống chính có thể còn trong bản sao lưu cho tới hết vòng quay, và không được khôi phục lại khi đã có yêu cầu xóa hợp lệ.'] }
    ]
  }
}
