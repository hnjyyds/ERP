const task=await useTaskSpace('新裴贸易 三批验收续检')
const page=(await task.tabs()).find(t=>t.label==='p1').page
const fs=await import('node:fs/promises')
const dir='/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261217/round-524'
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
 if(saved.some(x=>x.route===route&&x.id===id&&x.view[0]===view[0]&&x.done))continue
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
const capture=()=>page.evaluate(()=>{
 const m=[...document.querySelectorAll('[role=dialog]')].find(x=>x.getClientRects().length)
 if(!m)return null
 const e=document.activeElement
 const fields=[...m.querySelectorAll('input:not([type=file],[type=hidden],[type=password]),textarea,select')].filter(a=>a.getClientRects().length)
 return {title:m.querySelector('.ant-modal-title')?.innerText,txt:m.innerText.slice(0,1500),
  values:fields.map(n=>[n.getAttribute('aria-label')||n.closest('label')?.innerText.slice(0,20)||n.placeholder,n.closest('.ant-select')?.innerText.trim()||n.value,n.type,n.disabled]),
  scroll:[...m.querySelectorAll('form,section,div'),m.closest('.ant-modal-wrap')].filter(x=>x&&x.scrollHeight>x.clientHeight+3&&/auto|scroll/.test(getComputedStyle(x).overflowY)).map(x=>[x.scrollTop,x.scrollHeight-x.clientHeight]),focus:e?.getAttribute('aria-label')||e?.innerText.slice(0,16),
  buttons:[...m.querySelectorAll('button')].filter(b=>b.getClientRects().length).map(b=>[b.innerText.replace(/\s/g,''),b.type,b.disabled])}
})
const dialog='//*[@role="dialog"]'
const commands={'/sample/requests':'新增打样单','/sales/shipments':'生成出货明细','/quality/inspections':'新增 QC 单','/warehouse/inbound-orders':'生成/审批入库单','/warehouse/inbound-plans':'生成/排库位','/warehouse/outbound-plans':'生成/排库位','/warehouse/outbound-orders':'生成/审批出库单','/purchase/followup':'配置/生成','/':'新增待办'}
await run('稳定重开',Object.keys(commands).filter(url=>url!=='/').map(url=>[url,'D07']),async(r,route,view,tag)=>{
 const opener=button(workspace,commands[route])
 const open=async()=>{
  await page.focus(opener)
  await frame()
  let f=await focus()
  if(!f.hit){
   await page.mouse.move(Math.floor(view[0]*.65),Math.floor(view[1]*.53),{label:'定位表单入口'})
   await page.mouse.wheel(0,Math.round(f.b[1]-350),{label:'移动到可见操作区'})
   await settle();f=await focus()
  }
  if(!f.hit||f.name.replace(/\s/g,'')!==commands[route].replace(/\s/g,''))throw Error('入口定位未完成')
  await page.keyboard.press('Enter')
  await page.waitForSelector('[role=dialog]',{state:'visible'})
  for(let j=0;j<5;j++)await frame()
  await settle()
  if(!await capture())throw Error('没有弹窗')
 }
 await open()
 r.initial=await capture()
 r.startShot=await shot(tag+'-draft-new',view)
 if(route==='/sample/requests'){
  for(const [name,word,key] of [['打样客户','UIQA517-C-01','customer'],['打样产品','UIQA517-P-1440','product'],['供应商','UIQA517-S-17','supplier']]){
   await chooseRemote(page,name,word,build);await frame();await settle()
   r[key]=await capture();r[key+'Shot']=await shot(tag+'-'+key,view)
  }
  await page.focus('xpath=//*[@role="dialog"]//label[contains(normalize-space(.),"明细产品名称")]//input')
  await settle()
  r.linesShot=await shot(tag+'-lines',view)
  await chooseRemote(page,'打样产品','UIQA517-P-390',build)
  await frame();await settle()
  r.switched=await capture()
  r.switchShot=await shot(tag+'-other-product',view)
  await page.focus('xpath=//*[@role="dialog"]//label[contains(normalize-space(.),"明细产品名称")]//input')
  await frame()
  r.otherShot=await shot(tag+'-other-lines',view)
 }
 if(route==='/quality/inspections'){
  await chooseRemote(page,'采购合同','PC-HR36RU',build,'#quality-contract-id')
  await page.fill('#quality-task-note','UIQA524 临时退出检查，未提交')
 }
 if(route==='/sales/shipments'){
  await chooseRemote(page,'出口合同 A','EC-F8D7RX',build,'#shipment-contract-a')
 }
 if(route.startsWith('/warehouse/')){
  const operator='xpath=('+dialog+'//label[contains(normalize-space(.),"经办人")]//input[@type="text" or not(@type)])[1]'
  await page.fill(operator,'UIQA524 临时经办人')
 }
 if(route==='/purchase/followup'){
  const label='xpath=('+dialog+'//label[contains(normalize-space(.),"模板名称")]//input)[1]'
  await page.fill(label,'UIQA524 未保存的模板')
 }
 if(route==='/'){
  const q='[role=dialog] input[aria-label="标题"]'
  await page.fill(q,'UIQA524 待办未提交内容')
 }
 await settle()
 r.changed=await capture()
 r.filledShot=await shot(tag+'-filled-state',view)
 const cancel=r.changed.buttons.find(([n,t,d])=>n==='取消'&&t==='button'&&!d)
 const last='xpath=('+dialog+'//button[not(@disabled)])[last()]'
 await page.focus(last)
 await frame()
 await settle()
 r.bottom=await capture()
 r.bottomShot=await shot(tag+'-lower',view)
 r.after=await exit(cancel?button(dialog,'取消'):'escape')
 r.afterShot=await shot(tag+'-after-exit',view)
 await open()
 r.reopened=await capture()
 r.reopenShot=await shot(tag+'-opened-again',view)
 r.cross=await exit('[role=dialog] button[aria-label="Close"]')
 if(cancel){
  await open()
  r.escape=await exit('escape')
 }
 r.result='已采证'
})
