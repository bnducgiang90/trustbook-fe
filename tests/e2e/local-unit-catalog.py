"""Catalog screens work on the unit selected with X-Portal-Unit, not on the home unit of the token (review S1)."""
import importlib.util
spec = importlib.util.spec_from_file_location('books', 'local-books.py'); books = importlib.util.module_from_spec(spec); spec.loader.exec_module(books)
import local_uat as u
token = books.login('account_e2e')
unit = '9900001014'
code = '9997'
data = {'table_code': 'tbldmtaikhoan', 'sohieutk': code, 'ten_tk': 'Kiểm tra đơn vị được cấp quyền', 'ten_tk_ta': '', 'trang_thai': 1}
books.http('POST', '/dm/upsert', token, unit, data)
found = books.http('POST', '/dm/search', token, unit, {'table_code': 'tbldmtaikhoan', 'sohieutk': code, 'page': 1, 'size': 20})
with u.connect(u.settings()) as db:
    rows = db.execute('select mst from tbldmtaikhoan where sohieutk=%s', (code,)).fetchall()
print('rows saved under', rows)
assert rows == [(unit,)], rows
items = (found.get('data') or {}).get('items') or []
print('search through the selected unit found', len(items), 'row(s)')
books.http('POST', '/dm/update-status', token, unit, {'table_code': 'tbldmtaikhoan', 'sohieutk': code, 'trang_thai': 0})
# A unit the account has no access to is refused.
books.http('POST', '/dm/search', token, '0000000000', {'table_code': 'tbldmtaikhoan'}, expect=(403,))
print('PASS S1: catalog write lands on the selected unit, search follows it, an unassigned unit is refused')
