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
const v=viewports[0],form='//*[@role="dialog"]'
const labelQ=label=>'xpath='+form+'//label[starts-with(normalize-space(.),'+JSON.stringify(label)+')]'
const fill=async(label,value,kind='input')=>{await snap();await page.fill(labelQ(label)+'//'+kind,value)}
const select=async(label,code)=>{
 const q=labelQ(label)+'//input[@role="combobox"]'
 await snap();await page.focus(q);await page.keyboard.press('ArrowDown');await snap();await page.fill(q,code)
 const op='xpath=//*[contains(@class,"ant-select-dropdown") and not(contains(@class,"ant-select-dropdown-hidden"))]//*[contains(concat(" ",normalize-space(@class)," ")," ant-select-item-option ") and contains(normalize-space(.),'+JSON.stringify(code)+')]'
 await page.waitForSelector(op,{timeout:5100})
 await act(op,'选择同组隔离样品资料')
}
const state=()=>page.evaluate(()=>{
 const d=document.querySelector('[role=dialog]')
 return {text:d?.innerText,fields:[...d?.querySelectorAll('input,textarea')||[]].filter(e=>e.getClientRects().length).map(e=>[e.ariaLabel||e.closest('label')?.innerText?.split('\n')[0],e.value,e.validationMessage]),actions:[...d?.querySelectorAll('button')||[]].map(e=>[e.innerText,e.type,e.disabled]),msg:[...document.querySelectorAll('[role=alert],.workspace-alert,.ant-message-notice-content')].map(e=>e.innerText)}
})
const mask=await fs.readFile(dir+'/样本.json','utf8').then(JSON.parse,()=>[])
const store=async()=>save('样本',mask)
const samples=[['/sales/quotations','新增出口报价','QT'],['/sample/requests','新增打样单','SR'],['/sample/records','新增样品','SM'],['/purchase/inquiries','新增采购询价','PI']]
try{
 for(const [route,label,tag]of samples){
  if(mask.some(x=>x.tag===tag&&x.code))continue
  await nav(route,v)
  const before=await core()
  if(before.tables[0].rows.length)throw Error('已存在记录，停止重复建档')
  const token='UIQA531-'+tag+'-01'
  const r={route,tag,token,view:v,time:new Date().toISOString(),build};mask.push(r)
  try{
   await act(button(workspace,label),'打开未提交测试资料')
   if(tag==='QT'){
    await select('选择客户','UIQA530-C-01');await select('商品','UIQA530-P-01')
    await fill('数量','3');await fill('销售单价','0.01');await fill('报价描述',token+' 小额样品报价，仅存草稿','textarea')
   }else if(tag==='SR'){
    await select('打样客户','UIQA530-C-01');await select('打样产品','UIQA530-P-01')
    await fill('客户打样要求',token+' 无需实际生产，仅存草稿','textarea')
   }else if(tag==='SM'){
    await select('产品','UIQA530-P-01');await fill('客户货号',token)
    await fill('样品说明',token+' 隔离样品，不寄出','textarea')
   }else{
    await select('商品','UIQA530-P-01');await fill('询价数量','1');await fill('询价备注',token+' 不发邮件','textarea')
   }
   await settle();r.form=await state()
   if(!r.form.fields.some(y=>y[1].includes(token))||!JSON.stringify(r.form).includes('UIQA530')||await page.url()!==origin+route)throw Error('建档核对未完成')
   r.draft=await shot('test-'+tag+'-ready',v);await store()
   const btn='xpath=//*[@role="dialog"]//button[normalize-space(.)="'+label+'"]'
   await act(btn,'保存隔离样本而不提交审批')
   r.feedback=await state();r.receipt=await core();r.saved=await shot('test-'+tag+'-save',v);await store()
   if(r.feedback.text||r.receipt.tables[0]?.rows.length!==1)throw Error('核对反馈 '+tag)
   r.code=r.receipt.tables[0].rows[0].split(' ')[0]
   await page.reload();await settle()
   r.readback=await core();r.done=r.readback.tables[0].rows[0].startsWith(r.code+' ')
   await store()
   if(!r.done)throw Error('回读不一致')
  }catch(e){r.error=String(e).slice(0,240);r.problem=await state();r.issue=await shot('test-'+tag+'-issue',v);await store();console.log(tag,r.error)}
 }
}finally{await page.cdp('Emulation.clearDeviceMetricsOverride')}
