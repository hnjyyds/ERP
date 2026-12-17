const task=await useTaskSpace('新裴贸易 三批验收续检')
const page=(await task.tabs()).find(t=>t.label==='p1').page
const fs=await import('node:fs/promises')
const dir='/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261217/round-524/复验'
const {origin,ready,screenshot,resize,click,collect,viewports,workspace,button,chooseRemote}=await import('/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261215/final-coverage-500/浏览器采证工具.mjs')
const build='index-D5rDLm6b.js'
const snap=()=>page.snapshot({scope:'full_page'})
const settle=async()=>{await page.waitForLoadState('networkidle',{idleMs:90,timeout:12000});await page.waitForFunction(()=>!!document.querySelector('.react-workspace')&&!document.getAnimations().some(a=>a.playState==='running'&&Number.isFinite(a.effect.getComputedTiming().endTime)),undefined,{timeout:6000});if(!await page.evaluate(b=>[...document.scripts].some(x=>x.src.endsWith('/'+b)),build))throw Error('build changed');await snap()}
const nav=async(route,view)=>{await resize(page,view);await page.goto(origin+route);await settle()}
const shot=(key,view)=>screenshot(page,dir,key+'-'+view[0],view)
const slug=r=>r==='/'?'dashboard':r.slice(1).replaceAll('/','-')
const read=()=>page.evaluate(()=>({path:location.pathname+location.search,body:document.querySelector('.react-workspace').innerText.slice(0,3500),dialog:document.querySelector('[role=dialog]')?.innerText,view:[innerWidth,innerHeight],time:new Date().toString(),utc:new Date().toISOString(),width:document.documentElement.scrollWidth,focus:document.activeElement?.innerText?.slice(0,40)}))
const run=async(file,cases,func)=>{
 const saved=await fs.readFile(dir+'/'+file+'.json','utf8').then(JSON.parse,()=>[])
 try{
 for(const [route,id,views] of cases) for(const view of views||viewports){
 if(saved.some(x=>x.route===route&&x.id===id&&x.view[0]===view[0]&&x.build===build&&x.done))continue
 const r={route,id,view,build}
 try{await nav(route,view);await func(r,route,view,slug(route));r.done=true}
 catch(e){r.error=String(e).slice(0,230);if(new URL(await page.url()).pathname==='/login'||/takeover|user control|ownership|page label not found/i.test(r.error))throw e}
 finally{await collect(dir,file+'.json',r)}
 }
 }finally{await page.cdp('Emulation.clearDeviceMetricsOverride')}
}

