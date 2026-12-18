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
const route='/sales/shipments',view=viewports[0],contract='EC-F8D7RX'
const details=async()=>{
 await nav('/sales/contracts',view)
 const q='xpath=//tr[td[normalize-space(.)="'+contract+'"]]//button[normalize-space(.)="查看详情"]'
 await act(q,'从测试合同核对审批和出货进度')
 return core()
}
const status=()=>page.evaluate(()=>[...document.querySelectorAll('.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option')].map(e=>e.innerText))
const capture=()=>page.evaluate(()=>{const m=document.querySelector('[role=dialog]');return {text:m?.innerText,fields:[...m?.querySelectorAll('input,textarea')||[]].map(e=>[e.ariaLabel||e.closest('label')?.innerText.split('\n')[0],e.closest('.ant-select')?.innerText||e.value,e.type,e.required,e.min,e.max]),actions:[...m?.querySelectorAll('button')||[]].map(e=>[e.innerText,e.type,e.disabled])}})
const showForm=async()=>{
 await act(button(workspace,'生成出货明细'),'核对出货草稿创建边界')
 await chooseRemote(page,'出口合同 A',contract,build,'#shipment-contract-a')
 await settle()
 return capture()
}
const file=dir+'/出货草稿.json'
const saved=await fs.readFile(file,'utf8').then(JSON.parse,()=>[])
const store=()=>fs.writeFile(file,JSON.stringify(saved,null,2))
const net={offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1}
const action='[role=dialog] button[type=submit]'
const draft=()=>page.evaluate(()=>{
 const d=document.querySelector('[role=dialog]'),b=d?.querySelector('button[type=submit]')
 return {text:d?.innerText,fields:[...d?.querySelectorAll('input,textarea')||[]].map(e=>e.closest('.ant-select')?.innerText||e.value),feedback:[...document.querySelectorAll('.ant-message-notice,.workspace-alert,[role=alert]')].map(e=>e.innerText),busy:!!(b?.disabled||b?.classList.contains('ant-btn-loading'))}
})
const inspect=async()=>{
 const a=await details()
 await nav('/warehouse/inbound-orders',view)
 const b=await core()
 await nav('/warehouse/outbound-plans',view)
 const c=await core()
 if(!a.body.includes('QA261112 全流程测试出口合同')||!a.body.includes('已审批 / 未回签')||!a.body.includes('0 / 20')||!a.body.includes('USD 307.50')||!b.body.includes('59.00')||c.tables[0].rows.length!==1)throw Error('测试合同、出库计划或库存条件变化')
 return {contract:a.body.slice(0,568),stock:b.body.slice(0,115),plans:c.tables[0].rows}
}
try{
 if(saved.some(r=>!r.done))throw Error('请先核对回执')
 const before=await inspect()
 await nav(route,view)
 let list=await core()
 if(list.tables[0].rows.length!==1+saved.length||!list.body.includes('SP-DAEPEG'))throw Error('基数变化')
 const end=1
 for(let i=1+saved.length;i<=end;i++){
  const token='UIQA528-SP-'+String(i).padStart(2,'0')
  if(list.body.includes(token))throw Error('标识已有记录')
  const x={token,build,route,view,time:new Date().toISOString(),initial:before,count:list.tables[0].rows.length}
  const start=await showForm()
  if(!start.text.includes('QA261112 测试客户')||start.actions.at(-1)[0]!=='生成出货明细')throw Error('未确认测试客户与草稿入口')
  const fill=async(k,v)=>page.fill('xpath=//*[@role="dialog"]//label[starts-with(normalize-space(.),"'+k+'")]//input',v)
  await fill('合同 A 出货数量','1')
  await fill('目的港','UIQA 测试港')
  await fill('船名航次',token)
  await settle();x.head=await shot(token+'-start',view)
  await fill('出货备注',token+' 仅作验收草稿，不提交、不发运、不结算')
  await settle();x.form=await draft();x.filled=await shot(token+'-draft',view)
  if(!x.form.fields.includes(token)||x.form.fields[5]!=='1'||x.form.fields[7]!==''||!x.form.fields[4].includes(contract)||!x.form.fields.at(-1).includes('不发运'))throw Error('表单复核失败')
  if(i===1){
   await page.cdp('Network.enable')
   try{
    await page.cdp('Network.setBlockedURLs',{urls:[origin+'/api/*']})
    await page.cdp('Network.emulateNetworkConditions',{...net,offline:true})
    await act(action,'隔离网络验证生成失败的草稿保留')
    x.failure=await draft();x.failShot=await shot(token+'-error',view)
   }finally{await page.cdp('Network.emulateNetworkConditions',net);await page.cdp('Network.setBlockedURLs',{urls:[]})}
   await fs.writeFile(dir+'/出货离线.json',JSON.stringify(x,null,2))
   if(x.failure.busy||JSON.stringify(x.form.fields)!==JSON.stringify(x.failure.fields)||!x.failure.feedback.some(t=>/网络|失败/.test(t)))throw Error('失败回显待核实')
   await page.waitForSelector('.ant-message-notice',{state:'hidden',timeout:7000}).catch(()=>{})
   await page.cdp('Network.emulateNetworkConditions',{...net,latency:1350})
  }
  saved.push(x);await store()
  await snap();await page.click(action,{label:'仅保存测试出货计划草稿'})
  if(i===1){await frame();x.saving=await draft();x.busyShot=await shot(token+'-pending',view)}
  await page.waitForFunction(()=>[...document.querySelectorAll('.ant-message-notice,.workspace-alert,[role=alert]')].some(e=>e.getClientRects().length)||![...document.querySelectorAll('[role=dialog]')].some(e=>e.getClientRects().length),undefined,{timeout:9000}).catch(()=>{})
  if(i===1)await page.cdp('Network.emulateNetworkConditions',net)
  await settle();x.feedback=await draft();x.receipt=await core();x.savedShot=await shot(token+'-saved',view);await store()
  await nav(route,view);await page.reload();await settle()
  const fresh=await core(),old=new Set(list.tables[0].rows.map(z=>z.split(' ')[0]))
  x.after=fresh.tables[0].rows.length;x.diff=fresh.tables[0].rows.filter(z=>!old.has(z.split(' ')[0]));x.top=fresh.body.slice(0,108);x.refreshShot=await shot(token+'-refreshed',view)
  await store()
  if(x.diff.length!==1||!x.diff[0].includes('草稿')||x.after!==x.count+1)throw Error('草稿结果或数量不符，停止操作')
  x.code=x.diff[0].split(' ')[0]
  await act('xpath=//tr[td[normalize-space(.)="'+x.code+'"]]//button[normalize-space(.)="查看详情"]','回读草稿编号和原合同来源')
  x.detail=await core();x.detailShot=await shot(token+'-detail',view)
  await store()
  if(![token,contract,'草稿','QA261112 测试客户'].every(s=>x.detail.body.includes(s)))throw Error('标识或状态需核对')
  x.check=await inspect()
  if(JSON.stringify(x.check)!==JSON.stringify(before))throw Error('上游数据需人工比对')
  x.done=true;await store()
  await nav(route,view);list=await core()
 }
}finally{await store();await page.cdp('Network.emulateNetworkConditions',net);await page.cdp('Network.setBlockedURLs',{urls:[]});await page.cdp('Network.disable');await page.cdp('Emulation.clearDeviceMetricsOverride')}
