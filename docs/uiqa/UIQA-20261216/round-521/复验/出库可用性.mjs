const base='/Users/dev/Documents/新裴贸易/docs/uiqa/'
const dir=base+'UIQA-20261216/round-521/复验'
const {origin,viewports,workspace,button,ready,resize,screenshot,collect,click}=await import(base+'UIQA-20261215/final-coverage-500/浏览器采证工具.mjs')
const task=await useTaskSpace('新裴贸易 三批验收续检')
const page=task.page('p1')
const build='index-DW1BDKYn.js'
const dialog='//*[@role="dialog"]'
const navigate=async(route,view)=>{
 await resize(page,view)
 await page.goto(origin+route)
 await ready(page,build)
 await page.snapshot({scope:'full_page'})
}
const rows=()=>page.evaluate(()=>[...document.querySelectorAll('.react-workspace tbody tr[data-row-key]')].map(e=>e.getAttribute('data-row-key')))
const shot=(name,view)=>screenshot(page,dir,name+'-'+view[0],view)
const close=async()=>{
 await page.keyboard.press('Escape')
 await page.waitForSelector('[role=dialog]',{state:'hidden',timeout:4000})
 await ready(page,build)
}

const route='/warehouse/outbound-orders'
const inspect=()=>page.evaluate(()=>{
 const plan=document.querySelector('#outbound-order-plan-id')?.closest('.ant-select')?.innerText.trim()
 const submit=[...document.querySelectorAll('[role=dialog] button[type=submit]')].find(e=>e.innerText.trim()==='生成出库单')
 const rect=submit?.getBoundingClientRect()
 const option=[...document.querySelectorAll('.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option')].find(e=>e.innerText.includes('OP-SP-DAEPEG'))
 return {plan,option:option?.innerText,disabledOption:option?.classList.contains('ant-select-item-option-disabled'),disabled:submit?.disabled,
  hit:!!rect&&submit.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2)),
  viewport:[innerWidth,innerHeight],messages:document.querySelector('[role=dialog] .ant-alert')?.innerText||''}
})
try{
 for(const view of viewports){
  const r={route,view,build,id:'D01',result:'未测'}
  try{
   await navigate(route,view)
   const before=await rows()
   await click(page,button(workspace,'生成/审批出库单'),'检查生成草稿的初始计划',build)
   r.start=await inspect()
   r.startShot=await shot('outbound-default',view)
   await click(page,'#outbound-order-plan-id','展开计划查看已关闭选项',build)
   r.options=await inspect()
   r.optionsShot=await shot('outbound-options',view)
   await page.keyboard.press('Escape')
   await ready(page,build)
   const action=button(dialog,'生成出库单','submit')
   await page.snapshot({scope:'full_page'})
   await page.hover(action,{label:'定位生成按钮只测命中'})
   await ready(page,build)
   r.end=await inspect()
   r.endShot=await shot('outbound-button',view)
   await close()
   r.sameRows=JSON.stringify(await rows())===JSON.stringify(before)
   r.result=r.start.plan==='选择出库计划'&&r.start.messages.includes('暂无可生成出库单的计划')&&
     r.options.disabledOption&&r.options.option.includes('已关闭')&&r.end.plan===r.start.plan&&
     r.start.disabled&&r.end.disabled&&r.sameRows?'通过':'失败'
  }catch(e){r.error=String(e).slice(0,220);if(new URL(await page.url()).pathname==='/login')throw e}
  finally{await collect(dir,'出库可用性.json',r)}
 }
}finally{await page.cdp('Emulation.clearDeviceMetricsOverride')}
