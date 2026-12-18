const task=await useTaskSpace('新裴贸易 三批验收续检')
const page=(await task.tabs()).find(t=>t.label==='p1').page
const fs=await import('node:fs/promises')
const dir='/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261218/round-528/复验'
const {origin,ready,screenshot,resize,click,collect,viewports,workspace,button,chooseRemote}=await import('/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261215/final-coverage-500/浏览器采证工具.mjs')
const build='index-B9FAeuR2.js'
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
const show=async(q,view)=>{
 await snap()
 await page.hover(q,{label:'定位目标控件与命中范围',timeout:2400})
 await frame()
}
const act=async(q,n)=>{await snap();await page.click(q,{label:n});await settle()}
const listed=()=>page.evaluate(()=>{
 const root=document.querySelector('.react-workspace')
 return {path:location.pathname+location.search,txt:root.innerText.slice(0,5000),blocks:[...root.querySelectorAll('table')].map(t=>({head:t.querySelector('thead')?.innerText.trim(),rows:[...t.querySelectorAll('tbody tr')].map(e=>e.innerText.trim()).filter(Boolean)}))}
})
const expose=async (selector,tag,view)=>{
 await show(selector,view)
 await settle()
 const target=await page.evaluate(q=>{
  const el=document.evaluate(q.slice(6),document,null,XPathResult.FIRST_ORDERED_NODE_TYPE,null).singleNodeValue
  const b=el.getBoundingClientRect()
  return {txt:el.innerText,rect:[b.left,b.top,b.width,b.height],hit:el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))}
 },selector)
 return {...target,shot:await shot(tag,view)}
}
await run('日期交叉',[['/sales/shipments','F01']],async(r,route,view,tag)=>{
 r.items=[]
 await nav('/sales/contracts',view)
 r.contract=await listed()
 const contract='xpath=//tr[td[normalize-space(.)="EC-F8D7RX"]]/td[normalize-space(.)="2026-11-25"]'
 r.sourceDate=await expose(contract,'date-src',view)
 for(const [i,code]of ['SP-66Y9HW','SP-DAEPEG'].entries()){
  const x={code};r.items.push(x)
  await nav(route,view)
  x.list=await listed()
  const row='xpath=//tr[td[normalize-space(.)="'+code+'"]]'
  x.planned=await expose(row+'/td[5]','date-list-'+i,view)
  await act(row+'//button[normalize-space(.)="查看详情"]','复查同一出货计划和商品明细的日期')
  x.detail=await listed()
  const plan='xpath=//dt[normalize-space(.)="本次计划出运日"]/following-sibling::dd[1]'
  x.head=await expose(plan,'head-'+i,view)
  const note='xpath=(//tr[td[normalize-space(.)="'+code+'"]]/td[contains(.,"计划于")])[1]'
  x.notice=await expose(note,'date-notice-'+i,view)
  const cell='xpath=(//tr[td[normalize-space(.)="QA261112-P01"]]/td[last()])[1]'
  x.line=await expose(cell,'date-item-'+i,view)
  await page.reload();await settle();x.refreshed=await listed()
  x.headAgain=await expose(plan,'refresh-head-'+i,view)
  x.reload=await expose(cell,'date-reload-'+i,view)
 }
 r.width=await page.evaluate(()=>document.documentElement.scrollWidth)
 r.result='已采证'
})
