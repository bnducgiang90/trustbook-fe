<template>
  <section class="svc-faq" aria-labelledby="svc-faq-title">
    <h3 id="svc-faq-title">Câu hỏi thường gặp về thanh toán</h3>
    <details>
      <summary>Tôi chuyển sai nội dung thì sao?</summary>
      <p>Bấm "Tôi đã chuyển khoản" và đính kèm ảnh biên lai. Chúng tôi đối chiếu theo số tiền, thời điểm và tài khoản chuyển rồi ghi vào đúng đơn.</p>
    </details>
    <details>
      <summary>Tôi chuyển thiếu tiền?</summary>
      <p>Khoản đã chuyển được ghi vào đơn. Đơn hiện số còn thiếu và mã QR mới cho phần còn lại. Gói có hiệu lực khi đơn đủ tiền.</p>
    </details>
    <details>
      <summary>Tôi chuyển thừa tiền?</summary>
      <p>Chúng tôi ghi đủ số tiền của đơn và lập hồ sơ hoàn phần thừa về tài khoản đã chuyển. Bạn không cần gửi yêu cầu riêng.</p>
    </details>
    <details>
      <summary>Tôi cần hóa đơn cho công ty?</summary>
      <p>Hóa đơn điện tử được xuất theo thông tin bên mua trên đơn và gửi tới email hóa đơn sau khi đơn đã thanh toán. Cần sửa thông tin, gửi yêu cầu ở tab Hỗ trợ.</p>
    </details>
  </section>
</template>

<script>
// R8.9: answers to the usual payment questions, right below the transfer block.
export default { name: 'PaymentFaq' }
</script>

<style scoped>
.svc-faq { margin-top: 18px; padding-top: 12px; border-top: 1px solid var(--tb-line); }
.svc-faq h3 { margin: 0 0 6px; font-size: 15px; }
.svc-faq details { border-bottom: 1px solid var(--tb-line); }
.svc-faq summary { padding: 10px 0; cursor: pointer; font-weight: 600; min-height: 24px; }
.svc-faq p { margin: 0 0 10px; color: var(--tb-muted); line-height: 1.55; }
</style>
