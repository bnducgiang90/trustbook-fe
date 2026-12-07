// Node twin of uat_mail.py for the persistent local environment: waits for a mail through local_uat.py.
const { execFileSync } = require('node:child_process')
const path = require('node:path')

function waitMail(address, { template, after = 0 } = {}) {
  const args = [path.join(__dirname, 'local_uat.py'), 'mail', address, '--after', String(after)]
  if (template) args.push('--template', template)
  const out = execFileSync('python', args, { encoding: 'utf8', env: { ...process.env, PYTHONIOENCODING: 'utf-8' } })
  return JSON.parse(out.trim().split('\n').pop())
}
function otp(body) {
  const m = /(?<!\d)\d{6}(?!\d)/.exec(body)
  if (!m) throw new Error('Mail contains no 6-digit code')
  return m[0]
}
module.exports = { waitMail, otp }
