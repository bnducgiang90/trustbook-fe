const net=require('node:net')
const assert=require('node:assert/strict')
const {once}=require('node:events')

// Loopback-only SMTP sink for the disposable Spring Boot process.
// Text part of a raw MIME message: follows multipart boundaries, decodes quoted-printable or base64.
function plainText(raw){
  const boundaries=[...raw.matchAll(/boundary="?([^";\r\n]+)"?/gi)].map(m=>m[1])
  const escape=b=>b.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
  const parts=boundaries.length?raw.split(new RegExp('--(?:'+boundaries.map(escape).join('|')+')')):[raw]
  for(const part of parts){
    const split=part.search(/\n\s*\n/)
    if(split<0)continue
    const head=part.slice(0,split),body=part.slice(split).trim()
    if(!/content-type:\s*text\/plain/i.test(head))continue
    if(/content-transfer-encoding:\s*base64/i.test(head))return Buffer.from(body.replace(/\s+/g,''),'base64').toString('utf8')
    if(/content-transfer-encoding:\s*quoted-printable/i.test(head))
      return Buffer.from(body.replace(/=\r?\n/g,'').replace(/=([0-9A-F]{2})/gi,(m,h)=>String.fromCharCode(parseInt(h,16))),'latin1').toString('utf8')
    return body
  }
  return ''
}
module.exports=async function registration(browser,base,env){
  const mails=[]
  let mail=''
  const server=net.createServer(socket=>{
    socket.setEncoding('utf8');socket.write('220 localhost ESMTP\r\n')
    let buffer='',data=false
    socket.on('data',chunk=>{
      buffer+=chunk
      let end
      while((end=buffer.indexOf('\r\n'))>=0){
        const line=buffer.slice(0,end);buffer=buffer.slice(end+2)
        if(data && line!=='.'){mail+=line+'\n';continue}
        if(data){data=false;mails.push(mail);socket.write('250 accepted\r\n');continue}
        if(/^DATA$/i.test(line)){data=true;mail='';socket.write('354 send mail\r\n')}
        else if(/^QUIT$/i.test(line)){socket.end('221 bye\r\n')}
        else socket.write('250 localhost\r\n')
      }
    })
  })
  server.listen(Number(env.E2E_SMTP_PORT),'127.0.0.1')
  await once(server,'listening')
  const context=await browser.newContext()
  try{
    const page=await context.newPage()
    // Spec P9: the old buyer door still leads to sign-up when the link asks for it.
    await page.goto(base+'/#/tai-khoan-dich-vu?plan=Mini&months=12&mode=dang-ky')
    await page.getByRole('heading', { name: 'Tạo tài khoản TrustBook' }).waitFor()
    await page.getByLabel('Email',{exact:true}).fill('new-buyer@example.test')
    await page.getByRole('button',{name:'Gửi mã xác thực'}).click()
    await page.getByText(/mã đã được gửi/).waitFor()
    // The code mail leaves through the queue, polled every half second in this run.
    let code=null
    for(let i=0;i<60 && !code;i++){
      code=mails.map(plainText).map(t=>/Mã xác thực để tạo tài khoản/.test(t) && t.match(/(?<!\d)\d{6}(?!\d)/)).find(Boolean)
      if(!code)await new Promise(r=>setTimeout(r,500))
    }
    assert.ok(code,'Verification email contains a 6-digit code')
    await page.getByLabel('Mã từ email').fill(code[0])
    await page.getByLabel('Họ tên').fill('Người mua thử')
    await page.getByLabel('Mật khẩu mới').fill(env.E2E_PASSWORD)
    await page.getByRole('checkbox',{name:/Tôi đồng ý Điều khoản sử dụng/}).check()
    await page.getByRole('button',{name:'Xác thực và tiếp tục'}).click()
    await page.getByLabel('Tên không gian mới').fill('Không gian người mua mới')
    await page.getByRole('button',{name:'Tạo không gian'}).click()
    assert.equal(await page.getByRole('radio',{name:/^12 tháng/}).isChecked(),true)
    await page.getByRole('radio',{name:'Cá nhân'}).check()
    await page.getByLabel('Bên mua',{exact:true}).fill('Hộ kiểm thử mới')
    await page.getByLabel('Địa chỉ',{exact:true}).fill('Địa chỉ UAT')
    await page.getByLabel('Email hóa đơn').fill('new-buyer@example.test')
    await page.getByLabel('Số điện thoại liên hệ').fill('0900000000')
    await page.getByRole('checkbox').check()
    const placed=page.waitForResponse(r=>r.url().endsWith('/orders') && r.request().method()==='POST')
    await page.getByRole('button',{name:'Đồng ý và tạo đơn'}).click()
    const o=await (await placed).json()
    const settle=await page.request.post(base+'/api/commerce/settlements',{headers:{'X-Settlement-Key':env.TRUSTBOOK_SETTLEMENT_KEY},
      data:{source:'bank',reference:'registration-new',memo:o.transfer_code,amount:o.total,sourceAt:new Date().toISOString()}})
    assert.equal(settle.status(),200)
    await page.getByRole('button',{name:'Kiểm tra trạng thái'}).click()
    await page.getByRole('tab',{name:'Đơn vị kế toán'}).click()
    await page.getByText('Mở sổ cho đơn vị mới',{exact:true}).click()
    await page.getByLabel('Tên đơn vị mới').fill('Hộ đăng ký lần đầu')
    await page.getByLabel('MST đơn vị mới',{exact:true}).fill('9900002011')
    await page.getByLabel('Địa chỉ đơn vị').fill('Phố Chợ UAT')
    await page.getByLabel('Email đơn vị').fill('new-buyer@example.test')
    await page.getByLabel('Ngày bắt đầu hạch toán').fill('2026-01-01')
    await page.getByRole('checkbox',{name:/Tôi có quyền đại diện/}).check()
    const pending=page.waitForResponse(r=>r.url().endsWith('/book-requests'))
    await page.getByRole('button',{name:'Gửi yêu cầu xác minh và mở sổ'}).click()
    const req=await (await pending).json()
    const review=await page.request.post(base+'/api/commerce/book-reviews/'+req.id,{headers:{'X-Enrollment-Key':env.TRUSTBOOK_ENROLLMENT_KEY},
      data:{approve:true,evidence:'Giấy ủy quyền giả lập UAT'}})
    assert.equal(review.status(),200)
    await page.reload()
    await page.getByText(/, Phố Chợ UAT/).first().waitFor()
    await page.getByRole('button',{name:/Vào sổ Hộ đăng ký lần đầu/}).click()
    await page.getByRole('heading',{name:'Sổ thu chi của hộ'}).waitFor()
    console.log('PASS: public signup, SMTP verification, Mini 12 months, settled order, verified new unit, open household cashbook')
  } finally {await context.close();server.close()}
}
