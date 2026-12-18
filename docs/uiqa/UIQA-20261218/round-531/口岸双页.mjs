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
const other=task.page('p23')
const route='/finance/port-data'
const change=async(p,view)=>{await p.cdp('Page.bringToFront');await resize(p,view);await p.goto(origin+route);await hold(p)}
const hold=async p=>{
 await p.waitForLoadState('networkidle',{idleMs:225})
 await p.waitForFunction(()=>!document.getAnimations().some(t=>t.playState==='running'&&Number.isFinite(t.effect?.getComputedTiming().endTime)),undefined,{timeout:5000})
 await p.snapshot({scope:'full_page'})
}
const sub='xpath=//form[.//button[normalize-space(.)="导入数据"]]'
const fields=()=>page.evaluate(()=>[...document.querySelectorAll('.react-workspace form')].find(f=>f.innerText.includes('批次号')).innerText)
const bound=async(p,id)=>p.evaluate(k=>{
 const f=[...document.querySelectorAll('form')].find(e=>e.innerText.includes('批次号')),rows=[...document.querySelectorAll('tbody tr[data-row-key]')]
 return {at:new Date().toISOString(),path:location.pathname+location.search,size:[innerWidth,innerHeight],build:[...document.scripts].find(t=>t.src.includes('/assets/index-'))?.src.split('/').at(-1),all:rows.length,found:rows.filter(t=>t.innerText.includes(k)).map(t=>t.innerText),forms:[...f.querySelectorAll('input')].map(e=>e.value),mutations:rows.flatMap(t=>[...t.querySelectorAll('button,a,input')].map(e=>e.innerText)),view:document.documentElement.scrollWidth}
},id)
try{
await run('口岸双页',[[route,'F01']],async(r,route,v)=>{
 r.tabs=[page.label,other.label]
 r.cases=[]
 for(const k of ['01','21']){
  const id='UIQA530-CD-'+k,ref='UIQA530-CR-'+k,src='UIQA530-PORT-'+k
  const x={id,ref,src};r.cases.push(x)
  for(const [p,i,keyword]of [[page,0,id],[other,1,ref]]){
   await change(p,v)
   const sel='.react-workspace form input[type=text] >> nth='+i
   await p.fill(sel,keyword);await p.keyboard.press('Enter');await hold(p)
   const cell='xpath=(//tr[td[normalize-space(.)="'+id+'"]])[1]'
   for(const [j,part]of ['/td[1]','/td[5]','/td[last()]'].entries()){
    await p.hover(cell+part,{label:'查看同一记录编号状态及金额'});await hold(p)
    x['shot'+i+j]=await screenshot(p,dir,'pair-'+k+'-'+i+'-'+j+'-'+v[0],v)
   }
   if(i===1){
    await p.reload();await hold(p)
    await p.hover('xpath=(//tr[td[normalize-space(.)="'+src+'"]])[1]/td[last()]',{label:'核对导入批次完成状态'});await hold(p)
    x.batchShot=await screenshot(p,dir,'batch-'+k+'-'+v[0],v)
    x.batch=await bound(p,src)
   }
  }
  ;[x.left,x.right]=await Promise.all([bound(page,id),bound(other,id)])
 }
 await page.cdp('Page.bringToFront');await settle()
 const mark=async key=>{await settle();r[key]=await bound(page,'UIQA530-CD-21');r[key+'Shot']=await shot('port-reset-'+key,v)}
 const field=sub+'//label[starts-with(normalize-space(.),"批次号")]//input'
 await page.fill(field,'UIQA531-UNSAVED-'+v[0]);await mark('draft')
 await nav('/',v);await nav(route,v)
 await show(field,v);await mark('reenter')
 await page.reload();await settle();await show(field,v);await mark('reload')
 r.result='已取证'
})
}finally{await other.cdp('Emulation.clearDeviceMetricsOverride')}
