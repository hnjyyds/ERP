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
const capture=()=>page.evaluate(()=>{
 const m=document.querySelector('[role=dialog]')
 const e=m?.querySelector('textarea')
 if(!e)return null
 const s=getComputedStyle(e)
 return {body:m.innerText,value:e.value,aria:e.getAttribute('aria-invalid'),required:e.required,focus:document.activeElement===e,described:e.getAttribute('aria-describedby'),border:s.borderColor,invalid:e.matches(':invalid'),message:e.validationMessage,errors:[...m.querySelectorAll('[role=alert],.field-error,.ant-form-item-explain-error')].map(e=>e.innerText),date:m.querySelector('input[type=datetime-local]')?.value}
})
const schedule='xpath=//tr[.//td[normalize-space(.)="QC-YWXN9M"]]//button[normalize-space(.)="调整排期"]'
const box='[role=dialog] textarea'
const network={offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1}
await run('排期校验',[['/quality/tasks','D04']],async(r,route,view,tag)=>{
 await act(schedule,'打开本轮测试任务排期')
 r.start=await capture()
 if(!r.start?.body.includes('QC-YWXN9M')||r.start.date!=='2026-12-17T09:00'||r.start.value!=='')throw Error('非本次空草稿')
 r.before=await shot(tag+'-reason-top',view)
 await page.cdp('Network.enable')
 try{
  await page.cdp('Network.setBlockedURLs',{urls:[origin+'/api/*']})
  await page.cdp('Network.emulateNetworkConditions',{...network,offline:true})
  await snap()
  await page.click('loc=role:button[name="保存排期"]',{label:'仅触发空原因前端校验'})
  await frame();await settle()
  r.error1=await capture()
  r.errorShot=await shot(tag+'-reason-required',view)
  await page.focus('[role=dialog] input[type=datetime-local]')
  await page.waitForFunction(()=>!document.querySelector('.ant-message-notice'),undefined,{timeout:7500})
  await settle()
  r.blur=await capture()
  r.blurShot=await shot(tag+'-reason-blur',view)
  await page.focus(box)
  await frame()
  await settle()
  r.refocus=await capture()
  r.refocusShot=await shot(tag+'-reason-refocus',view)
  await page.fill(box,'UIQA522 测试调整说明，仅校验不保存')
  await settle()
  r.correct=await capture()
  r.correctShot=await shot(tag+'-reason-corrected',view)
 }finally{
  await page.cdp('Network.emulateNetworkConditions',network)
  await page.cdp('Network.setBlockedURLs',{urls:[]})
  await page.cdp('Network.disable')
 }
 r.back=await exit('escape')
 await act(schedule,'确认退出后再次打开未串值')
 r.newForm=await capture()
 r.againShot=await shot(tag+'-reason-again',view)
 r.closed=await exit('[role=dialog] button[aria-label="Close"]')
 r.result='已采证'
})

}
{
await run('QC标签',[['/quality/tasks','B06'],['/quality/inspections','B06']],async(r,route,view,tag)=>{
 const sel='xpath=//tr[.//td[normalize-space(.)="QC-YWXN9M"]]//*[contains(concat(" ",normalize-space(@class)," ")," ant-tag ") and normalize-space(.)="待查验"]'
 const measure=()=>page.evaluate(q=>{
  const e=document.evaluate(q.slice(6),document,null,XPathResult.FIRST_ORDERED_NODE_TYPE,null).singleNodeValue
  const b=e.getBoundingClientRect(),s=getComputedStyle(e)
  let opacity=1
  for(let p=e;p;p=p.parentElement)opacity*=Number(getComputedStyle(p).opacity)
  return {text:e.innerText,code:e.closest('tr').innerText,fg:s.color,bg:s.backgroundColor,opacity,box:[b.left,b.top,b.right,b.bottom],font:s.fontSize,hit:e.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2))}
 },sel)
 for(let i=1;i<=2;i++){
  if(i===2){await page.reload();await settle()}
  await show(sel,view)
  let m=await measure()
  if(!m.hit||m.box[3]>view[1]-8){
   await page.mouse.move(view[0]-18,Math.round(view[1]*.6),{label:'定位标签所在行'})
   await page.mouse.wheel(0,Math.round(m.box[1]-view[1]*.6),{label:'将标签移至可见位置'})
   await settle()
   m=await measure()
  }
  r['state'+i]=m
  r['tagShot'+i]=await shot(tag+'-tag-'+i,view)
 }
 if(route==='/quality/inspections'){
  const next=sel.replace('待查验','开始查验')
  await show(next,view)
  await settle()
  r.next=await measureNext()
  async function measureNext(){
   return page.evaluate(q=>{
    const e=document.evaluate(q.slice(6),document,null,XPathResult.FIRST_ORDERED_NODE_TYPE,null).singleNodeValue,s=getComputedStyle(e)
    return {label:e.innerText,fg:s.color,bg:s.backgroundColor,opacity:s.opacity}
   },next)
  }
  r.nextShot=await shot(tag+'-next',view)
 }
 r.result='已采证'
})

}
{
function colors(){
 const nodes=[...document.querySelectorAll('[role=dialog] *')].filter(n=>n.children.length===0&&['开始','结束','创建时间','备注'].includes(n.textContent.trim())&&n.getClientRects().length)
 return nodes.map(n=>{
  const rgb=s=>s.match(/[\d.]+/g).map(Number)
  const lum=c=>c.slice(0,3).reduce((l,v,i)=>{const x=v/255;return l+[.2126,.7152,.0722][i]*(x<=.04045?x/12.92:((x+.055)/1.055)**2.4)},0)
  const css=getComputedStyle(n),fg=rgb(css.color),b=n.getBoundingClientRect()
  let alpha=fg[3]??1
  const layers=[]
  for(let x=n;x;x=x.parentElement){
   const style=getComputedStyle(x)
   const c=rgb(style.backgroundColor)
   alpha*=Number(style.opacity)
   if(c[3]!==0)layers.push(c)
  }
  const compose=(top,bottom,a)=>bottom.map((k,i)=>top[i]*a+k*(1-a))
  const bg=layers.reverse().reduce((b,c)=>compose(c,b,c[3]??1),[255,255,255])
  const shade=compose(fg,bg,alpha)
  const ratio=(Math.max(lum(bg),lum(shade))+.05)/(Math.min(lum(bg),lum(shade))+.05)
  return {text:n.innerText,fg:css.color,bg:bg.map(Math.round),alpha,size:css.fontSize,weight:css.fontWeight,ratio:+ratio.toFixed(2),b:[b.left,b.top,b.right,b.bottom]}
 })
}
await run('日程文字',[['/workspace/schedules','B06']],async(r,route,view,tag)=>{
 for(const i of [1,2]){
  const text=i===1?'UIQA517-SCHEDULE-390':'UIQA517-SCHEDULE-1440'
  const q='xpath=//section[contains(@class,"react-workspace")]//button[contains(normalize-space(.),"'+text+'")]'
  await show(q,view)
  await act(q,'查看不同日程的只读标签对比度')
  r['details'+i]=(await read()).dialog
  r['colors'+i]=await page.evaluate(colors)
  r['shot'+i]=await shot('schedule-colors-'+i,view)
  await page.keyboard.press('Escape')
  await page.waitForSelector('[role=dialog]',{state:'hidden'})
  await settle()
 }
 r.result='已采证'
})

}
