const task=await useTaskSpace('新裴贸易 三批验收续检')
const page=(await task.tabs()).find(t=>t.label==='p23').page
const fs=await import('node:fs/promises')
const dir='/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261218/round-531'
const {resize,collect,viewports,workspace,button}=await import('/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261215/final-coverage-500/浏览器采证工具.mjs')
const origin='http://127.0.0.1:18531'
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
const other=task.page('p22')
const route='/system/audit-logs'
const readyB=async v=>{await other.cdp('Page.bringToFront');await resize(other,v);await other.goto('http://127.0.0.1:18530'+route);await other.waitForLoadState('networkidle',{idleMs:350});await other.snapshot()}
try{
await run('零日志',[[route,'A05']],async(r,route,v)=>{
 const input='input[placeholder="输入单号关键字"]'
 const q='xpath=//button[translate(normalize-space(.)," ","")="查询"]'
 const mark=async key=>{
  await settle()
  if(v[0]===390){await page.mouse.move(235,515,{label:'定位审计日志结果区'});await page.mouse.wheel(0,1100,{label:'查看空态提示和恢复操作'});await settle()}
  r[key]=await core();r[key+'Shot']=await shot('audit-'+key,v)
 }
 r.time=new Date().toISOString()
 await mark('blank')
 if(r.blank.tables[0].rows.length!==0)throw Error('审计列表已有记录')
 await page.fill(input,'UIQA531-NOTFOUND')
 await act(q,'核对零记录时的无匹配提示')
 await mark('noMatch')
 await act('xpath=//button[normalize-space(.)="清空筛选"]','清空筛选退回首次状态')
 await mark('restored')
 await page.cdp('Network.enable')
 try{
  await page.cdp('Network.setBlockedURLs',{urls:[origin+'/api/*']})
  await act(q,'离线重查首屏状态')
  await mark('errorState')
 }finally{await page.cdp('Network.setBlockedURLs',{urls:[]});await page.cdp('Network.disable')}
 await act('xpath=//button[translate(normalize-space(.)," ","")="重试"]','恢复网络重试审计查询')
 await mark('retried')
 await page.reload();await mark('refresh')
 await readyB(v)
 const read=async p=>p.evaluate(()=>({url:location.href,at:new Date().toISOString(),view:[innerWidth,innerHeight],build:[...document.scripts].find(t=>t.src.includes('/assets/index-'))?.src.split('/').at(-1),rows:document.querySelectorAll('tbody tr[data-row-key]').length,body:document.querySelector('.react-workspace').innerText.slice(0,200)}))
 r.live=await Promise.all([read(page),read(other)])
 if(r.live[1].build!==build||new URL(r.live[1].url).port!=='18530')throw Error('对照组错误')
 const otherShot='screenshots/audit-has-data-'+v[0]+'.png'
 await other.screenshot({path:dir+'/'+otherShot});r.liveShot=otherShot
 r.result='已取证'
})
}finally{await other.cdp('Emulation.clearDeviceMetricsOverride')}
