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
const B=k=>button(workspace,k)
const tap=async k=>act(B(k),'检查'+k+'的前置和反馈')
const modal=async (name,tag)=>{await tap(name);console.log(await dialog())}
const reads=async (name,route,pairs)=>{
 await run(name,[[route,'C08']],async(r,t,d,slug)=>{
  r.checks=[]
  for(const [code,action='查看详情',match=code] of pairs){
    if(r.checks.length)await nav(t,d)
    const x={code,action};r.checks.push(x)
    x.line=(await core()).tables.flatMap(t=>t.rows).find(y=>y.includes(code));if(!x.line)throw Error('无指定行')
    await act(row(code,action),'按编号查看'+code)
    x.after=await core();x.form=await dialog();x.shot=await shot(slug+'-'+code+'-result',d)
    x.matched=(x.form?.text||x.after.body).includes(match)
  }
 })
}
const shotAll=async(tag)=>{
 let shots=[]
 for(const d of viewports){await resize(page,d);await settle();shots.push({view:d,shot:await shot(tag,d),info:await core(),form:await dialog()})}
 await resize(page,v);await settle();return shots
}
const quick=async (q,label)=>{await snap();await page.click(q,{label});await page.waitForLoadState('networkidle',{idleMs:65});await snap()}
const qselect=async(f,code,search)=>{
 await snap();await page.focus(f);await page.keyboard.press('ArrowDown');await snap()
 if(search)await page.fill(f,search)
 const item='xpath=//*[contains(@class,"ant-select-dropdown") and not(contains(@class,"ant-select-dropdown-hidden"))]//*[contains(concat(" ",normalize-space(@class)," ")," ant-select-item-option ") and contains(normalize-space(.),'+JSON.stringify(code)+')]'
 await page.waitForSelector(item,{timeout:3300})
 const c=await choices()
 if(c.filter(a=>a.includes(code)).length!==1)throw Error('未匹配：'+code)
 await quick(item,'选择唯一匹配的测试来源')
}
const stable=async()=>{await page.waitForLoadState('networkidle',{idleMs:120});await frame();await snap()}
const tr=c=>'xpath=(//tr[td[normalize-space(.)="'+c+'"]])[1]'
const storeLog=async (file,seq,step)=>{
 const arr=await get(file).catch(()=>[])
 for(const [i,x]of seq.entries()){
  if(arr[i]?.done)continue
  await checkOrigin()
  const u={i,code:x.code,token:x.token,build,time:new Date().toISOString(),view:v,route:new URL(await page.url()).pathname}
  try{await step(x,u,i);u.done=true}
  catch(e){u.err=String(e).slice(0,100);u.note=await receipt();u.dialog=await dialog();u.after=await core();throw e}
  finally{arr[i]=u;await save(file,arr)}
 }
}
const upload=async (name,d,tag)=>{
 const q='#quality-task-evidence'
 await show(q,d)
 const f=await fs.realpath(dir+'/../../UIQA-20261117-05/fixtures/'+name)
 const chooser=page.waitForFileChooser({timeout:4500});await page.click(q,{label:'从本地选择合成测试凭证'})
 await (await chooser).setFiles(f)
 await settle()
 return {file:name,d,shot:await shot(tag,d),form:await dialog(),msg:await receipt(),media:await page.evaluate(()=>[...document.querySelectorAll('[role=dialog] img,[role=dialog] a,input[type=file]')].map(e=>[e.tagName,e.innerText,e.naturalWidth,e.naturalHeight,e.multiple]))}
}
const photo=async(name,d,key)=>{
 const q='xpath=(//a[contains(normalize-space(.),"'+name+'")])[1]'
 const tabs=(await task.tabs()).map(t=>t.targetId)
 await show(q,d);const before=await shot(key+'-source',d)
 await snap();await page.click(q,{label:'查看已上传的原始查验图片'})
 await page.waitForLoadState('networkidle',{idleMs:330})
 const t=(await task.tabs()).find(y=>!tabs.includes(y.targetId)&&y.url.startsWith(origin+'/uploads/images/'))
 if(!t)throw Error('未打开原图')
 const b=t.page
 try{
  await b.waitForLoadState('load');await resize(b,d);await b.snapshot()
  const size=await b.evaluate(()=>[document.contentType,...[...document.images].flatMap(x=>[x.naturalWidth,x.naturalHeight,x.width,x.height])])
  return {before,size,shot:await screenshot(b,dir,key+'-image-'+d[0],d)}
 }finally{await b.close();await page.cdp('Page.bringToFront');await snap()}
}
const src=await get('审批回执'),cases=await get('../round-530/测试数据/业务链')
const invoice=async type=>{
 const pay=type==='payments',module=pay?'供应商发票':'费用发票'
 await nav('/finance/'+type,v)
 const docs=pay?src.filter(x=>x.token.includes('-PC-')):await get('出货建档')
 await storeLog(module,docs,async(x,r,i)=>{
  const s=cases[i],tag='UIQA532-'+(pay?'INV':'FEE')+'-'+x.token.slice(-2),amount=pay?s.采购金额:s.费用
  const a=(await core()).tables[0].rows
  if(a.length!==i||a.some(t=>t.includes(tag)))throw Error('基数变化')
  await quick(B('发票登记'),'打开模拟发票登记')
  await fill(module+'号',tag)
  if(pay){
   await qselect('input[aria-label="供应商"]','测试供应商 '+tag.slice(-2),s.供应商)
   await qselect('input[aria-label="采购合同"]',x.code,x.code)
  }else{
   await qselect('input[aria-label="合作伙伴名称"]','UIQA530',s.货代)
   await qselect('input[aria-label="出运单号"]',x.sp,x.sp)
   await qselect('input[aria-label="业务员姓名"]','系统管理员','admin')
  }
  await fill('发票金额',amount);await fill('币种','CNY')
  await fill('备注',tag+' 仅模拟，无实际资金流转')
  await stable();r.form=await dialog();r.id=tag
  if(!r.form.text.includes(pay?x.code:x.sp)||!r.form.text.includes('UIQA530')||!r.form.fields.some(a=>a[5]===amount)||!r.form.fields.some(a=>a[5]==='CNY'))throw Error('复核发票字段')
  if(!i)r.before=await shot(tag+'-form',v)
  await quick(btn('登记'+module),'登记隔离测试发票一次');await settle()
  r.note=await receipt();r.after=await core();r.shot=await shot(tag,v)
  r.line=r.after.tables[0].rows.find(t=>t.includes(tag))
  if(!r.line||r.after.tables[0].rows.length!==i+1)throw Error('回执待核对')
 })
 await page.reload();await save(module+'复读',await live(type+'-reload'))
}
await invoice('payments')
