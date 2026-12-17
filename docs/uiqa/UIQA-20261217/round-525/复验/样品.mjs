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
const src='#sample-record-source-type',code='xpath=//*[@role="dialog"]//label[starts-with(normalize-space(.),"来源单号")]//input'
const selectType=async label=>{
 await page.focus(src);await page.keyboard.press('ArrowDown');await settle()
 await act('xpath=//*[contains(@class,"ant-select-dropdown") and not(contains(@class,"ant-select-dropdown-hidden"))]//*[contains(@class,"ant-select-item-option-content") and normalize-space(.)="'+label+'"]','切换来源并核对业务单号')
}
const capture=()=>page.evaluate(()=>{
 const m=[...document.querySelectorAll('[role=dialog]')].find(e=>e.getClientRects().length)
 const fields=[...m?.querySelectorAll('input:not([type=file]),textarea')||[]]
 return {text:m?.innerText,values:Object.fromEntries(fields.map(e=>[e.ariaLabel||e.closest('label')?.innerText?.split('\n')[0],e.closest('.ant-select')?.innerText.trim()||e.value])),feedback:[...document.querySelectorAll('.ant-message-notice,.workspace-alert,[role=alert]')].map(e=>e.innerText),busy:!!m?.querySelector('button[type=submit]')?.disabled}
})
const open=()=>act(button(workspace,'新增样品'),'检查新增样品的来源与档案关联')
const marker='UIQA525-SM-01'
const sku='xpath=//*[@role="dialog"]//label[normalize-space(.)="客户货号"]//input'
const desc='[role=dialog] textarea'
const original=async()=>{
 await chooseRemote(page,'产品','UIQA517-P-1440',build);await settle()
 await chooseRemote(page,'客户','UIQA517-C-01',build);await settle()
 await selectType('客户提供')
 await page.fill(sku,marker)
 await page.fill(desc,marker+' 前端存档测试，无实物，不入库，不寄出')
 await settle()
}
await run('样品',[['/sample/records','D08']],async(r,route,view,tag)=>{
 const take=async k=>{await page.focus(code);await settle();r[k]=await capture();r[k+'Shot']=await shot(tag+'-'+k,view)}
 await page.reload();await settle()
 r.list=await core()
 await act('xpath=//tr[.//td[normalize-space(.)="UIQA525-SM-01"]]//button[normalize-space(.)="查看详情"]','核对重建后客户来源样品')
 r.detail=await core();r.detailShot=await shot('final-sample-detail',view)
 await nav(route,view)
 await open()
 r.initial=await capture();r.initialShot=await shot('blank',view)
 await original();await take('customer')
 await selectType('供应商提供');await take('unlinked')
 await chooseRemote(page,'供应商','UIQA517-S-17',build)
 await take('supplier')
 await selectType('采购合同')
 await chooseRemote(page,'采购合同号','PC-HR36RU',build)
 await take('contract')
 await selectType('客户提供');await take('returned')
 await act('xpath=//*[@role="dialog"]//button[normalize-space(.)="取消"]','取消测试草稿，不提交供应商与合同')
 await open();r.again=await capture();r.againShot=await shot('reopened',view)
 await page.keyboard.press('Escape');await settle()
 r.result='已采证'
})
