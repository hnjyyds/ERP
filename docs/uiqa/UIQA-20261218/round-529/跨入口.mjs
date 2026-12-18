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
const targets=[
 ['/workspace/notifications','审批通知'],
 ['/workspace/todos','本人待办'],
 ['/workspace/schedules','日程'],
 ['/quality/tasks','排期'],
 ['/finance/reports','财务报表'],
 ['/purchase/followup','合同'],
 ['/sales/shipments','出货合同'],
 ['/finance/settlement','结算'],
 ['/organization/users','人员'],
 ['/','默认字段']
]
const capture=()=>page.evaluate(()=>{
 const d=[...document.querySelectorAll('[role=dialog]')].find(e=>e.getClientRects().length)
 const m=d||document.querySelector('.react-workspace')
 return {body:m.innerText.slice(0,2600),title:d?.querySelector('.ant-modal-title')?.innerText,fields:[...m.querySelectorAll('input,textarea')].filter(x=>x.getClientRects().length).map(e=>[e.ariaLabel||e.closest('label')?.innerText.slice(0,20),e.type==='password'?null:e.closest('.ant-select')?.innerText||e.value,e.placeholder]),buttons:[...m.querySelectorAll('button')].filter(e=>e.getClientRects().length).slice(0,44).map(e=>[e.innerText||e.ariaLabel,e.disabled]),scroll:[...m.querySelectorAll('form,section,div')].filter(e=>e.clientHeight>0&&e.scrollHeight-e.clientHeight>1&&/auto|scroll/.test(getComputedStyle(e).overflowY)).map(e=>[e.scrollTop,e.scrollHeight-e.clientHeight]),url:location.pathname+location.search}
})
const getOptions=()=>page.evaluate(()=>[...document.querySelectorAll('.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option')].map(e=>[e.innerText,e.className]))
await run('跨入口',targets,async(r,route,view,tag)=>{
 r.steps=[]
 const mark=async key=>{await settle();const x={key,info:await capture(),shot:await shot(tag+'-cross-'+key,view)};r.steps.push(x);return x}
 if(route==='/workspace/notifications'){
  for(const [i,word]of ['已审批通过采购合同 PC-HR36RU','已审批通过出口合同 EC-F8D7RX','已审批通过出口报价 QT-A33KVZ','已审批通过出库单 XP-OUT-33A95C','已审批通过入库单 XP-IN-MVU9CU','已审批通过寄样单 SD-CXE849','已审批通过报销单 QA261112-RB01','已审批通过合作方费用付款 FPR-G7WTAX','已审批通过付款 PR-ZAWWF6','已审批通过付款 PR-GZN8H6','已审批通过出运计划 SP-DAEPEG'].entries()){
   if(i)await nav(route,view)
   const q='xpath=(//*[contains(text(),"'+word+'")]/ancestor::*[contains(.,"已读") and .//button[normalize-space(.)="查看单据"]][1]//button[normalize-space(.)="查看单据"])[1]'
   const el=await page.evaluate(q=>document.evaluate(q.slice(6),document,null,XPathResult.FIRST_ORDERED_NODE_TYPE,null).singleNodeValue?.parentElement.parentElement.innerText,q)
   if(!el?.includes(word)||!el.includes('已读')||el.length>330)continue
   await show(q,view);const notice=await mark('message'+i);notice.text=el
   await act(q,'只读核对已处理通知指向的对象')
   const found=await mark('target'+i)
   const id=word.split(' ').at(-1)
   if(i>=6){
    found.data=await core()
    found.match=await page.evaluate(key=>[...document.querySelectorAll('.react-workspace tr')].filter(e=>e.innerText.includes(key)).map(e=>e.innerText),id)
    if(found.match.length){
     await show('xpath=(//tr[contains(.,'+JSON.stringify(id)+')])[1]',view)
     await mark('found'+i)
    }
   }
   if(found.info.body.includes(id)&&found.info.buttons.some(x=>x[0]==='查看详情')){
    const row='xpath=//tr[td[normalize-space(.)="'+id+'"]]//button[normalize-space(.)="查看详情"]'
    if(await page.evaluate(q=>!!document.evaluate(q.slice(6),document,null,XPathResult.FIRST_ORDERED_NODE_TYPE,null).singleNodeValue,row)){
     await act(row,'核对提醒与详情对象和时间')
     await mark('object'+i)
    }
   }
  }
 }else if(route==='/workspace/todos'){
  await act('xpath=//label[contains(.,"我创建的")]','核对个人待办和可编辑操作')
  await page.fill('input[placeholder="搜索任务、客户或供应商"]','UIQA525')
  await settle()
  await mark('owned')
  await act('xpath=//tr[contains(.,"UIQA525 个人验收待办")]//button[normalize-space(.)="改派"]','只读查看本人待办编辑对象')
  const initial=await mark('edit')
  r.currentAssignee=await page.evaluate(()=>[...document.querySelectorAll('[role=dialog] .ant-select')].map(e=>e.innerText))
  await page.keyboard.press('Escape');await settle()
 }else if(route==='/workspace/schedules'){
  await act('xpath=//button[contains(@class,"dashboard-timeline-item") and @aria-label="UIQA523-个人日程验收"]','核对已结束日程、创建与截止时间')
  await mark('past');await page.keyboard.press('Escape')
 }else if(route==='/'){
  await act(button(workspace,'新增待办'),'读取待办默认值与初始位置')
  await mark('create')
  await page.fill('#dashboard-todo-title','UIQA529 不保存')
  await mark('typed');await exit('escape')
  await act(button(workspace,'新增待办'),'核对退出重开后的默认值')
  await mark('reopen');await page.keyboard.press('Escape')
 }else if(route==='/quality/tasks'){
  await act(button(workspace,'调整排期'),'核对可访问排期区域')
  await mark('schedule')
  await page.focus('[role=dialog] button[type=submit]');await mark('end');await page.keyboard.press('Escape')
 }else if(route==='/purchase/followup'){
  await act(button(workspace,'配置/生成'),'复查采购合同在分页后加载的名称')
  await page.waitForLoadState('networkidle',{idleMs:900})
  for(const id of ['followup-contract-id','followup-source-contract-id']){
   const q='#'+id
   await page.focus(q);await mark(id)
   await page.keyboard.press('ArrowDown');await page.keyboard.press('ControlOrMeta+A');await page.keyboard.insertText('PC-HR36RU')
   await page.waitForLoadState('networkidle',{idleMs:760})
   const x=await mark(id+'-search');x.options=await getOptions()
   await page.keyboard.press('Escape')
  }
  await page.keyboard.press('Escape')
 }else if(route==='/organization/users'){
  const q='xpath=//button[contains(.,"系统管理员") and contains(.,"admin")]'
  await act(q,'核对人员状态和当前资料')
  await mark('selected')
  await act(button(workspace,'编辑资料'),'只读查看编辑资料的当前值')
  await mark('edit');await page.keyboard.press('Escape')
 }else if(route==='/finance/reports'){
  for(const [i,name]of ['银行水单汇总','货款支付情况','费用支付情况','报关回单催收','申报退税统计'].entries()){
   if(i)await nav(route,view)
   await act('xpath=//button[normalize-space(.)="'+name+'"]','逐一核对报表的状态和来源')
   const y=await mark('report'+i)
   if(y.info.buttons.some(x=>x[0]?.replace(/\s/g,'')==='来源')){
    await act('xpath=(//tbody//button[translate(normalize-space(.)," ","")="来源"])[1]','核对对应单号的下钻入口')
    await mark('link'+i)
    if(await page.evaluate(()=>[...document.querySelectorAll('a')].some(e=>e.innerText.includes('来源单据')))){
     await act('xpath=(//a[contains(.,"来源单据")])[1]','核对来源记录的状态和金额')
     await mark('origin'+i)
    }
   }
  }
 }else{
  const sales=route==='/sales/shipments'
  await act(button(workspace,sales?'生成出货明细':'新增结算'),'核对可选择的业务来源，不提交')
  const q=sales?'#shipment-contract-a':'[role=dialog] input[role=combobox] >> nth=0'
  await page.focus(q);await page.keyboard.press('ArrowDown');await page.waitForLoadState('networkidle',{idleMs:550})
  const x=await mark('options');x.options=await getOptions()
  const selected=x.options.findIndex(o=>o[0].includes(sales?'EC-F8D7RX':'SP-DAEPEG'))
  if(selected>=0){
   await act('.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option >> nth='+selected,'选择测试单据，只看回填')
   await mark('selected')
   await page.hover(q,{label:'显示关联单据的清空按钮'})
   await act('[role=dialog] .ant-select-clear >> nth=0','清空已选单据核对残留')
   await mark('cleared')
  }
  await page.keyboard.press('Escape')
 }
 r.result='已采证'
})
