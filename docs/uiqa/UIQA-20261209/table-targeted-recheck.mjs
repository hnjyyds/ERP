const p=(await taskSpace(13)).page('p1'),fs=await import('node:fs/promises')
const read=await import('/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261209/read-only-session.mjs')
const d='/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261209',plan=JSON.parse(await fs.readFile(d+'/table-coverage-plan.json','utf8')).filter(x=>['/masterdata/products','/quality/tasks'].includes(x.route)),out=JSON.parse(await fs.readFile(d+'/table-readonly.json','utf8')).filter(x=>!['/masterdata/products','/quality/tasks'].includes(x.route))
async function nav(route){
 if(!/^\/(masterdata|sales|purchase|quality|sample|warehouse)\/[a-z-]+$/.test(route))throw Error('Route outside reviewed list scope')
 await read.ready(p);await read.noDialog(p);await read.menu(p);await p.snapshot({scope:'full_page'})
 const selector='a.nav-link[href='+JSON.stringify(route)+']'
 const groups=await p.evaluate(selector=>{const links=[...document.querySelectorAll(selector)];if(links.length!==1)throw Error('No unique menu entry');let e=links[0].parentElement;const groups=[];while(e){if(e.tagName==='DETAILS'&&!e.open)groups.unshift(e.querySelector('summary').innerText.trim());e=e.parentElement}return groups},selector)
 for(const name of groups){await p.click('xpath=//summary[normalize-space(.)='+JSON.stringify(name)+']');await read.ready(p);await p.snapshot()}
 await read.menu(p);await p.snapshot();await p.click(selector);await read.ready(p)
 if(new URL(await p.url()).pathname!==route)throw Error('Navigation target mismatch')
}
async function revealTable(edge){
 const r=await p.evaluate(edge=>{const t=[...document.querySelectorAll('.react-workspace table')].find(t=>t.getClientRects().length&&t.querySelector('tbody tr td'));if(!t)return null;const port=t.closest('.ant-table-container');const local=port&&port.scrollHeight>port.clientHeight+5&&['auto','scroll'].includes(getComputedStyle(port).overflowY);const box=(local?port:t).getBoundingClientRect();return{dy:edge==='top'?box.top-140:box.bottom-innerHeight+140,w:innerWidth,h:innerHeight,local}},edge)
 if(r&&Math.abs(r.dy)>2){await p.mouse.move(r.w-20,r.h/2);await p.mouse.wheel(0,r.dy);await read.ready(p)}
 if(r?.local){for(let tries=0;tries<4;tries++){
  const a=await p.evaluate(edge=>{const e=[...document.querySelectorAll('.react-workspace .ant-table-container')].find(e=>e.scrollHeight>e.clientHeight+5&&['auto','scroll'].includes(getComputedStyle(e).overflowY));const b=e.getBoundingClientRect();return{x:Math.max(40,Math.min(innerWidth-40,b.x+b.width/2)),y:Math.max(40,Math.min(innerHeight-40,b.y+b.height/2)),dy:edge==='top'?-e.scrollTop:e.scrollHeight-e.clientHeight-e.scrollTop}},edge)
  if(Math.abs(a.dy)<2)break;await p.mouse.move(a.x,a.y);await p.mouse.wheel(0,a.dy);await read.ready(p)
 }}
}
async function capture(id,page){await read.ready(p);const x=await p.evaluate(()=>{
 const rect=e=>e.getBoundingClientRect().toJSON();const textRect=e=>{const r=document.createRange();r.selectNodeContents(e);return r.getBoundingClientRect().toJSON()}
 const tables=[...document.querySelectorAll('.react-workspace table')].filter(t=>t.getClientRects().length&&[...t.querySelectorAll('tbody tr')].some(r=>r.getBoundingClientRect().height>5&&r.querySelectorAll('td').length>1))
 return{url:location.href,viewport:[innerWidth,innerHeight],rootOverflow:document.documentElement.scrollWidth>innerWidth,bundle:[...document.scripts].map(e=>e.src),tables:tables.map(t=>({headers:[...t.querySelectorAll('thead th')].map(e=>e.innerText),rows:[...t.querySelectorAll('tbody tr')].filter(r=>r.getBoundingClientRect().height>5&&r.querySelectorAll('td').length>1).filter((r,i,rs)=>i<2||i>=rs.length-2).map(r=>({rect:rect(r),cells:[...r.querySelectorAll('td')].map(c=>({text:c.innerText.slice(0,150),rect:rect(c),textRect:textRect(c),verticalAlign:getComputedStyle(c).verticalAlign,controls:[...c.querySelectorAll('.ant-tag,button,a,.ant-checkbox-wrapper')].map(e=>{const r=e.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return{tag:e.tagName,text:e.innerText,rect:r.toJSON(),hit:e.contains(hit),lineHeight:getComputedStyle(e).lineHeight}})}))}))}))}
 });await p.screenshot({path:d+'/screenshots/'+id+'.png'});out.push({id,page:page.page,route:page.route,...x});await fs.writeFile(d+'/tables-current.json',JSON.stringify(out,null,2));return x}
for(const[w,h]of[[1440,900],[1280,720],[390,844]]){
 await p.cdp('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false})
 for(const page of plan){await nav(page.route);await revealTable('top');const key=page.route.slice(1).replaceAll('/','-')+'-'+w;const first=await capture(key+'-first',page)
  if(first.tables.length){
   const areas=await p.evaluate(()=>[...document.querySelectorAll('.react-workspace *')].filter(e=>e.querySelector('table')&&e.scrollWidth>e.clientWidth+2&&['auto','scroll'].includes(getComputedStyle(e).overflowX)).map(e=>({class:e.className})))
   for(let i=0;i<areas.length;i++){
    const r=await p.evaluate(i=>{const es=[...document.querySelectorAll('.react-workspace *')].filter(e=>e.querySelector('table')&&e.scrollWidth>e.clientWidth+2&&['auto','scroll'].includes(getComputedStyle(e).overflowX));const e=es[i],r=e.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+Math.min(90,r.height/2),dy:r.y<110?r.y-140:r.y+90>innerHeight-30?r.y+90-innerHeight+70:0,dx:e.scrollWidth-e.clientWidth-e.scrollLeft,w:innerWidth,h:innerHeight}},i)
    if(r.dy){await p.mouse.move(r.w-20,r.h/2);await p.mouse.wheel(0,r.dy);await read.ready(p)}
    const point=await p.evaluate(i=>{const e=[...document.querySelectorAll('.react-workspace *')].filter(e=>e.querySelector('table')&&e.scrollWidth>e.clientWidth+2&&['auto','scroll'].includes(getComputedStyle(e).overflowX))[i],r=e.getBoundingClientRect();return{x:r.x+r.width/2,y:Math.max(110,Math.min(innerHeight-40,r.y+Math.min(90,r.height/2))),dx:e.scrollWidth-e.clientWidth-e.scrollLeft}},i)
    await p.mouse.move(point.x,point.y);await p.mouse.wheel(point.dx,0);await read.ready(p)
   }
   await capture(key+'-last-columns',page)
   await revealTable('bottom');await capture(key+'-bottom',page)
  }
  await fs.writeFile(d+'/table-readonly.json',JSON.stringify(out,null,2));console.log(page.route,w,first.tables.length)
 }
}
console.log({records:out.length});console.log((await p.snapshot()).slice(-200))
