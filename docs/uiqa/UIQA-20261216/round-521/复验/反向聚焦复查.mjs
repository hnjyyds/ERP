const fs=await import('node:fs/promises')
const base='/Users/dev/Documents/新裴贸易/docs/uiqa/'
const dir=base+'UIQA-20261216/round-521/复验'
const {origin,viewports,workspace,button,ready,resize,screenshot,collect}=await import(base+'UIQA-20261215/final-coverage-500/浏览器采证工具.mjs')
const task=await useTaskSpace('新裴贸易 三批验收续检')
const page=task.page('p1')
const build='index-DW1BDKYn.js'
const navigate=async(route,view)=>{
 await resize(page,view)
 await page.goto(origin+route)
 await ready(page,build)
 await page.snapshot({scope:'full_page'})
}
const shot=(name,view)=>screenshot(page,dir,name+'-'+view[0],view)
const affected=JSON.parse(await fs.readFile(dir+'/../逐项结果.json','utf8')).filter(r=>r.defect_id==='Q1207-88')
function focus(){
 const e=document.activeElement,b=e.getBoundingClientRect()
 const x=b.left+b.width/2,y=b.top+b.height/2
 const ancestors=[]
 for(let p=e;p;p=p.parentElement){
  if(p.scrollHeight>p.clientHeight+1)ancestors.push([p.tagName,p.className,p.scrollTop])
 }
 return {name:e.getAttribute('aria-label')||e.innerText.trim().replace(/\s/g,'').slice(0,20),tag:e.tagName,
    outline:getComputedStyle(e).outline,outlineOffset:getComputedStyle(e).outlineOffset,box:[b.left,b.top,b.right,b.bottom],scroll:scrollY,inside:!!e.closest('[role=dialog]'),
    hit:e.contains(document.elementFromPoint(x,y)),ancestors,
    modal:[...document.querySelectorAll('[role=dialog],.ant-modal-mask')].some(m=>m.getClientRects().length&&getComputedStyle(m).visibility!=='hidden')}
}
async function stable(){
 await ready(page,build)
 await page.waitForFunction(async()=>{
  const a=document.activeElement
  const info=()=>{const b=a.getBoundingClientRect();return [b.x,b.y,b.width,b.height,scrollY].join(',')}
  const start=info()
  for(let i=0;i<12;i++){
   await new Promise(requestAnimationFrame)
   if(a!==document.activeElement||info()!==start)return false
  }
  return true
 },undefined,{timeout:5500})
 return page.evaluate(focus)
}
try{
 const known=JSON.parse(await fs.readFile(base+'UIQA-20261214/acceptance-500/已知入口.json','utf8'))
 for(const {route} of affected.reverse())for(const view of viewports){
  const name=known[route]?.opener
  if(!name)continue
  const prefix='repeat-exit-'+route.slice(1).replaceAll('/','-')
  const r={route,view,build,id:'G03',result:'未测'}
  try{
   await navigate(route,view)
   await page.focus(button(workspace,name))
   r.origin=await stable()
   if(!r.origin.hit){
    await page.mouse.move(242,605,{label:'定位页面滚动区'})
    await page.mouse.wheel(0,Math.round(r.origin.box[1]-390),{label:'让入口完整进入视口'})
    r.origin=await stable()
   }
   if(!r.origin.hit||r.origin.name.replace(/\s/g,'')!==name.replace(/\s/g,''))throw Error('初始焦点不在已核对的可见入口')
   r.originShot=await shot(prefix+'-focus-before',view)
   await page.keyboard.press('Enter')
   await page.waitForSelector('[role=dialog] .ant-modal-title',{state:'visible'})
   await stable()
   await page.keyboard.press('Tab')
   r.forward=await stable()
   if(r.forward.name!=='Close'){
    await page.keyboard.press('Shift+Tab')
    r.forward=await stable()
   }
   if(r.forward.name!=='Close'){
    await page.snapshot()
    await page.focus('[role=dialog] button[aria-label=Close]')
    r.forward=await stable()
   }
   if(r.forward.name!=='Close')throw Error('关闭按钮未取得键盘焦点')
   await page.keyboard.press('Shift+Tab')
   r.reverse=await stable()
   r.rechecked=await stable()
   r.reverseShot=await shot(prefix+'-focus-reverse',view)
   await page.keyboard.press('Escape')
   await page.waitForSelector('[role=dialog]',{state:'hidden',timeout:4200})
   r.back=await stable()
   r.backShot=await shot(prefix+'-focus-back',view)
   r.final=await stable()
   if(r.final.name===r.origin.name&&!r.final.modal&&!r.back.hit&&!r.final.hit&&r.final.box[1]<0)r.result='退出后焦点被遮挡'
   else if(r.reverse.inside&&!r.reverse.hit&&r.reverse.box[1]>view[1])r.result='弹窗内焦点在视口下方'
   else if(r.final.name===r.origin.name&&r.final.hit&&r.reverse.hit&&r.reverse.inside&&r.rechecked.hit&&r.rechecked.outline.includes('solid')&&r.rechecked.box[0]>=0&&r.rechecked.box[2]<=view[0]&&r.rechecked.box[1]>=0&&r.rechecked.box[3]<=view[1]&&!r.final.modal)r.result='通过'
   if(!r.final.hit&&r.final.name===r.origin.name){
    await navigate(route,view)
    await page.focus(button(workspace,name))
    const start=await stable()
    if(start.hit&&start.name===r.origin.name){
     await page.keyboard.press('Enter')
     await page.waitForSelector('[role=dialog] .ant-modal-title',{state:'visible'})
     await stable()
     await page.snapshot()
     await page.focus('[role=dialog] button[aria-label=Close]')
     await page.keyboard.press('Shift+Tab')
     await stable()
     await page.keyboard.press('Escape')
     await page.waitForSelector('[role=dialog]',{state:'hidden'})
     r.retry=await stable()
     r.retryShot=await shot(prefix+'-repeated',view)
    }
   }
  }catch(e){r.error=String(e).slice(0,180);if(new URL(await page.url()).pathname==='/login')throw e}
  finally{await collect(dir,'反向聚焦复查.json',r)}
 }
 await navigate('/',[1440,900])
}finally{await page.cdp('Emulation.clearDeviceMetricsOverride')}
