const fs=await import('node:fs/promises');
const root='/Users/dev/Documents/新裴贸易/docs/uiqa';
const dir=root+'/UIQA-20261215/next-500';
const {ready,menu,noDialog,financeHome}=await import(root+'/UIQA-20261209/read-only-session.mjs');
const task=await useTaskSpace('新裴贸易 三批验收续检');
const page=task.page('p1');
const targets=JSON.parse(await fs.readFile(dir+'/覆盖矩阵.json'));
const screens=[[1440,900],[1280,720],[390,844]];
const slug=r=>r==='/'?'dashboard':r.slice(1).replaceAll('/','-');
const comboPopup='.ant-select-dropdown:not(.ant-select-dropdown-hidden)';
await ready(page);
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
const selected=[...new Set(targets.filter(r=>r.id==='B06').map(r=>r.route))];
const file=dir+'/禁用态色彩实测.json';
const records=await fs.readFile(file,'utf8').then(JSON.parse,()=>[]);
function measure(){
 const root=document.querySelector('.react-workspace');
 const visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
 const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
 function rgba(color){
  ctx.clearRect(0,0,1,1);ctx.fillStyle=color;ctx.fillRect(0,0,1,1);
  const c=ctx.getImageData(0,0,1,1).data;return [c[0],c[1],c[2],c[3]/255];
 }
 const blend=(a,b)=>a.slice(0,3).map((x,i)=>x*a[3]+b[i]*(1-a[3]));
 const lum=c=>c.reduce((s,x,i)=>{const y=x/255;return s+[.2126,.7152,.0722][i]*(y<=.04045?y/12.92:((y+.055)/1.055)**2.4);},0);
 const control=[...root.querySelectorAll('button[disabled],input[disabled],textarea[disabled],.ant-select-disabled,.ant-pagination-disabled,[role="button"][aria-disabled=true]')].filter(visible).slice(0,28);
 return control.map(e=>{
  const label=e.getAttribute('aria-label')||e.title||e.innerText.trim()||e.querySelector('[aria-label]')?.getAttribute('aria-label')||e.closest('label')?.innerText.trim()||e.placeholder;
  if(!label)return null;
  const target=e.querySelector('button,input,svg')||e;
  const sources=[];
  let alpha=1;
  for(let q=target;q;q=q.parentElement){
   const s=getComputedStyle(q);
   if(s.backgroundImage!=='none')return null;
   alpha*=Number(s.opacity);
   const bg=rgba(s.backgroundColor);sources.unshift(bg);
   if(bg[3]===1)break;
  }
  const s=getComputedStyle(target),fore=rgba(s.color);
  fore[3]*=alpha;
  const bg=sources.reduce((b,a)=>blend(a,b),[255,255,255]);
  const f=lum(blend(fore,bg)),b=lum(bg);
  return {label,color:s.color,alpha:Math.round(fore[3]*100)/100,background:bg.map(Math.round),ratio:Math.round((Math.max(f,b)+.05)/(Math.min(f,b)+.05)*100)/100,
   state:e.disabled||e.getAttribute('aria-disabled')||e.classList.contains('ant-select-disabled')||e.classList.contains('ant-pagination-disabled')};
 }).filter(Boolean);
}
for(const route of selected){
 if(records.some(x=>x.route===route&&x.views.length===3))continue;
 const row={route,build,views:[]};
 try{
  await resize(screens[0]);await nav(route,true);
  for(const view of screens){
   await resize(view);await ready(page);
   const inactive=await page.evaluate(measure);
   row.views.push({view,inactive,shot:inactive.length?await screenshot(slug(route)+'-disabled-color-'+view[0]):null});
  }
 }catch(error){row.error=String(error).slice(0,200);if(new URL(await page.url()).pathname==='/login')throw error;}
 const i=records.findIndex(x=>x.route===route);
 if(i<0)records.push(row);else records[i]=row;
 await fs.writeFile(file,JSON.stringify(records,null,2)+'\n');
 await fs.appendFile(dir+'/采证进度.log',JSON.stringify({step:'disabled-color',route,views:row.views.map(x=>x.inactive.length),error:row.error})+'\n');
}
await page.cdp('Emulation.clearDeviceMetricsOverride');
console.log(build,records.length);
