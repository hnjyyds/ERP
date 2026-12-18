const task=await useTaskSpace('新裴贸易 三批验收续检')
const page=(await task.tabs()).find(t=>t.label==='p1').page
const fs=await import('node:fs/promises')
const dir='/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261218/round-529/复验'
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
const qrow=(code)=>'xpath=(//tbody/tr[td[contains(normalize-space(.),'+JSON.stringify(code)+')]])[1]'
const entries=[['PR-GZN8H6','QA261112-INV01','/finance/payments'],['PR-ZAWWF6','QA261112-INV01','/finance/payments'],['FPR-G7WTAX','QA261112-FEE01','/finance/fees'],['QA261112-RB01','','/finance/reimbursements']]
const unread=()=>page.evaluate(()=>document.querySelector('button[aria-label="通知"]').innerText)
await run('消息定位',[['/workspace/notifications','C08']],async (r,route,view,tag)=>{
 r.unread=await unread();r.items=[]
 for(const [i,[id,invoice,path]]of entries.entries()){
  if(i)await nav(route,view)
  const row='xpath=(//article[contains(.,"'+id+'") and contains(.,"已读")])[1]'
  const x={id,invoice};r.items.push(x)
  const btn=row+'//button[normalize-space(.)="查看单据"]'
  await show(btn,view)
  x.message=await page.evaluate(key=>[...document.querySelectorAll('article')].find(e=>e.innerText.includes(key)&&e.innerText.includes('已读'))?.innerText,id)
  if(!x.message?.includes(id))throw Error('当前无匹配的已读样本')
  x.messageShot=await shot('source-'+id,view)
  await act(btn,'复核已读消息指向的申请')
  x.landing=await core();x.landingShot=await shot('landing-'+id,view)
  if(!invoice)continue
  if(!x.landing.body.includes(id)||!x.landing.body.includes(invoice))throw Error('未定位对应申请和发票 '+id)
  x.alignment=await page.evaluate(()=>{
   const pos=q=>{const b=document.querySelector('.finance-request-detail '+q).getBoundingClientRect();return [b.left,b.top,b.width,b.height,b.top+b.height/2]}
   return {title:pos('.panel-title'),action:pos('button'),remark:pos('.finance-request-remark'),grid:pos('dl')}
  })
  x.layout=await page.evaluate(()=>({w:document.documentElement.scrollWidth,cells:[...document.querySelectorAll('dd,dt')].map(e=>[e.innerText,e.scrollWidth-e.clientWidth]),buttons:[...document.querySelectorAll('.finance-page button')].map(e=>[e.innerText,e.getBoundingClientRect().height,e.getBoundingClientRect().right])}))
  await page.reload();await settle()
  x.reload=await core();x.refreshShot=await shot('refresh-'+id,view)
  await page.keyboard.press('End');await settle()
  await page.waitForFunction(()=>window.scrollY+innerHeight>=document.documentElement.scrollHeight-1,undefined,{timeout:2200})
  x.hit=await page.evaluate(()=>{const e=document.querySelector('.finance-request-detail button'),b=e.getBoundingClientRect();return {rect:[b.left,b.top,b.width,b.height],ok:e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)),last:document.querySelector('.finance-request-remark')?.innerText}})
  x.lastShot=await shot('last-'+id,view)
  await act('xpath=//button[normalize-space(.)="查找关联发票"]','核对来源发票筛选和列表')
  x.linked=await core();x.linkShot=await shot('linked-'+id,view)
 }
 r.endUnread=await unread()
 r.result='已采证'
})
