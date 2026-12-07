"""Read the local test mailbox. Mail now goes through the queue, so wait for it instead of reading once."""
import re
import time

from local_uat import connect, settings

SUBJECTS = {
    'E01': 'Mã xác thực TrustBook', 'E02': 'Đặt lại mật khẩu TrustBook', 'E03': 'Chào mừng bạn đến với TrustBook',
    'E04': 'Mật khẩu TrustBook đã được thay đổi', 'E05': 'thông tin chuyển khoản', 'E06': 'sắp hết hạn thanh toán',
    'E07': 'đã hết hạn', 'E08': 'Đã nhận thông tin chuyển khoản', 'E09': 'đã nhận một phần thanh toán',
    'E10': 'Thanh toán thành công', 'E11': 'Chưa xác nhận được thanh toán', 'E12': 'Đã nhận yêu cầu mở sổ',
    'E13': 'mở sổ', 'E14': 'Hóa đơn điện tử', 'E16': 'mời bạn tham gia', 'E17': 'Báo giá đổi gói', 'E18': 'Đang kiểm tra giao dịch',
    'I01': 'Vận hành:'}


def mails(address, template=None, after=None):
    """Mails stored for an address, oldest first, as dicts with id, subject, body, html and inline."""
    sql = 'select id,subject,body,html,inline,received_at from uat_provider.mail where recipient=%s'
    args = [address.lower()]
    if after is not None:
        sql += ' and id>%s'
        args.append(after)
    if template:
        sql += ' and position(%s in coalesce(subject,\'\'))>0'
        args.append(SUBJECTS[template])
    with connect(settings()) as db:
        rows = db.execute(sql + ' order by id', args).fetchall()
    return [dict(zip(('id', 'subject', 'body', 'html', 'inline', 'at'), r)) for r in rows]


def last_id():
    with connect(settings()) as db:
        return db.execute('select coalesce(max(id),0) from uat_provider.mail').fetchone()[0]


def wait_mail(address, template=None, after=None, timeout=20):
    deadline = time.monotonic() + timeout
    while True:
        found = mails(address, template, after)
        if found:
            return found[-1]
        if time.monotonic() > deadline:
            raise TimeoutError(f'No {template or "mail"} for {address} after {timeout}s')
        time.sleep(0.5)


def otp(body):
    match = re.search(r'(?<!\d)\d{6}(?!\d)', body)
    assert match, 'Mail contains a 6-digit code'
    return match.group(0)


def request_code(http, address, purpose='signup'):
    """Ask for a code and return it from the mailbox. Waits for the queued mail."""
    before = last_id()
    http('POST', '/commerce/registration/code', data={'email': address, 'purpose': purpose})
    return otp(wait_mail(address, after=before)['body'])


def register(http, address, name, password, **extra):
    """New buyer account through the mailed 6-digit code, with the required consent."""
    code = request_code(http, address)
    http('POST', '/commerce/registration/confirm', data=dict(email=address, code=code, name=name, password=password, terms=True, **extra))
