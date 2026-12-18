const task=await useTaskSpace('新裴贸易 三批验收续检')
const page=(await task.tabs()).find(t=>t.label==='p21').page
const fs=await import('node:fs/promises')
const dir='/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261218/round-530'
const {resize,collect,viewports,workspace,button}=await import('/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261215/final-coverage-500/浏览器采证工具.mjs')
const origin='http://127.0.0.1:18530'
const screenshot=async(page,dir,key,view)=>{
 const state=await page.evaluate(()=>[location.origin,innerWidth,innerHeight])
 if(JSON.stringify(state)!==JSON.stringify([origin,...view]))throw Error('不是隔离账套视口')
 const out='screenshots/blank-'+key+'.png'
 const data=Buffer.from((await page.cdp('Page.captureScreenshot',{format:'png',captureBeyondViewport:false,fromSurface:true})).data,'base64')
 if(data.readUInt32BE(16)!==view[0]||data.readUInt32BE(20)!==view[1])throw Error('尺寸不符')
 await fs.writeFile(dir+'/'+out,data);return out
}
const build='index-OHpWpsQ6.js'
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
const slug=r=>r==='/'?'dashboard':r.slice(1).replaceAll('/','-')
const read=()=>page.evaluate(()=>({path:location.pathname+location.search,body:document.querySelector('.react-workspace').innerText.slice(0,3500),dialog:document.querySelector('[role=dialog]')?.innerText,view:[innerWidth,innerHeight],time:new Date().toString(),utc:new Date().toISOString(),width:document.documentElement.scrollWidth,focus:document.activeElement?.innerText?.slice(0,40)}))
const v=[1440,900],form='//*[@role="dialog"]'
const data=JSON.parse(await fs.readFile(dir+'/测试数据/业务链.json','utf8'))
const out=dir+'/合同建档.json',done=await fs.readFile(out,'utf8').then(JSON.parse,()=>[])
const persist=()=>fs.writeFile(out,JSON.stringify(done,null,2)+'\n')
const act=async(q,n)=>{await snap();await page.click(q,{label:n});await settle()}
const field=name=>'xpath='+form+'//label[starts-with(normalize-space(.),'+JSON.stringify(name)+')]//input'
const table=()=>page.evaluate(()=>[...document.querySelectorAll('.react-workspace tbody tr[data-row-key]')].map(e=>[e.cells[0].innerText.trim(),e.innerText.trim().replace(/\s+/g,' ')]))
try{
 for(const [sales,route,title,open] of [[true,'/sales/contracts','新增出口合同','新增合同'],[false,'/purchase/contracts','新增采购合同','新增采购合同']]){
  await nav(route,v)
  const role=sales?'客户':'供应商',side=sales?'销售':'采购'
  for(const [i,values] of data.entries()){
   const token=values.业务单据[sales?0:1].测试标识,ref=values[role],product=values.商品
   const prior=await table()
   const known=done.find(x=>x.token===token)
   if(known?.done&&prior.some(t=>t[0]===known.code))continue
   if(known?.attempt||prior.length!==i||!token.startsWith('UIQA530-')||await page.url()!==origin+route)throw Error('页面、编号或数量不符 '+token)
   const r={token,route,ref,product,qty:values.数量,price:values[side+'单价'],amount:values[side+'金额'],build,time:new Date().toISOString(),before:i}
   try{
    await act(button(workspace,open),'打开隔离合同草稿')
    const q=field('选择'+role)+'[@role="combobox"]'
    await page.focus(q);await page.keyboard.press('ArrowDown');await snap()
    await page.fill(q,ref)
    const opt='xpath=//*[contains(@class,"ant-select-dropdown") and not(contains(@class,"ant-select-dropdown-hidden"))]//*[contains(concat(" ",normalize-space(@class)," ")," ant-select-item-option ") and contains(normalize-space(.),'+JSON.stringify(ref)+')]'
    await page.waitForSelector(opt,{timeout:5200})
    await act(opt,'核对同组客户或供应商')
    for(const [label,value] of [['合同备注',token+' 仅隔离测试，不提交'],['付款条款','仅模拟，不发生实际收付'],['币种','CNY'],['合同日期',values.合同日],[sales?'计划出运日':'交货日期',sales?'2026-12-20':'2026-12-12']]){
     await page.fill(field(label),value)
    }
    await act(button(form,'添加商品'),'打开商品选择区')
    const drawer='//div[contains(concat(" ",normalize-space(@class)," ")," ant-drawer-open ")]'
    await page.fill('.ant-drawer-open input[aria-label="搜索商品"]',product)
    const choice='xpath='+drawer+'//label[.//input[@type="checkbox" and contains(@aria-label,'+JSON.stringify(product)+')]]'
    await page.waitForSelector(choice,{timeout:5000})
    await act(choice,'勾选对应的隔离样品')
    await act(button(drawer,'添加1项'),'选定唯一商品')
    await page.waitForSelector('.ant-drawer-open',{state:'hidden',timeout:4000})
    const line='xpath='+form+'//tr[td[contains(normalize-space(.),'+JSON.stringify(product)+')]]'
    for(const [name,value] of [['数量',r.qty],[side+'单价',r.price]]){
     await page.fill(line+'//input[@type="number" and contains(@aria-label,'+JSON.stringify(name)+')]',String(value))
    }
    await settle()
    r.filled=await page.evaluate(()=>{const d=document.querySelector('[role=dialog]');return {title:d.querySelector('.ant-modal-title')?.innerText,text:d.innerText,fields:[...d.querySelectorAll('input')].map(e=>[e.ariaLabel||e.closest('label')?.innerText?.split('\n')[0],e.value])}})
    if(r.filled.title!==title||!r.filled.text.includes(product)||!r.filled.fields.some(a=>a[1]==='UIQA530 测试'+role+' '+token.slice(-2))||!r.filled.text.includes('CNY '+r.amount)||!r.filled.fields.some(a=>a[1].includes(token))||await page.url()!==origin+route)throw Error('草稿关联字段不一致，未提交')
    if(i===0||i===20)r.draftShot=await shot('draft-'+token,v)
    r.attempt=true;done.push(r);await persist()
    await act(button(form,title,sales?'submit':'button'),'仅保存未提交的测试合同')
    const now=await table(),diff=now.filter(x=>!prior.some(a=>a[0]===x[0]))
    r.diff=diff;r.after=now.length;r.feedback=await page.evaluate(()=>[...document.querySelectorAll('[role=alert],.ant-message-notice-content,.workspace-alert')].map(e=>e.innerText))
    if(diff.length!==1||now.length!==i+1||!diff[0][1].includes('草稿')||!diff[0][1].includes(r.amount))throw Error('保存回执或合计待核实')
    r.code=diff[0][0];r.saved=await shot('saved-'+token,v);r.done=true;await persist()
   }catch(e){r.error=String(e).slice(0,200);r.screen=await shot('fail-'+token,v);await fs.writeFile(dir+'/合同检查.json',JSON.stringify(r,null,2));console.log(r.error);throw e}
  }
  await page.reload();await settle()
  const records=await table()
  if(records.length!==21||!done.filter(y=>y.route===route).every(y=>records.some(z=>z[0]===y.code&&z[1].includes('草稿'))))throw Error('刷新未找齐')
  await fs.writeFile(dir+'/'+side+'合同回读.json',JSON.stringify({route,records,shot:await shot('persist-'+side,v)},null,2))
 }
}finally{await page.cdp('Emulation.clearDeviceMetricsOverride')}
