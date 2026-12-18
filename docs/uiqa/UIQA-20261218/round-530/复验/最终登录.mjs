const task=await useTaskSpace('新裴贸易 三批验收续检')
const page=(await task.tabs()).find(t=>t.label==='p21').page
const fs=await import('node:fs/promises')
const dir='/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261218/round-530/复验'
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
const build='index-C7Yo8kCm.js'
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
const results=[]
await page.goto(origin+'/');await settle()
const read=()=>page.evaluate(()=>({at:new Date().toISOString(),url:location.href,view:[innerWidth,innerHeight],width:document.documentElement.scrollWidth,build:[...document.scripts].find(s=>s.src.includes('/assets/index-'))?.src.split('/').at(-1),heading:document.querySelector('h1')?.innerText,menus:[...document.querySelectorAll('aside a[href]')].map(e=>e.pathname),aside:document.querySelector('aside')?.innerText,role:document.querySelector('[role=dialog]')?.innerText,body:document.body.innerText.slice(0,380)}))
try{
 for (const v of viewports){
  await resize(page,v);await page.reload();await page.waitForLoadState('networkidle',{idleMs:400});await snap()
  const x={home:await read()};results.push(x)
  if(!x.home.url.startsWith(origin+'/')||x.home.build!==build||x.home.url.endsWith('/login'))throw Error('登录或构建变化')
  if(x.home.menus.length!==37||x.home.heading!=='工作台')throw Error('工作台未恢复')
  x.homeShot=await screenshot(page,dir,'final-access-'+v[0],v)
  if(v[0]===390&&await page.evaluate(()=>!!document.querySelector('button[aria-label="业务导航"]'))){
   await page.click('button[aria-label="业务导航"]',{label:'展开手机导航检查菜单'});await page.waitForLoadState('networkidle',{idleMs:380});await snap()
   x.mobile=await read();x.mobileShot=await screenshot(page,dir,'final-nav-'+v[0],v)
   await page.keyboard.press('Escape');await page.waitForLoadState('networkidle',{idleMs:360});await snap()
  }
  await page.click('button[aria-label="系统设置"]',{label:'检查登录账号的角色名称'})
  await page.waitForSelector('[role=dialog]');await page.waitForLoadState('networkidle',{idleMs:450});await snap()
  x.settings=await read();x.settingsShot=await screenshot(page,dir,'final-role-'+v[0],v)
  await page.click('loc=role:button[name="关闭"]',{label:'关闭账号设置不修改'})
  await page.waitForSelector('[role=dialog]',{state:'hidden'});await page.waitForLoadState('networkidle',{idleMs:240})
  if(!x.settings.role.includes('超级管理员'))throw Error('角色未恢复')
  if(v[0]===390){
   await snap();await page.click('button[aria-label="业务导航"]',{label:'再次打开移动菜单'})
   await page.waitForLoadState('networkidle',{idleMs:300})
  }
  await snap()
  const link='aside a[href="/masterdata/products"]'
  if(!await page.evaluate(q=>document.querySelector(q)?.closest('details')?.open,link)){
   await page.click('xpath=//aside//summary[normalize-space(.)="基础资料"]',{label:'展开基础资料菜单'})
   await settle()
  }
  await settle();await page.click(link,{label:'进入商品资料检查首次建档'})
  await settle()
  x.product=await read();x.productShot=await screenshot(page,dir,'final-product-'+v[0],v)
  await page.goto(origin+'/');await settle()
  console.log(v[0],x.home.menus.length,x.home.heading,x.settings.role.slice(0,28))
 }
}finally{await page.cdp('Emulation.clearDeviceMetricsOverride');await fs.writeFile(dir+'/最终登录.json',JSON.stringify(results,null,2)+'\n')}
