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
const pool=JSON.parse(await fs.readFile(dir+'/覆盖矩阵.json','utf8'))
const fields=()=>page.evaluate(()=>{
 const d=document.querySelector('[role=dialog]')||document.querySelector('.react-workspace')
 return {txt:d.innerText.slice(-700),fields:[...d.querySelectorAll('input,textarea,select')].map(e=>({label:e.ariaLabel||e.closest('label')?.innerText.slice(0,18)||e.placeholder,value:e.type==='password'?null:e.closest('.ant-select')?.innerText||e.value,invalid:e.getAttribute('aria-invalid'),required:e.required,disabled:e.disabled})),files:d.querySelectorAll('input[type=file]').length}
})
await run('补充操作',[['/warehouse/inbound-orders','D02'],['/warehouse/inbound-plans','D07'],['/warehouse/outbound-plans','D07'],['/warehouse/outbound-orders','D07']],async(r,route,view,tag)=>{
 const cmds={'/organization/users':'编辑资料','/masterdata/products':'新增商品','/warehouse/inbound-orders':'生成/审批入库单','/warehouse/inbound-plans':'生成/排库位','/warehouse/outbound-plans':'生成/排库位','/warehouse/outbound-orders':'生成/审批出库单','/finance/tax':'领用核销单'}
 const open=async()=>{await act(button(workspace,cmds[route]),'进入业务表单只核对可见字段');await page.waitForSelector('[role=dialog]',{state:'visible',timeout:2800});await settle()}
 if(cmds[route])await open()
 const snapF=async key=>{await settle();r[key]=await fields();r[key+'Shot']=await shot('extra-'+tag+'-'+key,view)}
 await snapF('initial')
 if(route==='/organization/users'){
  const ava=await page.evaluate(()=>[...document.querySelectorAll('[role=dialog] button')].find(x=>x.innerText.includes('头像')||x.innerText.includes('眼镜'))?.innerText)
  if(ava){
   await page.focus('xpath=//*[@role="dialog"]//button[contains(.,"头像") or contains(.,"眼镜")]');await page.keyboard.press('Enter')
   await snapF('avatars')
   r.choices=await page.evaluate(()=>[document.body.innerText.slice(-620),document.querySelectorAll('input[type=file]').length])
   await page.keyboard.press('Escape')
  }
 }else if(route==='/masterdata/products'){
  const input='xpath=//*[@role="dialog"]//label[contains(.,"默认供应商")]//input'
  await page.fill(input,'UIQA517 分页测试供应商 UIQA517-S-17')
  await page.waitForLoadState('networkidle',{idleMs:510})
  await snapF('genuine')
  r.option=await page.evaluate(()=>{const e=document.activeElement;return {outer:e.outerHTML.slice(0,360),suggestions:[...document.querySelectorAll('datalist option,[role=option],.ant-select-item-option')].filter(x=>x.getClientRects().length).map(x=>x.innerText)}})
  await page.fill(input,'UIQA531-无对应供应商')
  await page.keyboard.press('Tab')
  await snapF('unmatched')
 }else if(route==='/finance/port-data'){
  const q='xpath=//label[starts-with(normalize-space(.),"批次号")]//input'
  await page.fill(q,'UIQA531-预览不导入');await snapF('draft')
  await page.reload();await snapF('reset')
 }else if(route==='/finance/tax'){
  const q='xpath=//*[@role="dialog"]//label[starts-with(normalize-space(.),"核销单号")]//input'
  await page.focus(q);await page.keyboard.press('Tab');await snapF('blur')
  r.automatic=await page.evaluate(()=>[...document.querySelectorAll('[role=dialog] input')].map(e=>[e.placeholder,e.readOnly,e.required]))
  await act('#verification-shipment','只核对关联出运单与必填提示')
  await page.waitForLoadState('networkidle',{idleMs:440})
  await snapF('options')
  await page.keyboard.press('Escape')
 }else{
  const q='xpath=(//*[@role="dialog"]//label[starts-with(normalize-space(.),"经办人")]//input)[1]'
  if(route==='/warehouse/inbound-orders'){
   await page.fill(q,'');await page.keyboard.press('Tab');await snapF('blur')
   await act('#inbound-order-warehouse-name','按仓库名称选择测试关联')
   await page.waitForLoadState('networkidle',{idleMs:450})
   const opts='.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option'
   r.options=await page.evaluate(q=>[...document.querySelectorAll(q)].map(x=>x.innerText),opts)
   const index=r.options.findIndex(s=>/工厂|公司仓库/.test(s))
   if(index>=0){await act(opts+' >> nth='+index,'对比仓库和库位回填');await snapF('change')}
   else await page.keyboard.press('Escape')
  }
  await page.fill(q,'UIQA531 临时经办人');await snapF('draft')
  await exit('[role=dialog] button[aria-label=Close]');await open();await snapF('reopened')
  r.stale=r.reopened.fields.some(e=>e.value?.includes('UIQA531'))
 }
 if(cmds[route])await page.keyboard.press('Escape')
 r.result='已采证'
})
