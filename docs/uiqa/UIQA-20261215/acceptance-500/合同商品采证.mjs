const fs=await import('node:fs/promises');
const root='/Users/dev/Documents/新裴贸易/docs/uiqa';
const dir=root+'/UIQA-20261215/acceptance-500';
const {ready,menu,noDialog,financeHome}=await import(root+'/UIQA-20261209/read-only-session.mjs');
const task=await useTaskSpace('新裴贸易 三批验收续检');
const page=task.page('p1');
const targets=JSON.parse(await fs.readFile(dir+'/覆盖矩阵.json'));
const screens=[[1440,900],[1280,720],[390,844]];
const slug=r=>r==='/'?'dashboard':r.slice(1).replaceAll('/','-');
await ready(page);
const build=await page.evaluate(()=>[...document.scripts].map(x=>x.src).find(x=>x.includes('/assets/index-'))?.split('/').at(-1));
if(build!=='index-DYPG1YiE.js')throw Error('当前构建与范围不一致 '+build);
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
 const path='screenshots/'+key+'.png';await page.screenshot({path:dir+'/'+path});return path;
}
const routes=[
 {path:'/sales/contracts',title:'新增合同',slug:'sales-contracts'},
 {path:'/purchase/contracts',title:'新增采购合同',slug:'purchase-contracts'},
];
const cases=[];
const file=dir+'/组合控件实测.json';
const code='QA261112-P01';
const search='.ant-drawer input[aria-label="搜索商品"]';
const current='xpath=//div[contains(concat(" ",normalize-space(@class)," ")," ant-drawer ")]//label[.//input[@type="checkbox" and contains(@aria-label,"QA261112-P01")]]';
const add='xpath=//div[contains(concat(" ",normalize-space(@class)," ")," ant-drawer ")]//div[contains(concat(" ",normalize-space(@class)," ")," product-picker-actions ")]//button[@type="button" and not(@disabled) and translate(normalize-space(.)," ","")="添加1项"]';
const drawerCancel='xpath=//div[contains(concat(" ",normalize-space(@class)," ")," ant-drawer ")]//button[@type="button" and translate(normalize-space(.)," ","")="取消"]';
const opener='xpath=//*[@role="dialog" and not(ancestor::div[contains(concat(" ",normalize-space(@class)," ")," ant-drawer ")])]//button[@type="button" and not(@disabled) and translate(normalize-space(.)," ","")="添加商品"]';
function collectPicker(code){
 const input=document.querySelector('.ant-drawer input[aria-label="搜索商品"]');
 const box=input?.closest('.ant-input-affix-wrapper');
 const prefix=box?.querySelector('.ant-input-prefix');
 const check=[...document.querySelectorAll('.ant-drawer input[type=checkbox]')].find(e=>e.getAttribute('aria-label')?.includes(code));
 const label=check?.closest('label');
 const square=label?.querySelector('.ant-checkbox-inner,.ant-checkbox');
 const caption=label?.querySelector('strong');
 const rect=e=>{const b=e?.getBoundingClientRect();return b?[b.x,b.y,b.width,b.height]:null;};
 const border=e=>e?Number.parseFloat(getComputedStyle(e).borderLeftWidth):null;
 const hit=e=>{
  const b=e?.getBoundingClientRect();if(!b)return null;
  return e.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2));
 };
 return {value:input?.value,input:rect(input),wrapper:rect(box),prefix:rect(prefix),inputBorder:border(input),wrapperBorder:border(box),check:rect(square),label:rect(label),caption:rect(caption),checked:check?.checked,disabled:check?.disabled,hit:hit(label),count:document.querySelector('.ant-drawer .product-picker-actions')?.innerText.replace(/\s+/g,' ').trim()};
}
async function closeDraft(){
 const drawer=await page.evaluate(()=>[...document.querySelectorAll('.ant-drawer-open')].some(e=>e.getClientRects().length));
 if(drawer){
  await click(drawerCancel,'取消未提交的商品选择',true);
  await page.waitForSelector('.ant-drawer-open',{state:'hidden',timeout:4000});
 }
 const dialog='[role=dialog] button[type=button][aria-label="Close"]';
 if(await page.evaluate(q=>[...document.querySelectorAll(q)].some(e=>e.getClientRects().length),dialog))await click(dialog,'关闭未保存的合同草稿',true);
 await noDialog(page);
}
for(const route of routes)for(const view of screens){
 const entry={route:route.path,view,build};
 try{
  await resize(view);await nav(route.path,true);
  const primary='xpath=//section[contains(@class,"react-workspace")]//button[@type="button" and translate(normalize-space(.)," ","")='+JSON.stringify(route.title)+']';
  await click(primary,'打开合同新增的未保存草稿',true);
  await click(opener,'打开合同草稿的商品选择抽屉',true);
  entry.initial=await page.evaluate(collectPicker,code);
  await page.snapshot();await page.focus(search);await page.fill(search,code);await ready(page);
  await page.waitForFunction(code=>[...document.querySelectorAll('.ant-drawer input[type=checkbox]')].some(e=>e.getAttribute('aria-label')?.includes(code)),code,{timeout:4000});
  entry.filtered=await page.evaluate(collectPicker,code);
  entry.searchShot=await screenshot(route.slug+'-drawer-search-'+view[0]);
  await click(current,'用标签选择指定演示商品',true);
  entry.checked=await page.evaluate(collectPicker,code);
  entry.checkedShot=await screenshot(route.slug+'-drawer-checked-'+view[0]);
  await click(add,'将已选商品加入未保存草稿',true);
  await page.waitForSelector('.ant-drawer-open',{state:'hidden',timeout:4000});
  entry.draftLine=await page.evaluate(code=>{
   const modal=document.querySelector('.ant-modal[role=dialog]');
   if(!modal)return null;
   const data=[...modal.querySelectorAll('tr,.form-record-row,.contract-line-card')].find(e=>e.innerText?.includes(code));
   if(!data)return null;
   return {text:data.innerText.trim().replace(/\s+/g,' '),fields:[...data.querySelectorAll('input,textarea,select')].filter(e=>e.getClientRects().length).map(e=>({name:e.getAttribute('aria-label')||e.closest('label')?.innerText.trim(),value:e.value}))};
  },code);
  entry.lineShot=await screenshot(route.slug+'-draft-linked-product-'+view[0]);
  entry.attached=await page.evaluate(code=>[...document.querySelectorAll('.ant-modal [role=listitem],.ant-modal input,.ant-modal .form-record-row,.ant-modal td')].some(e=>(e.value||e.innerText||'').includes(code)),code);
  await click(opener,'重开草稿商品抽屉核对禁用态',true);
  await page.snapshot();await page.fill(search,code);await ready(page);
  await page.waitForFunction(code=>[...document.querySelectorAll('.ant-drawer input[type=checkbox]')].some(e=>e.getAttribute('aria-label')?.includes(code)&&e.disabled),code,{timeout:4000});
  entry.disabled=await page.evaluate(collectPicker,code);
  entry.disabledShot=await screenshot(route.slug+'-drawer-disabled-'+view[0]);
  await closeDraft();
 }catch(error){
  entry.error=String(error).slice(0,260);
  try{await closeDraft();}catch{await page.reload();await ready(page);await noDialog(page);}
 }
 cases.push(entry);
 await fs.writeFile(file,JSON.stringify(cases,null,2)+'\n');
}
await page.cdp('Emulation.clearDeviceMetricsOverride');
console.log(cases.map(({route,view,error})=>({route,view,error})));
