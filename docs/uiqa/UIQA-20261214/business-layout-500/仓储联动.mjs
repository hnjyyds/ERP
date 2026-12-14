const fs=await import('node:fs/promises');
const root='/Users/dev/Documents/新裴贸易/docs/uiqa';
const dir=root+'/UIQA-20261214/business-layout-500';
const {ready,menu,noDialog,financeHome}=await import(root+'/UIQA-20261209/read-only-session.mjs');
const task=await useTaskSpace('新裴贸易 三批验收续检');
const page=task.page('p1');
const targets=JSON.parse(await fs.readFile(dir+'/覆盖矩阵.json'));
const ref=JSON.parse(await fs.readFile(root+'/UIQA-20261214/acceptance-500/已知入口.json'));
const file=dir+'/仓库库位联动.json';
const results=await fs.readFile(file,'utf8').then(JSON.parse,()=>[]);
const screens=[[1440,900],[1280,720],[390,844]];
const work='.react-workspace';
const readonly='form.inline-filters,form[aria-label="财务报表筛选"],.dashboard-todo-toolbar';
const slug=r=>r==='/'?'dashboard':r.slice(1).replaceAll('/','-');
const comboPopup='.ant-select-dropdown:not(.ant-select-dropdown-hidden)';
await page.cdp('Page.bringToFront');await page.reload();await ready(page);
const build=await page.evaluate(()=>[...document.scripts].map(x=>x.src).find(x=>x.includes('/assets/index-'))?.split('/').at(-1));
async function idle(){
 await page.waitForFunction(()=>!document.getAnimations().some(a=>a.playState==='running'&&Number.isFinite(a.effect?.getComputedTiming().endTime)),undefined,{timeout:2600});
}
async function resize([width,height]){
 await page.cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
 await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))));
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
 const path='screenshots/'+key+'.png';await page.screenshot({path:dir+'/'+path});return path;
}
const views=[[1440,900],[1280,720],[390,844]];
const warehouseCases=[
 ['/warehouse/inbound-plans','生成/排库位','#inbound-warehouse-id','#inbound-location-id'],
 ['/warehouse/outbound-plans','生成/排库位','#outbound-warehouse-id','#outbound-location-id'],
 ['/warehouse/inbound-orders','生成/审批入库单','#inbound-order-warehouse-name','#inbound-order-location-name'],
 ['/warehouse/outbound-orders','生成/审批出库单','#outbound-order-warehouse-id','#outbound-order-location-id'],
 ['/warehouse/stocktakes','新建盘点单','[role=dialog] input[aria-label="仓库"]','[role=dialog] input[aria-label="库位"]'],
];
const pop='.ant-select-dropdown:not(.ant-select-dropdown-hidden)';
const testWarehouse='QA261112 测试仓库';
const testLocation='QA261112-A01';
async function state(wh,loc){
 return page.evaluate(({wh,loc})=>{
  function read(q){
   const e=document.querySelector(q);
   const wrap=e?.closest('.ant-select');
   return e?{input:e.id,value:wrap?.querySelector('.ant-select-content')?.innerText.trim()||e.value||'',disabled:e.disabled||wrap?.classList.contains('ant-select-disabled')||false,placeholder:e.placeholder,source:wrap?'select':'input'}:null;
  }
  const d=[...document.querySelectorAll('[role=dialog]')].find(x=>x.getClientRects().length);
  return {view:[innerWidth,innerHeight],title:d?.querySelector('.ant-modal-title')?.innerText,warehouse:read(wh),location:read(loc)};
 },{wh,loc});
}
async function pick(q,requested,excluded){
 await click(q,'展开仓储业务选择器');
 let found=await page.evaluate(q=>{
  const e=document.querySelector(q);
  return !!e&&!e.readOnly&&!e.disabled&&e.getAttribute('role')==='combobox';
 },q);
 if(requested&&found){
  await page.snapshot();await page.fill(q,requested.includes('QA261112')?'QA261112':'工厂');await ready(page);
 }
 const opts=await page.evaluate(pop=>{
  const d=[...document.querySelectorAll(pop)].find(x=>x.getClientRects().length&&getComputedStyle(x).visibility==='visible');
  return [...d?.querySelectorAll('.ant-select-item-option')||[]].map((x,i)=>({i,name:x.title||x.innerText.trim(),text:x.innerText.trim(),disabled:x.classList.contains('ant-select-item-option-disabled')||x.getAttribute('aria-disabled')==='true'}));
 },pop);
 const allowed=opts.filter(x=>!x.disabled&&x.name&&x.name!==excluded&&!/^(请选择|全部|没有)/.test(x.name));
 const option=requested?allowed.find(x=>x.name.includes(requested)||x.text.includes(requested)):allowed[0];
 if(!option){await page.keyboard.press('Escape');await idle();return {option:null,opts};}
 await click('css='+pop+' .ant-select-item-option >> nth='+option.i,'选择已存在的仓储资料',true);
 return {option,opts};
}
async function clear(q){
 const id=await page.evaluate(q=>document.querySelector(q)?.id,q);
 if(!id)throw Error('缺仓库选择器标识');
 const root='.ant-select:has(input[id='+JSON.stringify(id)+'])';
 await page.snapshot();await page.hover(root,{label:'定位仓库选择器清除按钮'});await idle();
 const count=await page.evaluate(root=>[...document.querySelectorAll(root+' .ant-select-clear')].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden').length,root);
 if(count!==1)return false;
 await click(root+' .ant-select-clear','清空未提交的仓库选择',true);
 return true;
}
async function shot(key){
 const shot='screenshots/'+key+'.png';await page.screenshot({path:dir+'/'+shot});return shot;
}
async function closeWarehouse(wh){
 const expanded=await page.evaluate(q=>[...document.querySelectorAll('[role=dialog] input[role=combobox]')].some(e=>e.getAttribute('aria-expanded')==='true'),wh);
 if(expanded){await page.keyboard.press('Escape');await idle();}
 const close='[role=dialog] button[type=button][aria-label=Close]';
 await click(close,'关闭未提交的仓储表单');
 await page.waitForSelector('[role=dialog]',{state:'hidden',timeout:2500});await ready(page);
}
for(const [route,opener,wh,loc] of warehouseCases){
 const row={route,build,views:[],errors:[]};
 try{
  await resize(views[0]);await nav(route,true);
  for(const size of views){
   await resize(size);
   const part={view:size};const key=slug(route)+'-link-'+size[0];
   try{
    await click('xpath=//section[contains(@class,"react-workspace")]//button[@type="button" and not(ancestor::*[@role="dialog"]) and normalize-space(.)='+JSON.stringify(opener)+']','打开仓储业务草稿表单',true);
    part.start=await state(wh,loc);
    if(!part.start.warehouse||!part.start.location)throw Error('未识别正确的仓库和库位输入');
    part.warehouse=await pick(wh,testWarehouse);
    if(!part.warehouse.option)throw Error('没有到达现有 QA 仓库业务选项');
    part.warehouseState=await state(wh,loc);
    if(part.warehouseState.location.source==='select'){
     part.location=await pick(loc,testLocation);
     if(!part.location.option)throw Error('没有到达现有 QA 库位业务选项');
    }else{
     await page.snapshot();await page.fill(loc,'UIQA 未提交库位草稿');await idle();
     part.location={draft:'UIQA 未提交库位草稿'};
    }
    part.selected=await state(wh,loc);
    part.selectedShot=await shot(key+'-selected');
    part.switched=await pick(wh,'工厂',testWarehouse);
    if(!part.switched.option)part.switched=await pick(wh,null,testWarehouse);
    if(part.switched.option){
     part.switchState=await state(wh,loc);
     part.switchShot=await shot(key+'-switch');
    }
    if((await state(wh,loc)).warehouse?.value!==testWarehouse)await pick(wh,testWarehouse);
    if((await state(wh,loc)).location?.source==='select')await pick(loc,testLocation);
    else{await page.snapshot();await page.fill(loc,'UIQA 未提交库位草稿');await idle();}
    part.didClear=await clear(wh);
    part.clearState=await state(wh,loc);
    part.clearShot=await shot(key+'-clear');
    await closeWarehouse(wh);
   }catch(e){part.error=String(e).slice(0,220);try{await closeWarehouse(wh);}catch{await page.reload();await ready(page);}}
   row.views.push(part);
   await resize(views[0]);await nav(route,true);
  }
 }catch(e){row.errors.push(String(e).slice(0,190));if(new URL(await page.url()).pathname==='/login')throw e;await page.reload();await ready(page);}
 results.push(row);await fs.writeFile(file,JSON.stringify(results,null,2)+'\n');
 console.log(route,row.views.map(v=>[v.view[0],v.selected?.location?.value,v.switchState?.location?.value,v.didClear,v.clearState?.location?.value,v.error]));
}
await page.cdp('Emulation.clearDeviceMetricsOverride');
