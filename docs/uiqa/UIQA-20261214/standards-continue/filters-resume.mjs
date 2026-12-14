const t=await useTaskSpace('新裴贸易 三批验收续检');
const p=t.page('p1');
await p.cdp('Page.bringToFront');
const fs=await import('node:fs/promises');
const dir='/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261214/standards-continue';
const {ready,menu,noDialog,financeHome}=await import('/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261209/read-only-session.mjs');
const targets=JSON.parse(await fs.readFile(dir+'/覆盖矩阵.json','utf8'));
const routes=[...new Set(targets.map(x=>x.route))];
// These exact openers only show a form. Modal submit/confirmation buttons are excluded.
const openers={
 '/masterdata/products':['新增商品'],
 '/masterdata/suppliers':['新增供应商'],
 '/masterdata/customers':['新增客户'],
 '/masterdata/partners':['新增合作伙伴'],
 '/masterdata/document-parties':['新增单证资料'],
 '/sales/contracts':['新增出口合同'],
 '/purchase/contracts':['新增采购合同'],
 '/sales/quotations':['新增出口报价'],
 '/sales/shipments':['生成/审批出货明细','生成出货明细'],
 '/purchase/inquiries':['新增询价'],
 '/purchase/invoice-notices':['生成开票通知'],
 '/quality/inspections':['新建 QC 任务','新增 QC 任务'],
 '/purchase/followup':['配置/生成'],
 '/sample/records':['新增样品'],
 '/sample/requests':['新增打样单'],
 '/sample/deliveries':['新增寄样单'],
 '/warehouse/inbound-orders':['生成/审批入库单'],
 '/warehouse/inbound-plans':['生成/排库位'],
 '/warehouse/outbound-plans':['生成/排库位'],
 '/warehouse/outbound-orders':['生成/审批出库单'],
 '/warehouse/stocktakes':['新建盘点单'],
 '/finance/receipts':['水单录入'],
 '/finance/payments':['发票登记'],
 '/finance/fees':['发票登记'],
 '/finance/misc':['新增杂费'],
 '/finance/settlement':['新增结算'],
 '/finance/reimbursements':['新增报销'],
};
const results=JSON.parse(await fs.readFile(dir+'/筛选实测.json','utf8'));
const filterRoutes=['/masterdata/document-parties','/masterdata/products','/masterdata/suppliers','/masterdata/customers','/warehouse/inbound-plans','/warehouse/outbound-plans','/finance/port-data','/finance/misc','/finance/settlement','/system/mcp'];
const slug=route=>route.slice(1).replaceAll('/','-')||'dashboard';
const xpathText=text=>JSON.stringify(text);
async function save(){await fs.writeFile(dir+'/筛选实测.json',JSON.stringify(results,null,2)+'\n');}
async function shot(id){const f='screenshots/'+id+'.png';await p.screenshot({path:dir+'/'+f});return f;}
async function nav(route){
 await ready(p);await noDialog(p);
 if(route==='/finance')return financeHome(p);
 if(route.startsWith('/workspace/')){
  await nav('/');
  const name={'/workspace/todos':'待办','/workspace/schedules':'今日日程','/workspace/notifications':'未读消息','/workspace/announcements':'公告'}[route];
  await p.snapshot();await p.click('xpath=//section[contains(@class,"react-workspace")]//button[@type="button" and starts-with(normalize-space(.),'+xpathText(name)+')]',{label:'打开工作台只读列表'});
  await ready(p);return;
 }
 const q='aside a[href='+JSON.stringify(route)+']';await menu(p);
 const groups=await p.evaluate(q=>{const a=document.querySelector(q),g=[];if(!a)throw Error('缺菜单入口');for(let e=a.parentElement;e;e=e.parentElement)if(e.tagName==='DETAILS'&&!e.open)g.unshift(e.querySelector(':scope > summary').textContent.trim());return g;},q);
 for(const g of groups){await p.snapshot();await p.click('xpath=//aside//summary[normalize-space(.)='+xpathText(g)+']',{label:'展开业务导航'});await ready(p);}
 await menu(p);await p.snapshot();
 await p.click(q,{label:'打开业务验收页面'});await ready(p);
}
function listControls(){
 const q='form.inline-filters input[role=combobox],form.inline-filters select,.dashboard-todo-toolbar input[role=combobox]';
 const vis=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
 const elements=[...document.querySelectorAll(q)];
 return elements.map((e,i)=>({i,tag:e.tagName,id:e.id,disabled:e.disabled,
  shown:vis(e),name:e.getAttribute('aria-label')||e.closest('label')?.innerText.trim().split('\n')[0]||e.id,
  selected:e.closest('.ant-select')?.querySelector('.ant-select-content')?.innerText||e.selectedOptions?.[0]?.innerText||'',
  values:[...e.options??[]].map(o=>({label:o.innerText,value:o.value,disabled:o.disabled})),
  value:e.value})).filter(e=>e.shown&&!e.disabled);
}
function dropdown(){
 const nodes=[...document.querySelectorAll('.ant-select-dropdown')];
 const visible=nodes.find(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden');
 if(!visible)return null;
 return {rect:visible.getBoundingClientRect().toJSON(),text:visible.innerText.slice(0,400),options:[...visible.querySelectorAll('.ant-select-item-option')].map((e,i)=>({i,text:e.innerText,title:e.title,selected:e.classList.contains('ant-select-item-option-selected'),disabled:e.classList.contains('ant-select-item-option-disabled')||e.getAttribute('aria-disabled')==='true'}))};
}
const controlSelector='form.inline-filters input[role=combobox],form.inline-filters select,.dashboard-todo-toolbar input[role=combobox]';
function tables(){
 const root=document.querySelector('.react-workspace');
 const rect=e=>e.getBoundingClientRect().toJSON();
 const shown=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
 const found=[...root.querySelectorAll('table')].filter(shown);
 return found.map((t,i)=>{
  let host=t.parentElement;
  while(host&&host!==root&&!['auto','scroll'].includes(getComputedStyle(host).overflowX))host=host.parentElement;
  const rows=[...t.querySelectorAll('tbody tr[data-row-key]')].filter(shown);
  const last=t.querySelector('thead tr:last-child th:last-child');
  const lastCell=rows.at(-1)?.lastElementChild;
  return {i,heading:last?.innerText,rect:rect(t),width:innerWidth,over:document.documentElement.scrollWidth>innerWidth+1,rows:rows.length,first:rows[0]?.innerText.slice(0,200),last:rows.at(-1)?.innerText.slice(0,200),tail:lastCell?rect(lastCell):null,head:last?rect(last):null,host:host&&host!==root?{rect:rect(host),left:host.scrollLeft,max:host.scrollWidth-host.clientWidth}:null};
 });
}
async function verifyTables(route,w,h){
 const tableResults=[];
 const before=await p.evaluate(tables);
 for(const t of before){
  if(!t.rows)continue;
  try{
   const fresh=(await p.evaluate(tables))[t.i];
   const target=fresh.tail||fresh.rect;
   if(target.bottom>h-25||target.top<110){
    await p.mouse.move(w-18,h/2,{label:'定位页面纵向滚动区'});
    await p.mouse.wheel(0,target.top-145,{label:'滚到表格最后一行'});await ready(p);
   }
   const now=(await p.evaluate(tables))[t.i];
   if(now.host?.max>2){
    const b=now.host.rect;
    await p.mouse.move(Math.min(w-18,b.x+b.width*.45),Math.min(h-20,Math.max(98,b.top+45)),{label:'定位表格局部滚动区'});
    await p.mouse.wheel(now.host.max-now.host.left+25,0,{label:'横向滚到最后一列'});await ready(p);
   }
   const end=(await p.evaluate(tables))[t.i];
   const clip=end.host?.rect||{left:0,right:w,top:0,bottom:h};
   const reached=!!end.tail&&end.tail.bottom<=h+1&&end.tail.top>=60&&end.tail.right<=clip.right+2&&end.tail.left>=clip.left-2&&!end.over&&(end.host?end.host.left>=end.host.max-2:true);
   const evidence=await shot(slug(route)+'-'+w+'-last-'+t.i);
   tableResults.push({start:t,end,reached,shot:evidence});
  }catch(e){tableResults.push({start:t,error:String(e)});}
 }
 return {before,tableResults};
}
async function verify(route,w,h){
 await nav(route);
 const cases=[];
 if(['/masterdata/suppliers','/masterdata/customers'].includes(route)){
  const advanced=await p.evaluate(()=>{const b=document.querySelector('button[aria-label="高级筛选"]');return !!b&&!b.disabled&&!document.querySelector('.react-workspace input[placeholder="国家/地区"]')&&b.getAttribute('aria-expanded')!=='true';});
  if(advanced){await p.snapshot();await p.click('button[aria-label="高级筛选"]',{label:'展开高级筛选条件'});await ready(p);}
 }
 const date= ['/masterdata/suppliers','/masterdata/customers','/masterdata/products'].includes(route)
  ?{selectors:await p.evaluate(()=>[...document.querySelectorAll('.react-workspace form input')].filter(e=>e.getClientRects().length).map(e=>({type:e.type,placeholder:e.placeholder,label:e.closest('label')?.innerText,aria:e.getAttribute('aria-label')}))),shot:await shot(slug(route)+'-'+w+'-date-supplement')}
  :null;
 const available=targets.some(x=>x.route===route&&['C03','C05'].includes(x.id))?await p.evaluate(listControls):[];
 for(const choice of available){
  const target=controlSelector+' >> nth='+choice.i;
  try{
   await p.snapshot({scope:'full_page'});
   if(choice.tag==='SELECT'){
    const next=choice.values.find(o=>o.value!==choice.value&&!o.disabled);
    if(!next){cases.push({choice,blocked:'没有第二个可用选项'});continue;}
    await p.selectOption(target,{value:next.value});await ready(p);
    const selected=(await p.evaluate(listControls)).find(e=>e.i===choice.i);
    await p.selectOption(target,{value:choice.value});await ready(p);
    cases.push({choice,option:next,selected,verified:selected?.value===next.value,native:true});
    continue;
   }
   await p.click(target,{label:'打开列表筛选下拉'});await ready(p);
   const popup=await p.evaluate(dropdown);
   if(!popup){cases.push({choice,blocked:'未观察到下拉'});continue;}
   const contained=popup.rect.top>=-2&&popup.rect.bottom<=h+2&&popup.rect.left>=-2&&popup.rect.right<=w+2;
   let option=popup.options.find(e=>!e.disabled&&!e.selected);
   let searched=null,selected=null,closed=null;
   if(option){
    const searchable=await p.evaluate(i=>{const es=[...document.querySelectorAll('form.inline-filters input[role=combobox],form.inline-filters select,.dashboard-todo-toolbar input[role=combobox]')]; const input=es[i];return input instanceof HTMLInputElement&&!input.readOnly&&!!input.closest('.ant-select-show-search');},choice.i);
    if(searchable){
     const value=option.title||option.text.split('\n')[0];
     if(value&&value.length<=90){
      await p.fill(target,value);await ready(p);
      try{await p.waitForFunction(text=>[...document.querySelectorAll('.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option')].some(e=>e.title===text||e.innerText.startsWith(text)),value,{timeout:3500});}catch{}
      const found=await p.evaluate(dropdown);
      const selectedOption=found?.options.find(e=>!e.disabled&&(e.title===value||e.text.startsWith(value)));
      searched={value,matched:!!selectedOption};
      option=selectedOption;
     }
    }
   }
   if(option){
    await p.snapshot();
    await p.click('.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option >> nth='+option.i,{label:'选择列表查询条件'});
    await ready(p);
    selected=(await p.evaluate(listControls)).find(e=>e.i===choice.i);
    const heading=await p.evaluate(()=>!!document.querySelector('.react-workspace h1')?.getClientRects().length);
    if(heading){await p.snapshot();await p.click('.react-workspace h1',{label:'点击筛选浮层外部'});await ready(p);}
    closed=(await p.evaluate(dropdown))===null;
   }else await p.keyboard.press('Escape');
   cases.push({choice,popup,option,searched,selected,closed,contained,verified:!!selected&&selected.selected!==choice.selected&&closed,shot:!contained?await shot(slug(route)+'-'+w+'-dropdown-'+choice.i):null});
  }catch(e){cases.push({choice,error:String(e)});await p.keyboard.press('Escape');}
 }
 const id=slug(route)+'-'+w+'-filters';
 const picture=await shot(id);
 // Reload the list from its menu href to reset the transient search form.
 await nav(route);
 const tableData=targets.some(x=>x.route===route&&x.id==='C07')?await verifyTables(route,w,h):null;
 let refresh=null;
 if(targets.some(x=>x.route===route&&x.id==='A01')){
  const start=await p.evaluate(()=>({url:location.href,head:document.querySelector('h1')?.innerText,section:document.querySelector('.react-workspace h2')?.innerText}));
  await p.reload();await ready(p);
  const end=await p.evaluate(()=>({url:location.href,head:document.querySelector('h1')?.innerText,section:document.querySelector('.react-workspace h2')?.innerText}));
  refresh={start,end,match:JSON.stringify(start)===JSON.stringify(end),shot:await shot(slug(route)+'-'+w+'-refresh')};
 }
 return {route,viewport:[w,h],available,cases,tableData,refresh,date,shot:picture};
}
for(const [w,h]of[[1440,900],[1280,720],[390,844]]){
 await p.cdp('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});
 for(const route of filterRoutes){
  const index=results.findIndex(x=>x.route===route&&x.viewport[0]===w);
  if(index>=0&&!results[index].error&&!['/masterdata/products','/masterdata/suppliers','/masterdata/customers'].includes(route))continue;
  if(index>=0)results.splice(index,1);
  try{results.push(await verify(route,w,h));}
  catch(e){results.push({route,viewport:[w,h],error:String(e)});console.log('partial',route,w,String(e));}
  await save();console.log('filters',route,w,results.at(-1).cases?.length);
 }
}
console.log((await p.snapshot()).slice(0,280));
