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
const pool=JSON.parse(await fs.readFile(dir+'/覆盖矩阵.json','utf8'))
const routes=[...new Set(pool.filter(x=>['A06','C08','F01','F03','E06','F04'].includes(x.id)).map(x=>x.route))].filter(t=>!t.startsWith('/masterdata/')&&!t.startsWith('/workspace/')&&!['/finance/reports','/organization/users','/reporting','/finance/overview'].includes(t))
const info=()=>page.evaluate(()=>{
 const root=document.querySelector('[role=dialog]')||document.querySelector('.react-workspace')
 const shown=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'
 return {path:location.pathname+location.search,text:root.innerText.slice(0,5500),dialog:!!document.querySelector('[role=dialog]'),actions:[...root.querySelectorAll('button,a,img')].filter(shown).map(e=>[e.tagName,e.innerText||e.alt||e.ariaLabel||e.title,e.disabled]).slice(0,65),files:[...root.querySelectorAll('a,img')].filter(shown).map(e=>[e.tagName,e.innerText||e.alt||e.title,e.naturalWidth,e.naturalHeight])}
})
await run('单据对照',routes.map(t=>[t,'核对',['/purchase/contracts','/sales/quotations','/quality/inspections','/quality/tasks','/sample/requests'].includes(t)?viewports:[viewports[0]]]),async(r,route,view,tag)=>{
 const btns=await page.evaluate(()=>{
  const root=document.querySelector('.react-workspace')
  return [...root.querySelectorAll('tbody tr[data-row-key]')].filter(e=>e.getClientRects().length).map(e=>({code:e.cells[0].innerText.trim(),text:e.innerText.trim(),buttons:[...e.querySelectorAll('button')].filter(b=>!b.disabled).map(b=>b.innerText.trim()||b.ariaLabel)}))
 })
 const seen=new Set()
 const list=btns.filter(x=>{if(seen.has(x.code))return false;seen.add(x.code);return x.buttons.length>0})
 r.rows=btns
 r.records=[]
 const scan=view[0]===1440&&['/purchase/contracts','/sales/quotations','/sample/requests'].includes(route)
 const chosen=scan?[...list]:list.length>1?[list[0],list.at(-1)]:list
 if(route==='/purchase/invoice-notices'||route==='/sample/deliveries'||route==='/sample/requests')for(const v of list.filter(x=>/已完成|已寄出|已收票/.test(x.text)))if(!chosen.includes(v))chosen.push(v)
 for(const [idx,item]of chosen.entries()){
  if(idx&&new URL(await page.url()).pathname!==route)await nav(route,view)
  let label=item.buttons.find(b=>/^查看(详情)?$/.test(b))||item.buttons.find(b=>b===item.code&&/^[A-Z]+[A-Z0-9-]+$/.test(b))
  let q=label?'xpath=(//tbody//tr[td[1][normalize-space(.)='+JSON.stringify(item.code)+']]//button[normalize-space(.)='+JSON.stringify(label)+'])[1]':null
  if(!q&&item.buttons.includes('展开行'))q='button[aria-label="展开行"] >> nth=0'
  if(!q)continue
  const x={item};r.records.push(x)
  await snap();await page.click(q,{label:'按可见单号核对状态详情与附件'})
  await settle()
  x.detail=await info()
  if(scan){
   x.check=await page.evaluate(()=>{
    const scope=document.querySelector('.react-workspace'),shown=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'
    return {images:[...scope.querySelectorAll('img,video,object,iframe,canvas,a[download],input[type=file],[role=img]')].filter(e=>e.tagName==='INPUT'||shown(e)).map(e=>[e.tagName,e.title||e.ariaLabel||e.alt,e.naturalWidth||0]).filter(a=>a[0]!=='SPAN'),links:[...scope.querySelectorAll('button,a,[role=button]')].filter(e=>shown(e)&&/查看原图|预览|附件|图片|下载|上传|查看文件/.test(e.innerText+' '+e.title+' '+(e.ariaLabel||''))).map(e=>[e.innerText,e.title,e.ariaLabel]),cost:scope.innerText.split('\n').filter(x=>/费用记录|暂无打样费用|(?:USD|RMB|CNY) [-0-9]+\./.test(x))}
   })
  }
  x.shot=await shot('detail-'+tag+'-'+idx,view)
  if(!x.detail.dialog&&x.detail.path!==route){
   await page.keyboard.press('End')
   await settle()
   x.end=await info();x.endShot=await shot('end-'+tag+'-'+idx,view)
  }
  if(x.detail.dialog){await page.keyboard.press('Escape');await settle()}
  else if(x.detail.path!==route){
   const back=x.detail.actions.find(a=>a[1]?.replace(/\s/g,'')==='返回列表')
   if(back)await act('xpath=(//button[normalize-space(.)="返回列表"])[1]','返回列表重新核对下一对象').catch(()=>nav(route,view))
   else await nav(route,view)
  }
  x.back=(await read()).path
 }
 if(!r.records.length){r.visible=await info();r.baseShot=await shot('visible-'+tag,view)}
 r.result='已采证'
})
