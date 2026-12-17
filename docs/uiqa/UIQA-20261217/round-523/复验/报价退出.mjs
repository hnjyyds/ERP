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
const token='QT-9JKQ6X'
const field='input[placeholder="单号 / 客户 / 产品 / 条款"]'
const entry='xpath=//tr[.//td[normalize-space(.)="QT-9JKQ6X"]]//button[normalize-space(.)="查看详情"]'
const edit=button(workspace,'载入编辑')
const state=async()=>({...(await read()),active:await focus(),filter:await page.evaluate(q=>document.querySelector(q)?.value,field)})
await run('报价退出复查',[['/sales/quotations','D10']],async(r,route,view,tag)=>{
 r.events=[]
 for(const mode of ['escape','cancel','close']){
  const trial={mode}
  r.events.push(trial)
  if(mode!=='escape')await nav(route,view)
  await page.fill(field,token);await page.keyboard.press('Enter');await settle()
  trial.filtered=await state()
  if(trial.filtered.filter!==token||!trial.filtered.body.includes('共 1 条'))throw Error('没有得到单条过滤结果')
  trial.filterShot=await shot(tag+'-'+mode+'-filtered',view)
  await act(entry,'由单条过滤结果进入原报价详情')
  trial.detail=await state()
  if(!trial.detail.body.includes('报价单明细 '+token))throw Error('非目标详情')
  await page.focus(edit);await settle()
  trial.trigger=await state()
  trial.detailShot=await shot(tag+'-'+mode+'-detail',view)
  if(trial.trigger.active.name!=='载入编辑')throw Error('入口焦点错误')
  await page.keyboard.press('Enter');await settle()
  trial.modal=await state()
  if(!trial.modal.dialog?.includes('编辑出口报价'))throw Error('未打开编辑')
  trial.openShot=await shot(tag+'-'+mode+'-opened',view)
  await exit(mode==='escape'?mode:mode==='cancel'?button('//*[@role="dialog"]','取消'):'[role=dialog] button[aria-label="Close"]')
  await settle()
  trial.after=await state()
  trial.backShot=await shot(tag+'-'+mode+'-return',view)
  await page.keyboard.press('Tab');await frame()
  trial.tab=await focus()
  if(trial.after.path===trial.detail.path){
   await act('loc=role:button[name="返回列表"]','返回带原单号筛选的列表')
   trial.returned=await state()
   trial.returnShot=await shot(tag+'-'+mode+'-list',view)
  }
 }
 r.result='已采证'
})
