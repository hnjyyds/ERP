const task=await useTaskSpace('新裴贸易 三批验收续检')
const page=(await task.tabs()).find(t=>t.label==='p1').page
const fs=await import('node:fs/promises')
const dir='/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261217/round-524/复验'
const {origin,ready,screenshot,resize,click,collect,viewports,workspace,button,chooseRemote}=await import('/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261215/final-coverage-500/浏览器采证工具.mjs')
const build='index-D5rDLm6b.js'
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
const inspect=()=>page.evaluate(()=>{
 const el=document.activeElement,m=el.closest('[role=dialog]'),b=el.getBoundingClientRect()
 const footer=m?.querySelector('.modal-actions')?.getBoundingClientRect()
 const center=b.left+b.width/2
 const hits=[b.top+2,b.top+b.height/2,b.bottom-2].map(y=>el.contains(document.elementFromPoint(center,y)))
 return {focus:el.closest('label')?.innerText.slice(0,42)||el.innerText.slice(0,30),tag:el.tagName,inDialog:!!m,hits,box:[b.left,b.top,b.right,b.bottom],footer:footer&&[footer.top,footer.bottom],cover:document.elementFromPoint(center,b.top+b.height/2)?.className}
})
await run('打样焦点',[['/sample/requests','G03']],async(r,route,view,tag)=>{
 const open=button(workspace,'新增打样单')
 r.attempts=[]
 for(const round of [1,2]){
  await act(open,'检查打样明细键盘顺序')
  for(let j=0;j<5;j++)await frame()
  await settle()
  const steps=[]
  r.attempts.push(steps)
  const selector='xpath=//*[@role="dialog"]//label[contains(normalize-space(.),"客户打样要求")]//textarea'
  await page.focus(selector)
  await settle()
  for(let i=0;i<7;i++){
   if(i)await page.keyboard.press('Tab')
   await frame();await settle()
   const step=await inspect()
   steps.push(step)
   if(!step.inDialog)break
   if(round===1||!step.hits.every(Boolean)||i===2||i===6)step.shot=await shot('sample-tab-'+round+'-'+i,view)
  }
  await exit('escape')
 }
 r.result='已采证'
})
