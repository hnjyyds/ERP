const task=await useTaskSpace('新裴贸易 三批验收续检')
const page=(await task.tabs()).find(t=>t.label==='p51').page
const fs=await import('node:fs/promises')
const dir='/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261219/round-534'
const {resize,collect,viewports,workspace,button}=await import('/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261215/final-coverage-500/浏览器采证工具.mjs')
const origin='http://127.0.0.1:18530'
const screenshot=async(page,dir,key,view)=>{
 const state=await page.evaluate(()=>[location.origin,innerWidth,innerHeight])
 if(JSON.stringify(state)!==JSON.stringify([origin,...view]))throw Error('不是隔离账套视口')
 const clip=await page.evaluate(()=>({x:scrollX,y:scrollY,width:innerWidth,height:innerHeight,scale:1}))
 const out='screenshots/'+key+'.png'
 const data=Buffer.from((await page.cdp('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip,fromSurface:true})).data,'base64')
 if(data.readUInt32BE(16)!==view[0]||data.readUInt32BE(20)!==view[1])throw Error('尺寸不符')
 await fs.writeFile(dir+'/'+out,data);return out
}
const build='index-D0JK2XGH.js'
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
const nav=async(route,view)=>{await page.cdp('Page.bringToFront');await page.cdp('Emulation.setFocusEmulationEnabled',{enabled:true});await resize(page,view);await page.goto(origin+route);await settle()}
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
const a=page,b=task.page('p53')
const focusPage=async p=>{await p.cdp('Page.bringToFront');await p.cdp('Emulation.setFocusEmulationEnabled',{enabled:true})}
const waitUI=async p=>{
 await p.waitForLoadState('networkidle',{idleMs:170,timeout:16000})
 if(new URL(await p.url()).origin!==origin||!await p.evaluate(b=>[...document.scripts].some(s=>s.src.endsWith('/'+b)),build))throw Error('build changed')
 await p.waitForSelector('.react-workspace',{timeout:5000})
 await p.waitForFunction(()=>!document.getAnimations().some(x=>x.playState==='running'&&Number.isFinite(x.effect?.getComputedTiming().endTime)),undefined,{timeout:5000})
 await p.snapshot({scope:'full_page'})
}
const clickP=async(p,q,n)=>{await p.snapshot({scope:'full_page'});await p.click(q,{label:n});await waitUI(p)}
const start=async(p,t,d=v)=>{await focusPage(p);await resize(p,d);await p.goto(origin+t);await waitUI(p)}
const state=async p=>p.evaluate(()=>{
 const r=document.querySelector('.react-workspace'),visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'
 return {url:location.href,view:[innerWidth,innerHeight],time:new Date().toISOString(),text:r.innerText,links:[...r.querySelectorAll('a,img,button')].filter(visible).map(x=>[x.tagName,x.innerText||x.alt||x.ariaLabel,!!x.disabled]),files:[...r.querySelectorAll('a[download],input[type=file],img,video')].map(y=>[y.tagName,y.alt||y.title||y.ariaLabel]),dialog:[...document.querySelectorAll('[role=dialog]')].filter(visible).map(y=>y.innerText),rows:[...r.querySelectorAll('tr')].map(x=>x.innerText.trim().replace(/\s+/g,' ')).filter(Boolean)}
})
const grab=async(p,k,d=v)=>{
 await focusPage(p);await resize(p,d);await waitUI(p)
 const z=await state(p)
 try{z.shot=await screenshot(p,dir,k+'-'+d[0],d)}catch(e){z.problem=String(e).slice(0,145)}
 return z
}
const pair=async (k,d=v)=>{let left=await grab(a,k+'-a',d),right=await grab(b,k+'-b',d);return {left,right}}
const jump=async(p,t,c,d=v,action='查看详情')=>{await start(p,t,d);await clickP(p,row(c,action),'按业务编号打开 '+c)}
const both=async(k,ds=viewports)=>{const z=[];for(const d of ds){z.push(await pair(k,d));await save(k,z)}return z}
const t='/finance/reports'
const calendar=async i=>page.evaluate(i=>{const e=document.querySelectorAll('input[type=date]')[i],r=e.getBoundingClientRect();return {date:e.value,open:e.matches(':open'),focused:e===document.activeElement,loc:[r.right-19,r.top+r.height/2],view:[innerWidth,innerHeight],time:new Date().toISOString()}},i)
await page.cdp('Accessibility.enable')
const rows=[]
for(const d of viewports){
 await page.cdp('Page.bringToFront');await page.cdp('Emulation.setFocusEmulationEnabled',{enabled:false})
 await resize(page,d);await page.goto(origin+t);await settle()
 const r={d,build,t,dates:[]}
 for(const i of [0,1]){
  const q='input[type=date] >> nth='+i
  await page.snapshot();await page.hover(q,{label:'定位财务报表的日期控件'})
  const x={before:await calendar(i)}
  await page.mouse.click(...x.before.loc,{label:'由日历图标展开日期选择器'})
  await page.waitForLoadState('networkidle',{idleMs:360});x.popup=await calendar(i)
  if(!x.popup.open){await page.focus(q);await page.keyboard.press('Alt+ArrowDown');await page.waitForLoadState('networkidle',{idleMs:320});x.alternate=await calendar(i)}
  if((await calendar(i)).open){
   const tree=(await page.cdp('Accessibility.getFullAXTree')).nodes
   const days=tree.filter(y=>y.role.value==='gridcell'&&y.name?.value)
   x.labels=days.map(y=>y.name.value)
   x.bounds=[]
   let focus=days.find(y=>y.name.value.includes(i?'2026年12月31日':'2026年12月1日'))
   if(!focus)throw Error('日历未显示目标月份')
   while(focus){
    const box=focus.backendDOMNodeId?await page.cdp('DOM.getBoxModel',{backendNodeId:focus.backendDOMNodeId}).then(r=>r.model.border,()=>null):null
    if(['gridcell','grid','group','Date','RootWebArea'].includes(focus.role.value)||box?.[5]===281)x.bounds.push({role:focus.role.value,name:focus.name?.value,box})
    if(focus.role.value==='Date')break
    focus=tree.find(y=>y.nodeId===focus.parentId)
   }

   x.keys=i?['ArrowDown',...Array(5).fill('ArrowRight')]:['ArrowUp','ArrowUp',...Array(4).fill('ArrowLeft')]
   for(const k of x.keys)await page.keyboard.press(k)
   x.preselect=await calendar(i)
   await page.keyboard.press('Enter');await page.waitForLoadState('networkidle',{idleMs:400})
  }
  x.selected=await calendar(i)
  if(x.selected.open)await page.keyboard.press('Escape')
  r.dates.push(x)
 }
 r.done=await shotReady('real-dates',d)
 await act(button(workspace,'货款支付情况'),'核对报表状态浮层和末项点击')
 const q='input[aria-label="状态"]'
 await act(q,'展开支付情况筛选')
 r.opts=await choices();r.menu=await shot('date-options',d)
 r.cells=await page.evaluate(q=>[...document.querySelectorAll(q)].map(e=>{const b=e.getBoundingClientRect();return [e.innerText,b.top,b.bottom,b.right,e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))]}),opt)
 await act('xpath=//*[contains(@class,"ant-select-item-option-content") and normalize-space(.)="已退回"]','实际点击底部选项并检查回填')
 r.filter=await core();r.confirm=await shot('date-selection',d)
 rows.push(r);await save('浮层位置',rows)
}
console.log(rows.map(r=>r.dates.map(x=>[x.popup.open,x.alternate?.open,x.selected.date])))

await page.cdp('Accessibility.disable')
