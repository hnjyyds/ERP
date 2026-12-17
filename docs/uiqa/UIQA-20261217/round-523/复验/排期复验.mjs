const task=await useTaskSpace('新裴贸易 三批验收续检')
const page=(await task.tabs()).find(t=>t.label==='p1').page
const fs=await import('node:fs/promises')
const dir='/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261217/round-523/复验'
const {origin,ready,screenshot,resize,click,collect,viewports,workspace,button,chooseRemote}=await import('/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261215/final-coverage-500/浏览器采证工具.mjs')
const build='index-BD59D5Jy.js'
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
 if(saved.some(x=>x.route===route&&x.id===id&&x.view[0]===view[0]&&x.done))continue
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
const id='QC-YWXN9M'
const contract='PC-HR36RU'
const home='/quality/tasks'
const row='xpath=//tr[.//td[normalize-space(.)="QC-YWXN9M"]]'
const date='[role=dialog] input[type=datetime-local]'
const note='[role=dialog] textarea'
const original='2026-12-17T09:00', previous='2026-12-16T09:00'
const record=dir+'/排期变更.json'
const history=await fs.readFile(record,'utf8').then(JSON.parse,()=>[])
const save=()=>fs.writeFile(record,JSON.stringify(history,null,2))
const readRow=()=>page.evaluate(()=>[...document.querySelectorAll('tr[data-row-key]')].find(t=>t.innerText.includes('QC-YWXN9M'))?.innerText)
const desk=viewports[0]
const confirm=async expected=>{
 const current=await readRow()
 if(!current?.includes(expected.replaceAll('-','/').replace('T',' '))||!current.includes(contract)||!current.includes('待查验')||!current.includes('QA261112 测试供应商'))throw Error('当前待查验样本、日期或状态不符')
 return current
}
async function change(from,to,reason){
 await nav(home,desk)
 const before=await confirm(from)
 await act(row+'//button[normalize-space(.)="调整排期"]','打开本轮专用测试单排期')
 const modal=await read()
 if(!modal.dialog?.includes(id)||!modal.dialog.includes(contract)||!modal.dialog.includes('保存排期')||!await page.evaluate(({date,from})=>document.querySelector(date)?.value===from,{date,from}))throw Error('弹窗排期不一致')
 await page.focus(date)
 await page.keyboard.press('ArrowRight')
 await page.keyboard.press('ArrowRight')
 await page.keyboard.press(to===original?'ArrowUp':'ArrowDown')
 await page.fill(note,reason)
 await settle()
 if(!await page.evaluate(({date,to,note,reason})=>document.querySelector(date)?.value===to&&document.querySelector(note)?.value===reason,{date,to,note,reason}))throw Error('未回显目标值')
 const item={before,from,to,reason,time:new Date().toISOString(),build}
 history.push(item);await save()
 await act('loc=role:button[name="保存排期"]','仅保存该演示任务的测试排期')
 await page.waitForSelector('[role=dialog]',{state:'hidden',timeout:7000})
 await settle()
 item.after=await confirm(to)
 await save()
 item.shot=await shot(to===original?'qc-restored':'qc-previous',desk)
 await save()
}
async function inspect(mode){
 await run(mode,[['/quality/inspections','F02'],['/quality/tasks','F01'],['/workspace/todos','F01']],async(r,route,view,tag)=>{
  const expected=mode==='昨日排期'?previous:original
  r.list=await read()
  r.initialShot=await shot(tag+mode+'-list',view)
  const q=route==='/workspace/todos'?'xpath=//tr[contains(.,"QC-YWXN9M")]':row
  r.row=await readRow()
  if(route==='/quality/inspections'){
   await confirm(expected)
   const sel=q+'//*[contains(concat(" ",normalize-space(@class)," ")," ant-tag ") and contains(.,"查验") and not(normalize-space(.)="待查验")]'
   for(let round=1;round<=2;round++){
    if(round===2){await page.reload();await settle()}
    await show(sel,view)
    await settle()
    r['status'+round]=await page.evaluate(s=>{
     const e=document.evaluate(s.slice(6),document,null,XPathResult.FIRST_ORDERED_NODE_TYPE,null).singleNodeValue,b=e.getBoundingClientRect()
     return {text:e.innerText,fg:getComputedStyle(e).color,bg:getComputedStyle(e).backgroundColor,opacity:getComputedStyle(e).opacity,hit:e.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2)),box:[b.left,b.top,b.right,b.bottom]}
    },sel)
    r['statusShot'+round]=await shot(tag+mode+'-label'+round,view)
   }
  }else{
   await show(q,view)
   r.targetShot=await shot(tag+mode+'-row',view)
  }
  r.result='已采证'
 })
}
try{
 if(history.length===0){
  await nav(home,desk)
  await confirm(original)
  await act(row+'//button[normalize-space(.)="查看详情"]','核对任务说明中的本人测试标记')
  const detail=await read()
  if(!detail.body.includes('UIQA522-QC-01')||!detail.body.includes(id)||!detail.body.includes('系统管理员')||!detail.body.includes('2026-12-16 19:56'))throw Error('缺少原始测试标记')
  await inspect('当日排期')
  const data=JSON.parse(await fs.readFile(dir+'/当日排期.json'))
  if(data.length!==9||data.some(x=>x.error||!x.done))throw Error('当日证据待补')
  await change(original,previous,'UIQA523 验收专用任务，检查跨日逾期显示')
  try{await inspect('昨日排期')}finally{
   await change(previous,original,'UIQA523 复验完成，恢复原排期')
  }
 }else if(history.length===1){
  await nav(home,desk)
  await confirm(previous)
  await change(previous,original,'UIQA523 复验完成，恢复原排期')
 }
 await nav(home,desk)
 await confirm(original)
 await act(row+'//button[normalize-space(.)="查看详情"]','刷新复核原排期与审计备注')
 await page.reload();await settle()
 const final=await read()
 await show('xpath=//tr[contains(.,"UIQA523 复验完成")]',desk)
 const finalShot=await shot('qc-final',desk)
 await fs.writeFile(dir+'/排期恢复.json',JSON.stringify({build,final,finalShot},null,2))
}finally{await page.cdp('Emulation.clearDeviceMetricsOverride')}
