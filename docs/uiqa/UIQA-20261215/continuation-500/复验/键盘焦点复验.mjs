const fs=await import('node:fs/promises');
const root='/Users/dev/Documents/新裴贸易/docs/uiqa';
const dir=root+'/UIQA-20261215/continuation-500/复验';
const {ready,menu,noDialog,financeHome}=await import(root+'/UIQA-20261209/read-only-session.mjs');
const task=await useTaskSpace('新裴贸易 三批验收续检');
const page=task.page('p1');
const screens=[[1440,900],[1280,720],[390,844]];
const slug=r=>r==='/'?'dashboard':r.slice(1).replaceAll('/','-');
const comboPopup='.ant-select-dropdown:not(.ant-select-dropdown-hidden)';
await page.reload();await ready(page);
const build=await page.evaluate(()=>[...document.scripts].map(x=>x.src).find(x=>x.includes('/assets/index-'))?.split('/').at(-1));
const deployed=JSON.parse(await fs.readFile(dir+'/构建.json','utf8'));
if(build!==deployed.bundle||build==='index-CkjO3ahq.js')throw Error('当前构建与复验目标不一致 '+build);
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
const scenarios=[
 {route:'/masterdata/suppliers',title:'设置列视图',kind:'popup'},
 {route:'/masterdata/customers',title:'设置列视图',kind:'popup'},
 {route:'/masterdata/partners',title:'设置列视图',kind:'popup'},
 {route:'/workspace/schedules',title:'QA261112 测试日程',kind:'existing-schedule',name:'编辑日程'},
];
const region='[role=dialog],.ant-dropdown:not(.ant-dropdown-hidden),.ant-popover:not(.ant-popover-hidden),.ant-select-dropdown:not(.ant-select-dropdown-hidden)';
const scope='//*[contains(concat(" ",normalize-space(@class)," ")," react-workspace ")]';
function inspectKeys(region){
 const visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
 const text=e=>(e?.getAttribute('aria-label')||e?.innerText||e?.title||e?.placeholder||'').trim().replace(/\s+/g,' ');
 const active=document.activeElement;
 const css=getComputedStyle(active);
 const owner=active.closest('.ant-select,.ant-input-affix-wrapper,.ant-picker,[role=tab]');
 const parent=owner&&getComputedStyle(owner);
 const r=active.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
 const panels=[...document.querySelectorAll(region)].filter(visible);
 return {focus:{label:text(active).slice(0,130),tag:active.tagName,id:active.id,type:active.type,
  inside:panels.some(p=>p.contains(active)),outline:css.outline,shadow:css.boxShadow,border:css.borderColor,
  parentOutline:parent?.outline,parentShadow:parent?.boxShadow,parentBorder:parent?.borderColor,
  focusVisible:active.matches(':focus-visible'),hit:active.contains(document.elementFromPoint(x,y))},
  panels:panels.map(e=>({title:text(e.querySelector('.ant-modal-title')),role:e.getAttribute('role'),text:text(e).slice(0,380)})),
  mask:[...document.querySelectorAll('.ant-modal-mask')].some(visible),overflow:getComputedStyle(document.body).overflow};
}
const state=()=>page.evaluate(inspectKeys,region);
const qButton=(root,label)=>'xpath='+root+'//button[@type="button" and (normalize-space(@aria-label)='+JSON.stringify(label)+' or translate(normalize-space(.)," ","")='+JSON.stringify(label.replaceAll(' ',''))+')]';
async function keyboardOpen(name,root){
 const q=qButton(root,name);
 await page.snapshot();await page.focus(q);await idle();
 const focus=await state();
 if(focus.focus.tag!=='BUTTON'||focus.focus.label.replace(/\s/g,'')!==name.replace(/\s/g,''))throw Error('未聚焦预定的只读或草稿按钮');
 await page.keyboard.press('Enter');await ready(page);
 return focus;
}
async function dismiss(){
 let current=await state();
 if(current.panels.some(p=>p.role==='dialog')){
  await page.keyboard.press('Escape');await idle();current=await state();
  if(current.panels.some(p=>p.role==='dialog')){
   await click('[role=dialog] button[type=button][aria-label=Close]','关闭未保存或只读的弹窗',true);
  }
 }else if(current.panels.length&&await page.evaluate(()=>!!document.querySelector('main h1')?.getClientRects().length)){
  await click('main h1','退出列设置浮层');
 }
 await noDialog(page);
}
const out=dir+'/键盘与返回实测.json';
const records=await fs.readFile(out,'utf8').then(JSON.parse,()=>[]);
async function storeRecord(item){
 const i=records.findIndex(r=>r.route===item.route&&r.view[0]===item.view[0]);
 if(i<0)records.push(item);else records[i]=item;
 await fs.writeFile(out,JSON.stringify(records,null,2)+'\n');
 await fs.appendFile(dir+'/采证进度.log',JSON.stringify({step:'keyboard-route',route:item.route,view:item.view,error:item.error,limited:item.limited})+'\n');
}
for(const spec of scenarios)for(const view of screens){
 if(records.some(r=>r.route===spec.route&&r.view[0]===view[0]&&r.build===build&&r.passed))continue;
 const r={route:spec.route,view,kind:spec.kind,openerName:spec.title,build};
 const key=slug(spec.route)+'-keypath-'+view[0];
 try{
  await resize(view);await nav(spec.route,true);await noDialog(page);
  r.opener=await keyboardOpen(spec.title,scope);
  r.opened=await state();
  if(!r.opened.panels.length)throw Error('键盘激活后没有观察到预期浮层');
  if(spec.kind==='existing-schedule'){
   await keyboardOpen('编辑日程','//*[@role="dialog"]');
   await page.waitForFunction(()=>[...document.querySelectorAll('[role=dialog]')].filter(x=>x.getClientRects().length).length===1,undefined,{timeout:4000});
   r.edit=await state();
   if(!r.edit.panels.some(x=>x.title===spec.name))throw Error('未进入当前日程的编辑草稿');
  }else if(spec.name&&!r.opened.panels.some(x=>x.title===spec.name))throw Error('可见弹窗标题和预期不同');
  r.openShot=await screenshot(key+'-open');
  await page.keyboard.press('Tab');await idle();r.tab=await state();
  r.tabShot=await screenshot(key+'-tab');
  await page.keyboard.press('Shift+Tab');await idle();r.shift=await state();
  r.shiftShot=await screenshot(key+'-shift');
  if(spec.kind==='popup'&&!r.shift.panels.length){
   await keyboardOpen(spec.title,scope);
   await page.keyboard.press('Tab');await idle();
  }
  r.escapeFrom=await state();
  if(!r.escapeFrom.panels.length)throw Error('尚未在展开的浮层中触发 Escape');
  await page.keyboard.press('Escape');await ready(page);
  try{
   await page.waitForFunction(({selector,dialogCase})=>![...document.querySelectorAll(dialogCase?'[role=dialog],.ant-modal-mask':selector)].some(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'),{selector:region,dialogCase:spec.kind!=='popup'},{timeout:2800});
   r.closedStable=true;
  }catch(error){r.waitCloseError=String(error).slice(0,160);}
  r.closed=await state();r.closeShot=await screenshot(key+'-escape');
  r.passed=r.closedStable&&r.escapeFrom.focus.inside&&!r.closed.mask&&r.closed.focus.label===spec.title&&r.closed.focus.hit;
  if(spec.kind==='existing-schedule'){
   r.exits=[];
   for(const mode of ['cancel','x']){
    await keyboardOpen(spec.title,scope);
    await keyboardOpen('编辑日程','//*[@role="dialog"]');
    await page.waitForFunction(()=>[...document.querySelectorAll('[role=dialog]')].filter(x=>x.getClientRects().length).length===1,undefined,{timeout:4500});
    const button=mode==='cancel'?qButton('//*[@role="dialog"]','取消'):'[role=dialog] button[type=button][aria-label="Close"]';
    await click(button,'退出未保存的日程编辑');
    await page.waitForFunction(()=>![...document.querySelectorAll('[role=dialog],.ant-modal-mask')].some(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'),undefined,{timeout:4500});
    const after=await state();
    const shot=await screenshot(key+'-'+mode);
    r.exits.push({mode,after,shot,passed:!after.mask&&after.focus.label===spec.title&&after.focus.hit});
   }
   r.passed=r.passed&&r.exits.every(x=>x.passed);
  }
 }catch(error){r.error=String(error).slice(0,220);if(new URL(await page.url()).pathname==='/login')throw error;}
 finally{
  try{await dismiss();}catch(error){r.closeError=String(error).slice(0,170);await page.reload();await ready(page);}
  await storeRecord(r);
 }
}
await page.cdp('Emulation.clearDeviceMetricsOverride');
console.log(build,records.length);