const frame=()=>page.evaluate(async()=>{for(let i=0;i<4;i++)await new Promise(requestAnimationFrame)})
const focus=()=>page.evaluate(()=>{
 const e=document.activeElement,b=e.getBoundingClientRect(),s=getComputedStyle(e)
 return {tag:e.tagName,name:e.getAttribute('aria-label')||e.innerText.trim().replace(/\s/g,'').slice(0,40)||e.placeholder||e.id,inside:!!e.closest('[role=dialog]'),hit:e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)),b:[b.x,b.y,b.width,b.height],outline:s.outline,shadow:s.boxShadow,mask:[...document.querySelectorAll('.ant-modal-mask,.ant-drawer-mask')].some(m=>m.getClientRects().length&&getComputedStyle(m).visibility!=='hidden')}
})
const show=async(q,view)=>{
 await snap()
 await page.hover(q,{label:'定位目标控件与命中范围',timeout:2400})
 await frame()
}
const act=async(q,n)=>{await snap();await page.click(q,{label:n});await settle()}
const exit=async(key)=>{
 if(key==='escape')await page.keyboard.press('Escape')
 else await act(key,'退出未提交的临时表单')
 await page.waitForSelector('[role=dialog]',{state:'hidden',timeout:4200})
 await settle()
 return focus()
}
const openers={"/masterdata/products": "新增商品", "/sample/records": "新增样品", "/sample/deliveries": "新增寄样单", "/masterdata/customers": "新增客户", "/masterdata/suppliers": "新增供应商", "/masterdata/partners": "新增合作伙伴", "/masterdata/document-parties": "新增单证资料", "/sales/contracts": "新增合同", "/sample/requests": "新增打样单", "/quality/inspections": "新增 QC 单", "/purchase/contracts": "新增采购合同", "/sales/shipments": "生成出货明细", "/sales/quotations": "新增出口报价", "/purchase/inquiries": "新增采购询价", "/warehouse/stocktakes": "新建盘点单", "/organization/users": "新增用户", "/finance/settlement": "新增结算", "/purchase/invoice-notices": "生成开票通知", "/finance/reimbursements": "新增报销"}
const measure=()=>page.evaluate(async()=>{
 for(let i=0;i<3;i++)await new Promise(requestAnimationFrame)
 const e=document.activeElement, m=e.closest('[role=dialog]')
 const visual=e.closest('.ant-select,.ant-input-number,.ant-picker')||e
 const b=visual.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2
 const c=document.elementFromPoint(x,y)
 const f=m?.querySelector('.modal-actions')
 const hits=[b.top+2,y,b.bottom-2].map(h=>visual.contains(document.elementFromPoint(x,h)))
 const label=visual.closest('label')?.getBoundingClientRect()
 const hint=visual.closest('label')?.querySelector('.field-hint')?.getBoundingClientRect()
 const mark=e.closest('label')?.innerText.trim().slice(0,45)||e.getAttribute('aria-label')||e.placeholder||e.innerText.trim().slice(0,20)
 return {hintEnd:hint?.bottom,labelEnd:label?.bottom,field:mark,tag:e.tagName,type:e.type,inside:!!m,isControl:e.matches('input,textarea,select'),box:[b.left,b.top,b.right,b.bottom],hit:visual.contains(c),cover:c?.className,hits,blocked:!!f&&!f.contains(e)&&b.bottom>f.getBoundingClientRect().top+.5,bar:f?.getBoundingClientRect().top,outline:getComputedStyle(visual).outline}
})
const stable=async()=>await page.waitForFunction(async()=>{
 const el=document.activeElement
 const read=()=>{const b=el.getBoundingClientRect();return b.x+','+b.y+','+b.height}
 const orig=read()
 for(let i=0;i<5;i++){await new Promise(requestAnimationFrame);if(read()!==orig||el!==document.activeElement)return false}
 return true
},undefined,{timeout:3600})
await run('整字段复查',Object.keys(openers).slice(0,9).map(r=>[r,'G03']),async(r,route,view,tag)=>{
 r.attempts=[]
 for(const n of [1,2]){
  const opener=button(workspace,openers[route])
  await act(opener,'由原入口打开，复测输入与关闭焦点')
  await page.waitForSelector('[role=dialog]',{state:'visible'})
  await frame();await frame();await settle()
  const panel=await page.evaluate(()=>{
   const m=[...document.querySelectorAll('[role=dialog]')].find(e=>e.getClientRects().length)
   const f=m?.querySelector('.modal-actions')
   if(!f)return null
   return {title:m.querySelector('.ant-modal-title')?.innerText,position:getComputedStyle(f).position,commands:f.innerText,fields:m.querySelectorAll('input,textarea,select').length,scrollers:[...m.querySelectorAll('form,div')].filter(e=>e.clientHeight&&e.scrollHeight>e.clientHeight+1&&/(auto|scroll)/.test(getComputedStyle(e).overflowY)).map(e=>e.scrollHeight-e.clientHeight)}
  })
  r.panel=panel
  if(!panel||!['sticky','fixed'].includes(panel.position)){await exit('escape');r.result='无同类固定栏滚动';break}
  const a={steps:[]}
  r.attempts.push(a)
  a.firstShot=await shot('full-'+tag+'-tabtop-'+n,view)
  await page.focus('[role=dialog] button[aria-label="Close"]')
  for(let i=0;i<Math.min(45,panel.fields+14);i++){
   await page.keyboard.press('Tab')
   let step=await measure()
   if(!step.inside||step.field==='Close')break
   if(step.isControl&&step.blocked){
    await settle();await stable()
    step=await measure()
    if(step.blocked){
     step.shot=await shot('full-'+tag+'-obscured-'+n,view)
     a.block=step
     break
    }
   }
   if(step.isControl && (!step.hits.every(Boolean)||/税率|姓名|风险备注|职务|电话|地址|银行名称|SWIFT|付款条款|样品说明|产品|规格|数量|单位|明细要求|费用类型/.test(step.field)))step.shot=await shot('full-'+tag+'-tab-'+n+'-'+i,view)
   a.steps.push(step)
   if(step.tag==='BUTTON'&&step.type==='submit')break
  }
  a.endShot=await shot('full-'+tag+'-bottom-'+n,view)
  a.reverse=[]
  if(!a.block)for(let i=0;i<Math.min(6,a.steps.length);i++){
   await page.keyboard.press('Shift+Tab')
   const step=await measure()
   if(!step.inside||step.field==='Close')break
   if(step.isControl&&(!step.hits.every(Boolean)||step.blocked))step.shot=await shot('full-'+tag+'-reverse-'+i,view)
   a.reverse.push(step)
  }
  a.closed=await exit('escape')
  await frame()
  a.restored=await focus()
  if(route==='/sample/deliveries'||!a.restored.hit)a.closeShot=await shot('full-'+tag+'-close-'+n,view)
  if(!a.block)break
 }
 r.result=r.attempts.length===2&&r.attempts.every(x=>x.block)?'重复遮挡':r.result||'已执行'
})
