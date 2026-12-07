const assert = require('node:assert/strict')
const { randomUUID } = require('node:crypto')

module.exports = async function checkBooks(client, base, env) {
  async function login(username) {
    const r=await client.post(base+'/api/auth/login',{data:{username,password:env.E2E_PASSWORD,mst:env.E2E_MST,financialYear:2026}})
    assert.equal(r.status(),200); return (await r.json()).accessToken
  }
  const maker=await login(env.E2E_USERNAME),reviewer=await login('commerce_reviewer')
  async function call(token,path,data) {
    const options={headers:{Authorization:'Bearer '+token}}
    const res=data ? await client.post(base+'/api'+path,{...options,data}) : await client.get(base+'/api'+path,options)
    assert.equal(res.status(),200,path+' '+(await res.text()).slice(0,220))
    return res.json()
  }
  const scope='/purchases/'+env.E2E_MST+'/2026-11',id=randomUUID(),doc=scope+'/'+id
  const draft={date:'2026-11-20',invoiceDate:'2026-11-19',supplier:'UAT-331',series:'UT',invoice:id.slice(0,10),note:'UAT mua chịu',
    lines:[{sku:'HH01',warehouse:'UT',group:'UT',account:'156',qty:10,price:2000000,vat:10}]}
  await call(maker,doc,{action:'SAVE',version:0,draft})
  await call(maker,doc,{action:'SUBMIT',version:1})
  await call(reviewer,doc,{action:'RETURN',version:2,reason:'Bổ sung diễn giải'})
  await call(maker,doc,{action:'SAVE',version:3,draft:{...draft,note:'Đã kiểm tra hóa đơn'}})
  await call(maker,doc,{action:'SUBMIT',version:4})
  await call(reviewer,doc,{action:'APPROVE',version:5})
  await Promise.all([1,2].map(()=>call(reviewer,doc,{action:'POST',version:6})))
  const payment={id:randomUUID(),date:'2026-11-22',amount:5000000,bank:'112'}
  await Promise.all([1,2].map(()=>call(reviewer,doc+'/payments',payment)))
  const state=await call(maker,scope)
  assert.equal(state.docs.find(d=>d.id===id).history.filter(h=>h.action==='POST').length,1)
  assert.equal(state.payments.filter(p=>p.receipt===id).length,1)
  const range='?from=2026-11-01&to=2026-11-30'
  const {rows}=await call(maker,'/portal/balance'+range)
  const account=n=>rows.find(r=>r.account===n)
  assert.equal(Number(account('156').debit),20000000)
  assert.equal(Number(account('1331').debit),2000000)
  assert.equal(Number(account('331').credit)-Number(account('331').debit),17000000)
  assert.equal(Number(account('112').credit),5000000)
  const {rows:stock}=await call(maker,'/portal/stock'+range)
  assert.equal(Number(stock.find(r=>r.code==='HH01').quantity),10)
  const {rows:reconciliation}=await call(maker,'/portal/reconciliation'+range)
  assert.ok(reconciliation.every(r=>r.status==='Khớp'))
  console.log('PASS: Basic draft, return, approve, concurrent posting/payment, warehouse +10, payable 17,000,000 and ledger reconciliation')
}
