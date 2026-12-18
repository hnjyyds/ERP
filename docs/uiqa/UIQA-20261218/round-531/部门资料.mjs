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
const route='/organization/users',token='UIQA531 隔离验收部'
const tab='xpath=//*[normalize-space(.)="部门与角色" and not(*)]'
const field='input[placeholder="如 业务部、财务部"]'
const create='loc=role:button[name="创建部门"]'
const info=()=>page.evaluate(()=>{
 const el=[...document.querySelectorAll('[role=dialog]')].find(e=>e.getClientRects().length)
 return {body:document.querySelector('.react-workspace')?.innerText,dialog:el?.innerText,values:[...el?.querySelectorAll('input')||[]].map(y=>y.closest('.ant-select')?.innerText||y.value),buttons:[...el?.querySelectorAll('button')||[]].map(y=>[y.innerText,y.disabled,y.classList.contains('ant-btn-loading')]),messages:[...document.querySelectorAll('[role=alert],.ant-message-notice-content,.workspace-alert')].map(y=>y.innerText)}
})
const net={offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1}
const v=viewports[0],log=await fs.readFile(dir+'/部门资料.json','utf8').then(JSON.parse,()=>({token,build,route,at:new Date().toISOString(),checks:[]}))
const stash=()=>save('部门资料',log)
try{
 if(!log.sent){
  await nav(route,v);await act(tab,'核对部门初始条数')
  log.start=await info()
  if(log.start.body.includes(token)||!log.start.body.includes('部门\n6')||!log.start.body.includes('用户\n1'))throw Error('基数不匹配')
  await act('loc=role:button[name="新增部门"]','打开独立空部门表单')
  await page.fill(field,token);await page.keyboard.press('Escape');await settle()
  if(await page.evaluate(()=>!!document.querySelector('[role=dialog]')?.getClientRects().length))throw Error('未取消')
  await act('loc=role:button[name="新增部门"]','重开核对无目标残留')
  log.reopen=await info()
  if(log.reopen.values[0]||!log.reopen.dialog?.includes('不选择则为一级部门'))throw Error('存在残留或非独立部门')
  await page.fill(field,token);await settle()
  log.draft=await info();log.filled=await shot('department-start',v)
  if(log.draft.values[0]!==token||await page.url()!==origin+route)throw Error('非目标记录')
  await page.cdp('Network.enable')
  try{
   await page.cdp('Network.setBlockedURLs',{urls:[origin+'/api/*']})
   await act(create,'核对创建失败后保留输入')
   log.error=await info();log.failureShot=await shot('department-offline',v)
  }finally{await page.cdp('Network.setBlockedURLs',{urls:[]})}
  await stash()
  if(log.error.values[0]!==token||!log.error.messages.length||log.error.body.includes(token))throw Error('不满足重试前提')
  await page.cdp('Network.emulateNetworkConditions',{...net,latency:650})
  log.sent=true;await stash();await snap()
  await page.click(create,{label:'仅保存空部门资料不关联人员'})
  await frame();log.pending=await info();log.pendingShot=await shot('department-pending',v)
  await page.waitForLoadState('networkidle',{idleMs:650});await page.cdp('Network.emulateNetworkConditions',net);await settle()
  log.receipt=await info();log.saved=await shot('department-saved',v);await stash()
 }
 for(const view of viewports){
  await nav(route,view);await act(tab,'刷新后核对空部门和用户数')
  const row='xpath=//button[contains(.,"'+token+'")]'
  await show(row,view)
  const x={view,list:await info(),shot:await shot('department-row',view)}
  await act(row,'查看新增测试部门的记录内容')
  x.open=await info();x.openShot=await shot('department-open',view);log.checks.push(x);await stash()
  if(x.open.dialog){await page.keyboard.press('Escape');await settle()}
 }
}finally{await page.cdp('Network.emulateNetworkConditions',net).catch(()=>{});await page.cdp('Network.disable').catch(()=>{});await page.cdp('Emulation.clearDeviceMetricsOverride')}
