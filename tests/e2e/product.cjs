// Product completion, waves 2 to 4 (spec P3 to P10, P12 to P15) through the API of the disposable server.
const assert = require('node:assert/strict')
const net = require('node:net')
const crypto = require('node:crypto')
const zlib = require('node:zlib')
const { once } = require('node:events')
const { execFileSync } = require('node:child_process')

const env = process.env
const base = env.E2E_BASE_URL
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

// Loopback SMTP sink: keeps the plain text part of every mail.
function plainText(raw) {
  const boundaries = [...raw.matchAll(/boundary="?([^";\r\n]+)"?/gi)].map(m => m[1])
  const escape = b => b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const parts = boundaries.length ? raw.split(new RegExp('--(?:' + boundaries.map(escape).join('|') + ')')) : [raw]
  for (const part of parts) {
    const split = part.search(/\n\s*\n/)
    if (split < 0) continue
    const head = part.slice(0, split), body = part.slice(split).trim()
    if (!/content-type:\s*text\/plain/i.test(head)) continue
    if (/content-transfer-encoding:\s*base64/i.test(head)) return Buffer.from(body.replace(/\s+/g, ''), 'base64').toString('utf8')
    if (/content-transfer-encoding:\s*quoted-printable/i.test(head))
      return Buffer.from(body.replace(/=\r?\n/g, '').replace(/=([0-9A-F]{2})/gi, (m, h) => String.fromCharCode(parseInt(h, 16))), 'latin1').toString('utf8')
    return body
  }
  return ''
}
function sink() {
  const mails = []
  const server = net.createServer(socket => {
    socket.setEncoding('utf8'); socket.write('220 localhost ESMTP\r\n')
    let buffer = '', data = false, mail = '', to = ''
    socket.on('data', chunk => {
      buffer += chunk
      let end
      while ((end = buffer.indexOf('\r\n')) >= 0) {
        const line = buffer.slice(0, end); buffer = buffer.slice(end + 2)
        if (data && line !== '.') { mail += line + '\n'; continue }
        if (data) { data = false; mails.push({ to, text: plainText(mail) }); socket.write('250 accepted\r\n'); continue }
        if (/^RCPT TO:/i.test(line)) { to = line.replace(/^RCPT TO:\s*<?([^>]*)>?.*$/i, '$1').toLowerCase(); socket.write('250 ok\r\n') }
        else if (/^DATA$/i.test(line)) { data = true; mail = ''; socket.write('354 send mail\r\n') }
        else if (/^QUIT$/i.test(line)) socket.end('221 bye\r\n')
        else socket.write('250 localhost\r\n')
      }
    })
  })
  return { server, mails }
}
async function waitMail(mails, to, pattern) {
  for (let i = 0; i < 80; i++) {
    const found = mails.filter(m => m.to === to).map(m => m.text).find(t => pattern.test(t))
    if (found) return found
    await sleep(250)
  }
  throw new Error('No mail to ' + to + ' matching ' + pattern)
}

async function call(method, path, { token, body, unit, form, headers: extra } = {}) {
  const headers = { ...extra }
  if (token) headers.Authorization = 'Bearer ' + token
  if (unit) headers['X-Portal-Unit'] = unit
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const response = await fetch(base + '/api' + path, { method, headers, body: form || (body === undefined ? undefined : JSON.stringify(body)) })
  const type = response.headers.get('content-type') || ''
  const data = type.includes('json') ? await response.json() : type.startsWith('image/') ? Buffer.from(await response.arrayBuffer()) : await response.text()
  return { status: response.status, data, headers: response.headers }
}
async function login(username, password) {
  const r = await call('POST', '/auth/login', { body: { username, password } })
  assert.equal(r.status, 200, 'login ' + username + ': ' + JSON.stringify(r.data))
  return r.data
}

// A real PNG of a given size, built with zlib: rows of RGBA pixels, each row led by filter byte 0.
function png(width, height) {
  const chunk = (type, data) => {
    const head = Buffer.alloc(8); head.writeUInt32BE(data.length, 0); head.write(type, 4, 'ascii')
    const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(Buffer.concat([Buffer.from(type, 'ascii'), data])) >>> 0, 0)
    return Buffer.concat([head, data, crc])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 6
  const rows = Buffer.alloc((width * 4 + 1) * height)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const at = y * (width * 4 + 1) + 1 + x * 4
    rows[at] = 0x1B; rows[at + 1] = 0x2E; rows[at + 2] = 0x6E; rows[at + 3] = 255
  }
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(rows)), chunk('IEND', Buffer.alloc(0))])
}
function picture(bytes, name) {
  const form = new FormData()
  form.append('file', new Blob([bytes], { type: 'image/png' }), name)
  return form
}
// Same rounding as src/views/commerce/offers.js.
function quote(offer, months) {
  const gross = offer.monthly * months
  const net = gross - Math.floor((gross * ({ 1: 0, 6: 5, 12: 10 }[months]) + 50) / 100)
  return net + Math.floor(net / 10000) * offer.tax_bps + Math.floor(((net % 10000) * offer.tax_bps + 5000) / 10000)
}
// The statement goes through stdin: Windows passes -c arguments in the ANSI code page and breaks Vietnamese text.
const sql = statement => execFileSync(env.PSQL, ['-XAtqw', '-v', 'ON_ERROR_STOP=1'], { env: { ...env, PGCLIENTENCODING: 'UTF8' }, input: statement + ';\n', encoding: 'utf8' }).trim()

