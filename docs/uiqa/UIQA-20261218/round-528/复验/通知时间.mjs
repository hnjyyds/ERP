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
const stamps=selector=>page.evaluate(selector=>{
 const entries=[...document.querySelectorAll(selector)].filter(el=>el.getClientRects().length)
 return entries.map(el=>{
  const time=el.querySelector('time'),rect=time?.getBoundingClientRect()
  return {body:el.innerText,iso:time?.dateTime,display:time?.innerText,box:rect?[rect.x,rect.y,rect.width,rect.height]:null,overflow:el.scrollWidth-el.clientWidth,visible:!!rect&&time.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2))}
 })
},selector)
const unread=()=>page.evaluate(()=>document.querySelector('button[aria-label="通知"]')?.innerText)
await run('通知时间',[['/workspace/notifications','F01']],async(r,route,view)=>{
 const entries='.dashboard-reminder'
 r.unread=await unread()
 r.messages=await stamps(entries)
 r.pairs=[]
 for(const [i,needle] of ['已逾期 1 天','还剩 0 天'].entries()){
  if(i){await page.reload();await settle()}
  const row='xpath=(//article[contains(.,"QC-YWXN9M") and contains(.,"'+needle+'")])[1]'
  await show(row+'//time',view)
  if(view[0]===390){
    await page.mouse.move(176,410)
    await page.mouse.wheel(0,180,{label:'查看提醒与生成时间'})
    await settle()
  }
  const stamp=(await stamps(entries)).find(x=>x.body.includes(needle)&&x.body.includes('QC-YWXN9M'))
  r.pairs.push({stamp,shot:await shot('qc-'+i,view)})
 }
 await nav('/quality/tasks',view)
 await act('xpath=//tr[td[normalize-space(.)="QC-YWXN9M"]]//button[normalize-space(.)="查看详情"]','核对原任务排期和当前状态')
 r.detail=await read();r.target=await shot('task',view)
 await nav('/',view)
 const preview='.dashboard-panel-reminders .dashboard-reminder'
 await show(preview,view)
 r.preview=await stamps(preview);r.home=await shot('home',view)
 await act('button[aria-label="通知"]','核对通知预览的跨日时间')
 const bell='.topbar-notification-item'
 r.bell=await stamps(bell);r.first=await shot('bell-top',view)
 await show(bell+' >> nth=-1',view)
 r.last=await stamps(bell);r.bottom=await shot('bell-last',view)
 await page.keyboard.press('Escape');await settle()
 r.unreadAfter=await unread()
 r.width=await page.evaluate(()=>document.documentElement.scrollWidth)
 r.result='已采证'
})
