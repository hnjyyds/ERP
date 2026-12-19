const task=await useTaskSpace('新裴贸易 三批验收续检')
const a=task.page('p60'), b=task.page('p61')
const fs=await import('node:fs/promises')
const dir='/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261219/round-535/复验'
const {resize,viewports}=await import('/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261215/final-coverage-500/浏览器采证工具.mjs')
const origin='http://127.0.0.1:18530',route='/system/mcp',url=origin+route,build='index-BDMPv3sw.js',v=viewports[0]
const sw='button[role="switch"][aria-label="是否启用 MCP"]'
const save=async(n,x)=>fs.writeFile(dir+'/'+n+'.json',JSON.stringify(x,null,2)+'\n')
const front=async p=>{
 const targetId=(await task.tabs()).find(t=>t.label===p.label).targetId
 const {windowId,bounds}=await task.cdp('Browser.getWindowForTarget',{targetId})
 if(bounds.windowState==='minimized'){
  await task.cdp('Browser.setWindowBounds',{windowId,bounds:{windowState:'normal'}})
  await p.waitForLoadState('networkidle',{idleMs:600})
 }
 await task.cdp('Target.activateTarget',{targetId})
 await p.cdp('Page.bringToFront');await p.cdp('Emulation.setFocusEmulationEnabled',{enabled:true})
}
const snap=async p=>p.snapshot({scope:'full_page'})
const check=async p=>{
 if(await p.url()!==url||!await p.evaluate(s=>[...document.scripts].some(t=>t.src.endsWith('/'+s)),build))throw Error('非预期账套或构建')
}
const settle=async p=>{
 await p.waitForLoadState('networkidle',{idleMs:220,timeout:13000})
 await check(p)
 await p.waitForSelector(sw,{timeout:5500})
 await p.waitForFunction(()=>!document.getAnimations().some(e=>e.playState==='running'&&Number.isFinite(e.effect?.getComputedTiming().endTime)),undefined,{timeout:6000})
 await snap(p)
}
const prepare=async(p,d,reload=false)=>{await front(p);await resize(p,d);if(reload)await p.reload();await settle(p)}
const inspect=async p=>p.evaluate(()=>{
 const vis=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'
 const all=q=>[...document.querySelectorAll(q)].filter(vis)
 const box=e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]}
 const btn=e=>({name:e.ariaLabel||e.innerText.replace(/\s/g,''),disabled:e.disabled,box:box(e),hit:e.contains(document.elementFromPoint(...[0,1].map(i=>box(e)[i]+box(e)[i+2]/2)))})
 const e=document.querySelector('button[role=switch]'),d=all('[role=dialog],[role=alertdialog]').at(-1)
 return {url:location.href,time:new Date().toISOString(),view:[innerWidth,innerHeight],width:document.documentElement.scrollWidth,y:scrollY,scroll:document.body.style.overflow,
  checked:e.ariaChecked,disabled:e.disabled,loading:e.classList.contains('ant-switch-loading'),status:document.querySelector('.mcp-status-panel')?.innerText,focus:btn(document.activeElement),inside:d?.contains(document.activeElement),
  hints:all('.ant-message-notice-content,.workspace-alert').map(x=>x.innerText),mask:all('.ant-modal-mask').length,buttons:all('.react-workspace button').map(btn),panels:all('.react-workspace h3').map(x=>x.innerText),tools:document.querySelector('.mcp-tools-panel')?.innerText.slice(0,500),dialog:d?{text:d.innerText,box:box(d),buttons:[...d.querySelectorAll('button')].map(btn)}:null}
})
const capture=async(p,name,d)=>{
 await check(p)
 const s=await inspect(p)
 if(s.view.join()!=d.join())throw Error('视口不符')
 if(s.checked==='true'&&!s.loading&&!s.buttons.some(x=>['生成连接令牌','轮换连接令牌'].includes(x.name)))throw Error('界面状态异常')
 const clip=await p.evaluate(()=>({x:scrollX,y:scrollY,width:innerWidth,height:innerHeight,scale:1}))
 const data=Buffer.from((await p.cdp('Page.captureScreenshot',{format:'png',clip,captureBeyondViewport:true,fromSurface:true})).data,'base64')
 if(data.readUInt32BE(16)!==d[0]||data.readUInt32BE(20)!==d[1])throw Error('图像尺寸异常')
 s.shot='screenshots/'+name+'-'+d[0]+'.png';await fs.writeFile(dir+'/'+s.shot,data)
 return s
}
const click=async(p,q,label)=>{await check(p);await snap(p);await p.click(q,{label});await settle(p)}
const net={offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1}
const log=[]
for(const d of viewports){
 await prepare(a,d,true)
 const x={build,d,before:await capture(a,'before',d)}
 if(x.before.checked!=='false'||x.before.disabled)throw Error('不是原始关闭状态')
 await a.cdp('Network.enable')
 try{
  await a.cdp('Network.setBlockedURLs',{urls:[origin+'/api/*']})
  await a.cdp('Network.emulateNetworkConditions',{...net,offline:true})
  await click(a,sw,'模拟断网，核实开启失败状态')
  x.failure=await capture(a,'offline',d)
 }finally{
  await a.cdp('Network.emulateNetworkConditions',net);await a.cdp('Network.setBlockedURLs',{urls:[]});await a.cdp('Network.disable')
 }
 await prepare(b,d,true)
 x.other=await capture(b,'other-off',d)
 log.push(x);await save('离线',log)
 if(x.other.checked!=='false'||x.failure.checked!=='false')throw Error('状态变化')
 console.log(d,x.failure.hints,x.failure.disabled,x.other.checked)
}
