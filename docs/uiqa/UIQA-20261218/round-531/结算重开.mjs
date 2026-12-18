const task=await useTaskSpace('新裴贸易 三批验收续检')
const page=(await task.tabs()).find(t=>t.label==='p22').page
const fs=await import('node:fs/promises')
const dir='/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261218/round-531'
const {resize,collect,viewports,workspace,button}=await import('/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261215/final-coverage-500/浏览器采证工具.mjs')
const origin='http://127.0.0.1:18530'
const screenshot=async(page,dir,key,view)=>{
 const state=await page.evaluate(()=>[location.origin,innerWidth,innerHeight])
 if(JSON.stringify(state)!==JSON.stringify([origin,...view]))throw Error('不是隔离账套视口')
 const out='screenshots/'+key+'.png'
 const data=Buffer.from((await page.cdp('Page.captureScreenshot',{format:'png',captureBeyondViewport:false,fromSurface:true})).data,'base64')
 if(data.readUInt32BE(16)!==view[0]||data.readUInt32BE(20)!==view[1])throw Error('尺寸不符')
 await fs.writeFile(dir+'/'+out,data);return out
}
const build='index-C7Yo8kCm.js'
const snap=()=>page.snapshot({scope:'full_page'})
const settle=async()=>{
 await page.waitForLoadState('networkidle',{idleMs:110,timeout:20000})
 const state=await page.evaluate(b=>({ok:[...document.scripts].some(s=>s.src.endsWith('/'+b)),ready:!!document.querySelector('.react-workspace'),visible:document.visibilityState}),build)
 if(new URL(await page.url()).origin!==origin||!state.ok)throw Error('build changed')
 if(!state.ready)await page.waitForSelector('.react-workspace',{timeout:6000})
 if(state.visible!=='visible')await page.cdp('Page.bringToFront')
 await page.waitForLoadState('networkidle',{idleMs:80})
 await page.waitForFunction(()=>!document.getAnimations().some(a=>a.playState==='running'&&Number.isFinite(a.effect?.getComputedTiming().endTime)),undefined,{timeout:6500})
 await snap()
}
const nav=async(route,view)=>{await page.cdp('Page.bringToFront');await resize(page,view);await page.goto(origin+route);await settle()}
const shot=(key,view)=>screenshot(page,dir,key+'-'+view[0],view)
const shotReady=async(k,v)=>{await settle();return shot(k,v)}
const get=async n=>JSON.parse(await fs.readFile(dir+'/'+n+'.json','utf8'))
const save=(n,x)=>fs.writeFile(dir+'/'+n+'.json',JSON.stringify(x,null,2)+'\n')
const slug=r=>r==='/'?'dashboard':r.slice(1).replaceAll('/','-')
const read=()=>page.evaluate(()=>({path:location.pathname+location.search,body:document.querySelector('.react-workspace').innerText.slice(0,3500),dialog:document.querySelector('[role=dialog]')?.innerText,view:[innerWidth,innerHeight],time:new Date().toString(),utc:new Date().toISOString(),width:document.documentElement.scrollWidth,focus:document.activeElement?.innerText?.slice(0,40)}))
const run=async(file,cases,func)=>{
 const saved=await fs.readFile(dir+'/'+file+'.json','utf8').then(JSON.parse,()=>[])
 try{
 for(const [route,id,views] of cases) for(const view of views||viewports){
 if(saved.some(x=>x.route===route&&x.id===id&&x.view[0]===view[0]&&x.build===build&&x.done))continue
 const r={route,id,view,build,time:new Date().toISOString()}
 try{await nav(route,view);await func(r,route,view,slug(route));r.done=true}
 catch(e){r.error=String(e).slice(0,230);if(/build changed/.test(r.error)||new URL(await page.url()).pathname==='/login'||/takeover|user control|ownership|page label not found/i.test(r.error))throw e}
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
const core=()=>page.evaluate(()=>{
 const root=document.querySelector('.react-workspace')
 const text=e=>e.innerText.trim().replace(/\s+/g,' ')
 const vis=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'
 const box=e=>{const b=e.getBoundingClientRect();return [b.x,b.y,b.width,b.height]}
 return {route:location.pathname+location.search,size:[innerWidth,innerHeight],body:root.innerText.slice(0,4400),buttons:[...root.querySelectorAll('button')].filter(vis).map(e=>[text(e)||e.ariaLabel,!!e.disabled]).slice(0,90),tables:[...root.querySelectorAll('.ant-table-wrapper')].filter(vis).map(t=>({heads:[...t.querySelectorAll('th')].map(text),rows:[...t.querySelectorAll('tbody tr[data-row-key]')].map(text).slice(0,55),pager:t.querySelector('.ant-pagination')?.innerText,sorting:t.querySelectorAll('[aria-sort],.ant-table-column-has-sorters').length})),dialog:document.querySelector('[role=dialog]')?.innerText.slice(0,2600)}
})
const routes=[['/finance/tax','领用核销单','领用核销单'],['/finance/receipts','水单录入','保存水单'],['/finance/payments','发票登记','登记供应商发票'],['/finance/fees','发票登记','登记费用发票'],['/finance/settlement','新增结算','锁定结算']]
const D='//*[@role="dialog"]'
const net={offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1}
const state=()=>page.evaluate(()=>{
 const d=document.querySelector('[role=dialog]')
 const vis=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'
 const val=e=>[e.closest('label')?.innerText?.split('\n')[0]||e.ariaLabel,e.closest('.ant-select')?.innerText||e.value,e.required,e.getAttribute('aria-invalid'),e.validationMessage,e===document.activeElement,getComputedStyle(e.closest('.ant-input,.ant-select')||e).borderColor]
 return {time:new Date().toISOString(),online:navigator.onLine,body:d?.innerText,fields:[...d?.querySelectorAll('input,textarea')||[]].filter(vis).map(val),feedback:[...document.querySelectorAll('[role=alert],.ant-message-notice-content,.ant-form-item-explain-error,.workspace-alert')].filter(vis).map(e=>e.innerText),buttons:[...d?.querySelectorAll('button')||[]].filter(vis).map(e=>[e.innerText,e.disabled,e.classList.contains('ant-btn-loading')])}
})
await run('结算重开',[['/finance/settlement','D09']],async(r,route,v,tag)=>{
 const [,name,label]=routes.find(t=>t[0]===route)
 const id='UIQA531-LOCAL-'+v[0]
 r.original=await core()
 await act('xpath=(//button[normalize-space(.)="'+name+'"])[1]','只检查表单离线提示')
 const q='xpath='+D+'//button[normalize-space(.)="'+label+'"]'
 const mark=async key=>{await settle();r[key]=await state();r[key+'Shot']=await shot(tag+'-recheck-'+key,v)}
 const fill=async(label,val)=>{const f='xpath='+D+'//label[starts-with(normalize-space(.),"'+label+'")]//*[self::input or self::textarea]';await page.fill(f,val)}
 const pick=async(label,code)=>{
  const f='xpath='+D+'//label[starts-with(normalize-space(.),"'+label+'")]//input[@role="combobox"]'
  await page.focus(f);await page.keyboard.press('ArrowDown');await snap();await page.fill(f,code)
  const opt='xpath=//*[contains(@class,"ant-select-dropdown") and not(contains(@class,"ant-select-dropdown-hidden"))]//*[contains(concat(" ",normalize-space(@class)," ")," ant-select-item-option ") and contains(normalize-space(.),'+JSON.stringify(code)+')]'
  await page.waitForSelector(opt,{timeout:5200});await act(opt,'读取已建档的演示关联名称')
 }
 if(route.endsWith('receipts')){
  await pick('客户','UIQA530-C-01');await fill('付款人',id);await fill('收款金额','1.23');await fill('收款银行账号','TEST-ONLY-530')
 }else if(route.endsWith('payments')){
  await pick('供应商','UIQA530-S-01');await fill('供应商发票号',id);await fill('发票金额','1.23')
 }else if(route.endsWith('fees')){
  await pick('合作伙伴名称','UIQA530-B-01');await fill('费用发票号',id);await fill('发票金额','1.23')
 }else if(route.endsWith('tax')){
  await fill('备注',id);await fill('出运单号',id);await fill('客户名称','UIQA530 测试客户 01');await fill('可退税金额','1.23')
 }else{await fill('备注',id)}
 await show(q,v)
 await page.cdp('Network.enable')
 try{
  await page.cdp('Fetch.enable',{patterns:[{urlPattern:origin+'/api/*',requestStage:'Request'}]})
  await page.events()
  await page.cdp('Network.emulateNetworkConditions',{...net,offline:true})
  await mark('before')
  if(r.before.online!==false||new URL(await page.url()).origin!==origin||!JSON.stringify(r.before.fields).includes(id))throw Error('无法确认离线环境或临时标识')
  await page.click(q,{label:'离线核对本地校验与失败保留'})
  await page.evaluate(async()=>{for(let i=0;i<18;i++)await new Promise(requestAnimationFrame)})
  r.pending=await state();r.pendingShot=await shot(tag+'-recheck-waiting',v)
  const failures=(await page.events()).filter(e=>e.method==='Fetch.requestPaused')
  r.held=failures.length
  for(const e of failures)await page.cdp('Fetch.failRequest',{requestId:e.params.requestId,errorReason:'InternetDisconnected'})
  await mark('after')
  await page.keyboard.press('Tab');await mark('blur')
  await page.keyboard.press('Escape');await settle()
  r.closed=await state()
 }finally{
  try{if(await page.evaluate(()=>!!document.querySelector('[role=dialog]')))await page.keyboard.press('Escape')}finally{
   for(const e of (await page.events()).filter(e=>e.method==='Fetch.requestPaused'))await page.cdp('Fetch.failRequest',{requestId:e.params.requestId,errorReason:'InternetDisconnected'}).catch(()=>{})
   await page.cdp('Fetch.disable')
   await page.cdp('Network.emulateNetworkConditions',net);await page.cdp('Network.disable')
  }
 }
 if(!r.after.body){
   await act('xpath=(//button[normalize-space(.)="新增结算"])[1]','恢复网络并核实失败草稿是否保留')
   await mark('reopened')
   await page.keyboard.press('Escape');await settle()
 }
 await page.reload();await settle()
 r.recheck=await core()
 r.result='仅断网检查，无联网提交'
})
