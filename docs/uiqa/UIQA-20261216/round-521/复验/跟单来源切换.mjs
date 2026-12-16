const base='/Users/dev/Documents/新裴贸易/docs/uiqa/'
const dir=base+'UIQA-20261216/round-521/复验'
const {origin,viewports,workspace,button,ready,resize,screenshot,collect,click,chooseRemote}=await import(base+'UIQA-20261215/final-coverage-500/浏览器采证工具.mjs')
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
const shot=(name,view)=>screenshot(page,dir,name+'-'+view[0],view)
const close=async()=>{
 await page.keyboard.press('Escape')
 await page.waitForSelector('[role=dialog]',{state:'hidden',timeout:4000})
 await ready(page,build)
}

const route='/purchase/followup'
const overlay='.ant-select-dropdown:not(.ant-select-dropdown-hidden)'
const read=()=>page.evaluate(()=>{
 const element=id=>document.querySelector(id)?.closest('.ant-select')?.innerText.trim()
 return {disabled:document.querySelector('#followup-source-id')?.disabled,contract:element('#followup-source-contract-id'),source:element('#followup-source-id'),summary:document.querySelector('#followup-source-summary')?.value}
})
const choose=async title=>{
 const field='xpath=//*[@role="dialog"]//label[starts-with(normalize-space(.),"节点")]//input[@role="combobox"]'
 await click(page,field,'展开跟单节点下拉',build)
 const q='xpath=//*[contains(@class,"ant-select-dropdown") and not(contains(@class,"ant-select-dropdown-hidden"))]//*[contains(concat(" ",normalize-space(@class)," ")," ant-select-item-option ") and translate(normalize-space(.)," ","")="'+title+'"]'
 await click(page,q,'选择有明确来源的跟单节点',build)
}
try{
 for(const view of viewports){
  const r={route,view,build,id:'D03',result:'未测'}
  try{
   await navigate(route,view)
   await click(page,button(workspace,'配置/生成'),'打开跟单生成与回写草稿',build)
   await page.waitForSelector('#followup-source-contract-id',{state:'visible'})
   await ready(page,build)
   r.baseline=await read()
   if(!r.baseline.contract?.includes('PC-HR36RU'))await chooseRemote(page,'采购合同','PC-HR36RU',build,'#followup-source-contract-id')
   await choose('QC查验日期')
   await page.snapshot()
   await page.focus('#followup-source-id')
   await page.keyboard.press('ArrowDown')
   await page.keyboard.press('ControlOrMeta+A')
   await page.keyboard.insertText('QC-8TXV57')
   const choice='xpath=//*[contains(@class,"ant-select-dropdown") and not(contains(@class,"ant-select-dropdown-hidden"))]//*[contains(concat(" ",normalize-space(@class)," ")," ant-select-item-option ") and contains(normalize-space(.),"QC-8TXV57")]'
   await page.waitForSelector(choice,{state:'visible',timeout:5000})
   await ready(page,build)
   r.option=await page.evaluate(q=>document.querySelector(q+' .ant-select-item-option-content')?.innerText,overlay)
   r.optionShot=await shot('followup-qc-choice',view)
   await click(page,choice,'核对查验单号与自动摘要',build)
   r.qc=await read()
   r.qcShot=await shot('followup-qc-source',view)
   await chooseRemote(page,'采购合同','PC-3SAUGX',build,'#followup-source-contract-id')
   r.changed=await read()
   r.changedShot=await shot('followup-second-contract',view)
   await page.snapshot()
   await page.focus('#followup-source-id')
   await page.keyboard.press('ArrowDown')
   await page.keyboard.insertText('QC-8TXV57')
   await ready(page,build)
   r.otherOptions=await page.evaluate(q=>document.querySelector(q)?.innerText,overlay)
   r.otherShot=await shot('followup-other-contract-search',view)
   await page.keyboard.press('Escape')
   await ready(page,build)
   await chooseRemote(page,'采购合同','PC-HR36RU',build,'#followup-source-contract-id')
   await page.snapshot()
   await page.focus('#followup-source-id')
   await page.keyboard.press('ArrowDown')
   await page.keyboard.insertText('QC-8TXV57')
   await page.waitForSelector(choice,{state:'visible',timeout:5000})
   await click(page,choice,'重新选择原合同查验单',build)
   r.beforeClear=await read()
   const clear='xpath=//input[@id="followup-source-contract-id"]/ancestor::div[contains(concat(" ",normalize-space(@class)," ")," ant-select ")][1]//*[contains(concat(" ",normalize-space(@class)," ")," ant-select-clear ")]'
   await page.snapshot()
   await page.hover('#followup-source-contract-id',{label:'显示当前合同的清空按钮'})
   await click(page,clear,'清除来源回写区域的采购合同',build)
   r.cleared=await read()
   r.clearedShot=await shot('followup-contract-cleared',view)
   await choose('入库日期')
   r.nodeChanged=await read()
   r.nodeShot=await shot('followup-node-changed',view)
   await close()
   r.translation=r.option?.includes('通过')&&!r.option.includes('passed')?'通过':'失败'
   r.result=r.qc.source==='QC-8TXV57'&&r.qc.summary===r.qc.source&&r.changed.contract.includes('PC-3SAUGX')&&
     !r.changed.source.includes('QC-')&&!r.changed.summary&&r.otherOptions&&!r.otherOptions.includes('QC-8TXV57')&&
     r.beforeClear.source===r.qc.source&&r.beforeClear.summary===r.qc.source&&
     !r.cleared.source.includes('QC-')&&!r.cleared.summary&&r.cleared.disabled&&!r.cleared.contract.includes('PC-')?'通过':'失败'
  }catch(e){r.error=String(e).slice(0,240);if(new URL(await page.url()).pathname==='/login')throw e}
  finally{await collect(dir,'跟单来源切换.json',r)}
 }
}finally{await page.cdp('Emulation.clearDeviceMetricsOverride')}
