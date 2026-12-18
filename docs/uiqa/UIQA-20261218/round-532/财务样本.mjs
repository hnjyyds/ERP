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
const opt='.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option'
const choices=async()=>page.evaluate(q=>[...document.querySelectorAll(q)].map(e=>e.innerText),opt)
const select=async(f,code,keyword)=>{
 await snap();await page.focus(f);await page.keyboard.press('ArrowDown');await snap()
 if(keyword)await page.fill(f,keyword)
 const item='xpath=//*[contains(@class,"ant-select-dropdown") and not(contains(@class,"ant-select-dropdown-hidden"))]//*[contains(concat(" ",normalize-space(@class)," ")," ant-select-item-option ") and contains(normalize-space(.),'+JSON.stringify(code)+')]'
 await page.waitForSelector(item,{timeout:5000})
 const c=await choices()
 if(c.filter(a=>a.includes(code)).length!==1)throw Error('候选不唯一')
 await act(item,'选定模拟业务的唯一关联对象')
}
const net={offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1}
const receipt=()=>page.evaluate(()=>[...document.querySelectorAll('[role=alert],.ant-message-notice-content,.workspace-alert')].filter(e=>e.getClientRects().length).map(e=>e.innerText))
const commit=async(q,label,x,tag,simulate=false)=>{
 await show(q,v);await settle()
 x.form=await dialog()
 x.filled=await shot(tag+'-filled',v)
 if(simulate){
  await page.cdp('Network.enable')
  try{
   await page.cdp('Network.setBlockedURLs',{urls:[origin+'/api/*']})
   await act(q,'验证断网后保留当前输入')
   x.failed=await dialog();x.failedHint=await receipt();x.failShot=await shot(tag+'-failed',v)
  }finally{await page.cdp('Network.setBlockedURLs',{urls:[]})}
  if(!x.failed||!x.failedHint.length||JSON.stringify(x.form.fields)!==JSON.stringify(x.failed.fields)){
   await save('失败复核-'+tag,x);throw Error('离线失败后未满足重试条件')
  }
  await page.cdp('Network.emulateNetworkConditions',{...net,latency:620})
 }
 try{
  await checkOrigin();await snap()
  await page.click(q,{label})
  if(simulate){
   await frame();x.saving=await dialog();x.pendingShot=await shot(tag+'-pending',v)
  }
  await page.waitForLoadState('networkidle',{idleMs:360})
 }finally{
  if(simulate){await page.cdp('Network.emulateNetworkConditions',net);await page.cdp('Network.disable')}
 }
 await settle()
 x.hint=await receipt();x.after=await core();x.saved=await shot(tag+'-saved',v)
}
const cases=await get('../round-530/测试数据/业务链')
const regs=await fs.readFile(dir+'/财务样本.json','utf8').then(JSON.parse,()=>[])
const persist=()=>save('财务样本',regs)
try{
 for(const [module,open,submit]of [['reimbursements','新增报销','登记报销单'],['receipts','水单录入','保存水单']]){
  const route='/finance/'+module
  await nav(route,v)
  const isRB=module==='reimbursements'
  for(const [i,s]of cases.entries()){
   const code='UIQA532-'+(isRB?'RB':'BR')+'-'+String(i+1).padStart(2,'0')
   const rows=(await core()).tables[0].rows
   const prev=regs.find(r=>r.code===code)
   if(prev?.done&&rows.some(z=>z.startsWith(prev.assigned+' ')))continue
   if(prev?.sent||rows.length!==i||await page.url()!==origin+route)throw Error('账套或基数变化 '+code)
   const amount=isRB?s.业务单据.find(d=>d.业务==='报销管理').输入参考.金额:s.销售金额
   const x={route,build,code,amount,view:v,time:new Date().toISOString(),before:i}
   await act(button(workspace,open),'填写独立账套的财务模拟单据')
   if(isRB){
    for(const [k,y]of Object.entries({'报销单号':code,'申请人工号':'UIQA532-STAFF','申请人姓名':'系统管理员','部门':'管理部','金额':amount,'事由':code+' 隔离测试，无真实资金'}))await fill(k,y)
    await select(field('审批人'),'验收审批员')
   }else{
    await select(field('客户')+'[@role="combobox"]',s.客户,s.客户)
    for(const [k,y]of Object.entries({'付款人':'UIQA530 测试客户 '+code.slice(-2),'收款金额':amount,'币种':'CNY','收款银行账号':'TEST-ACCOUNT-532','银行流水号':code,'备注':code+' 仅验收测试'}))await fill(k,y)
   }
   await settle()
   const d=await dialog()
   if(!JSON.stringify(d.fields).includes(code)||!d.fields.some(a=>a[5]===amount)||!d.text.includes(isRB?'验收审批员':'测试客户')||!d.fields.some(a=>a[5]==='CNY'))throw Error('核对表单值 '+code)
   x.sent=true;regs.push(x);await persist()
   await commit(btn(submit),isRB?'登记一笔测试报销供审核':'登记一笔模拟银行水单',x,code,!i&&isRB)
   await persist()
   const fresh=x.after.tables[0].rows.filter(z=>!rows.includes(z))
   if(fresh.length!==1||!fresh[0].includes(amount)||x.after.tables[0].rows.length!==i+1)throw Error('财务回执核对 '+code)
   x.assigned=fresh[0].split(' ')[0];x.done=true;await persist()
  }
  await page.reload();await settle();await save('reload-'+module,await live(module+'-reload'))
 }
}finally{await page.cdp('Emulation.clearDeviceMetricsOverride')}
