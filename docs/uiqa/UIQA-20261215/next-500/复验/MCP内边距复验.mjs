const fs=await import('node:fs/promises');
const root='/Users/dev/Documents/新裴贸易/docs/uiqa';
const dir=root+'/UIQA-20261215/next-500/复验';
const {ready,menu,noDialog,financeHome}=await import(root+'/UIQA-20261209/read-only-session.mjs');
const task=await useTaskSpace('新裴贸易 三批验收续检');
const page=task.page('p1');
const targets=JSON.parse(await fs.readFile(dir+'/../覆盖矩阵.json'));
const screens=[[1440,900],[1280,720],[390,844]];
const slug=r=>r==='/'?'dashboard':r.slice(1).replaceAll('/','-');
const comboPopup='.ant-select-dropdown:not(.ant-select-dropdown-hidden)';
await ready(page);
const build=await page.evaluate(()=>[...document.scripts].map(x=>x.src).find(x=>x.includes('/assets/index-'))?.split('/').at(-1));
if(!/^index-[a-zA-Z0-9_-]+[.]js$/.test(build||'')||build==='index-DZnz6Nwi.js')throw Error('未加载修复构建 '+build);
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

const records=[];
for(const view of screens){
 await resize(view);await nav('/system/mcp',true);
 const geometry=await page.evaluate(()=>{
  const card=document.querySelector('.mcp-empty-panel'),bot=card?.querySelector('svg'),text=card?.querySelector('p');
  if(!card||!bot||!text)return null;
  const c=card.getBoundingClientRect(),l=bot.getBoundingClientRect(),b=text.getBoundingClientRect();
  return {left:l.left-c.left,right:c.right-b.right,padding:getComputedStyle(card).padding};
 });
 const shot=await screenshot('mcp-padding-'+view[0]);
 records.push({view,build,geometry,shot});
}
await fs.writeFile(dir+'/MCP内边距实测.json',JSON.stringify(records,null,2)+'\n');
await page.cdp('Emulation.clearDeviceMetricsOverride');
console.log(build,records.length);
