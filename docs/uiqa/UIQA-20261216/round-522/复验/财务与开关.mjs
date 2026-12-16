const task=await useTaskSpace('新裴贸易 三批验收续检')
const page=(await task.tabs()).find(t=>t.label==='p1').page
const fs=await import('node:fs/promises')
const dir='/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261216/round-522/复验'
const {origin,ready,screenshot,resize,click,collect,viewports,workspace,button,chooseRemote}=await import('/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261215/final-coverage-500/浏览器采证工具.mjs')
const build='index-D4MyNGLi.js'
const snap=()=>page.snapshot({scope:'full_page'})
const settle=async()=>{await page.waitForLoadState('networkidle',{idleMs:90,timeout:12000});await page.waitForFunction(()=>!!document.querySelector('.react-workspace')&&!document.getAnimations().some(a=>a.playState==='running'&&Number.isFinite(a.effect.getComputedTiming().endTime)),undefined,{timeout:6000});if(!await page.evaluate(b=>[...document.scripts].some(x=>x.src.endsWith('/'+b)),build))throw Error('build changed');await snap()}
const nav=async(route,view)=>{await resize(page,view);await page.goto(origin+route);await settle()}
const shot=(key,view)=>screenshot(page,dir,key+'-'+view[0],view)
const slug=r=>r==='/'?'dashboard':r.slice(1).replaceAll('/','-')
const read=()=>page.evaluate(()=>({path:location.pathname+location.search,body:document.querySelector('.react-workspace').innerText.slice(0,3500),dialog:document.querySelector('[role=dialog]')?.innerText,view:[innerWidth,innerHeight],time:new Date().toString(),utc:new Date().toISOString(),width:document.documentElement.scrollWidth,focus:document.activeElement?.innerText?.slice(0,40)}))
const run=async(file,cases,func)=>{
 const saved=await fs.readFile(dir+'/'+file+'.json','utf8').then(JSON.parse,()=>[])
 try{
 for(const [route,id,views] of cases) for(const view of views||viewports){
 if(saved.some(x=>x.route===route&&x.id===id&&x.view[0]===view[0]&&x.build===build&&x.done))continue
 const r={route,id,view,build}
 try{await nav(route,view);await func(r,route,view,slug(route));r.done=true}
 catch(e){r.error=String(e).slice(0,230);if(new URL(await page.url()).pathname==='/login'||/takeover|user control|ownership|page label not found/i.test(r.error))throw e}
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

{
await run('开关核对',[['/system/mcp','G02']],async(r,route,view,tag)=>{
 const s='button[aria-label="是否启用 MCP"]'
 await show(s,view)
 r.check=await page.evaluate(q=>{
  const e=document.querySelector(q),b=e.getBoundingClientRect(),x=b.left+b.width/2,y=b.top+b.height/2
  const width=Array.from({length:61},(_,i)=>i-30).filter(d=>e.contains(document.elementFromPoint(x+d,y))).length
  return {width,role:e.getAttribute('role'),checked:e.getAttribute('aria-checked'),label:e.closest('label')?.innerText,labels:[...(e.labels||[])].map(e=>e.innerText),parent:e.parentElement.tagName,area:[b.left,b.top,b.width,b.height],pixels:Array.from({length:55},(_,i)=>i-27).map(offset=>{const t=document.elementFromPoint(x,y+offset);return [offset,e.contains(t),t?.tagName,t?.closest('label,button,a,[role="button"],[role="switch"]')?.getAttribute('aria-label'),getComputedStyle(t).cursor]})}
 },s)
 r.shot=await shot('switch-only',view)
 await page.reload()
 await settle()
 r.repeat=await page.evaluate(q=>{
  const e=document.querySelector(q),b=e.getBoundingClientRect(),x=b.left+b.width/2,y=b.top+b.height/2
  const span=(dx,dy)=>Array.from({length:61},(_,i)=>i-30).filter(d=>e.contains(document.elementFromPoint(x+dx*d,y+dy*d))).length
  return {width:span(1,0),height:span(0,1),checked:e.getAttribute('aria-checked')}
 },s)
 r.repeatShot=await shot('switch-again',view)
 r.result='已采证'
})
await run('展开行复核',[['/finance/settlement','G02']],async(r,route,view,tag)=>{
 const selector='button.ant-table-row-expand-icon'
 const scan=()=>page.evaluate(s=>{
  const e=document.querySelector(s),b=e.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2
  const hit=(x,y)=>e.contains(document.elementFromPoint(x,y))
  const w=Array.from({length:61},(_,i)=>i-30)
  return {label:e.getAttribute('aria-label'),button:[b.x,b.y,b.width,b.height],center:hit(x,y),width:w.filter(i=>hit(x+i,y)).length,height:w.filter(i=>hit(x,y+i)).length,content:e.closest('tr').innerText,styles:['::before','::after'].map(z=>{const a=getComputedStyle(e,z);return [a.width,a.height,a.transform]})}
 },selector)
 for(const i of [1,2]){
  if(i===2){await page.reload();await settle()}
  await show(selector,view)
  await page.focus(selector)
  await frame()
  const location=await scan()
  if(location.button[1]<95||location.button[1]+location.button[3]>view[1]-26){
   await page.mouse.move(Math.floor(view[0]*.65),Math.floor(view[1]*.67),{label:'定位利润核算表'})
   await page.mouse.wheel(0,Math.round(location.button[1]-view[1]*.52),{label:'将展开行图标移入视口'})
   await settle()
  }
  r['measure'+i]=await scan()
  r['shot'+i]=await shot('expand-before-'+i,view)
  if(r['measure'+i].center&&r['measure'+i].label==='展开行'&&r['measure'+i].content.includes('FS-PT3G9T')){
   await act(selector,'展开利润核算只读成本明细')
   r['expanded'+i]=await scan()
   r['detail'+i]=await shot('expand-detail-'+i,view)
   if(r['expanded'+i].label!=='展开行')await act(selector,'收起利润核算明细')
  }
 }
 r.result='已采证'
})

}
{
const forms=JSON.parse(await fs.readFile(dir+'/../弹窗专项.json','utf8'))
const risk=t=>t.escape&&(!t.escape.hit||t.escape.name!==t.entry.name)||t.reverse&&(!t.reverse.hit||!t.reverse.inside)||t.cancelled&&!t.cancelled.hit||t.cross&&!t.cross.hit
const routes=[...new Set(forms.filter(risk).map(r=>r.route))]
const pos=()=>page.evaluate(()=>{
 const e=document.activeElement,b=e.getBoundingClientRect()
 const target=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2)
 return {name:e.getAttribute('aria-label')||e.innerText.replace(/\s/g,'').slice(0,40),hit:e.contains(target),box:[b.left,b.top,b.right,b.bottom],top:scrollY,cover:target?.getAttribute('aria-label')||target?.innerText?.slice(0,45)||target?.className,inside:!!e.closest('[role=dialog]'),mask:!!document.querySelector('.ant-modal-mask')}
})
const previous=r=>forms.find(f=>f.route===r)
console.log(routes)
await run('退出位置重现',routes.map(r=>[r,'D10']),async(r,route,view,tag)=>{
 const name=previous(route).opener
 const trigger=button(workspace,name)
 await show(trigger,view)
 await page.focus(trigger)
 await frame()
 let before=await pos()
 if(!before.hit){
  await page.mouse.move(241,516,{label:'定位主操作所在滚动区'})
  await page.mouse.wheel(0,Math.round(before.box[1]-320),{label:'让入口滚入可用区域'})
  await settle()
 }
 r.before=await pos()
 if(!r.before.hit||r.before.name!==name.replace(/\s/g,''))throw Error('未找到可见入口')
 r.startShot=await shot(tag+'-repeat-start',view)
 await page.keyboard.press('Enter')
 await settle()
 await page.keyboard.press('Tab')
 await frame()
 const x=await focus()
 if(x.name!=='Close')await page.focus('[role=dialog] button[aria-label="Close"]')
 await page.keyboard.press('Shift+Tab')
 await settle()
 r.inside=await pos()
 r.insideShot=await shot(tag+'-repeat-loop',view)
 const item=forms.find(f=>f.route===route&&f.view[0]===view[0])
 if(item?.field){
  const q=item.field.q
  const safe=await page.evaluate(x=>{
   const f=document.evaluate(x.slice(6),document,null,XPathResult.FIRST_ORDERED_NODE_TYPE,null).singleNodeValue
   return f&&f.closest('[role=dialog]')&&['text','textarea'].includes(f.type)&&!f.readOnly&&!f.disabled&&f.closest('label')?.innerText.includes('备注')
  },q)
  if(!safe)throw Error('备注框路径有变化')
  await page.fill(q,'UIQA522 临时备注退出复核')
  await settle()
  r.noteShot=await shot(tag+'-repeat-note',view)
 }
 await exit('escape')
 r.back=await pos()
 r.backShot=await shot(tag+'-repeat-back',view)
 await frame();await settle()
 r.final=await pos()
 if(!r.final.hit){
  await page.mouse.move(240,410,{label:'定位弹窗关闭后的页面'})
  await page.mouse.wheel(0,-4000,{label:'上滚恢复被页头挡住的入口'})
  await settle()
  r.restore=await pos()
  r.restoreShot=await shot(tag+'-repeat-restore',view)
 }
 r.result=r.before.hit&&r.back.name===r.before.name&&!r.back.hit&&!r.final.hit&&!r.final.inside?'焦点不可见':r.inside.hit&&r.final.hit?'可见':'待核'
})

}
