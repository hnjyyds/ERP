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
const valid=async p=>{await check(p);const s=await inspect(p);if(s.dialog||s.disabled||s.loading||s.mask)throw Error('遮罩或开关繁忙');return s.checked}
const target=async(p,q)=>p.evaluate(q=>{
 const el=document.querySelector(q),rect=el.getBoundingClientRect()
 const x=Math.floor(rect.x+rect.width/2),y=Math.floor(rect.y+rect.height/2)
 const hit=(a,b)=>el.contains(document.elementFromPoint(a+.5,b+.5))
 const count=(dx,dy)=>{let i=0;while(i<600&&hit(x+i*dx,y+i*dy))i++;return i}
 return {name:el.ariaLabel,center:[x,y],box:[rect.width,rect.height],hit:hit(x,y),range:[count(-1,0)+count(1,0)-1,count(0,-1)+count(0,1)-1]}
},q)
const flip=async(d,on,r)=>{
 await front(a);await check(a);await snap(a)
 if(await valid(a)!==String(!on))throw Error('开关前置状态变化')
 await a.cdp('Network.enable')
 try{
  await a.cdp('Network.emulateNetworkConditions',{...net,latency:1500})
  await snap(a)
  await a.click(sw,{label:on?'临时开启独立账套的 MCP 服务':'恢复独立账套的关闭状态'})
  await a.waitForFunction(()=>document.querySelector('.mcp-status-control button')?.disabled,undefined,{timeout:1100}).catch(()=>{})
  r.busy=await inspect(a)
  if(r.busy.loading)r.waiting=await capture(a,on?'pending-on':'pending-off',d)
  await a.waitForLoadState('networkidle',{idleMs:450,timeout:11000})
 }finally{await a.cdp('Network.emulateNetworkConditions',net);await a.cdp('Network.disable')}
 await settle(a);r.result=await capture(a,on?'enabled':'disabled',d)
 r.feedback=await a.evaluate(()=>[...document.querySelectorAll('[role=alert],.ant-message-notice')].map(e=>e.innerText))
 if(r.result.checked!==String(on))throw Error('服务状态未改变')
}
const returnOff=async()=>{
 await front(a);await check(a)
 if((await inspect(a)).dialog){await a.keyboard.press('Escape');await settle(a)}
 await a.reload();await settle(a)
 if(await valid(a)==='true')await click(a,sw,'恢复原始关闭状态')
 await b.reload();await settle(b)
 if(await valid(b)!=='false'||await valid(a)!=='false')throw Error('恢复未核实')
}
const issueButton='button[aria-label="生成连接令牌"]'
const cancelOnly='xpath=//*[@role="dialog" or @role="alertdialog"]//button[translate(normalize-space(.)," ","")="取消"]'
const noToken=async p=>p.evaluate(()=>!!document.querySelector('button[aria-label="生成连接令牌"]')&&!document.querySelector('button[aria-label="轮换连接令牌"]'))
const round=async d=>{
 const r={d,build,on:{},off:{}}
 const persist=()=>save('开关-'+d[0],r)
 await prepare(a,d,true);r.base=await capture(a,'base',d);r.hit=await target(a,sw)
 if(await valid(a)!=='false')throw Error('预期初始关闭')
 try{
  await flip(d,true,r.on);await persist()
  await prepare(b,d,true);r.other=await capture(b,'read-back',d)
  await prepare(a,d,true);r.refreshed=await capture(a,'reopen',d)
  if(!await noToken(a)||!await noToken(b))throw Error('凭据状态不是未生成，跳过操作')
  await a.mouse.move(Math.round(d[0]*.87),Math.round(d[1]*.64),{label:'定位已启用页面内容区'})
  await a.mouse.wheel(0,6000,{label:'检查连接说明与末端工具清单'})
  await settle(a);r.bottom=await capture(a,'tools',d)
  r.exits=[]
  for(const mode of ['取消','Escape']){
   await snap(a);await a.hover(issueButton,{label:'定位令牌操作的确认入口'});await settle(a)
   await a.focus(issueButton);await snap(a)
   if(!await noToken(a))throw Error('按钮变化')
   const z={mode,trigger:await target(a,issueButton)}
   r.exits.push(z)
   await click(a,issueButton,'只展开确认弹窗，不确认生成')
   z.open=await capture(a,mode==='取消'?'confirm':'escape',d)
   if(!z.open.dialog?.text.includes('生成 MCP 连接令牌')||!z.open.dialog.buttons.some(x=>x.name==='取消'))throw Error('未识别取消入口')
   if(mode==='取消')await click(a,cancelOnly,'取消并核对焦点返回')
   else {await a.keyboard.press('Escape');await settle(a)}
   await a.waitForFunction(()=>![...document.querySelectorAll('[role=dialog],[role=alertdialog],.ant-modal-mask')].some(x=>x.getClientRects().length&&getComputedStyle(x).visibility!=='hidden'),undefined,{timeout:4500})
   await settle(a);z.after=await capture(a,mode==='取消'?'canceled':'escaped',d)
   z.returned=await a.evaluate(q=>document.activeElement===document.querySelector(q),issueButton)
   if(!await noToken(a))throw Error('确认退出状态异常')
   await persist()
  }
  await snap(a);await a.hover(sw,{label:'返回开关确认无残留遮罩'});await settle(a)
  r.hitAfter=await target(a,sw);await flip(d,false,r.off)
  await prepare(a,d,true);r.final=await capture(a,'final',d)
  await prepare(b,d,true);r.finalOther=await capture(b,'final-b',d)
  if(r.final.checked!=='false'||r.finalOther.checked!=='false')throw Error('双页回读有差异')
  r.done=true
 }catch(e){r.error=String(e).slice(0,210);throw e}
 finally{
  try{if(!r.done)await returnOff();r.restored=true}
  finally{await persist()}
 }
 console.log(d,r.on.busy.loading,r.exits.map(x=>[x.mode,x.returned,x.after.mask]),r.restored)
}
const measure=async (p,d,which)=>{
 await prepare(p,d,true)
 if(!await noToken(p))throw Error('状态变化，停止测量')
 const info={view:d,which,rows:[],header:await capture(p,'header-'+which,d)}
 info.titles=await p.evaluate(()=>[...document.querySelectorAll('.mcp-information-panel .mcp-panel-heading')].map(h=>{
  const t=h.querySelector('h3'),g=h.lastElementChild,b=t.getBoundingClientRect(),r=g.getBoundingClientRect()
  return {text:t.innerText,titleWidth:b.width,titleHeight:b.height,lineHeight:getComputedStyle(t).lineHeight,
    apart:b.bottom<=r.top||b.right<=r.left,fit:h.scrollWidth<=h.clientWidth+1,actionsRight:r.right}
 }))
 const labels=await p.evaluate(()=>[...document.querySelectorAll('.mcp-connection-row button')].filter(e=>!e.disabled).map(e=>e.ariaLabel))
 if(labels.length!==4)throw Error('连接按钮数量有变化')
 for(const [i,label]of labels.entries()){
  const q='button[aria-label="'+label+'"]'
  await snap(p);await p.hover(q,{label:'沿连接信息复制按钮边缘核对命中'})
  await settle(p)
  await p.focus(q);await settle(p)
  const m=await target(p,q)
  const extra=await p.evaluate(q=>{
   const e=document.querySelector(q),r=e.getBoundingClientRect(),row=e.closest('.mcp-connection-row'),value=row.querySelector('code'),b=value.getBoundingClientRect()
   const hit=(x,y)=>e.contains(document.elementFromPoint(x,y))
   const x=r.left+r.width/2,y=r.top+r.height/2
   return {edges:[[r.left+1,y],[r.right-1,y],[x,r.top+1],[x,r.bottom-1]].map(([a,b])=>hit(a,b)),center:hit(x,y),valueGap:r.left-b.right,textWidth:value.clientWidth,contentWidth:value.scrollWidth,right:r.right,top:r.top,bottom:r.bottom,view:[innerWidth,innerHeight],width:document.documentElement.scrollWidth,focusable:!e.disabled&&e.tabIndex>=0,focused:document.activeElement===e}
  },q)
  info.rows.push({...m,...extra})
 }
 await p.mouse.move(10,Math.floor(d[1]*.62),{label:'移离按钮检查无遮挡布局'})
 await p.waitForLoadState('networkidle',{idleMs:480});await settle(p)
 info.visible=await capture(p,'controls-'+which,d)
 return info
}
const r={build,route,checks:[]}
await prepare(a,v,true)
if(await valid(a)!=='false')throw Error('初始非关闭')
try{
 await click(a,sw,'在独立账套临时开启以测量热区')
 for(const d of [viewports[2],viewports[0],viewports[1],[720,900],[360,800],[320,700]]){
  for(const p of d[0]===390?[a,b]:[a]){
   const x=await measure(p,d,p===a?'a':'b')
   r.checks.push(x);await save('热区复验',r)
   console.log(d,x.which,x.rows.map(y=>[y.range,y.edges.every(Boolean),y.valueGap,y.width]))
  }
 }
}finally{
 await returnOff();r.closed=await valid(a)==='false'&&await valid(b)==='false'
 await save('热区复验',r)
}
