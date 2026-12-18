const task=await useTaskSpace('新裴贸易 三批验收续检')
const a=task.page('p1'),b=task.page('p21')
const fs=await import('node:fs/promises')
const dir='/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261218/round-530'
const {origin,screenshot,resize,collect,viewports}=await import('/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261215/final-coverage-500/浏览器采证工具.mjs')
const build='index-OHpWpsQ6.js'
const snap=p=>p.snapshot({scope:'full_page'})
const ready=async p=>{
 await p.waitForLoadState('networkidle',{idleMs:120,timeout:16000})
 const state=await p.evaluate(()=>({url:location.href,build:[...document.scripts].find(e=>e.src.includes('/assets/index-'))?.src.split('/').at(-1)}))
 if(new URL(state.url).origin!==origin||new URL(state.url).pathname==='/login'||state.build!==build)throw Error('停止：登录或构建变化')
 await p.waitForSelector('.react-workspace',{timeout:5000})
 await p.waitForFunction(()=>!document.getAnimations().some(t=>t.playState==='running'&&Number.isFinite(t.effect?.getComputedTiming().endTime)),undefined,{timeout:6500})
 await snap(p)
}
const activate=async p=>{await p.cdp('Page.bringToFront');await snap(p)}
const act=async(p,q,label)=>{await snap(p);await p.click(q,{label});await ready(p)}
const obj=async(p,code)=>p.evaluate(k=>{
 const scope=document.querySelector('[role=dialog]')||document.querySelector('.react-workspace')
 const text=e=>e.innerText.trim().replace(/\s+/g,' ')
 const visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'
 const elems=s=>[...scope.querySelectorAll(s)].filter(visible)
 return {at:new Date().toISOString(),url:location.pathname+location.search,body:scope.innerText.slice(0,10500),matches:elems('tr,article,button').filter(e=>e.innerText.includes(k)).map(text).slice(0,8),fields:elems('input,textarea').filter(e=>e.type!=='password').map(e=>[e.ariaLabel||e.closest('label')?.innerText?.slice(0,32),e.value]),view:[innerWidth,innerHeight],wide:document.documentElement.scrollWidth}
},code)
const row=k=>'xpath=(//tbody/tr[td[normalize-space(.)='+JSON.stringify(k)+']])[1]'
const to=async(p,route,view)=>{await activate(p);await resize(p,view);await p.goto(origin+route);await ready(p)}
const focus=async(p,q)=>{await snap(p);await p.hover(q,{label:'核对指定记录可见内容',timeout:2600});await ready(p)}
const pairs=JSON.parse(await fs.readFile(dir+'/双页计划.json','utf8'))
const saved=await fs.readFile(dir+'/双页实测.json','utf8').then(JSON.parse,()=>[])
try{
for(const [i,s] of pairs.entries())for(const view of viewports){
 if(saved.some(x=>x.route===s.route&&x.view[0]===view[0]&&x.done))continue
 const r={...s,id:'F01',view,build,tabs:[a.label,b.label],time:new Date().toISOString()}
 const key=s.code,route=s.route,tag='pair-'+(i+1)+'-'+view[0]
 try{
  await to(a,s.a,view)
  let q=row(key)+'/td[1]'
  if(route==='/reporting'){
   const t='.react-workspace input[role=combobox] >> nth=1'
   await a.focus(t);await a.keyboard.press('ArrowDown');await ready(a)
   await act(a,'.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option[title="已审批"]','选择已审批的原始单据')
   await act(a,'xpath=(//button[translate(normalize-space(.)," ","")="查询"])[1]','查询已审批的单据')
  }else if(route==='/workspace/schedules')q='xpath=(//*[normalize-space(text())="UIQA523-个人日程验收"])[1]'
  else if(route==='/finance/reimbursements')q='xpath=(//article[contains(.,"QA261112-RB01") and contains(.,"已读")])[1]//time'
  else if(route==='/organization/users'){
   q='xpath=(//button[contains(.,"系统管理员") and contains(.,"admin")])[1]'
   await act(a,q,'定位系统管理员的人员档案')
  }else if(route==='/finance/port-data')q=row(key)+'/td[2]'
  await focus(a,q)
  r.left=await obj(a,key)
  r.leftShot=await screenshot(a,dir,tag+'-A',view)
  await to(b,s.b,view)
  const code=route==='/organization/users'?'QC-YWXN9M':key
  if(route==='/workspace/schedules')await act(b,'xpath=//button[contains(@class,"dashboard-timeline-item") and @aria-label="UIQA523-个人日程验收"]','从日程页打开该记录详情')
  else if(route==='/finance/settlement')await act(b,'button[aria-label="展开行"] >> nth=0','展开同一结算单的毛利明细')
  else if(route==='/finance/reimbursements')await focus(b,'xpath=(//tr[contains(.,"QA261112-RB01")])[last()]')
  else if(route==='/finance/port-data')await focus(b,row(key)+'/td[normalize-space(.)="QA261112-CR01"]')
  else{
   const selector=s.b.startsWith('/finance/')?'xpath=(//tbody//button[normalize-space(.)='+JSON.stringify(code)+'])[1]':row(code)+'//button[normalize-space(.)="查看详情"]'
   await act(b,selector,'打开右页原单核对业务字段')
  }
  r.right=await obj(b,key);r.rightShot=await screenshot(b,dir,tag+'-B',view)
  if(!['/workspace/schedules','/finance/port-data'].includes(route)){
   await b.mouse.move(view[0]-18,Math.floor(view[1]*.7),{label:'定位明细页的滚动区域'})
   await b.mouse.wheel(0,45000,{label:'检查末段状态和关联资料'});await ready(b)
   r.endShot=await screenshot(b,dir,tag+'-end',view)
  }
  await activate(a)
  const before=await obj(a,key)
  r.sameList=r.left.url===before.url&&JSON.stringify(r.left.matches)===JSON.stringify(before.matches)
  r.simultaneous=await Promise.all([obj(a,key),obj(b,key)].map(x=>x.then(y=>[y.at,y.url,y.body.includes(key),y.view])))
  if(!r.sameList||r.right.wide>view[0]+1||r.left.wide>view[0]+1)throw Error('列表或布局待重查')
  r.result='已取证';r.done=true
 }catch(e){r.error=String(e).slice(0,330);if(/停止：|control|takeover|ownership/i.test(r.error))throw e}
 finally{await collect(dir,'双页实测.json',r)}
}
}finally{await a.cdp('Emulation.clearDeviceMetricsOverride');await b.cdp('Emulation.clearDeviceMetricsOverride')}
