const task=await useTaskSpace('新裴贸易 三批验收续检')
const page=(await task.tabs()).find(t=>t.label==='p22').page
const fs=await import('node:fs/promises')
const dir='/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261218/round-531'
const {resize,collect,viewports,workspace,button}=await import('/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261215/final-coverage-500/浏览器采证工具.mjs')
const origin='http://127.0.0.1:18530'
const screenshot=async(page,dir,key,view)=>{
 const state=await page.evaluate(()=>[location.origin,innerWidth,innerHeight])
 if(JSON.stringify(state)!==JSON.stringify([origin,...view]))throw Error('不是隔离账套视口')
 const out='screenshots/'+key+'.png'
 const data=Buffer.from((await page.cdp('Page.captureScreenshot',{format:'png',captureBeyondViewport:false,fromSurface:true})).data,'base64')
 if(data.readUInt32BE(16)!==view[0]||data.readUInt32BE(20)!==view[1])throw Error('尺寸不符')
 await fs.writeFile(dir+'/'+out,data);return out
}
const build='index-C7Yo8kCm.js'
const snap=()=>page.snapshot({scope:'full_page'})
const settle=async()=>{
 await page.waitForLoadState('networkidle',{idleMs:110,timeout:20000})
 const state=await page.evaluate(b=>({ok:[...document.scripts].some(s=>s.src.endsWith('/'+b)),ready:!!document.querySelector('.react-workspace'),visible:document.visibilityState}),build)
 if(new URL(await page.url()).origin!==origin||!state.ok)throw Error('build changed')
 if(!state.ready)await page.waitForSelector('.react-workspace',{timeout:6000})
 if(state.visible!=='visible')await page.cdp('Page.bringToFront')
 await page.waitForLoadState('networkidle',{idleMs:80})
 await page.waitForFunction(()=>!document.getAnimations().some(a=>a.playState==='running'&&Number.isFinite(a.effect?.getComputedTiming().endTime)),undefined,{timeout:6500})
 await snap()
}
const nav=async(route,view)=>{await page.cdp('Page.bringToFront');await resize(page,view);await page.goto(origin+route);await settle()}
const shot=(key,view)=>screenshot(page,dir,key+'-'+view[0],view)
const shotReady=async(k,v)=>{await settle();return shot(k,v)}
const get=async n=>JSON.parse(await fs.readFile(dir+'/'+n+'.json','utf8'))
const save=(n,x)=>fs.writeFile(dir+'/'+n+'.json',JSON.stringify(x,null,2)+'\n')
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
const cases=await get('../round-530/测试数据/业务链')
const v=viewports[0],route='/finance/port-data'
const sub='xpath=//form[.//button[normalize-space(.)="导入数据"]]'
const form=()=>page.evaluate(()=>{
 const d=[...document.querySelectorAll('.react-workspace form')].find(f=>f.innerText.includes('批次号'))
 return {fields:[...d.querySelectorAll('input')].map(e=>e.closest('.ant-select')?.innerText||e.value),busy:[...d.querySelectorAll('button')].some(b=>b.disabled||b.classList.contains('ant-btn-loading')),feedback:[...document.querySelectorAll('[role=alert],.workspace-alert,.ant-message-notice,.ant-form-item-explain-error')].map(e=>e.innerText)}
})
const net={offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1}
const output=await fs.readFile(dir+'/口岸建档.json','utf8').then(JSON.parse,()=>[])
const store=()=>save('口岸建档',output)
const btn=sub+'//button[normalize-space(.)="导入数据"]'
const readRows=async()=> (await core()).tables.map(x=>x.rows)
try{
 await nav(route,v)
 for(const [i,one] of cases.entries()){
  const doc=one.业务单据.at(-1),batch=doc.测试标识,x=doc.输入参考
  const row=x.报关单号
  const previous=await readRows()
  if(output[i]?.done&&previous[0].some(t=>t.startsWith(row+' ')))continue
  if(await page.url()!==origin+route||!/^UIQA530-PORT-\d{2}$/.test(batch)||previous.some(t=>t.length!==i)||output[i]?.sent)throw Error('停止：账套、基数或编号不符')
  const values={'批次号':batch,'数据来源':'UIQA531 模拟口岸','导入日期':'2026-12-18','报关单号':row,'报关回单号':x.回单号,'商品名称':x.商品名称,'报关金额':x.报关金额,'币种':'CNY'}
  const r={batch,row,build,before:i,time:new Date().toISOString(),values}
  output[i]=r
  for(const [k,val]of Object.entries(values))await page.fill(sub+'//label[starts-with(normalize-space(.),"'+k+'")]//input',val)
  await settle();r.filled=await form()
  if(!Object.values(values).every(y=>r.filled.fields.includes(y))||!r.filled.fields.includes('出口')||r.filled.busy)throw Error('表单核对失败')
  await show(btn,v)
  if(i===0){
   r.filledShot=await shot('port-filled',v)
   await page.cdp('Network.enable')
   try{
    await page.cdp('Network.setBlockedURLs',{urls:[origin+'/api/*']})
    await act(btn,'核对隔离口岸导入失败反馈')
    r.failure=await form();r.failShot=await shot('port-failure',v)
    r.failedPage=await core()
   }finally{await page.cdp('Network.setBlockedURLs',{urls:[]})}
   await store()
   if(JSON.stringify(r.filled.fields)!==JSON.stringify(r.failure.fields)||r.failure.busy||r.failedPage.tables[0].rows.length)throw Error('失败未保留或状态异常')
   await page.cdp('Network.emulateNetworkConditions',{...net,latency:680})
  }
  if(await page.url()!==origin+route)throw Error('账套变化')
  r.sent=true;await store()
  await snap();await page.click(btn,{label:'导入一份本地合成报关样本'})
  if(i===0){await frame();r.saving=await form();r.busyShot=await shot('port-saving',v)}
  await page.waitForFunction(id=>[...document.querySelectorAll('tbody tr[data-row-key]')].some(y=>y.innerText.includes(id)),row,{timeout:7500}).catch(()=>{})
  if(i===0)await page.cdp('Network.emulateNetworkConditions',net)
  await settle()
  r.formAfter=await form()
  r.rows=await readRows()
  r.feedback=await core()
  if(!i||i===20)r.feedbackShot=await shot('port-ack-'+i,v)
  await store()
  if(r.rows.some(t=>t.length!==i+1)||!r.rows[0].some(y=>y.includes(row)&&y.includes(x.回单号)&&y.includes(x.报关金额))||!r.rows[1].some(y=>y.includes(batch)&&y.includes('已导入')))throw Error('导入反馈待检查')
  await page.reload();await settle()
  r.reload=await readRows()
  if(JSON.stringify(r.reload)!==JSON.stringify(r.rows))throw Error('刷新后行发生变化')
  r.reloadShot=await shot('port-reload-'+i,v);r.done=true;await store()
 }
}finally{await page.cdp('Network.emulateNetworkConditions',net).catch(()=>{});await page.cdp('Network.disable').catch(()=>{});await page.cdp('Emulation.clearDeviceMetricsOverride')}
