// Product completion, wave 2 (spec P6 part 2, P7 part 2, P8, P9, P15) through the API of the disposable server.
const assert = require('node:assert/strict')
const net = require('node:net')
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

async function call(method, path, { token, body, unit, form } = {}) {
  const headers = {}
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
const sql = statement => execFileSync(env.PSQL, ['-XAtqw', '-v', 'ON_ERROR_STOP=1', '-c', statement], { env, encoding: 'utf8' }).trim()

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
    assert.equal(Number(sql("select count(*) from tbldmkhachhang where id like 'KH-E2E-%'")), 0)
    customers.splice(1, 3, { id: 'KH-E2E-2', mst_kh_ncc: '0109876543-001', ten_congty: 'Khách hàng hai', dia_chi: 'Hà Nội' }, { ten_congty: 'Khách không mã' })
    const preview = await call('POST', '/dm/customers/import', { token: current, body: { mode: 'add', rows: customers, dryRun: true } })
    assert.equal(preview.status, 200)
    assert.equal(preview.data.written, false)
    assert.equal(Number(sql("select count(*) from tbldmkhachhang where id like 'KH-E2E-%'")), 0)
    const imported = await call('POST', '/dm/customers/import', { token: current, body: { mode: 'add', rows: customers } })
    assert.equal(imported.status, 200, JSON.stringify(imported.data))
    assert.equal(imported.data.added, 3)
    const again = await call('POST', '/dm/customers/import', { token: current, body: { mode: 'update', rows: [{ id: 'KH-E2E-1', ten_congty: 'Khách hàng một đã sửa' }] } })
    assert.equal(again.data.updated, 1)
    assert.equal(sql("select ten_congty||'|'||coalesce(mst_kh_ncc,'') from tbldmkhachhang where id='KH-E2E-1' and mst='" + env.E2E_MST + "'"), 'Khách hàng một đã sửa|0101234567')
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

    // P15: log out of all devices ends this session too (tokens carry whole seconds, so wait for the next one).
    await sleep(1100)
    const ended = await call('POST', '/account/sessions/end', { token: current })
    assert.equal(ended.status, 200)
    assert.equal((await call('GET', '/account/profile', { token: current })).status, 401)
    console.log('PASS product wave 2: email sign-in, lockout, profile and picture, password sessions, reset, transfer, catalog import, export, copy')
  } finally {
    server.close()
  }
})().catch(error => { console.error(error); process.exit(1) })
