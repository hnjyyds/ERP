const fs=await import('node:fs/promises');
const root='/Users/dev/Documents/新裴贸易/docs/uiqa';
const dir=root+'/UIQA-20261215/followup-500';
const {ready,menu,noDialog,financeHome}=await import(root+'/UIQA-20261209/read-only-session.mjs');
const space='新裴贸易 三批验收续检';
const entry=(await listTaskSpaces()).find(t=>t.name===space);
const task=entry.ownership==='agentDelegatedToUser'?await takeOverTaskSpace(space):await useTaskSpace(space);
const page=task.page('p1');
const screens=[[1440,900],[1280,720],[390,844]];
const slug=r=>r==='/'?'dashboard':r.slice(1).replaceAll('/','-');
await ready(page);
const build=await page.evaluate(()=>[...document.scripts].map(x=>x.src).find(x=>x.includes('/assets/index-'))?.split('/').at(-1));
if(build!=='index-yeKGSV3K.js')throw Error('当前构建与范围不一致 '+build);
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
const output=dir+'/专项实测.json';
const results=await fs.readFile(output,'utf8').then(JSON.parse,()=>[]);
function currentDraftProduct(field){
 const dialog=[...document.querySelectorAll('[role=dialog]')].find(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden');
 if(!dialog)return null;
 const visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
 const name=e=>((e.getAttribute('aria-label')||e.closest('label')?.querySelector(':scope > .form-field-label')?.textContent||e.closest('label')?.innerText||e.placeholder)||'').replace(/\s+/g,' ').trim();
 function path(e){
  const segments=[];
  while(e.tagName!=='HTML'){const peers=[...e.parentElement.children].filter(x=>x.tagName===e.tagName);segments.unshift(e.tagName.toLowerCase()+'['+(peers.indexOf(e)+1)+']');e=e.parentElement;}
  return 'xpath=/html/'+segments.join('/');
 }
 const inputs=[...dialog.querySelectorAll('input:not([type=hidden]):not([type=password]):not([type=file]),textarea,select')].filter(visible);
 const labels=field.split('|');
 const matching=inputs.filter(e=>{
  const label=name(e);
  return e.matches('[role=combobox]')&&!e.disabled&&!e.readOnly&&labels.some(prefix=>label===prefix||label.startsWith(prefix+' ')||label.startsWith(prefix+'*'));
 });
 const data=Object.fromEntries(inputs.filter(e=>!e.matches('[role=combobox]')).map(e=>[name(e),e.value]));
 const wrapper=matching.length===1?matching[0].closest('.ant-select'):null;
 return {selector:matching.length===1?path(matching[0]):null,wrapper:wrapper?path(wrapper):null,matching:matching.map(name),fields:data};
}
const size=[390,844];
const route='/sample/records';
const field='关联商品|关联产品|商品|产品';
const capture={route,build,view:size};
const selectorForState=()=>page.evaluate(currentDraftProduct,field);
async function revealProduct(){
 for(let i=0;i<5;i++){
  const state=await selectorForState();
  if(!state?.wrapper)throw Error('没有唯一的商品选择器');
  const area=await page.evaluate(q=>{
   const node=document.evaluate(q.slice(6),document,null,XPathResult.FIRST_ORDERED_NODE_TYPE,null).singleNodeValue;
   const b=node.getBoundingClientRect();
   const x=b.left+b.width/2,y=b.top+b.height/2;
   const host=[...document.querySelectorAll('[role=dialog] form,[role=dialog] .ant-modal-body')].find(e=>/auto|scroll/.test(getComputedStyle(e).overflowY)&&e.scrollHeight-e.clientHeight>8);
   const h=host?.getBoundingClientRect();
   return {x,y,hit:node.contains(document.elementFromPoint(x,y)),rect:h?[h.left,h.top,h.right,h.bottom]:null};
  },state.wrapper);
  if(area.hit&&area.y>=120&&area.y<=550)return state;
  if(!area.rect)throw Error('没有可确认的草稿滚动区域');
  const [left,top,right,bottom]=area.rect;
  const x=(Math.max(8,left)+Math.min(size[0]-12,right))/2;
  const y=(Math.max(top,116)+Math.min(bottom,540))/2;
  await page.mouse.move(Math.round(x),Math.round(y),{label:'定位可操作的样品表单滚动区'});
  await page.mouse.wheel(0,Math.round(area.y-y),{label:'将产品选择器滚到固定底栏上方'});await idle();
 }
 throw Error('产品选择器的中心仍未命中');
}
async function choose(code,key){
 const state=await revealProduct();
 await page.snapshot();await page.click(state.selector,{label:'打开样品商品关联'});
 await page.fill(state.selector,code);
 const list='.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option';
 await page.waitForFunction(({list,code})=>[...document.querySelectorAll(list)].some(x=>x.innerText.includes(code)),{list,code},{timeout:6500});
 const index=await page.evaluate(({list,code})=>[...document.querySelectorAll(list)].findIndex(x=>x.innerText.includes(code)&&x.getAttribute('aria-disabled')!=='true'),{list,code});
 if(index<0)throw Error('未找到所需现有商品');
 await click(list+' >> nth='+index,'选中已核对的商品',true);
 const selected=await page.evaluate(code=>[...document.querySelectorAll('[role=dialog] .ant-select-content')].some(e=>e.innerText.includes(code)),code);
 if(!selected)throw Error('未观察到所选商品的业务编号');
 await revealProduct();
 return {option:code,fields:(await selectorForState()).fields,shot:await screenshot('sample-records-product-mobile-'+key)};
}
try{
 await resize(size);await nav(route,true);await page.reload();await ready(page);await noDialog(page);
 await click('xpath=//section[contains(@class,"react-workspace")]//button[@type="button" and normalize-space(.)="新增样品"]','打开新样品草稿',true);
 capture.initial=await selectorForState();
 capture.first=await choose('UIQA-ACC-01','first');
 capture.second=await choose('UIQA-20261117-05-P17','second');
 const state=await revealProduct();
 await page.snapshot();await page.hover(state.wrapper,{label:'定位商品清空操作'});await idle();
 const clear=state.wrapper+'//*[contains(concat(" ",normalize-space(@class)," ")," ant-select-clear ")]';
 await click(clear,'清空手机样品表单的商品关联',true);
 capture.cleared=await selectorForState();
 const placeholder=await page.evaluate(q=>document.evaluate(q.slice(6),document,null,XPathResult.FIRST_ORDERED_NODE_TYPE,null).singleNodeValue?.querySelector('.ant-select-placeholder')?.innerText,qFor(capture.cleared));
 if(!placeholder)throw Error('清空后未观察到搜索占位回显');
 capture.placeholder=placeholder;
 capture.clearShot=await screenshot('sample-records-product-mobile-cleared');
 await page.mouse.move(190,460,{label:'定位样品表单可滚动区域'});
 await page.mouse.wheel(0,355,{label:'滚至商品清空后的单位字段'});await idle();
 const unit=await page.evaluate(()=>{
  const fields=[...document.querySelectorAll('[role=dialog] input')];
  const input=fields.find(x=>x.getAttribute('aria-label')==='单位'||x.closest('label')?.innerText.trim()==='单位');
  if(!input)return null;
  const r=input.getBoundingClientRect();
  return {value:input.value,hit:input===document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)};
 });
 if(unit?.value===capture.cleared.fields['单位']&&unit.hit)capture.unitShot=await screenshot('sample-records-product-mobile-cleared-unit');
}catch(error){capture.error=String(error).slice(0,260);}
finally{
 await page.keyboard.press('Escape');await idle();
 if(await selectorForState()){await page.keyboard.press('Escape');await idle();}
 try{await noDialog(page);}catch{await page.reload();await ready(page);}
 await page.cdp('Emulation.clearDeviceMetricsOverride');
 const file=dir+'/样品登记手机补验实测.json';
 await fs.writeFile(file,JSON.stringify([capture],null,2)+'\n');
 await fs.appendFile(dir+'/采证进度.log',JSON.stringify({step:'sample-mobile-clear',view:size,cleared:!!capture.clearShot,error:capture.error})+'\n');
}
function qFor(state){if(!state?.wrapper)throw Error('缺清空后的商品选择器');return state.wrapper;}
if(capture.clearShot){
 const file=dir+'/专项实测.json';
 const all=JSON.parse(await fs.readFile(file,'utf8'));
 const samples=all.find(r=>r.route===route);
 samples.productDraft=samples.productDraft.map(r=>r.view[0]===390?capture:r);
 await fs.writeFile(file,JSON.stringify(all,null,2)+'\n');
}
console.log(build,capture.clearShot||capture.error);
