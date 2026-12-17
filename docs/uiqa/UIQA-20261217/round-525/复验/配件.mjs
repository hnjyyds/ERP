const task=await useTaskSpace('新裴贸易 三批验收续检')
const page=(await task.tabs()).find(t=>t.label==='p1').page
const fs=await import('node:fs/promises')
const dir='/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261217/round-525/复验'
const {origin,ready,screenshot,resize,click,collect,viewports,workspace,button,chooseRemote}=await import('/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261215/final-coverage-500/浏览器采证工具.mjs')
const build='index-Ck1qdGfq.js'
const snap=()=>page.snapshot({scope:'full_page'})
const settle=async()=>{
 await page.waitForLoadState('networkidle',{idleMs:240,timeout:20000})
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
const q='[role=dialog] input[aria-label="默认供应商"]'
const readValue=()=>page.evaluate(q=>{
 const e=document.querySelector(q),s=e.closest('.ant-select'),b=s.getBoundingClientRect()
 const hint=s.closest('label').querySelector('.field-hint')
 return {businessCode:hint?.innerText,unclipped:hint?hint.scrollWidth<=hint.clientWidth+1:null,title:document.querySelector('.ant-modal-title')?.innerText,selected:s.innerText.trim(),rect:[b.x,b.y,b.width,b.height],active:e===document.activeElement,options:[...document.querySelectorAll('.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option')].map(e=>e.innerText),hint:document.querySelector('.ant-select-dropdown:not(.ant-select-dropdown-hidden)')?.innerText}
},q)
await run('配件',[['/masterdata/products','D02'],['/masterdata/products','追加配件']],async(r,route,view,tag)=>{
 const k=r.id==='D02'?'new':'extra'
 if(k==='new')await act(button(workspace,'新增商品'),'进入首个配件的供应商选择')
 else{
  await act('xpath=//tr[.//td[normalize-space(.)="UIQA517-P-1440"]]//button[normalize-space(.)="查看详情"]','查看已有测试商品的配件管理')
  r.product=await core()
  await act(button(workspace,'追加配件'),'复核独立配件编辑入口')
 }
 await page.focus(q);await settle()
 r.initial=await readValue();r.startShot=await shot(k+'-start',view)
 for(const [key,code]of [['first','UIQA517-S-17'],['second','UIQA517-S-18']]){
  await chooseRemote(page,'默认供应商',code,build,q);await settle()
  r[key]=await readValue();r[key+'Shot']=await shot(k+'-'+key,view)
 }
 await page.focus(q);await page.keyboard.press('ArrowDown')
 await page.keyboard.press('ControlOrMeta+A');await page.keyboard.insertText('UIQA525-无此供应商')
 await page.waitForLoadState('networkidle',{idleMs:530});await settle()
 r.noMatch=await readValue();r.emptyShot=await shot(k+'-empty',view)
 await page.keyboard.press('Escape');await settle()
 const select='xpath=//*[@role="dialog"]//input[@aria-label="默认供应商"]/ancestor::div[contains(concat(" ",normalize-space(@class)," ")," ant-select ")][1]'
 await show(select,view);await act(select+'//*[contains(@class,"ant-select-clear")]','清空当前配件的默认供应商')
 await page.focus(q);await settle();r.clear=await readValue();r.clearShot=await shot(k+'-clear',view)
 await page.keyboard.press('Escape');await settle()
 if(await page.evaluate(()=>[...document.querySelectorAll('[role=dialog]')].some(e=>e.getClientRects().length)))await page.keyboard.press('Escape')
 r.result='已采证'
})
