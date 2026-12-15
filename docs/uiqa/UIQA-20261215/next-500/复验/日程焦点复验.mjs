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
const dialogs=[
 {title:'新增待办',key:'todo',selector:'.dashboard-panel-primary button[type=button][aria-label="新增待办"]'},
 {title:'新增日程',key:'schedule',selector:'xpath=//section[contains(@class,"dashboard-panel-schedule")]//button[@type="button" and normalize-space(.)="新增日程"]'},
 {title:'发布公告',key:'announcement',selector:'xpath=//section[contains(@class,"dashboard-announcements-panel")]//button[@type="button" and normalize-space(.)="发布公告"]'},
];
const modal='[role=dialog]';
const act=(name)=>'xpath=//*[@role="dialog"]//button[@type="button" and translate(normalize-space(.)," ","")='+JSON.stringify(name.replaceAll(' ',''))+']';
async function changeTitle(value){
 const q=await page.evaluate(()=>{
  const visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
  const fields=[...document.querySelectorAll('[role=dialog] input[aria-label="标题"]')].filter(visible);
  if(fields.length!==1)return null;
  let node=fields[0];
  const segments=[];
  while(node.tagName!=='HTML'){
   const peers=[...node.parentElement.children].filter(x=>x.tagName===node.tagName);
   segments.unshift(node.tagName.toLowerCase()+'['+(peers.indexOf(node)+1)+']');node=node.parentElement;
  }
  return 'xpath=/html/'+segments.join('/');
 });
 if(!q)throw Error('当前可见草稿的标题输入不是唯一匹配');
 await page.snapshot();await page.fill(q,value);await idle();
}
function modalState(){
 const visible=e=>!!e&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
 const dialog=[...document.querySelectorAll('[role=dialog]')].filter(visible).at(-1);
 const fieldValues=dialog?[...dialog.querySelectorAll('input:not([type=hidden]),textarea')].filter(visible).map(e=>[e.getAttribute('aria-label')||e.placeholder||e.type,e.value]):[];
 const active=document.activeElement,style=getComputedStyle(active);
 return {modal:!!dialog,title:dialog?.querySelector('.ant-modal-title')?.innerText.trim(),fields:fieldValues,
  focus:{inside:!!dialog?.contains(active),name:active.getAttribute('aria-label')||active.innerText?.trim().slice(0,100)||active.id||active.type||'',tag:active.tagName,outline:style.outline,shadow:style.boxShadow},
  mask:[...document.querySelectorAll('.ant-modal-mask')].some(visible),bodyOverflow:getComputedStyle(document.body).overflow};
}
async function open(d,keyboard=false){
 await noDialog(page);
 if(keyboard){
  await page.snapshot();await page.focus(d.selector);await page.keyboard.press('Enter');await ready(page);
 }else await click(d.selector,'打开已核对的新建业务草稿',true);
 const state=await page.evaluate(modalState);
 if(state.title!==d.title)throw Error('实际弹窗标题与预定场景不同');
 return state;
}
async function dismiss(mode){
 if(mode==='escape'){await page.keyboard.press('Escape');await ready(page);}
 else if(mode==='x')await click(modal+' button[type=button][aria-label=Close]','清除未保存草稿',true);
 else await click(act('取消'),'取消未保存草稿',true);
 await page.waitForSelector(modal,{state:'hidden',timeout:5000});
 await noDialog(page);return page.evaluate(modalState);
}
const file=dir+'/工作台弹窗补验实测.json';
const results=await fs.readFile(file,'utf8').then(JSON.parse,()=>[]);
for(const view of [])for(const d of dialogs){
 const old=results.findIndex(r=>r.key===d.key&&r.view[0]===view[0]);
 if(old>=0&&results[old].build===build&&!results[old].error)continue;
 const r={route:'/',key:d.key,name:d.title,view,build};
 const key='dashboard-'+d.key+'-lifecycle-'+view[0];
 try{
  await resize(view);await nav('/',true);
  r.initial=await open(d,true);
  r.openShot=await screenshot(key+'-opened');
  await page.keyboard.press('Tab');await idle();r.tab=await page.evaluate(modalState);
  await page.keyboard.press('Shift+Tab');await idle();r.backTab=await page.evaluate(modalState);
  await changeTitle('UIQA 未保存工作台草稿');
  r.changed=await page.evaluate(modalState);
  r.cancel=await dismiss('cancel');
  r.reopened=await open(d,true);
  r.reopenShot=await screenshot(key+'-reopened');
  r.x=await dismiss('x');
  await open(d,true);r.escaped=await dismiss('escape');
  r.closedShot=await screenshot(key+'-closed');
 }catch(error){r.error=String(error).slice(0,240);if(new URL(await page.url()).pathname==='/login')throw error;await page.reload();await ready(page);}
 if(old<0)results.push(r);else results[old]=r;
 await fs.writeFile(file,JSON.stringify(results,null,2)+'\n');
 await fs.appendFile(dir+'/采证进度.log',JSON.stringify({step:'home-dialog',key:d.key,view,error:r.error})+'\n');
}
const scheduleTitle='QA261112 测试日程';
const scheduleDetail=title=>'xpath=//section[contains(@class,"dashboard-panel-schedule")]//button[@type="button" and contains(@class,"dashboard-timeline-item") and @aria-label='+JSON.stringify(title)+']';
for(const view of screens){
 const old=results.findIndex(r=>r.key==='scheduleEdit'&&r.view[0]===view[0]);
 if(old>=0&&results[old].build===build&&!results[old].error)continue;
 const r={route:'/',key:'scheduleEdit',name:'编辑日程',view,build};
 const key='dashboard-schedule-edit-'+view[0];
 async function edit(title){
  await noDialog(page);await click(scheduleDetail(title),'查看已有日程',true);
  await click(act('编辑日程'),'打开日程编辑草稿',true);
  await page.waitForFunction(()=>[...document.querySelectorAll('[role=dialog]')].filter(e=>e.getClientRects().length).length===1,undefined,{timeout:4000});
  const state=await page.evaluate(modalState);
  if(state.title!=='编辑日程'||Object.fromEntries(state.fields)['标题']!==title)throw Error('编辑弹窗目标与原日程不同');
  return state;
 }
 try{
  await resize(view);await nav('/',true);
  r.initial=await edit(scheduleTitle);r.openShot=await screenshot(key+'-opened');
  await changeTitle('UIQA 未保存既有日程');
  r.changed=await page.evaluate(modalState);r.cancel=await dismiss('cancel');
  r.closedShot=await screenshot(key+'-closed');
  r.reopened=await edit(scheduleTitle);r.reopenShot=await screenshot(key+'-reopened');r.escaped=await dismiss('escape');
  r.other=await edit('测试日程');r.otherShot=await screenshot(key+'-other');r.x=await dismiss('x');
  r.newAfterEdit=await open(dialogs[1]);r.newShot=await screenshot(key+'-new');await dismiss('escape');
 }catch(error){r.error=String(error).slice(0,240);if(new URL(await page.url()).pathname==='/login')throw error;await page.reload();await ready(page);}
 if(old<0)results.push(r);else results[old]=r;
 await fs.writeFile(file,JSON.stringify(results,null,2)+'\n');
 await fs.appendFile(dir+'/采证进度.log',JSON.stringify({step:'home-dialog',key:r.key,view,error:r.error})+'\n');
}
await page.cdp('Emulation.clearDeviceMetricsOverride');
console.log(build,results.length);
