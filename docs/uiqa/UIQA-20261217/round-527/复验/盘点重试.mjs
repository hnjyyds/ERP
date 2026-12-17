const task=await useTaskSpace('新裴贸易 三批验收续检')
const page=(await task.tabs()).find(t=>t.label==='p1').page
const fs=await import('node:fs/promises')
const dir='/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261217/round-527/复验'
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
const route='/warehouse/stocktakes',view=viewports[0],file=dir+'/盘点草稿.json'
const data=await fs.readFile(file,'utf8').then(JSON.parse,()=>[])
const save=()=>fs.writeFile(file,JSON.stringify(data,null,2))
const net={offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1}
const create='xpath=//*[@role="dialog"]//button[translate(normalize-space(.)," ","")="创建"]'
const item='UIQA517-P-1440',wh='QA261112 测试仓库',loc='QA261112-A01'
const state=()=>page.evaluate(()=>{
 const d=[...document.querySelectorAll('[role=dialog]')].find(e=>e.getClientRects().length)
 const btn=[...d?.querySelectorAll('button')||[]].find(e=>e.innerText.replace(/\s/g,'')==='创建')
 return {visible:!!d,text:d?.innerText,fields:[...d?.querySelectorAll('input')||[]].map(x=>x.type==='checkbox'?x.checked:x.closest('.ant-select')?.innerText||x.value),busy:btn?.disabled||btn?.classList.contains('ant-btn-loading'),messages:[...document.querySelectorAll('.ant-message-notice,.workspace-alert,[role=alert]')].map(e=>e.innerText)}
})
const balance=async()=>{
 await nav('/warehouse/inbound-orders',view)
 const home=await core()
 await act('xpath=//tr[td[normalize-space(.)="XP-IN-MVU9CU"]]//button[normalize-space(.)="查看详情"]','读取原仓库账面总量')
 await page.fill('input[placeholder="商品编码 / 商品名称 / 仓库"]',item)
 await act(button(workspace,'查库存','submit'),'只查询专用测试商品余额与流水')
 const stock=await core()
 if(!/库存余额\s*0 条/.test(stock.body)||!/库存流水\s*0 条/.test(stock.body)||!home.body.includes('59.00'))throw Error('库存样本已变化')
 return {home,stock}
}
try{
 if(data.some(x=>!x.complete))throw Error('先核对已保存记录')
 const reference=await balance()
 await nav(route,view)
 let list=await core()
 if(list.tables[0].rows.length!==21+data.length||!list.body.includes('审批后按差异调整库存'))throw Error('未确认基数及盘点规则')
 const end=1
 for(let i=data.length+1;i<=end;i++){
  const token='UIQA527-RETRY-'+String(i).padStart(2,'0')
  if(list.body.includes(token))throw Error('重复编号')
  const x={token,route,build,view,time:new Date().toISOString(),before:list.tables[0].rows.length}
  if(i===1)x.reference=reference
  await act(button(workspace,'新建盘点单'),'仅创建测试草稿，不提交或调整')
  await chooseRemote(page,'仓库','QA261112',build,'#stocktake-warehouse')
  await chooseRemote(page,'库位',loc,build,'#stocktake-location')
  await page.fill('#stocktake-operator',token)
  await page.fill('[role=dialog] input[aria-label="商品"]','UIQA517 测试图册 1440')
  await page.fill('[role=dialog] input[aria-label="商品编码"]',item)
  await page.fill('[role=dialog] input[aria-label="实盘数"]','0')
  await settle();x.form=await state();x.formShot=await shot(token+'-draft',view)
  if(![wh,loc,token,item,'0'].every(s=>x.form.fields.includes(s))||x.form.fields[2]!==false||x.form.fields.at(-1)!=='0'||x.form.text.includes('审批'))throw Error('测试草稿边界未核实')
  if(i===1){
   await page.cdp('Network.enable')
   try{
    await page.cdp('Network.setBlockedURLs',{urls:[origin+'/api/*']})
    await page.cdp('Network.emulateNetworkConditions',{...net,offline:true})
    await act(create,'验证离线时草稿保留和失败反馈')
    x.failure=await state();x.errorShot=await shot(token+'-offline',view)
   }finally{await page.cdp('Network.emulateNetworkConditions',net);await page.cdp('Network.setBlockedURLs',{urls:[]})}
   await fs.writeFile(dir+'/盘点离线.json',JSON.stringify(x,null,2))
   if(!x.failure.messages.some(m=>/网络连接异常/.test(m))||JSON.stringify(x.form.fields)!==JSON.stringify(x.failure.fields)||x.failure.busy)throw Error('离线回执需核对')
   await page.waitForSelector('.ant-message-notice',{state:'hidden',timeout:8500})
   await page.cdp('Network.emulateNetworkConditions',{...net,latency:1400})
  }
  data.push(x);await save()
  await snap();await page.click(create,{label:'仅保存零差异的演示盘点草稿'})
  if(i===1){await frame();x.pending=await state();x.pendingShot=await shot(token+'-pending',view)}
  await page.waitForFunction(()=>[...document.querySelectorAll('.ant-message-notice,.workspace-alert,[role=alert]')].some(e=>e.getClientRects().length)||![...document.querySelectorAll('[role=dialog]')].some(e=>e.getClientRects().length),undefined,{timeout:8500}).catch(()=>{})
  if(i===1)await page.cdp('Network.emulateNetworkConditions',net)
  await settle();x.feedback=await state();x.afterSave=await core();x.savedShot=await shot(token+'-saved',view);await save()
  await page.reload();await settle();list=await core()
  const fresh=list.tables[0].rows.filter(y=>y.includes(token));x.after=list.tables[0].rows.length;x.row=fresh[0];await save()
  if(fresh.length!==1||!fresh[0].includes('草稿')||x.after!==x.before+1)throw Error('未确认唯一草稿，核对回执')
  x.code=fresh[0].split(' ')[0]
  const link='xpath=//tr[contains(.,"'+token+'")]//button[normalize-space(.)="查看"]'
  await show(link,view);x.listShot=await shot(token+'-refresh',view)
  await act(link,'只读核对盘点草稿及零差异')
  x.detail=await state();x.detailShot=await shot(token+'-detail',view)
  await save()
  if(![item,x.code,'草稿',token].every(s=>x.detail.text.includes(s))||!/差异[：:]\s*0(?:\.0+)?(?:\s|$)/.test(x.detail.text))throw Error('明细需核实')
  await exit('escape')
  if(i===1||i===end){x.stockAfter=await balance();x.balanceShot=await shot(token+'-balance',view);await nav(route,view);list=await core()}
  x.complete=true;await save()
 }
}finally{await save();await page.cdp('Network.emulateNetworkConditions',net);await page.cdp('Network.setBlockedURLs',{urls:[]});await page.cdp('Network.disable');await page.cdp('Emulation.clearDeviceMetricsOverride')}