;(async() => {
  const { server, mails } = sink()
  server.listen(Number(env.E2E_SMTP_PORT), '127.0.0.1')
  await once(server, 'listening')
  try {
    const password = env.E2E_PASSWORD
    // P9: the email of the account signs in, without unit or year; the latest fiscal year opens.
    const byEmail = await login('QA@example.invalid', password)
    assert.equal(byEmail.user.taxCode, env.E2E_MST)
    assert.equal(Number(byEmail.user.financialYear), 2026)
    const manager = byEmail.accessToken

    // P15: five wrong passwords for an account from one address make the sixth attempt wait.
    for (let i = 0; i < 5; i++) assert.equal((await call('POST', '/auth/login', { body: { username: 'lock-probe@example.invalid', password: 'sai-mat-khau' } })).status, 403)
    const locked = await call('POST', '/auth/login', { body: { username: 'lock-probe@example.invalid', password: 'sai-mat-khau' } })
    assert.equal(locked.status, 429)
    assert.equal(locked.data.code, 'login_locked')

    // SEC SP-1: a user made through /auth/register keeps no plain text password; the old write paths are gone.
    const registered = await call('POST', '/auth/register', { token: manager, body: { username: 'sec_sp1_probe', password: crypto.randomBytes(18).toString('base64url'), email: 'sec-sp1@example.invalid', fullname: 'Sec Probe', org_id: 1, org_u_id: 'unused' } })
    assert.equal(registered.status, 201, JSON.stringify(registered.data))
    assert.equal(sql("select coalesce(password,'<null>') from public.k_users where username='sec_sp1_probe'"), '')
    assert.equal(sql("select (hash_password ~ '^\\$2[aby]\\$')::text from public.k_users where username='sec_sp1_probe'"), 'true')
    assert.equal(sql("select count(*) from public.k_users where coalesce(password,'')<>''"), '0')
    assert.equal(sql("select count(*) from pg_proc where pronamespace='public'::regnamespace and proname in ('sp_users_insert','sp_user_create_item','update_item','get_categories_by_id')"), '0')

    // P8: profile, picture checked by decoding it, served to signed-in users only.
    const profile = await call('PUT', '/account/profile', { token: manager, body: { fullName: '  Kế toán   Kiểm thử ', phone: '0900 000.000', address: '', title: 'Kế toán trưởng' } })
    assert.equal(profile.status, 200, JSON.stringify(profile.data))
    assert.equal(profile.data.fullName, 'Kế toán Kiểm thử')
    assert.equal(profile.data.phone, '0900000000')
    assert.equal(profile.data.title, 'Kế toán trưởng')
    assert.equal((await call('PUT', '/account/profile', { token: manager, body: { fullName: 'A' } })).status, 400)
    const fake = await call('PUT', '/account/avatar', { token: manager, form: picture(Buffer.from('chỉ là chữ, không phải ảnh'), 'anh.png') })
    assert.equal(fake.status, 400)
    const uploaded = await call('PUT', '/account/avatar', { token: manager, form: picture(png(300, 200), 'anh.png') })
    assert.equal(uploaded.status, 200, JSON.stringify(uploaded.data))
    assert.ok(uploaded.data.avatar)
    const served = await call('GET', '/account/avatar/' + uploaded.data.uid, { token: manager })
    assert.equal(served.status, 200)
    assert.equal(served.headers.get('content-type'), 'image/png')
    assert.match(served.headers.get('cache-control'), /max-age=86400/)
    assert.equal(served.data.readUInt32BE(16), 256)
    assert.equal((await call('GET', '/account/avatar/' + uploaded.data.uid)).status, 401)

    // P8: a password change ends the other sessions at their next request.
    const other = (await login('account_e2e', password)).accessToken
    await sleep(1100)
    const changed = await call('PUT', '/account/password', { token: manager, body: { current: password, next: password + '-moi' } })
    assert.equal(changed.status, 200, JSON.stringify(changed.data))
    assert.equal((await call('GET', '/account/profile', { token: other })).status, 401)
    assert.equal((await call('GET', '/account/profile', { token: manager })).status, 401)
    let current = changed.data.accessToken
    assert.equal((await call('GET', '/account/profile', { token: current })).status, 200)
    await waitMail(mails, 'qa@example.invalid', /Mật khẩu tài khoản TrustBook của bạn đã được thay đổi/)
    const back = await call('PUT', '/account/password', { token: current, body: { current: password + '-moi', next: password } })
    assert.equal(back.status, 200)
    current = back.data.accessToken
    assert.equal((await call('PUT', '/account/password', { token: current, body: { current: 'khong-dung-1234', next: 'Mat khau moi 2026' } })).status, 400)

    // P9: Quên mật khẩu for an accounting account that has an email.
    assert.equal((await call('POST', '/commerce/registration/code', { body: { email: 'review@example.test', purpose: 'reset' } })).status, 200)
    const resetMail = await waitMail(mails, 'review@example.test', /Mã đặt lại mật khẩu/)
    const resetCode = resetMail.match(/(?<!\d)\d{6}(?!\d)/)[0]
    const reviewerPassword = 'Nguoi duyet moi 2026'
    const confirmed = await call('POST', '/commerce/registration/confirm', { body: { email: 'review@example.test', code: resetCode, password: reviewerPassword } })
    assert.equal(confirmed.status, 200, JSON.stringify(confirmed.data))
    const reviewer = (await login('commerce_reviewer', reviewerPassword)).accessToken

    // P7: no self-revocation, the home unit cannot be left, transfer with a mailed code, history.
    const self = await call('DELETE', '/portal/access/people?username=account_e2e', { token: current })
    assert.equal(self.status, 409)
    assert.match(self.data.message, /không thể tự thu hồi quyền của mình/)
    assert.equal((await call('POST', '/portal/access/leave', { token: reviewer })).status, 409)
    const sent = await call('POST', '/portal/access/transfer/code', { token: current, body: { username: 'commerce_reviewer' } })
    assert.equal(sent.status, 200, JSON.stringify(sent.data))
    assert.equal(sent.data.sentTo, 'q***@example.invalid')
    const codeMail = await waitMail(mails, 'qa@example.invalid', /Mã xác nhận: \d{6}/)
    const code = codeMail.match(/Mã xác nhận: (\d{6})/)[1]
    const wrong = await call('POST', '/portal/access/transfer', { token: current, body: { username: 'commerce_reviewer', code: code === '000000' ? '111111' : '000000', after: 'accountant' } })
    assert.equal(wrong.status, 400)
    const moved = await call('POST', '/portal/access/transfer', { token: current, body: { username: 'commerce_reviewer', code, after: 'accountant' } })
    assert.equal(moved.status, 200, JSON.stringify(moved.data))
    assert.equal((await call('GET', '/portal/access/history', { token: current })).status, 403)
    const history = await call('GET', '/portal/access/history', { token: reviewer })
    assert.equal(history.status, 200)
    assert.deepEqual(history.data.slice(0, 2).map(h => h.action).sort(), ['change', 'transfer'])
    await waitMail(mails, 'review@example.test', /Được chuyển quyền quản trị đơn vị/)
    // And back, so the fixture keeps its manager.
    await call('POST', '/portal/access/transfer/code', { token: reviewer, body: { username: 'account_e2e' } })
    const backCode = (await waitMail(mails, 'review@example.test', /Mã xác nhận: \d{6}/)).match(/Mã xác nhận: (\d{6})/)[1]
    assert.equal((await call('POST', '/portal/access/transfer', { token: reviewer, body: { username: 'account_e2e', code: backCode, after: 'accountant' } })).status, 200)
    assert.equal((await call('GET', '/portal/access/history', { token: current })).status, 200)

    // P6: import is all or nothing; the preview names the rows in error.
    const customers = [
      { id: 'KH-E2E-1', mst_kh_ncc: '0101234567', ten_congty: 'Khách hàng một' },
      { id: 'KH-E2E-2', mst_kh_ncc: '12345', ten_congty: 'Khách hàng hai' },
      { id: 'KH-E2E-1', ten_congty: 'Trùng mã' },
      { id: '', ten_congty: '' }]
    const refused = await call('POST', '/dm/customers/import', { token: current, body: { mode: 'add', rows: customers } })
    assert.equal(refused.status, 422)
    assert.deepEqual(refused.data.issues.map(i => i.row), [3, 4, 5])
    assert.equal(Number(sql("select count(*) from tblkhachhang_nhacungcap where id like 'KH-E2E-%'")), 0)
    customers.splice(1, 3, { id: 'KH-E2E-2', mst_kh_ncc: '0109876543-001', ten_congty: 'Khách hàng hai', dia_chi: 'Hà Nội' }, { ten_congty: 'Khách không mã' })
    const preview = await call('POST', '/dm/customers/import', { token: current, body: { mode: 'add', rows: customers, dryRun: true } })
    assert.equal(preview.status, 200)
    assert.equal(preview.data.written, false)
    assert.equal(Number(sql("select count(*) from tblkhachhang_nhacungcap where id like 'KH-E2E-%'")), 0)
    const imported = await call('POST', '/dm/customers/import', { token: current, body: { mode: 'add', rows: customers } })
    assert.equal(imported.status, 200, JSON.stringify(imported.data))
    assert.equal(imported.data.added, 3)
    const again = await call('POST', '/dm/customers/import', { token: current, body: { mode: 'update', rows: [{ id: 'KH-E2E-1', ten_congty: 'Khách hàng một đã sửa' }] } })
    assert.equal(again.data.updated, 1)
    assert.equal(sql("select ten_congty||'|'||coalesce(mst_kh_ncc,'') from tblkhachhang_nhacungcap where id='KH-E2E-1' and mst='" + env.E2E_MST + "'"), 'Khách hàng một đã sửa|0101234567')
    const exported = await call('GET', '/dm/customers/export', { token: current })
    assert.ok(exported.data.rows.some(r => r.id === 'KH-E2E-2' && r.dia_chi === 'Hà Nội'))
    assert.equal(exported.data.columns[0].label, 'Mã đối tác')

    // Accounts: the parent comes from the longest existing prefix; only a manager may change the chart.
    const chart = await call('POST', '/dm/accounts/import', { token: current, body: { mode: 'add', rows: [{ sohieutk: '1128', ten_tk: 'Tiền gửi khác' }, { sohieutk: '11281', ten_tk: 'Tiền gửi khác chi tiết' }] } })
    assert.equal(chart.status, 200, JSON.stringify(chart.data))
    assert.equal(sql("select string_agg(sohieutk||':'||sohieutk_cha,',' order by sohieutk) from tbldmtaikhoan where mst='" + env.E2E_MST + "' and sohieutk like '1128%'"), '1128:112,11281:1128')
    const fresh = await call('GET', '/dm/accounts/template-new', { token: current })
    assert.equal(fresh.data.template, 'TT99-2026')
    const missing = fresh.data.accounts.find(a => a.sohieutk_cha)
    assert.ok(missing, 'The template offers accounts the unit lacks')
    const added = await call('POST', '/dm/accounts/template-new', { token: current, body: { codes: [missing.sohieutk] } })
    assert.ok(added.data.added >= 1, JSON.stringify(added.data))
    // The parent arrives with it when the unit did not have it.
    const after = (await call('GET', '/dm/accounts/template-new', { token: current })).data.accounts.map(a => a.sohieutk)
    assert.ok(!after.includes(missing.sohieutk) && !after.includes(missing.sohieutk_cha))

    // Copy: only from a unit the user manages, never the opening balances.
    const notManaged = await call('POST', '/dm/copy', { token: current, body: { from: env.E2E_OTHER_MST, group: 'accounts' } })
    assert.equal(notManaged.status, 403)
    sql("insert into portal_v2.unit_access(mst,user_id,role) select '" + env.E2E_OTHER_MST + "',u_id,'manager' from k_users where username='account_e2e' on conflict do nothing")
    const copied = await call('POST', '/dm/copy', { token: current, body: { from: env.E2E_OTHER_MST, group: 'accounts' } })
    assert.equal(copied.status, 200, JSON.stringify(copied.data))
    assert.equal(copied.data.accountDetails, 1)
    assert.equal(sql("select du_co_dau_ky from tbldmtaikhoan_chitiet where mst='" + env.E2E_MST + "' and ma_chitiet='03'"), '0')
    sql("delete from portal_v2.unit_access where mst='" + env.E2E_OTHER_MST + "'")

    // ---- Wave 3, spec P4: staff roles and the 12-hour pass from a mailed code ----
    const qaId = sql("select u_id from k_users where username='account_e2e'")
    const reviewerId = sql("select u_id from k_users where username='commerce_reviewer'")
    const staffCall = (method, path, token, pass, body) => call(method, '/commerce/ops' + path, { token, body, headers: { 'X-Staff-Pass': pass } })
    sql("insert into commerce.staff(user_id,name,roles,added_by) values('" + qaId + "','QA',array['sales'],'e2e') on conflict (user_id) do update set roles=array['sales']")
    const noPass = await call('GET', '/commerce/ops/quotes', { token: current })
    assert.equal(noPass.status, 403)
    assert.equal(noPass.data.message, 'staff_code')
    assert.equal((await call('POST', '/commerce/ops/verify/code', { token: current, body: { email: 'not-an-email' } })).status, 400)
    assert.equal((await call('POST', '/commerce/ops/verify/code', { token: current, body: {} })).status, 200)
    const firstCode = (await waitMail(mails, 'qa@example.invalid', /vào khu nội bộ TrustBook/)).match(/(?<!\d)\d{6}(?!\d)/)[0]
    // PO 2026-12-09: the code may go to another address; the account email is told and the change is logged.
    const elsewhere = await call('POST', '/commerce/ops/verify/code', { token: current, body: { email: 'qa-other@example.invalid' } })
    assert.equal(elsewhere.status, 200, JSON.stringify(elsewhere.data))
    assert.equal(elsewhere.data.sentTo, 'q***@example.invalid')
    const staffCode = (await waitMail(mails, 'qa-other@example.invalid', /vào khu nội bộ TrustBook/)).match(/(?<!\d)\d{6}(?!\d)/)[0]
    await waitMail(mails, 'qa@example.invalid', /vừa được gửi tới q\*\*\*@example\.invalid/)
    assert.equal(sql("select detail->>'to' from commerce.ops_log where actor='" + qaId + "' and action='staff.code.elsewhere' order by at desc limit 1"), 'qa-other@example.invalid')
    const staleCode = firstCode !== staffCode ? firstCode : (staffCode === '000000' ? '111111' : '000000')
    assert.equal((await call('POST', '/commerce/ops/verify', { token: current, body: { code: staleCode } })).status, 400)
    const entered = await call('POST', '/commerce/ops/verify', { token: current, body: { code: staffCode } })
    assert.equal(entered.status, 200, JSON.stringify(entered.data))
    const qaPass = entered.data.pass
    assert.ok(qaPass && entered.headers.get('set-cookie').includes('HttpOnly'))
    assert.deepEqual((await staffCall('GET', '/me', current, qaPass)).data.roles, ['sales'])
    // A sales person works on quotes and sees no payments, staff or book checks.
    assert.equal((await staffCall('GET', '/quotes', current, qaPass)).status, 200)
    assert.equal((await staffCall('GET', '/payments/orders?code=NONE', current, qaPass)).status, 403)
    assert.equal((await staffCall('GET', '/book-reviews', current, qaPass)).status, 403)
    assert.equal((await staffCall('PUT', '/staff', current, qaPass, { email: 'review@example.test', roles: ['ops_approver'] })).status, 403)
    // An admin adds, changes and removes staff; each change mails the person (I03) and is logged.
    sql("update commerce.staff set roles=array['admin','legal','ops'] where user_id='" + qaId + "'")
    const badRole = await staffCall('PUT', '/staff', current, qaPass, { email: 'review@example.test', roles: ['ops_approver', 'nope'] })
    assert.equal(badRole.status, 400)
    assert.equal((await staffCall('PUT', '/staff', current, qaPass, { email: 'review@example.test', roles: ['sales'] })).status, 200)
    await waitMail(mails, 'review@example.test', /Vai trò hiện tại: Kinh doanh/)
    assert.equal((await staffCall('PUT', '/staff', current, qaPass, { email: 'review@example.test', roles: ['ops_approver'] })).status, 200)
    const listed = (await staffCall('GET', '/staff', current, qaPass)).data.staff
    assert.deepEqual(listed.find(m => m.user_id === reviewerId).roles, ['ops_approver'])
    assert.equal((await staffCall('DELETE', '/staff/' + qaId, current, qaPass)).status, 409)
    assert.equal((await staffCall('PUT', '/staff', current, qaPass, { email: 'qa@example.invalid', roles: ['ops'] })).status, 409)
    assert.ok(Number(sql("select count(*) from commerce.ops_log where action in ('staff.add','staff.change') and ref='" + reviewerId + "'")) >= 2)

    // ---- Spec P3: a new account orders with its unit in one step ----
    sql("insert into k_users(username,email,hash_password,password,fullname,org_id,org_u_id) select u.login,u.mail,hash_password,'',u.label,org_id,org_u_id " +
      "from k_users, (values ('signup_e2e','signup@example.test','Signup E2E'),('signup2_e2e','signup2@example.test','Signup Second')) u(login,mail,label) where username='account_e2e'")
    const buyer = (await login('signup@example.test', password)).accessToken
    const offer = (await call('GET', '/commerce/catalog', { token: buyer })).data.find(o => o.plan === 'Basic')
    const signup = (mst, name) => ({ requestId: crypto.randomUUID(), plan: 'Basic', months: 1, version: offer.version, termsVersion: offer.terms_version,
      consent: true, sameBuyer: true, email: 'signup@example.test', phone: '0900000001', total: quote(offer, 1),
      unit: { mst, name, address: 'Số 1 Phố Thử', mode: 'sme', opened: '2026-01-01' }})
    // A unit that already has books on TrustBook is not sold again.
    assert.equal((await call('POST', '/commerce/signup/orders', { token: buyer, body: signup(env.E2E_MST, 'Trùng sổ') })).status, 409)
    const signed = await call('POST', '/commerce/signup/orders', { token: buyer, body: signup('9900003011', 'Công ty Đăng Ký Ngắn') })
    assert.equal(signed.status, 200, JSON.stringify(signed.data))
    const { order, request: openId } = signed.data
    // Open first, check after: no registry here, so the book still opens with the payment and staff check the tax code later.
    assert.equal(sql("select status||','||open_now from commerce.unit_request where id='" + openId + "'"), 'awaiting_payment,true')
    assert.match(sql("select verify_note from commerce.unit_request where id='" + openId + "'"), /Chưa tra cứu được MST/)
    // Ops record the transfer with its statement; a second person approves it and opens the book with the payment.
    const proof = new FormData()
    for (const [k, v] of Object.entries({ orderCode: order.transfer_code, bankAccountId: sql("select id from commerce.bank_account where state='active'"),
      reference: 'FT-SIGNUP-1', amount: String(order.total), paidAt: new Date(Date.now() - 60000).toISOString(), memo: 'CK ' + order.transfer_code })) proof.append(k, v)
    proof.append('files', new Blob([png(8, 8)], { type: 'image/png' }), 'sao-ke.png')
    const recorded = await call('POST', '/commerce/ops/payments', { token: current, form: proof, headers: { 'X-Staff-Pass': qaPass } })
    assert.equal(recorded.status, 200, JSON.stringify(recorded.data))
    // The reviewer token from the reset above still holds: the decision needs a second person.
    const approver = reviewer
    const reviewerPass = crypto.randomBytes(18).toString('hex')
    sql("insert into commerce.staff_pass(digest,user_id,expires) values(encode(sha256(convert_to('" + reviewerPass + "','UTF8')),'hex'),'" + reviewerId + "',now()+interval '1 hour')")
    const decided = await staffCall('POST', '/payments/' + recorded.data.id + '/decide', approver, reviewerPass, { approve: true, note: 'Đủ tiền theo sao kê', openBook: true })
    assert.equal(decided.status, 200, JSON.stringify(decided.data))
    assert.equal(decided.data.paid, true)
    let opened = ''
    for (let i = 0; i < 40 && opened !== 'approved'; i++) { await sleep(250); opened = sql("select status from commerce.unit_request where id='" + openId + "'") }
    assert.equal(opened, 'approved')
    assert.equal(sql("select role from portal_v2.unit_access where mst='9900003011'"), 'manager')
    assert.ok(Number(sql("select count(*) from tbldmtaikhoan where mst='9900003011'")) > 0, 'catalog template copied')

    // ---- Spec P5: the book waits for a check; staff ask for more, the customer answers with a file ----
    const second = (await login('signup2@example.test', password)).accessToken
    const asked = await call('POST', '/commerce/signup/orders', { token: second, body: { ...signup('9900003012', 'Hộ Cần Bổ Sung'), email: 'signup2@example.test' }})
    assert.equal(asked.status, 200, JSON.stringify(asked.data))
    // The one case that still waits for staff: the registry says the tax code is not active (simulated, there is no registry here).
    sql("update commerce.unit_request set open_now=false,open_note='Tra cứu MST không báo đang hoạt động.' where id='" + asked.data.request + "'")
    const settled = await call('POST', '/commerce/settlements', { headers: { 'X-Settlement-Key': env.TRUSTBOOK_SETTLEMENT_KEY },
      body: { source: 'bank', reference: 'signup-second', memo: asked.data.order.transfer_code, amount: asked.data.order.total, sourceAt: new Date().toISOString() }})
    assert.equal(settled.status, 200, JSON.stringify(settled.data))
    const askId = asked.data.request
    let state = ''
    for (let i = 0; i < 40 && state !== 'pending'; i++) { await sleep(250); state = sql("select status from commerce.unit_request where id='" + askId + "'") }
    assert.equal(state, 'pending')
    assert.equal((await staffCall('POST', '/book-reviews/' + askId + '/take', current, qaPass)).status, 200)
    assert.equal((await staffCall('POST', '/book-reviews/' + askId + '/need-info', current, qaPass, { message: 'ngắn' })).status, 400)
    assert.equal((await staffCall('POST', '/book-reviews/' + askId + '/need-info', current, qaPass, { message: 'Gửi giấy đăng ký hộ kinh doanh bản chụp.' })).status, 200)
    await waitMail(mails, 'signup2@example.test', /Cần bổ sung: Gửi giấy đăng ký hộ kinh doanh bản chụp\./)
    assert.equal((await staffCall('POST', '/book-reviews/' + askId, current, qaPass, { approve: true, evidence: 'Chưa đủ hồ sơ để duyệt' })).status, 409)
    const wid = asked.data.workspace
    const paper = new FormData()
    paper.append('file', new Blob([png(9, 9)], { type: 'image/png' }), 'giay-dang-ky.png')
    assert.equal((await call('POST', '/commerce/workspaces/' + wid + '/book-requests/' + askId + '/files', { token: second, form: paper })).status, 200)
    assert.ok([403, 404].includes((await call('POST', '/commerce/workspaces/' + wid + '/book-requests/' + askId + '/reply', { token: buyer, body: { message: 'Không phải chủ' } })).status))
    assert.equal((await call('POST', '/commerce/workspaces/' + wid + '/book-requests/' + askId + '/reply', { token: second, body: { message: 'Đã gửi bản chụp giấy đăng ký.' } })).status, 200)
    const bell = (await staffCall('GET', '/notices', current, qaPass)).data
    assert.ok(JSON.stringify(bell).includes('Khách đã bổ sung hồ sơ: Hộ Cần Bổ Sung'))
    const queue = (await staffCall('GET', '/book-reviews', current, qaPass)).data
    const row = (queue.items || queue).find(r => r.id === askId)
    assert.equal(row.status, 'in_review')
    assert.equal(row.info_reply, 'Đã gửi bản chụp giấy đăng ký.')
    assert.equal(JSON.parse(row.files || '[]').length, 1)
    assert.equal((await staffCall('POST', '/book-reviews/' + askId, current, qaPass, { approve: true, evidence: 'Giấy đăng ký hộ kinh doanh khớp MST' })).status, 200)
    assert.equal(sql("select status from commerce.unit_request where id='" + askId + "'"), 'approved')
    assert.ok(sql("select history::text from commerce.unit_request where id='" + askId + "'").includes('need_info'))

    // ---- Wave 4, spec P12: every saved change of a voucher is kept; a locked month refuses vouchers ----
    const mst = env.E2E_MST
    const vid = 'E2E-W4-' + Date.now()
    // Verbose errors carry the SQLSTATE, so the check does not depend on how the console encodes the Vietnamese message.
    const sqlFails = statement => {
      try { execFileSync(env.PSQL, ['-XAtqw', '-v', 'ON_ERROR_STOP=1', '-v', 'VERBOSITY=verbose', '-c', statement], { env, encoding: 'utf8', stdio: 'pipe' }); return '' } catch (e) { return String(e.stderr || e.message) }
    }
    sql("insert into tblchungtu_hdr(id,mst,kyhieu_ct,loai_chungtu,ngay_ct,noi_dung,ten_donvi,nsd) values('" + vid + "','" + mst + "','PC-W4','PC','2026-02-15','Chi tien','Cong ty A','account_e2e')")
    sql("update tblchungtu_hdr set noi_dung='Chi tien dien', nsd='commerce_reviewer' where id='" + vid + "' and mst='" + mst + "'")
    const story = await call('GET', '/portal/vouchers/' + vid + '/history', { token: current })
    assert.equal(story.status, 200, JSON.stringify(story.data))
    assert.equal(story.data.versions.length, 2)
    assert.equal(story.data.versions[0].state.header.noi_dung, 'Chi tien')
    assert.equal(story.data.versions[0].change, 'update')
    assert.ok(story.data.versions[0].changedBy)
    assert.equal(sql("select actor from portal_v2.voucher_history where hdr_id='" + vid + "'"), 'commerce_reviewer')
    assert.equal(story.data.versions[1].current, true)
    assert.equal((await call('GET', '/portal/vouchers/NO-SUCH-VOUCHER/history', { token: current })).status, 404)
    // Only the manager locks; the future cannot be locked; an unlock needs a reason.
    assert.equal((await call('POST', '/portal/periods/lock', { token: second, unit: mst, body: { month: '2026-02-01' } })).status >= 400, true)
    assert.equal((await call('POST', '/portal/periods/lock', { token: current, body: { month: '2099-01-01' } })).status, 400)
    const lockedMonth = await call('POST', '/portal/periods/lock', { token: current, body: { month: '2026-02-01' } })
    assert.equal(lockedMonth.status, 200, JSON.stringify(lockedMonth.data))
    assert.match(sqlFails("update tblchungtu_hdr set noi_dung='Sua sau khoa' where id='" + vid + "' and mst='" + mst + "'"), /TBLCK/)
    assert.match(sqlFails("insert into tblchungtu_hdr(id,mst,ngay_ct) values('" + vid + "-2','" + mst + "','2026-02-20')"), /TBLCK/)
    // Another month and another unit are not affected.
    sql("update tblchungtu_hdr set ngay_ct=ngay_ct where mst<>'" + mst + "' and ngay_ct>='2026-02-01' and ngay_ct<'2026-03-01'")
    const periods = await call('GET', '/portal/periods?year=2026', { token: current })
    assert.equal(periods.status, 200)
    const feb = periods.data.months.find(m => m.month === '2026-02-01')
    assert.ok(feb.locked_at && Number(feb.vouchers) >= 1, JSON.stringify(feb))
    assert.equal((await call('POST', '/portal/periods/unlock', { token: current, body: { month: '2026-02-01', reason: 'ab' } })).status, 400)
    const reopened = await call('POST', '/portal/periods/unlock', { token: current, body: { month: '2026-02-01', reason: 'Sửa hóa đơn nhập sai ngày' } })
    assert.equal(reopened.status, 200, JSON.stringify(reopened.data))
    assert.deepEqual((await call('GET', '/portal/periods?year=2026', { token: current })).data.log.slice(0, 2).map(l => l.action), ['unlock', 'lock'])
    sql("delete from tblchungtu_hdr where id='" + vid + "' and mst='" + mst + "'")
    assert.equal(sql("select string_agg(op,',' order by id) from portal_v2.voucher_history where hdr_id='" + vid + "'"), 'update,delete')

    // ---- Spec P10: opening balances on leaf accounts, checks, the lock and its database guard ----
    const unit = '9900003011'
    const opening = await call('GET', '/portal/opening', { token: buyer, unit })
    assert.equal(opening.status, 200, JSON.stringify(opening.data))
    assert.equal(opening.data.locked, false)
    assert.equal(opening.data.manager, true)
    const leafOf = prefix => opening.data.accounts.find(a => a.leaf && a.account.startsWith(prefix))
    const cash = leafOf('111'), capital = leafOf('411'), parent = opening.data.accounts.find(a => !a.leaf)
    assert.ok(cash && capital && parent, 'template has leaf and parent accounts')
    const parentRefused = await call('POST', '/portal/opening/accounts/import', { token: buyer, unit, body: { mode: 'update', rows: [{ account: parent.account, debit: '1.000' }] } })
    assert.equal(parentRefused.status, 422, JSON.stringify(parentRefused.data))
    const badAmount = await call('POST', '/portal/opening/accounts/import', { token: buyer, unit, body: { mode: 'update', rows: [{ account: cash.account, debit: 'mười' }] } })
    assert.equal(badAmount.status, 422)
    const dry = await call('POST', '/portal/opening/accounts/import', { token: buyer, unit, body: { mode: 'update', dryRun: true, rows: [{ account: cash.account, debit: '1.500.000' }] } })
    assert.equal(dry.status, 200, JSON.stringify(dry.data))
    assert.equal(sql("select coalesce(du_no_dau_ky,0)::numeric::text from tbldmtaikhoan where mst='" + unit + "' and sohieutk='" + cash.account + "'").replace(/\.0+$/, ''), '0')
    // Debit only first: the check names the difference and the lock is refused.
    assert.equal((await call('POST', '/portal/opening/accounts/import', { token: buyer, unit, body: { mode: 'update', rows: [{ account: cash.account, debit: '1.500.000' }] } })).status, 200)
    const unbalanced = await call('POST', '/portal/opening/lock', { token: buyer, unit })
    assert.equal(unbalanced.status, 409, JSON.stringify(unbalanced.data))
    assert.equal((await call('POST', '/portal/opening/accounts/import', { token: buyer, unit, body: { mode: 'update', rows: [{ account: capital.account, credit: '1500000' }] } })).status, 200)
    const balanced = await call('GET', '/portal/opening', { token: buyer, unit })
    assert.deepEqual(balanced.data.issues, [])
    const sealed = await call('POST', '/portal/opening/lock', { token: buyer, unit })
    assert.equal(sealed.status, 200, JSON.stringify(sealed.data))
    // Parents now carry the sum of their children.
    assert.equal(Number(sql("select coalesce(du_no_dau_ky,0) from tbldmtaikhoan where mst='" + unit + "' and sohieutk='" + cash.account.slice(0, 3) + "'")), 1500000)
    assert.equal((await call('POST', '/portal/opening/accounts/import', { token: buyer, unit, body: { mode: 'update', rows: [{ account: cash.account, debit: '1' }] } })).status, 409)
    assert.match(sqlFails("update tbldmtaikhoan set du_no_dau_ky=1 where mst='" + unit + "' and sohieutk='" + cash.account + "'"), /TBLCK/)
    // Names still change while the balances are locked.
    sql("update tbldmtaikhoan set ten_tk=ten_tk where mst='" + unit + "' and sohieutk='" + cash.account + "'")
    assert.equal((await call('POST', '/portal/opening/unlock', { token: buyer, unit, body: { reason: 'x' } })).status, 400)
    assert.equal((await call('POST', '/portal/opening/unlock', { token: buyer, unit, body: { reason: 'Bổ sung số dư tiền gửi' } })).status, 200)
    const columns = await call('GET', '/portal/opening/stock/columns', { token: buyer, unit })
    assert.equal(columns.data.columns[0].field, 'code')

    // ---- Spec P13: one bell for service, books, access and vouchers; groups can be muted ----
    const notices = await call('GET', '/portal/notices', { token: second })
    assert.equal(notices.status, 200, JSON.stringify(notices.data))
    assert.ok(notices.data.items.length > 0 && notices.data.unread > 0, JSON.stringify(notices.data))
    assert.ok(notices.data.items.every(n => ['service', 'books', 'access', 'vouchers'].includes(n.group) && n.link))
    assert.equal((await call('PUT', '/portal/notices/muted', { token: second, body: { groups: ['service', 'nope'] } })).status, 400)
    assert.equal((await call('PUT', '/portal/notices/muted', { token: second, body: { groups: ['service'] } })).status, 200)
    const quiet = (await call('GET', '/portal/notices', { token: second })).data
    assert.deepEqual(quiet.muted, ['service'])
    assert.ok(quiet.items.every(n => n.group !== 'service'))
    assert.equal((await call('POST', '/portal/notices/read', { token: second })).status, 200)
    assert.equal((await call('GET', '/portal/notices', { token: second })).data.unread, 0)
    assert.equal((await call('GET', '/portal/notices')).status, 401)

    // ---- Spec P14: a 14-day trial, once per tax code and once per email ----
    sql("insert into k_users(username,email,hash_password,password,fullname,org_id,org_u_id) select u.login,u.mail,hash_password,'',u.label,org_id,org_u_id " +
      "from k_users, (values ('trial_e2e','trial@example.test','Trial E2E'),('trial2_e2e','trial2@example.test','Trial Second')) u(login,mail,label) where username='account_e2e'")
    const trialUser = (await login('trial@example.test', password)).accessToken
    const trial = (unitMst, extra = {}) => ({ plan: 'Basic', termsVersion: offer.terms_version, consent: true, phone: '0900000003',
      unit: { mst: unitMst, name: 'Cong ty Dung Thu', address: 'So 3 Pho Thu', mode: 'sme', opened: '2026-12-01' }, ...extra })
    assert.equal((await call('POST', '/commerce/signup/trial', { token: trialUser, body: trial('9900003013', { consent: false }) })).status, 400)
    assert.equal((await call('POST', '/commerce/signup/trial', { token: trialUser, body: trial(mst) })).status, 409)
    const started = await call('POST', '/commerce/signup/trial', { token: trialUser, body: trial('9900003013') })
    assert.equal(started.status, 200, JSON.stringify(started.data))
    assert.equal(started.data.days, 14)
    const space = (await call('GET', '/commerce/workspaces', { token: trialUser })).data.find(w => w.id === started.data.workspace)
    assert.equal(space.trial, true)
    assert.equal(space.plan, 'Basic')
    assert.equal(sql("select unit_limit||','||seat_limit||','||(ends::date-now()::date) from commerce.workspace where id='" + started.data.workspace + "'"), '1,2,14')
    assert.equal((await call('POST', '/commerce/signup/trial', { token: trialUser, body: trial('9900003014') })).status, 409)
    const trialOther = (await login('trial2@example.test', password)).accessToken
    assert.equal((await call('POST', '/commerce/signup/trial', { token: trialOther, body: trial('9900003013') })).status, 409)
    // The trial book opens at once; the missing registry answer and the check digit go to the check-after list.
    assert.equal(started.data.status, 'approved')
    assert.equal(sql("select role from portal_v2.unit_access where mst='9900003013'"), 'manager')
    const later = (await staffCall('GET', '/book-reviews/check-later', current, qaPass)).data
    const trialRow = later.find(r => r.id === started.data.request)
    assert.ok(trialRow && trialRow.trial && /số kiểm tra/.test(trialRow.verify_note), JSON.stringify(later))
    assert.ok(later.some(r => r.mst === '9900003011'), 'the paid signup is in the check-after list too')
    assert.equal((await staffCall('POST', '/book-reviews/' + trialRow.id + '/checked', current, qaPass, { result: 'ok', note: 'x' })).status, 400)
    assert.equal((await staffCall('POST', '/book-reviews/' + trialRow.id + '/checked', current, qaPass, { result: 'problem', note: 'Tên đơn vị khác với đăng ký thuế' })).status, 200)
    assert.equal((await staffCall('POST', '/book-reviews/' + trialRow.id + '/checked', current, qaPass, { result: 'ok', note: 'Đã đối chiếu lại' })).status, 409)
    assert.ok(!(await staffCall('GET', '/book-reviews/check-later', current, qaPass)).data.some(r => r.id === trialRow.id))
    const trialNotices = (await call('GET', '/portal/notices', { token: trialUser })).data.items
    assert.ok(trialNotices.some(n => /cần đối chiếu thêm thông tin đơn vị/.test(n.title)), JSON.stringify(trialNotices))

    // P15: log out of all devices ends this session too (tokens carry whole seconds, so wait for the next one).
    await sleep(1100)
    const ended = await call('POST', '/account/sessions/end', { token: current })
    assert.equal(ended.status, 200)
    assert.equal((await call('GET', '/account/profile', { token: current })).status, 401)
    console.log('PASS product waves 2 to 4: email sign-in, lockout, profile and picture, password sessions, reset, transfer, catalog import, export, copy, staff roles and pass, short signup, open with payment, need-info loop, voucher history, period lock, opening balances, bell, trial')
  } finally {
    server.close()
  }
})().catch(error => { console.error(error); process.exit(1) })
