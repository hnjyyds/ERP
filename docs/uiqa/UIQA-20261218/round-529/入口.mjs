const fs=await import('node:fs/promises');
const root='/Users/dev/Documents/新裴贸易/docs/uiqa';
const dir=root+'/UIQA-20261218/round-529';
const {menu,noDialog,financeHome}=await import(root+'/UIQA-20261209/read-only-session.mjs');
const task=await useTaskSpace('新裴贸易 三批验收续检');
async function batch(label,group){
const page=task.page(label)
await page.cdp('Page.bringToFront');await page.goto('http://localhost:8080/')
async function ready(page){
 await page.waitForLoadState('networkidle',{timeout:15000,idleMs:80})
 const url=new URL(await page.url())
 if(url.origin!=='http://localhost:8080'||url.pathname==='/login')throw Error('Expected authenticated localhost application')
 await page.waitForFunction(()=>!!document.querySelector('.react-workspace')&&!document.querySelector('.ant-spin-spinning'),undefined,{timeout:5000})
 await idle()
}
const file=dir+'/列表'+group+'.json';
const results=await fs.readFile(file,'utf8').then(JSON.parse,()=>[]);
const screens=[[1440,900],[1280,720],[390,844]];
const work='.react-workspace';
const readonly='form.inline-filters,form[aria-label="财务报表筛选"],.dashboard-todo-toolbar';
const slug=r=>r==='/'?'dashboard':r.slice(1).replaceAll('/','-');
const comboPopup='.ant-select-dropdown:not(.ant-select-dropdown-hidden)';
await ready(page);
const build=await page.evaluate(()=>[...document.scripts].map(x=>x.src).find(x=>x.includes('/assets/index-'))?.split('/').at(-1));
if(build!=='index-B9FAeuR2.js')throw Error('当前构建与范围不一致 '+build);
async function idle(){
 await page.waitForFunction(()=>!document.getAnimations().some(a=>a.playState==='running'&&Number.isFinite(a.effect?.getComputedTiming().endTime)),undefined,{timeout:7500});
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
await resize(screens[0]);await ready(page)
const d={build,time:new Date().toISOString(),url:await page.url(),menus:[],other:[]}
await click('.react-topbar button[aria-label="系统设置"]','核对角色语言与时区',true)
d.settings=await page.evaluate(()=>document.querySelector('[role=dialog]')?.innerText)
d.shot=await screenshot('session')
await page.snapshot();await page.click('[role=dialog] button[aria-label=Close]',{label:'关闭设置保留原值'});await page.waitForSelector('[role=dialog]',{state:'hidden'});await ready(page)
for(const name of await page.evaluate(()=>[...document.querySelectorAll('aside summary')].map(e=>e.textContent.trim()))){
 await menu(page)
 const q='xpath=//aside//summary[normalize-space(.)='+JSON.stringify(name)+']'
 if(!await page.evaluate(n=>[...document.querySelectorAll('aside summary')].find(e=>e.textContent.trim()===n).parentElement.open,name))await click(q,'展开菜单核对实际入口',true)
 d.menus.push(...await page.evaluate(()=>[...document.querySelectorAll('aside a[href]')].filter(e=>e.getClientRects().length).map(a=>[a.pathname,a.innerText])))
}
d.menus=[...new Map(d.menus)]
for(const r of ['/finance','/workspace/todos','/workspace/schedules','/workspace/notifications','/workspace/announcements']){
 await nav(r,true)
 d.other.push([new URL(await page.url()).pathname,await page.evaluate(()=>document.querySelector('h1')?.innerText)])
}
console.log(d.settings,d.menus.length,d.other)
await fs.writeFile(dir+'/入口.json',JSON.stringify(d,null,2))
await page.cdp('Emulation.clearDeviceMetricsOverride')
}
await batch('p1','nav')
