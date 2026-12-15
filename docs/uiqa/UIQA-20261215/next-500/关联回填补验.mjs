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
const spec=[
 {route:'/sample/records',opener:'新增样品',title:'新增样品',product:'产品',customer:'客户',supplier:'供应商',invoice:false},
 {route:'/purchase/invoice-notices',opener:'生成开票通知',title:'从报关单证生成开票通知',product:'商品',supplier:'供应商',contract:'采购合同号',invoice:true},
];
const out=dir+'/关联回填实测.json';
const records=await fs.readFile(out,'utf8').then(JSON.parse,()=>[]);
const dialog='[role=dialog]';
const shownOptions='.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option';
function fields({s,field}){
 const d=[...document.querySelectorAll('[role=dialog]')].filter(e=>e.getClientRects().length).find(e=>e.querySelector('.ant-modal-title')?.innerText.trim()===s.title);
 if(!d)return null;
 const widget=name=>[...d.querySelectorAll('input[role=combobox]')].find(x=>x.getAttribute('aria-label')===name);
 const selection=name=>{
  const box=widget(name)?.closest('.ant-select');
  return box?{text:box.querySelector('.ant-select-content')?.innerText.trim(),empty:!!box.querySelector('.ant-select-placeholder')}:null;
 };
 const unit=s.invoice?d.querySelector('#purchase-invoice-unit-a'):[...d.querySelectorAll('input')].find(x=>x.getAttribute('aria-label')==='单位'||x.closest('label')?.innerText.trim()==='单位');
 return {title:d.querySelector('.ant-modal-title')?.innerText.trim(),product:selection(s.product),customer:selection(s.customer),supplier:selection(s.supplier),contract:selection(s.contract),unit:unit?.value,field:selection(field)};
}
async function reveal(q,view){
 for(let attempt=0;attempt<5;attempt++){
  const measurement=await page.evaluate(q=>{
   const el=document.evaluate(q.slice(6),document,null,XPathResult.FIRST_ORDERED_NODE_TYPE,null).singleNodeValue;
   if(!el)return null;
   const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
   const target=document.elementFromPoint(x,y);
   return {x,y,hit:!!target&&el.contains(target)};
  },q);
  if(!measurement)throw Error('对应的受控选择器没有渲染');
  if(measurement.hit&&measurement.y>110&&measurement.y<Math.min(view[1]-110,630))return;
  const center=Math.round(view[1]*.42);
  await page.mouse.move(Math.round(view[0]*.47),center,{label:'定位草稿内部可滚动区域'});
  await page.mouse.wheel(0,Math.round(measurement.y-center),{label:'滚动到已核对的关联控件'});await idle();
 }
}
function widget(name){
 return 'xpath=(//*[@role="dialog"]//input[@role="combobox" and @aria-label='+JSON.stringify(name)+'])[1]';
}
async function choose(s,name,number,view){
 const q=widget(name);
 const n=await page.evaluate(name=>document.querySelectorAll('[role=dialog] input[role=combobox][aria-label='+JSON.stringify(name)+']').length,name);
 if(n!==(s.invoice?2:1))throw Error('同名关联控件数量与已核对的供应商区块不符');
 await reveal(q,view);
 await click(q,'打开当前未保存行的业务关联控件');
 await page.snapshot();await page.fill(q,number);
 await page.waitForFunction(({shownOptions,number})=>[...document.querySelectorAll(shownOptions)].some(x=>x.innerText.includes(number)),{shownOptions,number},{timeout:5300});
 const item=await page.evaluate(({shownOptions,number})=>[...document.querySelectorAll(shownOptions)].findIndex(e=>e.innerText.includes(number)&&e.getAttribute('aria-disabled')!=='true'),{shownOptions,number});
 if(item<0)throw Error('缺真实的销售或采购资料样本 '+number);
 await click(shownOptions+' >> nth='+item,'按业务编号选中已存在资料',true);
 return page.evaluate(fields,{s,field:name});
}
for(const s of spec)for(const view of screens){
 const prior=records.findIndex(r=>r.route===s.route&&r.view[0]===view[0]);
 if(prior>=0&&!records[prior].error)continue;
 const r={route:s.route,view,build};
 const key=slug(s.route)+'-draft-link-'+view[0];
 try{
  await resize(view);await nav(s.route,true);await noDialog(page);
  const opener='xpath=//section[contains(@class,"react-workspace")]//button[@type="button" and normalize-space(.)='+JSON.stringify(s.opener)+']';
  await click(opener,'打开明确的关联资料补验草稿',true);
  r.initial=await page.evaluate(fields,{s,field:s.product});
  if(r.initial?.title!==s.title)throw Error('草稿标题不匹配');
  if(s.contract){
   r.supplier=await choose(s,s.supplier,'QA261112-S01',view);
   r.contract=await choose(s,s.contract,'PC-HR36RU',view);
  }
  r.first=await choose(s,s.product,'UIQA-ACC-01',view);
  r.second=await choose(s,s.product,'UIQA-20261117-05-P17',view);
  if(s.invoice){
   const q=widget(s.product)+'/ancestor::div[contains(concat(" ",normalize-space(@class)," ")," ant-select ")][1]';
   await reveal(q,view);await page.snapshot();await page.hover(q,{label:'定位商品字段清空按钮'});await idle();
   r.secondShot=await screenshot(key+'-switched');
   await click(q+'//*[contains(concat(" ",normalize-space(@class)," ")," ant-select-clear ")]','仅清空供应商 A 草稿的商品关联',true);
   r.cleared=await page.evaluate(fields,{s,field:s.product});
   r.clearShot=await screenshot(key+'-cleared');
   const unit='xpath=//*[@id="purchase-invoice-unit-a"]';
   await reveal(unit,view);
   r.unitShot=await screenshot(key+'-unit');
  }else{
   r.secondShot=await screenshot(key+'-switched');
   r.customer=await choose(s,s.customer,'QA261112-C01',view);
   r.customerShot=await screenshot(key+'-customer');
   r.supplier=await choose(s,s.supplier,'QA261112-S01',view);
   r.supplierShot=await screenshot(key+'-supplier');
  }
 }catch(error){r.error=String(error).slice(0,240);if(new URL(await page.url()).pathname==='/login')throw error;}
 finally{
  if(await page.evaluate(()=>[...document.querySelectorAll('[role=dialog]')].some(e=>e.getClientRects().length))){
   await page.keyboard.press('Escape');await idle();
   if(await page.evaluate(fields,{s,field:s.product})){await page.keyboard.press('Escape');await idle();}
   try{await noDialog(page);}catch{await page.reload();await ready(page);}
  }
  if(prior<0)records.push(r);else records[prior]=r;
  await fs.writeFile(out,JSON.stringify(records,null,2)+'\n');
  await fs.appendFile(dir+'/采证进度.log',JSON.stringify({step:'draft-link-final',route:s.route,view,error:r.error})+'\n');
 }
}
await page.cdp('Emulation.clearDeviceMetricsOverride');
console.log(build,records.length);
