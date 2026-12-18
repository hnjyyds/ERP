const task=await useTaskSpace('新裴贸易 三批验收续检')
const page=(await task.tabs()).find(t=>t.label==='p1').page
const fs=await import('node:fs/promises')
const dir='/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261218/round-529'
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
await run('核对范围',[['/warehouse/stocktakes','A05'],['/workspace/todos','A05'],['/purchase/contracts','采购提醒'],['/','待办摘要'],['/workspace/notifications','跟单日期'],['/purchase/followup','节点详情']],async(r,route,view,tag)=>{
 r.before=await core();r.start=await shot(tag+'-link-from',view)
 if(route==='/warehouse/stocktakes'||route==='/workspace/todos'){
  const st=route.startsWith('/warehouse')
  const q=st?'input[placeholder="盘点单 / 仓库 / 库位"]':'input[placeholder="搜索任务、客户或供应商"]'
  await page.fill(q,'UIQA529-NOT-EXIST')
  if(st)await act('xpath=//button[translate(normalize-space(.)," ","")="查询"]','查无匹配盘点单')
  await settle();r.empty=await core();r.emptyShot=await shot(tag+'-empty-filters',view)
  const action=r.empty.buttons.find(([a])=>['清除筛选','清空筛选'].includes(a))[0]
  await act('xpath=//button[normalize-space(.)="'+action+'"]','清除条件并核对恢复数量')
  r.reset=await core();r.clearShot=await shot(tag+'-clear-filters',view)
 }else if(route==='/workspace/notifications'){
  r.line=await page.evaluate(()=>document.querySelector('.react-workspace').innerText.split('\n').filter(x=>x.includes('PC-HR36RU')).slice(0,6))
  r.stamp=await page.evaluate(()=>new Date().toString())
 }else{
  const q=route==='/'?'xpath=(//button[normalize-space(.)="去处理"])[1]':'xpath=//tr[td[normalize-space(.)="PC-HR36RU"]]//button[normalize-space(.)="查看详情"]'
  await show(q,view);r.lineShot=await shot(tag+'-row-src',view)
  await act(q,'对照工作台和原单的节点日期')
  r.detail=await core();r.detailShot=await shot(tag+'-deadlines',view)
  r.timeline=await page.evaluate(()=>document.querySelector('.react-workspace').innerText.split('\n').filter(x=>/日期|逾期|提醒|提交|交货|交期|负责人|经办|采购员|系统管理员|演示/.test(x)).slice(-60))
  await page.keyboard.press('End');await settle();r.remShot=await shot(tag+'-rem',view)
 }
 r.result='已采证'
})
{
const o='.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option'
await run('状态入口',[['/organization/users','A06'],['/workspace/todos','A06'],['/finance/tax','D04'],['/warehouse/inbound-orders','D04']],async(r,route,view,tag)=>{
 r.steps=[]
 const keep=async(key)=>{
  await settle()
  const meta=await page.evaluate(()=>{
   const scope=document.querySelector('[role=dialog]')||document.querySelector('.react-workspace')
   const visible=e=>!!e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'
   return {body:scope.innerText.slice(0,2900),buttons:[...scope.querySelectorAll('button')].filter(visible).map(e=>[e.innerText||e.ariaLabel,e.disabled]),fields:[...scope.querySelectorAll('input,textarea')].filter(visible).map(e=>[e.closest('label')?.innerText||e.ariaLabel||e.placeholder,e.disabled,e.readOnly,e.required,e.matches(':invalid'),e.getAttribute('aria-invalid')]),options:[...document.querySelectorAll('.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option')].filter(visible).map(e=>e.innerText)}
  })
  const item={key,meta,shot:await shot('status-'+tag+'-'+key,view)};r.steps.push(item);return meta
 }
 if(route==='/organization/users'){
  await act('xpath=//*[normalize-space(.)="部门与角色" and not(*)]','查看部门及角色状态')
  await keep('org')
  await page.keyboard.press('End');await keep('orgEnd')
  await nav(route,view)
  const s='input[placeholder="搜索用户、部门或角色"]'
  await page.fill(s,'停用');await keep('disabled')
  await page.fill(s,'');await keep('all')
 }else if(route==='/workspace/todos'){
  for(const [i,label] of ['全局业务待办','我创建的'].entries()){
   if(i)await act('xpath=//label[contains(.,"我创建的")]','对比个人待办状态范围')
   await keep('start'+i)
   for(const [k,f] of ['任务类型筛选','截止状态筛选'].entries()){
    const field='input[aria-label="'+f+'"]'
    if(!await page.evaluate(s=>!!document.querySelector(s),field))continue
    await page.focus(field);await page.keyboard.press('ArrowDown')
    const menu=await keep('menu'+i+k)
    const j=menu.options.findIndex(n=>/已完成|已结束/.test(n))
    if(j>=0){
     await act(o+' >> nth='+j,'核对已完成任务只读入口');await keep('closed'+i+k)
    }else await page.keyboard.press('Escape')
   }
  }
 }else{
  const tax=route==='/finance/tax'
  await act(button(workspace,tax?'领用核销单':'生成/审批入库单'),'只读核对必填字段和按钮')
  await keep('initial')
  const q='[role=dialog] input[type=date] >> nth=0'
  const start=await page.evaluate(()=>document.querySelector('[role=dialog] input[type=date]')?.value)
  if(start){
   await page.fill(q,'');await page.keyboard.press('Tab');await keep('clear')
   await page.fill(q,start);await page.keyboard.press('Tab');await keep('restored')
  }
  await page.keyboard.press('Escape');await settle()
 }
 r.result='已采证'
})
}
