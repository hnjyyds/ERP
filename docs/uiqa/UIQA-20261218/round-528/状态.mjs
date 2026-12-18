const task=await useTaskSpace('新裴贸易 三批验收续检')
const page=(await task.tabs()).find(t=>t.label==='p1').page
const fs=await import('node:fs/promises')
const dir='/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261218/round-528'
const {origin,ready,screenshot,resize,click,collect,viewports,workspace,button,chooseRemote}=await import('/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261215/final-coverage-500/浏览器采证工具.mjs')
const build='index-Qi5eNmuL.js'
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
const init=JSON.parse(await fs.readFile(dir+'/覆盖矩阵.json','utf8'))
const chosen=['/sample/records','/finance/misc','/purchase/followup','/workspace/todos','/workspace/notifications','/workspace/schedules','/quality/tasks','/quality/inspections','/sales/shipments','/finance/settlement','/finance/reports']
const routes=[...new Set(init.map(x=>x.route))]
const observed=JSON.parse(await fs.readFile(dir+'/入口.json','utf8'))
const live=new Map([...observed.menus,...observed.other])
if(routes.some(route=>!live.has(route)))throw Error('已变化入口需核实')
const desk=viewports[0]
const info=()=>page.evaluate(()=>{
 const root=document.querySelector('.react-workspace')
 return {dpr:devicePixelRatio,view:[innerWidth,innerHeight],wide:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,scroll:scrollY,route:location.pathname,lang:document.documentElement.lang,zone:Intl.DateTimeFormat().resolvedOptions().timeZone,detail:root.innerText.slice(0,23000),heading:root.querySelector('h1')?.innerText,widgets:[...root.querySelectorAll('input,select,textarea,button[role=switch]')].filter(e=>e.getClientRects().length).map(e=>[e.type,e.id,e.placeholder||e.ariaLabel,e.disabled]),sort:root.querySelectorAll('th[aria-sort],.ant-table-column-has-sorters').length}
})
await run('状态',routes.map(x=>[x,'检查']),async(r,route,view,tag)=>{
 r.state=await info()
 r.normal=await core()
 r.topShot=await shot(tag+'-initial',view)
 if(view[0]===1440&&r.normal.tables[0]?.pager){
  const q='.ant-pagination input[role=combobox] >> nth=0'
  if(await page.evaluate(()=>!!document.querySelector('.ant-pagination input[role=combobox]'))){
   await act(q,'核对可选每页条数及最小页容量')
   const h='.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option'
   r.options=await page.evaluate(s=>[...document.querySelectorAll(s)].map(e=>e.innerText),h)
   r.optionsShot=await shot(tag+'-choice',view)
   if(r.options[0]?.startsWith('20')&&r.options[1]?.startsWith('50')){
    await act(h+' >> nth=0','切换每页二十条核对有效页')
    r.small=await core();r.smallShot=await shot(tag+'-20',view)
    await act(q,'展开条数选项')
    await act(h+' >> nth=1','返回每页五十条')
    r.reset=await core()
   }else await page.keyboard.press('Escape')
  }
 }
 await page.mouse.move(view[0]-17,Math.round(view[1]*.72),{label:'定位页面右侧滚动区'})
 await page.mouse.wheel(0,45000,{label:'检查末行状态和可用动作'})
 await settle()
 r.end=await page.evaluate(()=>[scrollY,document.documentElement.scrollHeight,innerHeight])
 r.lastShot=await shot(tag+'-last',view)
 r.result='已采证'
})
