"""Mail queue and templates on the local environment (spec R5, R6.7, acceptance T15, T16)."""
import re
import runpy
import time
from pathlib import Path

from local_uat import connect, settings
from uat_mail import last_id, mails, wait_mail

books = runpy.run_path(str(Path(__file__).with_name('local-books.py')))
http, login = books['http'], books['login']
BANNED_CHARS = re.compile('[\u2014\u2013\u2212\u2192\u00b7\u201c\u201d]')
banned = [l.strip().lower() for l in (Path(__file__).parents[1] / 'unit/site-copy-banned.txt').read_text('utf-8').splitlines()
          if l.strip() and not l.startswith('#')]


def main():
    operator = login('account_e2e')
    templates = http('GET', '/commerce/ops/mail/templates', operator)
    codes = [t['code'] for t in templates]
    assert len(codes) == 20 and codes[0] == 'E01' and 'I01' in codes, codes
    buyer = login('client-a@example.test')
    http('GET', '/commerce/ops/mail/templates', buyer, expect=(403,))
    # T16: every template renders with sample data and follows the copy rules.
    for code in codes:
        p = http('POST', '/commerce/ops/mail/preview', operator, data={'template': code})
        assert p['subject'] and len(p['subject']) < 70, (code, p['subject'])
        assert len(p['text']) > 80 and 'Chào ' in p['text'], code
        visible = re.sub(r'<[^>]+>', ' ', p['html'])
        for part in (p['subject'], p['preheader'], p['text'], visible):
            assert not BANNED_CHARS.search(part), (code, BANNED_CHARS.search(part))
            assert not [w for w in banned if w in part.lower()], (code, [w for w in banned if w in part.lower()])
        assert '<script' not in p['html'] and 'cid:logo' in p['html'], code
    with connect(settings()) as db:
        email = db.execute("select lower(email) from public.k_users where username='account_e2e'").fetchone()[0]
    # Test mail reaches the operator's own address, with the logo and the QR as inline images.
    before = last_id()
    sent = http('POST', '/commerce/ops/mail/test', operator, data={'template': 'E05'})
    assert sent['to'].lower() == email
    mail = wait_mail(email, 'E05', before)
    assert mail['inline'] == 2 and 'TB123456' in mail['body'] and 'cid:qr' in mail['html'], mail['inline']
    # T15: a temporary SMTP failure is retried; the mail arrives exactly once. The failure hits the next mail
    # to the operator's address, which may be a test mail or a service notice of one of the operator's spaces.
    with connect(settings()) as db:
        base = db.execute('select coalesce(max(id),0) from commerce.mail_outbox').fetchone()[0]
        db.execute('insert into uat_provider.smtp_fail_once values(%s) on conflict do nothing', (email,))
    before = last_id()
    http('POST', '/commerce/ops/mail/test', operator, data={'template': 'G00'})
    deadline = time.monotonic() + 40
    row = None
    while time.monotonic() < deadline and not row:
        with connect(settings()) as db:
            row = db.execute("""select id,template,attempts,state from commerce.mail_outbox
                where recipient=%s and id>%s and last_error like '%%451%%' order by id limit 1""", (email, base)).fetchone()
        time.sleep(1)
    assert row and row[2] == 1 and row[3] == 'queued', row
    status = http('GET', '/commerce/ops/mail/status', operator)
    assert status['dailyLimit'] > 0 and '451' in (status['lastError'] or ''), status
    deadline = time.monotonic() + 100
    while time.monotonic() < deadline:
        with connect(settings()) as db:
            state = db.execute('select state,attempts from commerce.mail_outbox where id=%s', (row[0],)).fetchone()
        if state[0] == 'sent':
            break
        time.sleep(2)
    assert state == ('sent', 2), state
    with connect(settings()) as db:
        subject = db.execute('select subject from uat_provider.mail where recipient=%s and id>%s order by id desc limit 1', (email, before)).fetchone()
        assert subject
        assert db.execute('select count(*) from uat_provider.mail where recipient=%s and id>%s and subject=%s', (email, before, subject[0])).fetchone()[0] == 1
        assert db.execute("select count(*) from commerce.ops_log where action='mail.test'").fetchone()[0] >= 2
    print('PASS T15 T16: 20 templates within copy rules, test mail with logo and QR, one delivery after a temporary SMTP failure')


if __name__ == '__main__':
    main()
