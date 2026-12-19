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
