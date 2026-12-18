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
const route='/sample/requests',code='SR-77JA3W',v=viewports[0]
const detail=async view=>{
 await nav(route,view)
 await act('xpath=//tr[td[normalize-space(.)="'+code+'"]]//button[normalize-space(.)="查看详情"]','查看测试打样单费用记录')
 if(!await page.evaluate(()=>document.body.innerText.includes('UIQA531-SR-01')&&document.querySelector('.react-workspace').innerText.includes('内部打样 / 草稿')))throw Error('不是本轮专用测试草稿')
}
const q='xpath=//form[.//button[normalize-space(.)="登记打样费用"]]'
const input=k=>q+'//label[starts-with(normalize-space(.),"'+k+'")]//*[self::input or self::textarea]'
const key=q+'//button[normalize-space(.)="登记打样费用"]'
const records=await fs.readFile(dir+'/打样金额.json','utf8').then(JSON.parse,()=>[])
try{
 for(const [i,[currency,amount]] of [['CNY','10.25'],['USD','1.01']].entries()){
  if(records[i]?.done)continue
  await detail(v)
  const who='UIQA531 样本供应商 '+(i+1)
  const r={code,currency,amount,who,before:await core(),time:new Date().toISOString(),build}
  if(r.before.body.includes(who)||!r.before.body.includes('费用记录（选中单据）\n'+i))throw Error('先核对费用条数')
  for(const [k,val]of [['打样费用金额',amount],['打样费用币种',currency],['收款方名称',who],['打样费用备注','UIQA531 打样费用展示用，不申请付款']])await page.fill(input(k),val)
  await show(key,v);r.filled=await shotReady('sample-cost-'+i,v)
  r.values=await page.evaluate(()=>[...document.forms].find(f=>f.innerText.includes('登记打样费用'))?.querySelectorAll('input,textarea').length)
  if(!r.values||new URL(await page.url()).origin!==origin)throw Error('目标不符')
  await act(key,'登记测试打样成本不申请付款')
  r.after=await core();r.ack=await shot('sample-cost-ack-'+i,v)
  records[i]=r;await save('打样金额',records)
  if(!r.after.body.includes(who))throw Error('核对回执')
  await page.reload();await settle();r.refresh=await core();r.done=r.refresh.body.includes(who)
  await save('打样金额',records)
  if(!r.done)throw Error('费用刷新后未找到')
 }
 for(const view of viewports){
  await detail(view)
  const r={route,id:'F03',time:new Date().toISOString(),view,build}
  r.info=await core()
  for(const [i,amt]of ['CNY 10.25','USD 1.01'].entries()){
   const cell='xpath=(//td[contains(normalize-space(.),"'+amt+'")])[1]'
   await show(cell,view)
   r['amount'+i]=await shotReady('read-cost-'+i,view)
  }
  const end='xpath=(//tr[contains(.,"UIQA531 样本供应商 2")]/td[last()])[1]'
  await show(end,view);r.action=await shotReady('read-fee-status',view)
  r.done=true;r.result='已取证';await collect(dir,'打样回读.json',r)
 }
}finally{await page.cdp('Emulation.clearDeviceMetricsOverride')}
