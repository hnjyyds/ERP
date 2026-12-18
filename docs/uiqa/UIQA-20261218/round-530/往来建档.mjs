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
const v=[1440,900]
const rows=(await fs.readFile(dir+'/测试数据/往来资料填写参考.csv','utf8')).trim().split(/\r?\n/).slice(1).map(s=>s.slice(1,-1).split('","'))
const readRows=()=>page.evaluate(()=>[...document.querySelectorAll('tbody tr[data-row-key]')].map(y=>y.innerText.trim().replace(/\s+/g,' ')))
const out=dir+'/往来建档.json'
const records=await fs.readFile(out,'utf8').then(JSON.parse,()=>[])
const log=async()=>await fs.writeFile(out,JSON.stringify(records,null,2)+'\n')
const form=async()=>page.evaluate(()=>({title:document.querySelector('[role=dialog] .ant-modal-title')?.innerText,fields:[...document.querySelectorAll('[role=dialog] input[type=text],[role=dialog] input[type=email]')].filter(e=>e.getClientRects().length).map(e=>[e.closest('label')?.innerText.split('\n')[0],e.value])}))
try{
 for(const [path,kind,title]of [['customers','客户','客户'],['suppliers','供应商','供应商'],['partners','货代','合作伙伴']]){
  const route='/masterdata/'+path
  await nav(route,v)
  const set=rows.filter(a=>a[1]===kind)
  const current=await readRows()
  if(current.some(x=>!set.find(k=>x.startsWith(k[0]+' '))))throw Error('当前列表存在非目标数据，停止写入')
  for(const [i,[code,_,cn,en,country,contact,email]]of set.entries()){
   const before=await readRows()
   if(before.some(y=>y.startsWith(code+' '))){
    if(!records.some(r=>r.code===code&&r.done))throw Error('需要先人工核对既有编号 '+code)
    continue
   }
   if(before.length!==i||!/^UIQA530-[CSB]-\d{2}$/.test(code)||await page.url()!==origin+route)throw Error('账套、顺序或页面不匹配')
   const x={code,route,at:new Date().toISOString(),before:i,build}
   records.push(x)
   try{
    await snap()
    await page.click('loc=role:button[name="新增'+title+'"]',{label:'打开隔离账套建档表单'})
    await page.waitForSelector('[role=dialog]');await settle()
    const values={'编号':code,'中文名称':cn,'英文名称':en,'国家/地区':country,'姓名':contact,'邮箱':email}
    for(const [label,value]of Object.entries(values)){
     await page.fill('xpath=//*[@role="dialog"]//label[starts-with(normalize-space(.),'+JSON.stringify(label)+')]//input',value)
    }
    x.form=await form()
    if(x.form.title!=='新增'+title||!Object.entries(values).every(([k,y])=>x.form.fields.some(([name,e])=>name===k&&y===e)))throw Error('表单与目标不匹配')
    if(i===0||i===20)x.formShot=await shot('form-'+code,v)
    await snap()
    if(await page.url()!==origin+route)throw Error('账套已切换')
    await page.click('[role=dialog] button[type=submit]',{label:'保存一笔隔离演示资料'})
    await settle()
    x.after=await readRows()
    x.result=await page.evaluate(()=>[...document.querySelectorAll('[role=alert],.ant-message-notice-content,[role=dialog]')].map(e=>e.innerText.slice(0,250)))
    if(x.after.length!==i+1||x.after.filter(y=>y.startsWith(code+' ')&&y.includes(cn)).length!==1)throw Error('保存结果待核实 '+code)
    x.saved=await shot('saved-'+code,v)
    x.done=true
   }catch(e){x.error=String(e).slice(0,240);x.issue=await shot('check-'+code,v);console.log(x.result,x.error);throw e}
   finally{await log()}
  }
  await page.reload();await settle()
  const persisted=await readRows()
  if(persisted.length!==set.length||!set.every(a=>persisted.some(z=>z.startsWith(a[0]+' '))))throw Error('刷新后编号不完整')
  await fs.writeFile(dir+'/'+title+'回读.json',JSON.stringify({route,persisted,at:new Date().toISOString(),shot:await shot('persist-'+path,v)},null,2)+'\n')
  console.log(title,persisted.length)
 }
}finally{await page.cdp('Emulation.clearDeviceMetricsOverride')}
