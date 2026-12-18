const task=await useTaskSpace('新裴贸易 三批验收续检')
const page=(await task.tabs()).find(t=>t.label==='p27').page
const fs=await import('node:fs/promises')
const dir='/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261218/round-532'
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
const build='index-CFy18dfB.js'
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
const D='//*[@role="dialog"]',v=viewports[0]
const dialog=()=>page.evaluate(()=>{const d=[...document.querySelectorAll('[role=dialog]')].find(x=>x.getClientRects().length)
if(!d)return null;return {text:d.innerText,fields:[...d.querySelectorAll('input,textarea')].filter(e=>e.type!=='password'&&e.getClientRects().length).map(e=>[e.closest('label')?.innerText?.split('\n')[0],e.ariaLabel,e.id,e.type,e.disabled,e.type==='checkbox'?e.checked:e.closest('.ant-select')?.innerText||e.value]),buttons:[...d.querySelectorAll('button')].map(e=>[e.innerText,e.disabled,e.type])}})
const field=k=>'xpath='+D+'//label[starts-with(normalize-space(.),'+JSON.stringify(k)+')]//*[self::input or self::textarea]'
const fill=async(k,z)=>{await snap();await page.fill(field(k),String(z))}
const btn=k=>'xpath='+D+'//button[translate(normalize-space(.)," ","")='+JSON.stringify(k)+']'
const row=(code,action='查看详情')=>'xpath=(//tr[td[normalize-space(.)="'+code+'"]]//button[normalize-space(.)="'+action+'"])[1]'
const checkOrigin=async()=>{if(new URL(await page.url()).origin!==origin)throw Error('非隔离环境')}
const live=async(key)=>{await settle();return {url:await page.url(),time:new Date().toISOString(),shot:await shot(key,v),info:await core(),dialog:await dialog()}}
const records=await get('../round-530/合同建档')
const log=await fs.readFile(dir+'/提交合同.json','utf8').then(JSON.parse,()=>[])
try{
 for(const route of ['/sales/contracts','/purchase/contracts']){
  const sales=route.startsWith('/sales')
  const label=sales?'提交审批':'提交采购合同'
  const batch=records.filter(x=>x.route===route&&x.done)
  if(batch.length!==21)throw Error('来源数量异常')
  await nav(route,v)
  for(const x of batch){
   const {code,token,product,amount}=x
   if(!/^UIQA530-(EC|PC)-\d+$/.test(token))throw Error('非本批测试标识')
   const line=(await core()).tables[0].rows.filter(t=>t.startsWith(code+' '))
   if(line.length!==1||!line[0].includes('UIQA530 测试')||!line[0].includes(amount))throw Error('合同编号或金额不符 '+code)
   if(log.find(y=>y.code===code&&y.done)){if(!line[0].includes('待审批'))throw Error('状态已变化');continue}
   if(!line[0].includes('草稿')&&!(code==='PC-FWJFPW'&&line[0].includes('待审批')))throw Error('需核对当前状态 '+code)
   await act(row(code),'核对隔离合同编号来源与金额')
   const data=await core()
   if(![token,product,code,'仅模拟','CNY '+amount].every(t=>data.body.includes(t)))throw Error('合同来源待核实 '+code)
   const item={code,route,token,build,view:v,time:new Date().toISOString(),line:line[0]}
   if(line[0].includes('草稿')){
    await act('input[aria-label="审批人"]','查看有权审批的候选')
    const op='.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option'
    const options=await page.evaluate(q=>[...document.querySelectorAll(q)].map(y=>y.innerText),op)
    if(options.length!==1||options[0]!=='验收审批员 / 管理部')throw Error('审批对象未唯一确认')
    await act(op,'指定 qa532review 验收审批员')
    const before=await core()
    if(!before.body.includes('验收审批员')||!before.buttons.some(b=>b[0]===label&&!b[1])||!before.body.includes(code))throw Error('单据不可提交 '+code)
    await checkOrigin()
    item.before=await shot('before-'+token,v)
    await act('loc=role:button[name="'+label+'"]','提交该笔演示合同给测试审批人')
   }
   item.receipt=await core();item.shot=await shot('sent-'+token,v)
   await act('loc=role:button[name="返回列表"]','核对已提交状态及对应编号')
   item.after=(await core()).tables[0].rows.find(y=>y.startsWith(code+' '))
   if(!item.after?.includes('待审批'))throw Error('回执待核对 '+code)
   item.done=true;log.push(item);await save('提交合同',log)
  }
  await page.reload();await settle();await save(sales?'出口待审':'采购待审',await live(sales?'ec-pending':'pc-pending'))
 }
}finally{await page.cdp('Emulation.clearDeviceMetricsOverride')}
