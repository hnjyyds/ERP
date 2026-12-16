const task=await useTaskSpace('新裴贸易 三批验收续检')
const page=(await task.tabs()).find(t=>t.label==='p1').page
const fs=await import('node:fs/promises')
const dir='/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261216/round-522/复验'
const {origin,ready,screenshot,resize,click,collect,viewports,workspace,button,chooseRemote}=await import('/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261215/final-coverage-500/浏览器采证工具.mjs')
const build='index-D4MyNGLi.js'
await page.cdp('Page.bringToFront')
const snap=()=>page.snapshot({scope:'full_page'})
const settle=async()=>{await page.waitForLoadState('networkidle',{idleMs:90,timeout:12000});await page.waitForFunction(()=>!!document.querySelector('.react-workspace')&&!document.getAnimations().some(a=>a.playState==='running'&&Number.isFinite(a.effect.getComputedTiming().endTime)),undefined,{timeout:6000});if(!await page.evaluate(b=>[...document.scripts].some(x=>x.src.endsWith('/'+b)),build))throw Error('build changed');await snap()}
const nav=async(route,view)=>{await resize(page,view);await page.goto(origin+route);await settle()}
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

{
await run('QC回读',[['/quality/inspections','C08'],['/quality/tasks','C08']],async(r,route,view,tag)=>{
 r.list=await read()

 r.detail=[]
 for(const code of ['QC-YWXN9M']){
 const key=tag+'-'+code
 const selector='xpath=//tr[.//td[normalize-space(.)="'+code+'"]]//button[normalize-space(.)="查看详情"]'
 await snap()
 await page.hover(selector,{label:'定位对应任务的查看入口'})
 await settle()
 const item={code}
 r.detail.push(item)
 await click(page,selector,'按单号查看对应状态任务',build)
 item.open=await read()

 await page.reload()
 await settle()
 item.refresh=await read()

 const log='xpath=//tr[.//td[normalize-space(.)="创建任务"]]'
 if(item.refresh.body.includes('创建任务')){
  await page.hover(log,{label:'定位创建任务审计时间'})
  await settle()
  const path='screenshots/'+key+'-log-'+view[0]+'.png'
  const record=await read()
  if(record.view[0]!==view[0]||record.view[1]!==view[1])throw Error('视口变动')
  try{
   await page.screenshot({path:dir+'/'+path})
  }catch(error){
   if(!/timed out|timeout/i.test(String(error)))throw error
   await page.cdp('Page.bringToFront')
   await resize(page,view);await settle()
   const second=await page.cdp('Page.captureScreenshot',{format:'png',fromSurface:false},{timeout:6000})
   await fs.writeFile(dir+'/'+path,Buffer.from(second.data,'base64'))
  }
  const buf=await fs.readFile(dir+'/'+path)
  if(buf.readUInt32BE(16)!==view[0]||buf.readUInt32BE(20)!==view[1])throw Error('截图尺寸错误')
  item.logShot=path
 }
 await page.mouse.move(350,420,{label:'定位详情正文滚动区'})
 await page.mouse.wheel(0,-5000,{label:'回到顶部核对返回入口'})
 await settle()
 await click(page,'loc=role:button[name="返回列表"]','核验详情刷新后的真实返回路径',build)
 item.back=await read()

 if(item.back.path!==route)throw Error('错误返回 '+item.back.path)
 }
 r.result=r.detail.every(x=>[x.open,x.refresh].every(t=>t.body.includes(x.code)&&t.body.includes(x.code==='QC-YWXN9M'?'UIQA522-QC-01':'已完成'))&&x.back.body.includes(x.code))?'通过':'待核'
})

}
