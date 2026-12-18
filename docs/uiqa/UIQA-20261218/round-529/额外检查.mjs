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
const qrow=(code)=>'xpath=(//tbody/tr[td[contains(normalize-space(.),'+JSON.stringify(code)+')]])[1]'
const inspect=()=>page.evaluate(()=>{
 const root=document.querySelector('.react-workspace')
 const shown=e=>!!e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'
 const text=e=>e.innerText?.trim()?.replace(/\s+/g,' ')
 return {body:root.innerText.slice(0,5200),url:location.pathname+location.search,width:document.documentElement.scrollWidth,view:[innerWidth,innerHeight],time:new Date().toString(),tables:[...root.querySelectorAll('.ant-table-wrapper')].filter(shown).map(table=>({fields:[...table.querySelectorAll('th')].map(text),rows:[...table.querySelectorAll('tr[data-row-key]')].filter(shown).map(tr=>({row:text(tr),actions:[...tr.querySelectorAll('a,button,[role=button]')].filter(shown).map(text)}))})),extra:[...root.querySelectorAll('form,button[role=switch],[role=dialog]')].map(e=>[e.tagName,text(e)?.slice(0,90)])}
})
await run('终态与异常',[['/finance/overview','A06'],['/finance/port-data','A06'],['/quality/inspections','F04'],['/quality/tasks','F04'],['/workspace/todos','逾期'],['/workspace/notifications','逾期'],['/reporting','F01']],async (r,route,view,tag)=>{
 r.steps=[]
 const record=async(key,q)=>{
  if(q)await show(q,view)
  await settle()
  const s={key,info:await inspect(),shot:await shot(tag+'-endstate-'+key,view)}
  r.steps.push(s);return s
 }
 const options='.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option'
 const open=async(q)=>{
  await page.focus(q);await page.keyboard.press('ArrowDown');await settle()
  const choices=await page.evaluate(o=>[...document.querySelectorAll(o)].filter(e=>e.getClientRects().length).map(e=>e.innerText),options)
  const z=await record('choices'+r.steps.length);z.choices=choices
  return choices
 }
 const find=async(q,label)=>{
  const choices=await open(q),i=choices.findIndex(s=>s.trim()===label)
  if(i<0){await page.keyboard.press('Escape');return false}
  await act(options+' >> nth='+i,'选择指定状态进行只读查询')
  return true
 }
 if(route==='/finance/overview'){
  for(const [key,code] of [['approved','SP-DAEPEG'],['draft','SP-66Y9HW'],['received','已收票']]){
   const q=qrow(code)
   await record(key,q)
   const cell=q+'/td[last()]'
   await record(key+'Last',cell)
  }
  await page.reload();await settle();await record('readBack',qrow('SP-DAEPEG')+'/td[last()]')
 }else if(route==='/finance/port-data'){
  const a=qrow('QA261112-PORT01'),b=qrow('QA261112-CD01')
  await record('batch',a+'/td[last()]')
  const fields='.react-workspace form input[type=text]'
  await page.fill(fields+' >> nth=0','QA261112-CD01')
  await page.fill(fields+' >> nth=1','QA261112-CR01')
  await act('xpath=(//button[translate(normalize-space(.)," ","")="查询"])[1]','核对原报关单号和回单号')
  await record('source',b)
  await record('sourceLast',b+'/td[last()]')
  await record('batchAfter',a+'/td[last()]')
  await page.reload();await settle();await record('again',a+'/td[last()]')
 }else if(route.startsWith('/quality/')){
  r.initial=await inspect()
  const q='.react-workspace form input[type=text] >> nth=0'
  for(const [i,id] of ['QC-YWXN9M','QC-8TXV57'].entries()){
   if(i)await nav(route,view)
   await page.fill(q,id);await page.keyboard.press('Enter');await settle()
   const row=qrow(id)
   await record('time'+i,row+'/td[contains(.,"09:00")]')
   await record('status'+i,row+'/td[last()]')
   await act(row+'//button[normalize-space(.)="查看详情"]','核对排期、状态和异常数量')
   await record('detail'+i)
  }
 }else if(route==='/workspace/todos'){
  const q=qrow('QC-YWXN9M')
  await record('summary',q)
  await record('deadline',q+'/td[contains(.,"已逾期")]')
  await act(q+'//button[normalize-space(.)="去处理"]','核对业务待办的只读去向')
  await record('linked')
 }else if(route==='/workspace/notifications'){
  const q='xpath=(//article[contains(.,"QC-YWXN9M") and contains(.,"已逾期")])[1]//time'
  await record('current',q)
  await record('history','xpath=(//article[contains(.,"QC-YWXN9M") and contains(.,"还剩")])[1]//time')
 }else{
  const s='.react-workspace input[role=combobox] >> nth=1'
  if(await find(s,'已审批')){
   await act('xpath=(//button[translate(normalize-space(.)," ","")="查询"])[1]','核对已审批单据与消息来源')
   const found=await record('approved')
   if(found.info.tables[0].rows.length)await record('action','.react-workspace .ant-table-wrapper tbody tr[data-row-key] td:last-child >> nth=0')
  }
 }
 r.result='已采证'
})
