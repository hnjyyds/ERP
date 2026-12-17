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
const net={offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1}
const info=()=>page.evaluate(()=>{
 const d=[...document.querySelectorAll('[role=dialog]')].find(e=>e.getClientRects().length)
 return {text:d?.innerText,alerts:[...d?.querySelectorAll('[role=alert],.ant-alert')||[]].map(e=>e.innerText),fields:[...d?.querySelectorAll('input')||[]].map(e=>e.type==='checkbox'?e.checked:e.closest('.ant-select')?.innerText||e.value)}
})
await run('盘点错误位置',[['/warehouse/stocktakes','D09']],async(r,route,view,tag)=>{
 const measure=()=>page.evaluate(()=>{
  const a=[...document.querySelectorAll('[role=dialog] [role=alert],[role=dialog] .ant-alert')].find(e=>e.innerText.includes('盘点单创建失败'))
  const b=[...document.querySelectorAll('[role=dialog] button')].find(e=>e.innerText.replace(/\s/g,'')==='创建')
  const box=e=>{const t=e?.getBoundingClientRect();return t&&[t.x,t.y,t.width,t.height]}
  const e=a?.getBoundingClientRect()
  const scroll=[...document.querySelectorAll('[role=dialog] form,[role=dialog] div,[role=dialog] section')].filter(n=>n.scrollHeight>n.clientHeight+1&&/auto|scroll/.test(getComputedStyle(n).overflowY)).map(n=>[n.scrollTop,n.scrollHeight-n.clientHeight,box(n)])
  return {box:box(a),button:box(b),text:a?.innerText,scroll,hit:e&&[e.top+2,e.top+e.height/2,e.bottom-2].map(y=>a.contains(document.elementFromPoint(e.left+e.width/2,y)))}
 })
 const before=await core()
  await act(button(workspace,'新建盘点单'),'核对断网提示语言与输入保留')
  await chooseRemote(page,'仓库','QA261112',build,'#stocktake-warehouse')
  await chooseRemote(page,'库位','QA261112-A01',build,'#stocktake-location')
  await page.fill('#stocktake-operator','UIQA527-RECHECK-'+view[0])
  await page.fill('[role=dialog] input[aria-label="商品"]','UIQA517 测试图册 1440')
  await page.fill('[role=dialog] input[aria-label="商品编码"]','UIQA517-P-1440')
  await page.fill('[role=dialog] input[aria-label="实盘数"]','0')
  await settle()
  r.filled=await info();r.formShot=await shot('st-form',view)
  await page.cdp('Network.enable')
  try{
   await page.cdp('Network.setBlockedURLs',{urls:[origin+'/api/*']})
   await page.cdp('Network.emulateNetworkConditions',{...net,offline:true})
   await act('xpath=//*[@role="dialog"]//button[translate(normalize-space(.)," ","")="创建"]','断网确认失败信息和回填，不联网保存')
   r.failed=await info();r.failedShot=await shot('st-initial',view)
   r.position=await measure()
   r.footer=await page.evaluate(()=>[...document.querySelectorAll('[role=dialog] .ant-modal-footer button')].map(e=>{const b=e.getBoundingClientRect();return [e.innerText,e.disabled,e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)),b.y,b.bottom]}))
   await page.mouse.move(Math.round(view[0]/2),Math.round(view[1]*0.55),{label:'定位盘点表单的滚动区域'})
   await page.mouse.wheel(0,3800,{label:'滚动到末段核实错误提示可见性'})
   await settle()
   r.atEnd=await measure()
   r.afterShot=await shot('st-end',view)
   await exit('xpath=//*[@role="dialog"]//button[translate(normalize-space(.)," ","")="取消"]')
  }finally{await page.cdp('Network.emulateNetworkConditions',net);await page.cdp('Network.setBlockedURLs',{urls:[]});await page.cdp('Network.disable')}
 await page.reload();await settle();r.after=await core()
 r.sameRows=JSON.stringify(before.tables[0].rows)===JSON.stringify(r.after.tables[0].rows)
 r.result='实测'
})
