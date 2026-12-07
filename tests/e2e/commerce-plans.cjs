const assert=require('node:assert/strict')
const {randomUUID}=require('node:crypto')

module.exports=async function plans(page,base,env) {
  const http=page.request
  async function request(method,path,data,token,headers={},expected=200){
    const result=await http[method](base+'/api'+path,{data,headers:{...(token?{Authorization:'Bearer '+token}:{}),...headers}})
    assert.equal(result.status(),expected,path+' '+(await result.text()).slice(0,140))
    const body=await result.text()
    return body && JSON.parse(body)
  }
  async function login(username){return (await request('post','/auth/login',{username,password:env.E2E_PASSWORD,mst:env.E2E_MST,financialYear:2026})).accessToken}
  const owner=await login(env.E2E_USERNAME), staff=await login('commerce_reviewer')
  async function activate(plan,total){
    const wid=(await request('post','/commerce/workspaces',{name:'UAT '+plan},owner)).id
    const root='/commerce/workspaces/'+wid
    const order=await request('post',root+'/orders',{requestId:randomUUID(),plan,months:1,version:'uat-1',termsVersion:'uat-v1',consent:true,phone:'0900000000',buyerKind:'person',
      buyer:'Bên mua '+plan,address:'UAT',taxCode:'',email:'qa@example.test',total},owner)
    await request('post','/commerce/settlements',{source:'uat-bank',reference:randomUUID(),amount:total,memo:order.transfer_code,sourceAt:new Date().toISOString()},
      null,{'X-Settlement-Key':env.TRUSTBOOK_SETTLEMENT_KEY})
    return root
  }
  async function addUnit(root,mst,mode,structure=null,parent=null){
    await request('post','/portal/access/units',{mst,name:'UAT '+mst,email:'unit@example.test',year:2026},owner)
    await request('post',root+'/units',{mst,opened:'2026-01-01',mode,authorized:true,structure,parent},owner)
  }
  const mini=await activate('Mini',149000), home='9900001011'
  await addUnit(mini,home,'household')
  await page.goto(base+'/#/portal/thu-chi/'+home+'?day=2026-11-20')
  for(const [direction,amount,memo] of [['receipt',1000000,'Thu bán hàng'],['expense',150000,'Chi vận chuyển']]){
    await page.getByLabel('Loại phiếu').selectOption(direction)
    await page.getByLabel('Số tiền (VND)').fill(String(amount))
    await page.getByLabel('Nội dung').fill(memo)
    await page.getByRole('button',{name:'Ghi phiếu'}).click()
    await page.locator('article').filter({hasText:memo}).waitFor()
  }
  await page.reload()
  await page.getByText(/Chênh lệch 850.000/).waitFor()
  const pro=await activate('Pro',1999000)
  await addUnit(pro,'9900001012','enterprise','group')
  await addUnit(pro,'9900001013','enterprise','subsidiary','9900001012')
  const proUnits=(await request('get',pro,null,owner)).units
  assert.equal(proUnits.length,2)
  assert.equal(proUnits.find(u=>u.mst==='9900001013').parent_mst,'9900001012')
  const agency=await activate('Partner',1499000),a='9900001014',b='9900001015'
  await addUnit(agency,a,'sme')
  await addUnit(agency,b,'household')
  const invitation=await request('post',agency+'/invitations',{email:'review@example.test',role:'member',mst:a},owner)
  await request('post','/commerce/invitations/'+invitation.id+'/accept',{},staff)
  const view=await request('get',agency,null,staff)
  assert.deepEqual(view.units.map(u=>u.mst),[a])
  assert.equal(view.orders.length,0)
  const report=randomUUID(),scope={'X-Portal-Unit':a}
  await request('put','/portal/work/reports/'+report,{title:'Hồ sơ khách A',date:'2026-11-20',version:0,details:{lines:[]}},owner,scope)
  const share=await request('post','/portal/shares',{reportId:report,recipientEmail:'review@example.test',validUntil:new Date(Date.now()+86400000).toISOString().slice(0,10)},owner,scope)
  assert.equal((await request('get','/portal/shares/'+share.id,null,staff,scope)).title,'Hồ sơ khách A')
  const archive=await http.get(base+'/api'+agency+'/units/'+a+'/export',{headers:{Authorization:'Bearer '+owner}})
  assert.equal(archive.status(),200)
  assert.equal((await archive.body()).subarray(0,2).toString(),'PK')
  // Change time only in the disposable database, keeping normal application entry points for assertions.
  const {execFileSync}=require('node:child_process')
  const workspaceId=mini.split('/').pop()
  assert.match(workspaceId,/^[a-f0-9-]{36}$/)
  function expire(days){execFileSync(env.PSQL,['-Xqw','-v','ON_ERROR_STOP=1','-c',"update commerce.workspace set ends=now()-interval '"+days+" days' where id='"+workspaceId+"'"],{env,stdio:'ignore'})}
  for(const days of [-15,-7,-1,0,7,23,30]){
    expire(days)
    const message=days<0?'Gói còn '+(-days)+' ngày':days===0?'Gói đã đến hạn':'Gói đã hết hạn '+days+' ngày'
    let found=false
    for(let i=0;i<30 && !found;i++){
      const d=await request('get',mini,null,owner)
      found=d.notices.some(n=>n.title.startsWith(message))
      if(!found)await page.waitForTimeout(200)
    }
    assert.ok(found,message)
  }
  expire(1)
  await request('post','/commerce/cash/'+home,{id:randomUUID(),day:'2026-11-20',direction:'receipt',amount:1,memo:'Kỳ hết hạn'},owner,{},403)
  assert.equal((await request('get','/commerce/cash/'+home+'?month=2026-11',null,owner)).length,2)
  expire(31)
  await request('get','/commerce/cash/'+home+'?month=2026-11',null,owner,{},403)
  assert.ok((await request('get',mini,null,owner)).orders.length)
  const retention=await request('post',mini+'/requests',{kind:'retention',email:'qa@example.test',description:'Yêu cầu xử lý dữ liệu khi hết hạn'},owner)
  const renewal={requestId:randomUUID(),plan:'Mini',months:1,version:'uat-1',termsVersion:'uat-v1',consent:true,phone:'0900000000',buyerKind:'person',buyer:'Hộ UAT',address:'UAT',taxCode:'',email:'qa@example.test',total:149000}
  await request('post',mini+'/orders',renewal,owner,{},409)
  await request('post','/commerce/book-reviews/'+retention.id+'?action=confirm-recovery',{approve:true,evidence:'Khôi phục đã xác minh trên cơ sở dữ liệu thử'},null,{'X-Enrollment-Key':env.TRUSTBOOK_ENROLLMENT_KEY})
  const newOrder=await request('post',mini+'/orders',renewal,owner)
  await request('post','/commerce/settlements',{source:'uat-bank',reference:randomUUID(),amount:newOrder.total,memo:newOrder.transfer_code,sourceAt:new Date().toISOString()},
    null,{'X-Settlement-Key':env.TRUSTBOOK_SETTLEMENT_KEY})
  const after=await request('get',mini,null,owner)
  assert.ok(!after.notices.some(n=>n.title.startsWith('Gói đã hết hạn')))
  assert.ok(after.orders.some(o=>o.id===newOrder.id && Date.parse(o.period_start)>=Date.parse(o.paid_at)))
  console.log('PASS seven subscription milestones, expiry, recovery verification and late renewal')
  console.log('PASS: Mini receipts 1,000,000 and 150,000, Pro two units, Partner invitation scoped to one client and report handover')
}
