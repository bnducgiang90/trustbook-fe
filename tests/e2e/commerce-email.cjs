const net=require('node:net')
const assert=require('node:assert/strict')
const {once}=require('node:events')

// Loopback-only SMTP sink for the disposable Spring Boot process.
module.exports=async function registration(browser,base,env){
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
        if(data){data=false;socket.write('250 accepted\r\n');continue}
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
    await page.goto(base+'/#/tai-khoan-dich-vu?plan=Mini&months=12')
    await page.getByText('Tạo tài khoản hoặc đặt lại mật khẩu').click()
    await page.getByLabel('Email',{exact:true}).fill('new-buyer@example.test')
    await page.getByRole('button',{name:'Gửi mã xác thực'}).click()
    await page.getByText(/Kiểm tra hộp thư/).waitFor()
    const body=mail.split('\n\n').slice(1).join('\n\n').replace(/=\n/g,'')
    const text=/Content-Transfer-Encoding: base64/i.test(mail)?Buffer.from(body,'base64').toString():body
    const code=text.match(/[0-9a-f]{8}-[0-9a-f-]{27}/i)
    assert.ok(code,'Verification email contains a one-time code')
    await page.getByLabel('Mã từ email').fill(code[0])
    await page.getByLabel('Họ tên').fill('Người mua thử')
    await page.getByLabel('Mật khẩu mới').fill(env.E2E_PASSWORD)
    await page.getByRole('button',{name:'Xác thực và tiếp tục'}).click()
    await page.getByLabel('Tên không gian mới').fill('Không gian người mua mới')
    await page.getByRole('button',{name:'Tạo không gian'}).click()
    assert.equal(await page.getByRole('combobox',{name:/^Chu kỳ/}).inputValue(),'12')
    await page.getByLabel('Bên mua',{exact:true}).fill('Hộ kiểm thử mới')
    await page.getByLabel('Địa chỉ',{exact:true}).fill('Địa chỉ UAT')
    await page.getByLabel('Email hóa đơn').fill('new-buyer@example.test')
    await page.getByRole('checkbox').check()
    const placed=page.waitForResponse(r=>r.url().endsWith('/orders') && r.request().method()==='POST')
    await page.getByRole('button',{name:'Đồng ý và tạo đơn'}).click()
    const o=await (await placed).json()
    const settle=await page.request.post(base+'/api/commerce/settlements',{headers:{'X-Settlement-Key':env.TRUSTBOOK_SETTLEMENT_KEY},
      data:{source:'bank',reference:'registration-new',memo:o.transfer_code,amount:o.total,sourceAt:new Date().toISOString()}})
    assert.equal(settle.status(),200)
    await page.getByRole('button',{name:'Kiểm tra trạng thái'}).click()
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
    await page.getByText('· Phố Chợ UAT',{exact:true}).waitFor()
    await page.getByRole('button',{name:/Hộ đăng ký lần đầu · Mở sổ/}).click()
    await page.getByRole('heading',{name:'Sổ thu chi của hộ'}).waitFor()
    console.log('PASS: public signup, SMTP verification, Mini 12 months, settled order, verified new unit, open household cashbook')
  } finally {await context.close();server.close()}
}
