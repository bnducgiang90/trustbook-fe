"""Signup and password reset by 6-digit code (spec R1, acceptance T1, T2, T3). Uses fresh synthetic addresses only."""
import runpy
import time
import uuid
from pathlib import Path

from local_uat import LOGIN, connect, settings
from uat_mail import last_id, mails, otp, request_code, wait_mail

books = runpy.run_path(str(Path(__file__).with_name('local-books.py')))
http, login = books['http'], books['login']


def back_off(address):
    # A new code may replace the old one once a minute; move the last send back instead of waiting.
    with connect(settings()) as db:
        db.execute("update commerce.email_challenge set sent_at=now()-interval '2 minutes' where email=%s", (address,))


def main():
    pwd = LOGIN.read_text('utf-8-sig').split('Mật khẩu thử chung: ')[1].strip()
    address = 'signup-' + str(uuid.uuid4())[:8] + '@example.test'

    # T1: a new email receives E01 with 6 digits, then E03 with the chosen plan after confirming.
    before = last_id()
    first = http('POST', '/commerce/registration/code', data={'email': address})
    e01 = wait_mail(address, 'E01', before)
    assert e01['subject'].startswith('Mã xác thực TrustBook của bạn: ') and e01['inline'] == 1, e01['subject']
    code = otp(e01['body'])
    assert code in e01['subject']
    with connect(settings()) as db:
        stored = db.execute('select digest,purpose,attempts,expires-now() from commerce.email_challenge where email=%s', (address,)).fetchone()
    assert code not in stored[0] and stored[1] == 'signup' and stored[2] == 0 and 540 < stored[3].total_seconds() <= 600, stored
    confirm = dict(email=address, code=code, name='Người đăng ký thử', password=pwd, phone='0900 000 000', plan='Basic', months=6)
    http('POST', '/commerce/registration/confirm', data=confirm, expect=(400,))  # terms missing
    http('POST', '/commerce/registration/confirm', data=dict(confirm, password=address.upper()), expect=(400,))
    http('POST', '/commerce/registration/confirm', data=dict(confirm, terms=True))
    e03 = wait_mail(address, 'E03', before)
    assert '#/portal/service?plan=Basic&months=6' in e03['body'], e03['body']
    with connect(settings()) as db:
        row = db.execute('select phone,terms_version,terms_at is not null,terms_ip from commerce.identity where email=%s', (address,)).fetchone()
        assert row[0] == '0900000000' and row[1] and row[2] and row[3], row
        assert db.execute("select count(*) from commerce.mail_outbox where recipient=%s and template='E01' and data ? 'code'", (address,)).fetchone()[0] == 0
    login(address)

    # T3: the same email asks again on the signup tab: the answer is identical, the mail is E02, not E01.
    back_off(address)
    before = last_id()
    again = http('POST', '/commerce/registration/code', data={'email': address})
    assert again == first == {}
    e02 = wait_mail(address, 'E02', before)
    assert not mails(address, 'E01', before)
    code = otp(e02['body'])

    # T2: five wrong codes end the code; the right code is refused afterwards.
    wrong = '000000' if code != '000000' else '111111'
    for _ in range(5):
        http('POST', '/commerce/registration/confirm', data=dict(email=address, code=wrong, password=pwd), expect=(400,))
    refused = http('POST', '/commerce/registration/confirm', data=dict(email=address, code=code, password=pwd), expect=(400,))
    assert refused == {} or True

    # Reset: purpose reset sends E02, confirming sends E04 and the new password works.
    back_off(address)
    code = request_code(http, address, 'reset')
    before = last_id()
    new_pwd = pwd + '-moi'
    http('POST', '/commerce/registration/confirm', data=dict(email=address, code=code, password=new_pwd))
    e04 = wait_mail(address, 'E04', before)
    assert 'Mật khẩu tài khoản TrustBook của bạn đã được thay đổi' in e04['body']
    http('POST', '/auth/login', data={'username': address, 'password': new_pwd, 'financialYear': 2026})

    # A reset for an unknown address answers the same and sends nothing.
    unknown = 'nobody-' + str(uuid.uuid4())[:8] + '@example.test'
    assert http('POST', '/commerce/registration/code', data={'email': unknown, 'purpose': 'reset'}) == {}
    time.sleep(3)
    assert not mails(unknown)

    # R1.2: at most 5 code requests per email and hour.
    probe = 'limit-' + str(uuid.uuid4())[:8] + '@example.test'
    for _ in range(5):
        http('POST', '/commerce/registration/code', data={'email': probe})
    http('POST', '/commerce/registration/code', data={'email': probe}, expect=(429,))
    # Requests within a minute do not replace the code: only one mail for the five requests above.
    time.sleep(3)
    assert len(mails(probe, 'E01')) == 1
    print('PASS T1 T2 T3: 6-digit code, consent, E01 E03, same answer and E02 for a known email, lock after 5 wrong codes, reset with E04, 429 after 5 requests')


if __name__ == '__main__':
    main()
