"""Plan descriptions in the database (PO 2026-12-07) on qn_acc 5433.
account_e2e proposes, commerce_reviewer publishes or rejects. The published text is restored at the end."""
import copy
import runpy
import sys
from pathlib import Path

quotes = runpy.run_path(str(Path(__file__).with_name('local-quotes.py')))
http, login, admin = quotes['http'], quotes['login'], quotes['admin']


def main():
    with admin() as db:
        for name, approve in (('account_e2e', False), ('commerce_reviewer', True)):
            db.execute("""insert into commerce.operator(user_id,name,can_approve) select u_id,%s,%s from k_users where username=%s
                          on conflict(user_id) do update set can_approve=excluded.can_approve""", (name, approve, name))
        # A proposal left over from an interrupted run would block this one.
        db.execute("update commerce.plan_copy set state='rejected',decision_note='Dọn sau lần chạy kiểm thử dở.' where state='proposed'")
    operator, reviewer = login('account_e2e'), login('commerce_reviewer')

    public = http('GET', '/commerce/plan-copy')
    original = public['content']
    assert [p['key'] for p in original['plans']] == ['Mini', 'Basic', 'Pro', 'Partner'], original
    http('GET', '/commerce/ops/plan-copy', expect=(401, 403))

    edited = copy.deepcopy(original)
    edited['plans'][0]['desc'] = 'Ghi thu chi, mua bán hằng ngày và biết hộ còn bao nhiêu tiền mặt.'
    edited['groups'][2]['rows'][2]['cells'][0]['t'] = 'Bao gồm, mở từ báo cáo'

    # Copy rules from UI spec section 11 and the proposal checks.
    bad = copy.deepcopy(edited)
    bad['plans'][1]['desc'] = 'Sổ · chứng từ'
    assert 'ký tự' in http('POST', '/commerce/ops/plan-copy', operator, data={'content': bad, 'note': 'Thử ký tự cấm'}, expect=(400,))['message']
    bad['plans'][1]['desc'] = 'Giải pháp toàn diện cho doanh nghiệp'
    assert 'cụm từ' in http('POST', '/commerce/ops/plan-copy', operator, data={'content': bad, 'note': 'Thử từ cấm'}, expect=(400,))['message']
    http('POST', '/commerce/ops/plan-copy', operator, data={'content': edited, 'note': 'abc'}, expect=(400,))
    http('POST', '/commerce/ops/plan-copy', operator, data={'content': original, 'note': 'Không đổi gì'}, expect=(400,))

    proposed = http('POST', '/commerce/ops/plan-copy', operator, data={'content': edited, 'note': 'Làm rõ mô tả gói Mini'})['version']
    http('POST', '/commerce/ops/plan-copy', reviewer, data={'content': edited, 'note': 'Đề xuất thứ hai'}, expect=(409,))
    http('POST', f'/commerce/ops/plan-copy/{proposed}/decide', operator, data={'approve': True}, expect=(409,))
    assert http('GET', '/commerce/plan-copy')['version'] == public['version'], 'a proposal is not public before approval'
    http('POST', f'/commerce/ops/plan-copy/{proposed}/decide', reviewer, data={'approve': True, 'note': 'Đã đọc lại'})
    live = http('GET', '/commerce/plan-copy')
    assert live['version'] == proposed and live['content']['plans'][0]['desc'].endswith('tiền mặt.'), live['version']

    # Reject needs a reason; the proposer may withdraw their own proposal.
    again = copy.deepcopy(edited)
    again['plans'][3]['features'][0] = 'Danh sách khách hàng và người phụ trách'
    rejected = http('POST', '/commerce/ops/plan-copy', operator, data={'content': again, 'note': 'Sửa tính năng Partner'})['version']
    http('POST', f'/commerce/ops/plan-copy/{rejected}/decide', reviewer, data={'approve': False, 'note': 'x'}, expect=(400,))
    http('POST', f'/commerce/ops/plan-copy/{rejected}/decide', reviewer, data={'approve': False, 'note': 'Chưa thống nhất với kinh doanh'})
    withdrawn = http('POST', '/commerce/ops/plan-copy', operator, data={'content': again, 'note': 'Gửi lại bản Partner'})['version']
    http('POST', f'/commerce/ops/plan-copy/{withdrawn}/decide', operator, data={'approve': False})
    states = {h['version']: h['state'] for h in http('GET', '/commerce/ops/plan-copy', reviewer)['history']}
    assert states[rejected] == 'rejected' and states[withdrawn] == 'rejected' and states[proposed] == 'published', states

    # Restore the text that was live before the test, through the same two-person flow.
    restore = http('POST', '/commerce/ops/plan-copy', operator, data={'content': original, 'note': 'Trả lại nội dung trước kiểm thử'})['version']
    http('POST', f'/commerce/ops/plan-copy/{restore}/decide', reviewer, data={'approve': True})
    assert http('GET', '/commerce/plan-copy')['content'] == original

    with admin() as db:
        actions = [r[0] for r in db.execute("select action from commerce.ops_log where action like 'plan_copy.%%' and ref in (%s,%s,%s,%s)",
                                               (str(proposed), str(rejected), str(withdrawn), str(restore))).fetchall()]
    for action in ('plan_copy.propose', 'plan_copy.publish', 'plan_copy.reject', 'plan_copy.withdraw'):
        assert action in actions, (action, actions)
    print(f'PASS mô tả gói: ký tự và từ cấm bị chặn, một đề xuất mở, không tự duyệt, xuất bản v{proposed}, từ chối cần lý do, rút đề xuất, trả lại v{restore}, nhật ký vận hành')


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    main()
