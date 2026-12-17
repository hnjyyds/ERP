const task=await useTaskSpace('新裴贸易 三批验收续检')
const page=(await task.tabs()).find(t=>t.label==='p1').page
const fs=await import('node:fs/promises')
const dir='/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261217/round-523/复验'
const {origin,ready,screenshot,resize,click,collect,viewports,workspace,button,chooseRemote}=await import('/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261215/final-coverage-500/浏览器采证工具.mjs')
const build='index-DlplOuHW.js'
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
const details=JSON.parse(await fs.readFile(dir+'/../日程保存.json','utf8'))
if(!details.attempt||!details.list?.body?.includes(details.token))throw Error('没有可核对的本轮日程')
const cards=()=>page.evaluate(()=>[...document.querySelectorAll('button.dashboard-timeline-item')].map(e=>e.innerText))
await run('日程回读',[['/','D09'],['/workspace/schedules','C08']],async(r,route,view,tag)=>{
 r.cards=await cards()
 r.list=await read()
 r.listShot=await shot(tag+'-timeline',view)
 for(const [i,name] of [details.token,'UIQA517-SCHEDULE-390'].entries()){
  const target='xpath=//button[contains(@class,"dashboard-timeline-item") and (@aria-label="'+name+'" or contains(normalize-space(.),"'+name+'"))]'
  if(!r.cards.some(s=>s.includes(name)))continue
  await show(target,view)
  r['cardShot'+i]=await shot(tag+'-event-'+i,view)
  await act(target,'按状态查看日程时间和备注')
  r['detail'+i]=await read()
  r['detailShot'+i]=await shot(tag+'-event-detail-'+i,view)
  r['back'+i]=await exit('escape')
  await settle()
  r['restored'+i]=await focus()
  r['restoredShot'+i]=await shot(tag+'-restored-'+i,view)
  if(route==='/workspace/schedules'&&i===0){
   await act(target,'重新进入本人日程详情')
   await act('xpath=//*[@role="dialog"]//button[normalize-space(.)="编辑日程"]','核对进入编辑时不抢走焦点')
   r.edit=await read()
   r.editFocus=await focus()
   await exit('escape')
   await settle()
   r.editBack=await focus()
   r.editShot=await shot(tag+'-edit-back',view)
  }
 }
 r.end=await cards()
 r.endShot=await shot(tag+'-timeline-back',view)
 r.result='已采证'
})
