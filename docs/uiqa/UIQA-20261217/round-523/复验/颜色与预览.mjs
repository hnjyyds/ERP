const task=await useTaskSpace('新裴贸易 三批验收续检')
const page=(await task.tabs()).find(t=>t.label==='p1').page
const fs=await import('node:fs/promises')
const dir='/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261217/round-523/复验'
const {origin,ready,screenshot,resize,click,collect,viewports,workspace,button,chooseRemote}=await import('/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261215/final-coverage-500/浏览器采证工具.mjs')
const build='index-DlplOuHW.js'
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
function textStyles(){
 const root=document.querySelector('.react-workspace')
 const readColor=s=>{if(!s.startsWith('rgb'))return null;return s.match(/[0-9.]+/g).map(Number)}
 const lum=c=>c.reduce((k,x,i)=>k+[.2126,.7152,.0722][i]*(x<=10.31475?x/3294.6:((x/255+.055)/1.055)**2.4),0)
 const mix=(a,b,o)=>b.map((x,i)=>a[i]*o+x*(1-o))
 const data=[],seen=new Set()
 for(const el of root.querySelectorAll('label,span,small,p,dt,dd,strong,button,div,input,em,h1,h2,h3,li,td')){
  const ph=el.tagName==='INPUT'&&el.placeholder&&!el.value
  const txt=ph?el.placeholder:[...el.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim()
  if(!txt||!el.getClientRects().length)continue
  const cs=getComputedStyle(el,ph?'::placeholder':null)
  if(cs.visibility==='hidden')continue
  const fg=readColor(cs.color)
  if(!fg)continue
  let opacity=ph?+cs.opacity:1
  const layers=[]
  let gradient=false
  for(let e=el;e;e=e.parentElement){
   const s=getComputedStyle(e),c=readColor(s.backgroundColor)
   opacity*=+s.opacity
   if(s.backgroundImage!=='none'&&!layers.some(t=>t[3]===1||t.length===3))gradient=true
   if(c&&c[3]!==0)layers.push(c)
  }
  const bg=layers.reverse().reduce((b,a)=>mix(a,b,a[3]??1),[255,255,255])
  const a=lum(bg),b=lum(mix(fg,bg,opacity*(fg[3]??1)))
  const ratio=+((Math.max(a,b)+.05)/(Math.min(a,b)+.05)).toFixed(2)
  const disabled=!!el.closest('[disabled],[aria-disabled=true],.ant-select-disabled')
  const key=[cs.color,bg,ratio,disabled,txt.slice(0,16)].join('|')
  if(seen.has(key))continue
  seen.add(key)
  const box=el.getBoundingClientRect()
  data.push({txt:txt.slice(0,85),fg:cs.color,bg:bg.map(Math.round),opacity,ratio,disabled,gradient,font:cs.fontSize,weight:cs.fontWeight,b:[box.x,box.y,box.width,box.height],cls:el.className})
 }
 return data
}
await run('倒计时',[['/workspace/schedules','B06']],async(r,route,view,tag)=>{
 const q='xpath=//button[contains(@class,"dashboard-timeline-item") and contains(normalize-space(.),"UIQA523-个人日程验收")]'
 for(const n of [1,2]){
  if(n===2){await page.reload();await settle()}
  await show(q,view)
  r['samples'+n]=await page.evaluate(textStyles)
  r['extra'+n]=await page.evaluate(q=>{
   const e=document.evaluate(q.slice(6),document,null,XPathResult.FIRST_ORDERED_NODE_TYPE,null).singleNodeValue
   return [...e.querySelectorAll('*')].filter(x=>x.textContent.trim()&&x.getClientRects().length).map(t=>[t.tagName,t.className,t.innerText.slice(0,23),getComputedStyle(t).color,getComputedStyle(t).backgroundColor,getComputedStyle(t).opacity,getComputedStyle(t).fontSize])
  },q)
  r['shot'+n]=await shot('countdown-'+n,view)
 }
 r.result='已采证'
})
await run('日程首页复查',[['/','F01']],async(r,route,view,tag)=>{
 const block='section.dashboard-panel-schedule'
 const entry='xpath=//section[contains(@class,"dashboard-panel-schedule")]//button[normalize-space(.)="查看全部"]'
 for(const n of [1,2]){
  if(n===2)await nav('/',view)
  r['before'+n]=await read()
  await show(block,view)
  r['tiles'+n]=await page.evaluate(q=>document.querySelector(q)?.innerText,block)
  r['tileShot'+n]=await shot('event-preview-'+n,view)
  await act(entry,'进入日程列表核实不同状态排序')
  r['list'+n]=await read()
  await show('xpath=//button[contains(@class,"dashboard-timeline-item") and contains(normalize-space(.),"UIQA523-个人日程验收")]',view)
  r['listShot'+n]=await shot('event-index-'+n,view)
 }
 r.result='已采证'
})
await run('组织颜色',[['/organization/users','B06']],async(r,route,view,tag)=>{
 for(const n of [1,2]){
  if(n===2){await page.reload();await settle()}
  const tab='loc=role:tab[name="用户管理"]'
  await show(tab,view)
  await settle()
  r['page'+n]=await read()
  r['tabs'+n]=await page.evaluate(textStyles)
  r['tabsShot'+n]=await shot(tag+'-tab-review-'+n,view)
  const selector='xpath=//*[@role="tabpanel"]//span[normalize-space(.)="部门"]'
  await show(selector,view)
  await settle()
  r['text'+n]=await page.evaluate(textStyles)
  r['shot'+n]=await shot(tag+'-label-review-'+n,view)
 }
 r.result='已采证'
})
