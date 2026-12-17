const task=await useTaskSpace('新裴贸易 三批验收续检')
const page=(await task.tabs()).find(t=>t.label==='p1').page
const fs=await import('node:fs/promises')
const dir='/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261217/round-526/复验'
const {origin,ready,screenshot,resize,click,collect,viewports,workspace,button,chooseRemote}=await import('/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261215/final-coverage-500/浏览器采证工具.mjs')
const build='index-Aek4smUD.js'
const snap=()=>page.snapshot({scope:'full_page'})
const settle=async()=>{
 await page.waitForLoadState('networkidle',{idleMs:250,timeout:20000})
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
const entry='PC-HR36RU'
const selectState=()=>page.evaluate(()=>{
 const f=(id)=>{
  const e=document.getElementById(id),s=e?.closest('.ant-select')
  if(!s)return null
  const b=s.getBoundingClientRect()
  return {label:s.innerText.trim(),visible:s.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)),box:[b.x,b.y,b.width,b.height]}
 }
 const popup=document.querySelector('.ant-select-dropdown:not(.ant-select-dropdown-hidden)')
 return {fields:['followup-contract-id','followup-source-contract-id'].map(f),source:f('followup-source-id'),popup:popup?.innerText,options:[...popup?.querySelectorAll('.ant-select-item-option')||[]].map(e=>e.innerText.trim()),size:[innerWidth,innerHeight]}
})
const target=['#followup-contract-id','#followup-source-contract-id']
const onField=async q=>{await snap();await page.focus(q);await settle()}
const sourceDialog=async()=>{
 await act(button(workspace,'配置/生成'),'核对计划生成和来源回写的初始合同号')
 await page.waitForSelector(target[1],{state:'visible'})
 await page.waitForLoadState('networkidle',{idleMs:650})
 await settle()
}
await run('跟单复验',[['/purchase/followup','A02']],async(r,route,view,tag)=>{
 r.list=await core();r.listShot=await shot('follow-list',view)
 if(!r.list.body.includes(entry))throw Error('未确认原跟单计划')
 const take=async(k,q)=>{await onField(q);r[k]=await selectState();r[k+'Shot']=await shot('follow-'+k,view)}
 await sourceDialog()
 await take('plan',target[0]);await take('source',target[1])
 await onField(target[0]);await page.keyboard.press('ArrowDown');await page.waitForLoadState('networkidle',{idleMs:460})
 await page.keyboard.press('ControlOrMeta+A');await page.keyboard.insertText('UIQA526-NO-CONTRACT')
 await page.waitForLoadState('networkidle',{idleMs:480});await settle()
 r.empty=await selectState();r.emptyShot=await shot('follow-empty',view)
 await page.keyboard.press('Escape');await settle()
 await take('afterEmpty',target[0])
 await chooseRemote(page,'采购合同','PC-2QFVJ3',build,target[0]);await take('changed',target[0])
 const parent='xpath=//*[@id="followup-contract-id"]/ancestor::div[contains(concat(" ",normalize-space(@class)," ")," ant-select ")][1]'
 await show(parent,view)
 await act(parent+'//*[contains(@class,"ant-select-clear")]','仅清空计划合同，不保存')
 await take('cleared',target[0])
 await chooseRemote(page,'采购合同',entry,build,target[0]);await take('restored',target[0])
 await chooseRemote(page,'采购合同','PC-2QFVJ3',build,target[1]);await take('sourceChanged',target[1])
 await exit('[role=dialog] button[aria-label="Close"]')
 await sourceDialog();await take('reopen',target[1])
 await exit('[role=dialog] button[aria-label="Close"]')
 await page.reload();await settle()
 await sourceDialog();await take('refresh',target[0])
 await exit('[role=dialog] button[aria-label="Close"]')
 r.result='已采证'
})
const inspect=()=>page.evaluate(()=>{
 const box=e=>{const b=e.getBoundingClientRect();return [b.left,b.top,b.right,b.bottom]}
 const b=document.querySelector('.quality-latest-link')
 return {url:location.pathname+location.search,size:[innerWidth,innerHeight],pageWidth:document.documentElement.scrollWidth,
  panels:[...document.querySelectorAll('.quality-eligibility')].map(e=>({text:e.innerText,rect:box(e),wide:e.scrollWidth-e.clientWidth})),
  labels:[...document.querySelectorAll('.detail-list dt')].slice(0,8).map(x=>[x.innerText,x.nextElementSibling?.innerText]),
  button:b&&{label:b.innerText,box:box(b),hit:b.contains(document.elementFromPoint(...[0,1].map(i=>(box(b)[i]+box(b)[i+2])/2)))}
 }
})
await run('质检复验',[['/quality/inspections','A06'],['/quality/tasks','A06']],async(r,route,view,tag)=>{
 const row='xpath=//tr[.//td[normalize-space(.)="QC-8TXV57"]]//button[normalize-space(.)="查看详情"]'
 await show(row,view);r.list=await core();r.listShot=await shot(tag+'-source',view)
 await act(row,'查看已完成的历史任务与合同入库判定')
 const readOld=async k=>{
  await page.waitForSelector('.quality-latest-link',{state:'visible',timeout:4200})
  await show('.quality-latest-link',view);await settle()
  r[k]=await inspect();r[k+'Shot']=await shot(tag+'-'+k,view)
 }
 await readOld('historical')
 await page.reload();await settle();await readOld('refresh')
 await act('.quality-latest-link','切换到同合同最新的待查验任务')
 await page.waitForFunction(()=>document.querySelector('.quality-eligibility')?.innerText.includes('QC-YWXN9M')&&document.querySelectorAll('.quality-eligibility').length===2,undefined,{timeout:4200})
 await settle();r.latest=await inspect();r.latestShot=await shot(tag+'-latest',view)
 await page.reload();await settle();r.latestAgain=await inspect();r.latestAgainShot=await shot(tag+'-latest-again',view)
 await act('xpath=//button[normalize-space(.)="返回列表"]','返回最初进入的任务列表')
 r.back=await core();r.backShot=await shot(tag+'-back',view)
 r.result='已采证'
})
