"""BA spec wave 4 (G14, G15, G17, G19) on qn_acc 5433: duplicate invoice at submit, duplicate asset code,
voucher history reachable by header, opening balance check, and the unit access audit log."""
import os
import runpy
import sys
import time
import uuid
from pathlib import Path

lib = runpy.run_path(str(Path(__file__).with_name('local-books.py')))
http, login, view = lib['http'], lib['login'], lib['view']
BASIC = '9900000001'
ROOTS = [Path(__file__).resolve().parents[3] / 'klktaccouting-v2', Path(__file__).resolve().parents[2],
         Path(os.environ.get('LOCALAPPDATA', '.')) / 'TrustBook']


def voucher(number, title):
    return {'id': str(uuid.uuid4()), 'kind': 'chungtughiso', 'day': '2026-12-07', 'title': title,
            'payload': {'currency': 'VND', 'entries': [{'debit': '156', 'credit': '331', 'amount': '1000'}],
                        'invoiceIn': [{'soHoaDon': number, 'maSoThue': '9900007777', 'kyHieu': 'K26DUP', 'ngayHoaDon': '2026-12-07',
                                       'tienHang': '1000', 'tongTien': '1000'}]}}


def audit_lines():
    # run-portal.py starts its own backend and leaves a log in the repo; read the one the live stack writes to.
    logs = [path for root in ROOTS if root.exists() for path in root.rglob('access-audit.log')]
    if not logs:
        return []
    return max(logs, key=lambda path: path.stat().st_mtime).read_text(encoding='utf-8', errors='replace').splitlines()


def main():
    owner = login('account_e2e')
    number = 'D' + uuid.uuid4().hex[:8].upper()

    # G14: the second voucher carrying the same invoice is refused at submit, naming the first one.
    first = voucher(number, 'UAT hóa đơn trùng lần 1 ' + number)
    http('POST', '/portal/voucher-reviews', owner, BASIC, first)
    refused = http('POST', '/portal/voucher-reviews', owner, BASIC, voucher(number, 'UAT hóa đơn trùng lần 2 ' + number), expect=(409,))
    assert 'chờ duyệt' in refused['message'] and number in refused['message'], refused
    # Resubmitting the first voucher itself is not a duplicate of itself.
    http('POST', '/portal/voucher-reviews', owner, BASIC, first)

    # G14: an asset card code already used in the unit is refused before the legacy procedure runs.
    taken = http('POST', '/dm/upsert', owner, BASIC, {'table_code': 'tbldmtaisan', 'ma_taisan': 'UATTS01', 'ten_taisan': 'Trùng mã'}, expect=(409,))
    assert 'Mã tài sản' in taken['errorMessage']

    # G15: a posted voucher is reachable from its header with its history.
    queue = http('GET', '/portal/voucher-reviews', login('commerce_reviewer'), BASIC)
    posted = [r for r in queue if r['state'] == 'posted' and r['header_id']]
    assert posted and all('"post"' in r['history'] for r in posted[:3]), 'posted vouchers keep their history'

    # G17: the sample Basic book is known to be unbalanced; the check reports the leaf total.
    rows = view(owner, BASIC, 'openingcheck')
    assert any(r['account'] == 'Σ' for r in rows), rows

    # G19: cross-unit access writes allow and deny lines.
    before = len(audit_lines())
    # The agency accountant assigned to client A works from another home unit, so this is a cross-unit allow.
    http('GET', '/portal/dashboard', login('commerce_reviewer'), '9900001014')
    http('GET', '/portal/dashboard', login('client-b@example.test'), '9900001014', expect=(403,))
    time.sleep(1)
    lines = audit_lines()[before:]
    assert any('decision=allow' in l and 'unit=9900001014' in l for l in lines), lines[-5:]
    assert any('decision=deny' in l and 'unit=9900001014' in l and 'reason=no_unit_access' in l for l in lines), lines[-5:]
    print('PASS duplicate invoice refused at submit, duplicate asset code refused, posted history kept, opening check, access audit allow and deny')


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    main()
