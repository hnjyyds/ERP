const fs=await import('node:fs/promises');
const root='/Users/dev/Documents/新裴贸易/docs/uiqa';
const dir=root+'/UIQA-20261215/followup-500/复验';
const {ready,menu,noDialog,financeHome}=await import(root+'/UIQA-20261209/read-only-session.mjs');
const task=await useTaskSpace('新裴贸易 三批验收续检');
const page=task.page('p1');
const screens=[[1440,900],[1280,720],[390,844]];
const slug=r=>r==='/'?'dashboard':r.slice(1).replaceAll('/','-');
await page.cdp('Page.bringToFront');await ready(page);
const build=await page.evaluate(()=>[...document.scripts].map(x=>x.src).find(x=>x.includes('/assets/index-'))?.split('/').at(-1));
const expected=JSON.parse(await fs.readFile(dir+'/构建.json')).build;
if(build!==expected)throw Error('当前构建与范围不一致 '+build);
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
const file=dir+'/联动与对比度实测.json';
const routes=['/finance/receipts','/sample/requests','/sample/records','/organization/users'];
const out=await fs.readFile(file,'utf8').then(JSON.parse,()=>[]);
const modal='[role=dialog]';
const texts={
 '/finance/receipts':{title:'水单录入',select:'客户'},
 '/sample/requests':{title:'新增打样单',select:'关联报价'},
 '/sample/records':{title:'新增样品',select:'产品'},
};
function fieldState(){
 const dialog=[...document.querySelectorAll('[role=dialog]')].find(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden');
 if(!dialog)return null;
 const options={},fields={};
 for(const e of dialog.querySelectorAll('input:not([type=hidden]),textarea')){
  const name=e.getAttribute('aria-label')||e.closest('label')?.querySelector(':scope > span')?.textContent||e.closest('label')?.innerText;
  if(!name)continue;
  if(e.matches('[role=combobox]')){
   const root=e.closest('.ant-select');
   options[name.trim()]={value:root?.querySelector('.ant-select-content')?.innerText.trim(),empty:!!root?.querySelector('.ant-select-placeholder')};
  }else{
   fields[name.trim()]=e.value;
  }
 }
 return {title:dialog.querySelector('.ant-modal-title')?.innerText,fields,options};
}
async function seek(control,size){
 for(let attempt=0;attempt<6;attempt++){
  const g=await page.evaluate(q=>{
   const e=q.startsWith('xpath=')?document.evaluate(q.slice(6),document,null,XPathResult.FIRST_ORDERED_NODE_TYPE,null).singleNodeValue:document.querySelector(q);
   if(!e)return null;
   const b=e.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2;
   return {x,y,hit:e.contains(document.elementFromPoint(x,y))};
  },control);
  if(!g)throw Error('缺已观察控件 '+control);
  if(g.hit&&g.y>110&&g.y<Math.min(size[1]-80,560))return;
  const at=Math.min(size[1]*.46,480);
  await page.mouse.move(Math.round(size[0]*.48),Math.round(at),{label:'定位当前表单可滚动区'});
  await page.mouse.wheel(0,Math.round(g.y-at),{label:'滚动定位目标字段'});await idle();
 }
}
function selectField(name){return modal+' input[role=combobox][aria-label='+JSON.stringify(name)+']';}
async function choose(name,code,size){
 const field=selectField(name);
 const existing=await page.evaluate(q=>!!document.querySelector(q),field);
 if(!existing)throw Error('缺当前关联字段 '+name);
 await seek(field,size);
 await click(field,'打开当前草稿的关联选择');
 await page.snapshot();await page.fill(field,code);
 const option='.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option';
 await page.waitForFunction(({option,code})=>[...document.querySelectorAll(option)].some(x=>x.innerText.includes(code)),{option,code},{timeout:6500});
 const index=await page.evaluate(({option,code})=>[...document.querySelectorAll(option)].findIndex(x=>x.innerText.includes(code)&&x.getAttribute('aria-disabled')!=='true'),{option,code});
 if(index<0)throw Error('缺可选样本 '+code);
 await click(option+' >> nth='+index,'按编号选择已存在的业务资料',true);
}
async function clear(name,size){
 const wrapper=modal+' .ant-select:has(input[aria-label='+JSON.stringify(name)+'])';
 await seek(wrapper,size);
 await page.snapshot();await page.hover(wrapper,{label:'定位关联选择的清空操作'});await idle();
 await click(wrapper+' .ant-select-clear','清空关联及其自动回填值',true);
}
async function inputNamed(name,value,size){
 const selector='xpath=//*[@role="dialog"]//label[normalize-space(.)='+JSON.stringify(name)+']//input[not(@role) and not(@readonly)]';
 await seek(selector,size);
 await page.snapshot();await page.fill(selector,value);await idle();
}
async function closeForm(title){
 const current=await page.evaluate(fieldState);
 if(!current)return;
 if(current.title!==title)throw Error('关闭动作仅适用于本轮草稿');
 await click(modal+' button[type=button][aria-label="Close"]','关闭未保存草稿');
 await page.waitForSelector(modal,{state:'hidden',timeout:4500});
 await ready(page);await noDialog(page);
}
async function orgContrast(size,key){
 const selector='.organization-search input';
 await page.snapshot();await page.fill(selector,'');await idle();
 const measure=await page.evaluate(q=>{
  const input=document.querySelector(q);
  if(!input||input.disabled||input.value)return null;
  const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
  function rgba(color){
   ctx.clearRect(0,0,1,1);ctx.fillStyle=color;ctx.fillRect(0,0,1,1);
   const [r,g,b,a]=ctx.getImageData(0,0,1,1).data;
   return [r,g,b,a/255];
  }
  const style=getComputedStyle(input,'::placeholder');
  const fg=rgba(style.color);
  fg[3]*=Number(style.opacity);
  const backgrounds=[];
  for(let node=input;node;node=node.parentElement){
   const s=getComputedStyle(node);
   if(s.backgroundImage!=='none')throw Error('背景为渐变，不能套用纯色算法');
   const bg=rgba(s.backgroundColor);backgrounds.unshift(bg);
   if(bg[3]>=.999)break;
  }
  const compose=(f,b)=>f.slice(0,3).map((x,i)=>x*f[3]+b[i]*(1-f[3]));
  const bg=backgrounds.reduce((b,f)=>compose(f,b),[255,255,255]);
  const lum=c=>c.reduce((n,x,i)=>{const y=x/255;return n+[.2126,.7152,.0722][i]*(y<=.04045?y/12.92:((y+.055)/1.055)**2.4);},0);
  const f=lum(compose(fg,bg)),b=lum(bg);
  return {cssColor:style.color,opacity:style.opacity,background:bg.map(Math.round),ratio:Math.round((Math.max(f,b)+.05)/(Math.min(f,b)+.05)*100)/100,text:input.placeholder};
 },selector);
 await seek(selector,size);
 return {measure,shot:await screenshot(key+'-contrast')};
}
for(const route of routes)for(const view of screens){
 const old=out.findIndex(r=>r.route===route&&r.view[0]===view[0]);
 if(old>=0&&out[old].build===build&&!out[old].error)continue;
 const r={route,view,build};
 const key=slug(route)+'-retest-'+view[0];
 const config=texts[route];
 try{
  await resize(view);await nav(route,true);
  if(!config){Object.assign(r,await orgContrast(view,key));continue;}
  await noDialog(page);
  await click('xpath=//section[contains(@class,"react-workspace")]//button[@type="button" and normalize-space(.)='+JSON.stringify(config.title)+']','打开明确的未保存草稿',true);
  const read=()=>page.evaluate(fieldState);
  r.initial=await read();
  if(r.initial?.title!==config.title)throw Error('当前业务弹窗不匹配');
  if(route==='/finance/receipts'){
   await choose(config.select,'UIQA-ACC-P03',view);
   r.selected=await read();
   await choose(config.select,'UI261114-C01',view);
   r.switched=await read();r.switchShot=await screenshot(key+'-switch');
   await clear(config.select,view);
   r.cleared=await read();r.clearShot=await screenshot(key+'-clear');
   await inputNamed('付款人','UIQA 未保存第三方付款人',view);
   await choose(config.select,'UIQA-ACC-P03',view);await clear(config.select,view);
   r.manual=await read();r.manualShot=await screenshot(key+'-manual');
  }else if(route==='/sample/requests'){
   await choose(config.select,'QT-A33KVZ',view);
   r.selected=await read();r.selectShot=await screenshot(key+'-select');
   await clear(config.select,view);
   r.cleared=await read();r.clearShot=await screenshot(key+'-clear');
   await choose(config.select,'QT-A33KVZ',view);
   await choose('打样客户','UI261114-C01',view);await clear(config.select,view);
   r.manual=await read();r.manualShot=await screenshot(key+'-manual');
  }else{
   await choose(config.select,'UIQA-20261117-05-P17',view);
   r.selected=await read();r.selectShot=await screenshot(key+'-select');
   await clear(config.select,view);
   r.cleared=await read();r.clearShot=await screenshot(key+'-clear');
   await inputNamed('单位','UIQA-unit',view);
   await choose(config.select,'UIQA-20261117-05-P17',view);await clear(config.select,view);
   r.manual=await read();
   await seek('xpath=//*[@role="dialog"]//label[normalize-space(.)="单位"]//input',view);
   r.manualShot=await screenshot(key+'-manual');
  }
 }catch(error){r.error=String(error).slice(0,280);if(new URL(await page.url()).pathname==='/login')throw error;}
 finally{
  if(config){
   try{await closeForm(config.title);}catch(error){r.closeError=String(error).slice(0,180);await page.reload();await ready(page);}
  }
  if(old===-1)out.push(r);else out[old]=r;
  await fs.writeFile(file,JSON.stringify(out,null,2)+'\n');
  console.log(route,view[0],r.error||r.closeError||'captured');
 }
}
await page.cdp('Emulation.clearDeviceMetricsOverride');
