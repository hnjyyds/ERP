const task=await useTaskSpace('新裴贸易 三批验收续检')
const page=(await task.tabs()).find(t=>t.label==='p1').page
const fs=await import('node:fs/promises')
const dir='/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261218/round-530'
const {origin,ready,screenshot,resize,click,collect,viewports,workspace,button,chooseRemote}=await import('/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261215/final-coverage-500/浏览器采证工具.mjs')
const build='index-OHpWpsQ6.js'
const snap=()=>page.snapshot({scope:'full_page'})
const settle=async()=>{
 await page.waitForLoadState('networkidle',{idleMs:110,timeout:20000})
 const state=await page.evaluate(b=>({ok:[...document.scripts].some(s=>s.src.endsWith('/'+b)),ready:!!document.querySelector('.react-workspace'),visible:document.visibilityState}),build)
 if(!state.ok)throw Error('build changed')
 if(!state.ready)await page.waitForSelector('.react-workspace',{timeout:6000})
 if(state.visible!=='visible')await page.cdp('Page.bringToFront')
 await page.waitForLoadState('networkidle',{idleMs:80})
 await page.waitForFunction(()=>!document.getAnimations().some(a=>a.playState==='running'&&Number.isFinite(a.effect?.getComputedTiming().endTime)),undefined,{timeout:6500})
 await snap()
}
const nav=async(route,view)=>{await page.cdp('Page.bringToFront');await resize(page,view);await page.goto(origin+route);await settle()}
const shot=(key,view)=>screenshot(page,dir,key+'-'+view[0],view)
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
const pool=JSON.parse(await fs.readFile(dir+'/覆盖矩阵.json','utf8'))
const casesFor=(id,views)=>pool.filter(x=>x.id===id).map(x=>[x.route,id,views])
await run('双重重试',[['/warehouse/inbound-orders','A05']],async(r,route,view,tag)=>{
 r.before=await core()
 if(view[0]<768)await act('button[aria-label="业务导航"]','打开窄屏导航')
 const away=route==='/'?'/masterdata/customers':'/'
 await act('aside a[href='+JSON.stringify(away)+']','返回列表外的真实菜单入口').catch(async e=>{
  if(route!=='/')throw e
  await act('xpath=//aside//summary[normalize-space(.)="基础资料"]','定位已观察到的资料分组')
  await act('aside a[href="/masterdata/customers"]','切换到其他业务页面')
 })
 if(view[0]<768)await act('button[aria-label="业务导航"]','重新展开窄屏业务分组')
 let q='aside a[href='+JSON.stringify(route)+']'
 if(route.startsWith('/workspace/')){
  const key={'/workspace/todos':'待办','/workspace/schedules':'今日日程','/workspace/notifications':'未读消息','/workspace/announcements':'公告'}[route]
  q='xpath='+workspace+'//button[starts-with(normalize-space(.),'+JSON.stringify(key)+')]'
 }else if(route==='/finance'){
  await act('xpath=//aside//summary[normalize-space(.)="财务经营"]','展开财务菜单分组')
  q='xpath=//aside//summary[normalize-space(.)="财务摘要"]'
 }else{
  const groups=await page.evaluate(q=>{let e=document.querySelector(q);const names=[];for(;e;e=e.parentElement)if(e.tagName==='DETAILS'&&!e.open)names.unshift(e.querySelector('summary').textContent.trim());return names},q)
  for(const name of groups)await act('xpath=//aside//summary[normalize-space(.)='+JSON.stringify(name)+']','定位原入口的菜单分组')
 }
 await page.cdp('Network.enable')
 try{
  await page.cdp('Network.setBlockedURLs',{urls:[origin+'/api/*']})
  await act(q,'在网络中断时重进业务页')
  if(new URL(await page.url()).pathname!==route)throw Error('入口路径未匹配')
  r.failed=await core();r.failedShot=await shot('double-'+tag+'-fail',view)
 }finally{await page.cdp('Network.setBlockedURLs',{urls:[]});await page.cdp('Network.disable')}
 const n=r.failed.buttons.filter(b=>b[0]?.replace(/\s/g,'')==='重试').length
 r.retry=n
 if(n){
  await act('xpath=('+workspace+'//button[translate(normalize-space(.)," ","")="重试"])[1]','恢复网络后重试首个失败区域')
  r.restored=await core();r.restoredShot=await shot('double-'+tag+'-recovered',view)
  if(r.restored.buttons.some(x=>x[0]?.replace(/\s/g,'')==='重试')){
   await act('xpath=('+workspace+'//button[translate(normalize-space(.)," ","")="重试"])[1]','恢复列表和数据汇总的另一个区域')
   r.second=await core();r.secondShot=await shot('second-retry',view)
  }
 }else{
  await page.reload();await settle();r.reload=await core();r.reloadShot=await shot('double-'+tag+'-reload',view)
 }
 r.result='实测'
})
