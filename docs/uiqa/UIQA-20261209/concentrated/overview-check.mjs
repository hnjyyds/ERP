const p=(await taskSpace(13)).page('p1'),r=await import('/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261209/concentrated/readonly.mjs'),fs=await import('node:fs/promises'),out=[];
for(const[w,h]of[[1440,900],[1280,720],[390,844]]){
 await p.cdp('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});await r.navigate(p,'/finance/overview');await r.scrollPage(p,'top');await r.capture(p,'overview-top-'+w,out,'.finance-page');
 const n=await p.evaluate(()=>document.querySelectorAll('.finance-grid .workspace-panel').length);
 for(let i=0;i<n;i++){
  const pos=await p.evaluate(i=>{const e=document.querySelectorAll('.finance-grid .workspace-panel')[i],b=e.getBoundingClientRect();return{dy:b.top-100,x:innerWidth-20,y:innerHeight/2}},i);await p.mouse.move(pos.x,pos.y);await p.mouse.wheel(0,pos.dy);await r.ready(p);await r.capture(p,'overview-panel-'+i+'-first-'+w,out,'.finance-page');
  const count=await p.evaluate(i=>[...document.querySelectorAll('.finance-grid .workspace-panel')[i].querySelectorAll('*')].filter(e=>e.querySelector('table')&&e.scrollWidth>e.clientWidth+2&&['auto','scroll'].includes(getComputedStyle(e).overflowX)).length,i);
  for(let j=0;j<count;j++){const a=await p.evaluate(({i,j})=>{const e=[...document.querySelectorAll('.finance-grid .workspace-panel')[i].querySelectorAll('*')].filter(e=>e.querySelector('table')&&e.scrollWidth>e.clientWidth+2&&['auto','scroll'].includes(getComputedStyle(e).overflowX))[j],b=e.getBoundingClientRect();return{x:b.x+b.width/2,y:Math.max(80,Math.min(innerHeight-40,b.y+Math.min(80,b.height/2))),dx:e.scrollWidth-e.clientWidth-e.scrollLeft}},{i,j});await p.mouse.move(a.x,a.y);await p.mouse.wheel(a.dx,0);await r.ready(p)}
  await r.capture(p,'overview-panel-'+i+'-last-'+w,out,'.finance-page');
 }
 await r.scrollPage(p,'bottom');await r.capture(p,'overview-bottom-'+w,out,'.finance-page');await p.reload();await r.ready(p);await r.capture(p,'overview-refreshed-'+w,out,'.finance-page');
 for(const route of ['/finance','/finance/overview']){
  await r.navigate(p,route);const endpoint=await p.evaluate(()=>performance.getEntriesByType('resource').map(e=>e.name).find(s=>s==='http://localhost:8080/api/v1/finance/overview'));if(!endpoint)throw Error('Endpoint not observed');
  try{await p.cdp('Network.enable');await p.cdp('Network.setBlockedURLs',{urls:[endpoint]});await p.reload();await r.ready(p);await p.waitForFunction(()=>!document.querySelector('.ant-message-notice'));const x=await r.capture(p,(route==='/finance'?'home':'overview')+'-failed-'+w,out,'.finance-page');if(!x.text.includes('重')||x.text.includes('USD 205.00'))throw Error('Missing persistent error or fake stats');}
  finally{await p.cdp('Network.setBlockedURLs',{urls:[]})}
  await r.readButton(p,'重试');await r.ready(p);await r.capture(p,(route==='/finance'?'home':'overview')+'-retried-'+w,out,'.finance-page');
 }
}
await fs.writeFile(r.dir+'/overview.json',JSON.stringify(out,null,2));console.log({records:out.length});console.log((await p.snapshot()).slice(-250));
