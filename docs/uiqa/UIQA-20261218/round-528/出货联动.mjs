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
const ids=['SP-66Y9HW','SP-DAEPEG']
const inspect=()=>page.evaluate(()=>{
 const m=document.querySelector('[role=dialog]')||document.querySelector('.react-workspace')
 return {body:m.innerText.slice(0,2700),fields:[...m.querySelectorAll('input,textarea')].filter(e=>e.getClientRects().length).map(e=>[e.ariaLabel||e.closest('label')?.innerText.split('\n')[0],e.closest('.ant-select')?.innerText||e.value]),buttons:[...m.querySelectorAll('button')].map(e=>[e.innerText,e.disabled]),options:[...document.querySelectorAll('.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option')].map(e=>e.innerText)}
})
await run('出货联动',[['/sales/shipments','C08'],['/finance/settlement','D03'],['/finance/overview','A06'],['/reporting','F01']],async(r,route,view,tag)=>{
 r.before=await core();r.shot=await shot('actual-'+tag,view)
 if(route==='/sales/shipments'){
  r.items=[]
  for(const [i,k] of ids.entries()){
   const q='xpath=//tr[td[normalize-space(.)="'+k+'"]]//button[normalize-space(.)="查看详情"]'
   await show(q,view);const x={id:k,entry:await shot(tag+'-entry-'+i,view)}
   r.items.push(x)
   await act(q,'从同一列表进入草稿和已审批详情')
   x.open=await core();x.openShot=await shot(tag+'-open-'+i,view)
   await page.reload();await settle()
   x.refresh=await core();x.refreshShot=await shot(tag+'-reopen-'+i,view)
   await act('xpath=//button[normalize-space(.)="返回列表"]','返回原列表核对另一状态')
   x.back=await core()
  }
 }else if(route==='/finance/settlement'){
  await act(button(workspace,'新增结算'),'只读查看可选来源，不锁定结算')
  const q='[role=dialog] input[role=combobox] >> nth=0'
  await page.focus(q);await page.keyboard.press('ArrowDown');await page.waitForLoadState('networkidle',{idleMs:550});await settle()
  r.open=await inspect();r.openShot=await shot(tag+'-choices',view)
  const hasBoth=ids.every(k=>r.open.options.some(s=>s.includes(k)))
  await page.keyboard.press('Escape');await settle()
  if(hasBoth){
   r.select=[]
   for(const [i,id]of ids.entries()){
    await chooseRemote(page,'出运单号',id,build,q);await settle()
    r.select.push({id,info:await inspect(),shot:await shot(tag+'-pick-'+i,view)})
   }
   await page.hover(q,{label:'定位已选来源的清空控件'})
   await act('[role=dialog] .ant-select-clear >> nth=0','清空出运单号并核对其他字段')
   r.clear=await inspect();r.clearShot=await shot(tag+'-removed',view)
  }
  await exit('escape')
 }else if(route==='/reporting'){
  const q='xpath=(//tr[td[contains(.,"QA261112 测试客户")]]//button[normalize-space(.)="查看出货明细"])[1]'
  await show(q,view);r.linkShot=await shot(tag+'-amount',view)
  await act(q,'从客户统计下钻区分两种状态')
  r.detail=await core();r.detailShot=await shot(tag+'-customer',view)
 }else{
  r.detail=await inspect()
  await page.keyboard.press('End');await settle();r.last=await shot('overview-bottom',view)
 }
 r.result='已采证'
})
