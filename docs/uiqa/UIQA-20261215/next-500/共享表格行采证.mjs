const fs=await import('node:fs/promises');
const root='/Users/dev/Documents/新裴贸易/docs/uiqa';
const dir=root+'/UIQA-20261215/next-500';
const {ready,menu,noDialog,financeHome}=await import(root+'/UIQA-20261209/read-only-session.mjs');
const task=await useTaskSpace('新裴贸易 三批验收续检');
const page=task.page('p1');
const targets=JSON.parse(await fs.readFile(dir+'/覆盖矩阵.json'));
const screens=[[1440,900],[1280,720],[390,844]];
const slug=r=>r==='/'?'dashboard':r.slice(1).replaceAll('/','-');
await page.cdp('Page.bringToFront');await ready(page);
const build=await page.evaluate(()=>[...document.scripts].map(x=>x.src).find(x=>x.includes('/assets/index-'))?.split('/').at(-1));
if(build!=='index-DZnz6Nwi.js')throw Error('当前构建与范围不一致 '+build);
async function idle(){
 await page.waitForFunction(()=>!document.getAnimations().some(a=>a.playState==='running'&&Number.isFinite(a.effect?.getComputedTiming().endTime)),undefined,{timeout:2600});
}
async function resize([width,height]){
 await page.cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
 await page.waitForFunction(([w,h])=>innerWidth===w&&innerHeight===h,[width,height],{timeout:3600});
 await idle();
}
async function click(selector,label,wait=false){
 await page.snapshot();await page.click(selector,{label});
 if(wait)await ready(page);else await idle();
}
async function nav(route,force=false){
 if(new URL(await page.url()).pathname===route&&!force)return;
 await noDialog(page);
 if(route==='/finance')return financeHome(page);
 if(route.startsWith('/workspace/')){
  await nav('/');
  const name={'/workspace/todos':'待办','/workspace/schedules':'今日日程','/workspace/notifications':'未读消息','/workspace/announcements':'公告'}[route];
  await click('xpath=//section[contains(@class,"react-workspace")]//button[@type="button" and starts-with(normalize-space(.),'+JSON.stringify(name)+')]','进入工作区业务页面',true);
 }else{
  await menu(page);
  const q='aside a[href='+JSON.stringify(route)+']';
  const labels=await page.evaluate(q=>{
   const a=document.querySelector(q),names=[];
   if(!a)throw Error('缺对应业务导航');
   for(let x=a.parentElement;x;x=x.parentElement)if(x.tagName==='DETAILS'&&!x.open)names.unshift(x.querySelector(':scope > summary').textContent.trim());
   return names;
  },q);
  for(const label of labels)await click('xpath=//aside//summary[normalize-space(.)='+JSON.stringify(label)+']','展开菜单分组');
  await menu(page);
  await click(q,'进入目标业务列表',true);
 }
 if(new URL(await page.url()).pathname!==route)throw Error('实际地址 '+await page.url());
}
async function screenshot(key){
 const output='screenshots/'+key+'.png';
 const before=await page.evaluate(()=>({url:location.href,view:[innerWidth,innerHeight]}));
 if(new URL(before.url).origin!=='http://localhost:8080')throw Error('截图目标必须是已观察到的 8080 标签页');
 for(let attempt=0;attempt<2;attempt++){
  try{
   const r=await page.cdp('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false},{timeout:8000});
   const b=Buffer.from(r.data,'base64');
   const w=b.readUInt32BE(16),h=b.readUInt32BE(20),scale=w/before.view[0];
   const after=await page.evaluate(()=>({url:location.href,view:[innerWidth,innerHeight]}));
   if(![1,2].includes(scale)||h!==before.view[1]*scale||JSON.stringify(after)!==JSON.stringify(before))throw Error('已排除与页面或实际视口不符的截图');
   await fs.writeFile(dir+'/'+output,b);
   return output;
  }catch(error){
   if(attempt)throw error;
   await page.cdp('Page.bringToFront');await idle();
  }
 }
}
function measureRows(){
 const work=document.querySelector('.react-workspace');
 const visible=e=>e&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
 const strip=e=>(e?.innerText||'').replace(/\s+/g,' ').trim();
 const textRect=e=>{const r=document.createRange();r.selectNodeContents(e);return r.getBoundingClientRect();};
 const coords=r=>[r.left,r.top,r.width,r.height].map(n=>Math.round(n*10)/10);
 const center=r=>r.top+r.height/2;
 const normal=e=>strip(e).replace(/\s/g,'');
 function target(e){
  const parts=[];
  while(e.tagName!=='HTML'){
   const siblings=[...e.parentElement.children].filter(s=>s.tagName===e.tagName);
   parts.unshift(e.tagName.toLowerCase()+'['+(siblings.indexOf(e)+1)+']');
   e=e.parentElement;
  }
  return 'xpath=/html/'+parts.join('/');
 }
 const routeRows=[];
 for(const table of [...work.querySelectorAll('table')].filter(e=>visible(e)&&e.querySelector('tbody tr[data-row-key]'))){
  const wrapper=table.closest('.ant-table-wrapper')||table;
  const columns=[...wrapper.querySelector('thead tr:last-child')?.cells||[]];
  const stat=columns.findIndex(c=>/状态$/.test(normal(c)));
  const title=wrapper.closest('section')?.querySelector('h2,h3,.panel-title')?.innerText||'';
  const items=[];
  for(const row of [...table.querySelectorAll('tbody tr[data-row-key]')].filter(visible).slice(0,8)){
   const commands=[...row.querySelectorAll('button[type=button],a[href]')].filter(e=>visible(e)&&!e.disabled&&e.getAttribute('aria-disabled')!=='true');
   const act=commands.find(e=>/^(查看详情|查看|详情|查看单据|去处理)$/.test(normal(e)))||
     commands.find(e=>/^[A-Z][A-Z\d]{1,8}-[A-Z0-9-]+$/.test(normal(e)));
   if(!act)continue;
   const statusCell=row.cells[stat];
   const status=(statusCell?.querySelector('.ant-tag,.status-pill,.status-badge')||statusCell)||
     [...row.querySelectorAll('.ant-tag,.status-pill,.status-badge')].find(e=>/^(草稿|待审批|已审批|已完成|已逾期|已付款|已付清|已锁定|启用|停用|已读|未读)$/.test(normal(e)));
   const cells=[...row.cells];
   const text=cells.find(e=>e!==statusCell&&strip(e)&&!e.querySelector('a,button,input,.ant-tag,.status-pill,.status-badge'))||cells.find(e=>e!==statusCell&&strip(e)&&!e.querySelector('button,input,.ant-tag,.status-pill,.status-badge'));
   if(!text||!visible(status)||!strip(status))continue;
   const details=act.getBoundingClientRect(),label=textRect(text);
   const badge=status.matches('td')?textRect(status):status.getBoundingClientRect();
   if([label,badge,details].some(r=>!r.width||!r.height))continue;
   const peaks=[center(label),center(badge),center(details)];
   const rowBox=row.getBoundingClientRect();
   const hit=act.contains(document.elementFromPoint(details.left+details.width/2,center(details)));
   items.push({key:row.getAttribute('data-row-key'),text:strip(text),status:strip(status),action:strip(act),target:target(act),hit,boxes:[label,badge,details].map(coords),delta:Math.round((Math.max(...peaks)-Math.min(...peaks))*10)/10,row:coords(rowBox)});
  }
  routeRows.push({title,headers:columns.map(strip),items});
 }
 return {view:[innerWidth,innerHeight],path:location.pathname+location.search,width:document.documentElement.scrollWidth,routeRows};
}
const file=dir+'/共享表格行实测.json';
const results=await fs.readFile(file,'utf8').then(JSON.parse,()=>[]);
for(const route of [...new Set(targets.filter(x=>x.id==='G04').map(x=>x.route))]){
 if(results.some(x=>x.route===route&&x.views.length===3&&!x.error))continue;
 const item={route,build,views:[]};
 try{
  await resize(screens[0]);await nav(route,true);
  for(const view of screens){
   await resize(view);await ready(page);
   const found=await page.evaluate(measureRows);
   const samples=found.routeRows.flatMap(t=>t.items);
   if(samples.length){
    const key=slug(route)+'-shared-row-'+view[0];
    found.shot=await screenshot(key);
    const first=samples[0];
    if(!first.hit){
     try{
      await page.snapshot();await page.hover(first.target,{timeout:2400});await idle();
      const after=await page.evaluate(measureRows);
      found.afterScroll=after.routeRows.flatMap(t=>t.items).find(r=>r.key===first.key);
      if(found.afterScroll?.hit)found.scrollShot=await screenshot(key+'-action');
     }catch(error){found.scrollError=String(error).slice(0,130);}
    }
   }
   item.views.push(found);
  }
 }catch(error){item.error=String(error).slice(0,200);if(new URL(await page.url()).pathname==='/login')throw error;}
 const k=results.findIndex(x=>x.route===route);
 if(k===-1)results.push(item);else results[k]=item;
 await fs.writeFile(file,JSON.stringify(results,null,2)+'\n');
 await fs.appendFile(dir+'/采证进度.log',JSON.stringify({step:'shared-row',route,views:item.views.length,rows:item.views.map(s=>s.routeRows.reduce((n,t)=>n+t.items.length,0)),error:item.error})+'\n');
}
await page.cdp('Emulation.clearDeviceMetricsOverride');
console.log(build,results.length);
