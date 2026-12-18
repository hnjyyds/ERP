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
const route='/purchase/followup',v=viewports[0]
const inputs=(await get('../round-530/合同建档')).filter(x=>x.route==='/purchase/contracts'&&x.done)
const modal=async()=>page.evaluate(()=>{
 const d=document.querySelector('[role=dialog]')
 return {text:d?.innerText,contract:document.querySelector('#followup-contract-id')?.closest('.ant-select')?.innerText,base:document.querySelector('#followup-base-date')?.value,buttons:[...d?.querySelectorAll('button')||[]].map(e=>[e.innerText,e.disabled,e.classList.contains('ant-btn-loading')]),feedback:[...document.querySelectorAll('[role=alert],.workspace-alert,.ant-message-notice-content,.ant-form-item-explain-error')].map(e=>e.innerText)}
})
const net={offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1}
const output=await fs.readFile(dir+'/跟单.json','utf8').then(JSON.parse,()=>[])
const store=()=>save('跟单',output)
try{
 for(const [i,input]of inputs.entries()){
  const id=input.code
  if(output.some(z=>z.id===id&&z.done))continue
  await nav(route,v)
  const before=await core()
  if(before.tables[0].rows.length!==i||!input.token.startsWith('UIQA530-PC-')||!id.startsWith('PC-')||before.body.includes(id)||output.some(z=>z.id===id&&z.sent))throw Error('记录状态变化，核对回执后再操作')
  const r={route,id,time:new Date().toISOString(),view:v,build,index:i}
  output[i]=r
  await act(button(workspace,'配置/生成'),'查看跟单计划创建条件')
  const q='#followup-contract-id'
  await page.focus(q);await page.keyboard.press('ArrowDown');await snap();await page.fill(q,id)
  const opt='xpath=//*[contains(@class,"ant-select-dropdown") and not(contains(@class,"ant-select-dropdown-hidden"))]//*[contains(concat(" ",normalize-space(@class)," ")," ant-select-item-option ") and contains(normalize-space(.),'+JSON.stringify(id)+')]'
  await page.waitForSelector(opt,{timeout:5500})
  await act(opt,'选中隔离测试采购合同')
  const base=i===0?'2026-12-04':'2026-12-18'
  await page.waitForLoadState('networkidle',{idleMs:380})
  if(i===0){
   await page.focus('#followup-base-date')
   await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowRight')
   for(let k=0;k<14;k++)await page.keyboard.press('ArrowDown')
   await page.keyboard.press('Tab')
  }
  await settle()
  const btn='xpath=//*[@role="dialog"]//button[normalize-space(.)="生成跟单计划"]'
  await show(btn,v)
  r.draft=await modal()
  if(!r.draft.contract?.includes(id)||r.draft.base!==base||await page.url()!==origin+route)throw Error('合同关联未核实')
  if(!i){
   r.filledShot=await shot('followup-start',v)
   await page.cdp('Network.enable')
   try{
    await page.cdp('Network.setBlockedURLs',{urls:[origin+'/api/*']})
    await act(btn,'验证跟单计划断网反馈及填值保留')
    r.err=await modal();r.errorShot=await shot('followup-failed',v)
   }finally{await page.cdp('Network.setBlockedURLs',{urls:[]})}
   await store()
   if(r.err.contract!==r.draft.contract||r.err.base!==base||!r.err.feedback.length)throw Error('未取得安全重试条件')
   await page.cdp('Network.emulateNetworkConditions',{...net,latency:650})
  }
  if(await page.url()!==origin+route)throw Error('页面变化')
  r.sent=true;await store();await snap();await page.click(btn,{label:'只生成独立测试跟单计划'})
  if(!i){await frame();r.pending=await modal();r.pendingShot=await shot('followup-pending',v)}
  await page.waitForLoadState('networkidle',{idleMs:530})
  if(!i)await page.cdp('Network.emulateNetworkConditions',net)
  await settle()
  r.feedback=await modal();r.saved=await core();r.savedShot=await shot('followup-save-'+i,v);await store()
  if(!r.saved.body.includes(id))throw Error('保存后未出现本单，请核对反馈')
  await page.goto(origin+route);await settle()
  r.reload=await core()
  if(r.reload.tables[0].rows.length!==i+1||!r.reload.tables[0].rows.some(s=>s.startsWith(id+' ')))throw Error('记录数或编号不符')
  r.done=true;await store()
 }
}finally{await page.cdp('Network.emulateNetworkConditions',net).catch(()=>{});await page.cdp('Network.disable').catch(()=>{});await page.cdp('Emulation.clearDeviceMetricsOverride')}
