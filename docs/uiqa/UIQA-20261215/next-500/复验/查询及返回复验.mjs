const fs=await import('node:fs/promises');
const root='/Users/dev/Documents/新裴贸易/docs/uiqa';
const dir=root+'/UIQA-20261215/next-500/复验';
const {ready,menu,noDialog,financeHome}=await import(root+'/UIQA-20261209/read-only-session.mjs');
const space=(await listTaskSpaces()).find(x=>x.name==='新裴贸易 三批验收续检');
const task=space.ownership==='user'?await claimTaskSpace(space.name):await useTaskSpace(space.name);
const page=task.page('p1');
const targets=JSON.parse(await fs.readFile(dir+'/../覆盖矩阵.json'));
const screens=[[1440,900],[1280,720],[390,844]];
const work='.react-workspace';
const slug=r=>r==='/'?'dashboard':r.slice(1).replaceAll('/','-');
const comboPopup='.ant-select-dropdown:not(.ant-select-dropdown-hidden)';
await page.goto('http://localhost:8080/');await ready(page);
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
function inspect(scope){
 const dialog=[...document.querySelectorAll('[role=dialog]')].find(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden');
 const root=scope==='dialog'?dialog||document.querySelector('.react-workspace'):document.querySelector('.react-workspace');
 if(!root)throw Error('工作区未显示');
 const visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
 const text=e=>e?.innerText?.replace(/\s+/g,' ').trim()||'';
 const name=e=>e?.getAttribute('aria-label')||e?.getAttribute('title')||text(e)||e?.placeholder||e?.type||'';
 const bounds=e=>{
  const x=e.getBoundingClientRect();
  return [x.left,x.top,x.width,x.height].map(n=>Math.round(n*10)/10);
 };
 function path(e){
  const out=[];
  while(e&&e.tagName!=='HTML'){
   const siblings=[...e.parentElement.children].filter(x=>x.tagName===e.tagName);
   out.unshift(e.tagName.toLowerCase()+'['+(siblings.indexOf(e)+1)+']');e=e.parentElement;
  }
  return 'xpath=/html/'+out.join('/');
 }
 const forms=[...root.querySelectorAll('form.inline-filters,form[aria-label="财务报表筛选"],.dashboard-todo-toolbar')].filter(visible).map(e=>{
  const widgets=[...e.querySelectorAll('.ant-select input[role=combobox],select,input:not(.ant-select-input):not([type=hidden]),button,.ant-picker')].filter(visible).map(x=>({
   q:path(x), kind:x.getAttribute('role')||x.type||x.tagName,
   label:name(x), owner:text(x.closest('label')).slice(0,95),
   disabled:!!(x.disabled||x.closest('.ant-select-disabled,.ant-picker-disabled,[disabled]')),
   val:x.closest('.ant-select')?.querySelector('.ant-select-content')?.innerText||x.value||'',
   id:x.id||'', b:bounds(x), cls:String(x.className).slice(0,75)
  }));
  return {q:path(e),title:text(e.closest('section')?.querySelector('h2,h3,.panel-title')).slice(0,100),widgets};
 });
 const tableRoots=[...root.querySelectorAll('.ant-table-wrapper,table')].filter(e=>visible(e)&&(e.classList.contains('ant-table-wrapper')||!e.closest('.ant-table-wrapper')));
 const tables=tableRoots.map((e,i)=>{
  const rows=[...e.querySelectorAll('tbody tr')].filter(r=>visible(r)&&!r.matches('.ant-table-measure-row,.ant-table-placeholder'));
  const head=[...e.querySelectorAll('thead th')].filter(visible);
  const host=e.querySelector('.ant-table-body,.ant-table-content')||e;
  const pager=e.querySelector('.ant-pagination');
  const select=pager?.querySelector('input[role=combobox]');
  const next=pager?.querySelector('.ant-pagination-next');
  const pre=pager?.querySelector('.ant-pagination-prev');
  return {i,q:path(e),head:head.map(text),rows:rows.length,first:text(rows[0]),last:text(rows.at(-1)),empty:text(e.querySelector('.ant-empty-description,.ant-table-placeholder')),selected:text(pager?.querySelector('.ant-pagination-item-active')),pager:text(pager),
   pageSize:select?{q:path(select),selected:text(select.closest('.ant-select')?.querySelector('.ant-select-content'))}:null,
   next:next?{q:path(next),disabled:next.getAttribute('aria-disabled')==='true'||next.classList.contains('ant-pagination-disabled')}:null,
   prev:pre?{q:path(pre),disabled:pre.getAttribute('aria-disabled')==='true'||pre.classList.contains('ant-pagination-disabled')}:null,
   sorts:head.filter(x=>x.matches('.ant-table-column-has-sorters')).map(x=>({q:path(x),text:text(x),state:x.getAttribute('aria-sort')})),
   viewportClip:bounds(host),end:rows.length?bounds(rows.at(-1).lastElementChild):null,
   x:[host.scrollLeft,host.scrollWidth-host.clientWidth],y:[host.scrollTop,host.scrollHeight-host.clientHeight]};
 });
 const buttons=[...root.querySelectorAll('button')].filter(visible).map(e=>({text:name(e),type:e.type,cls:String(e.className).slice(0,75),q:path(e),disabled:e.disabled,b:bounds(e),table:!!e.closest('table')}));
 const selections=[...root.querySelectorAll('input[type=checkbox],input[type=radio],button[role=switch]')].filter(visible).slice(0,80).map(e=>{
  const label=e.closest('label');
  return {kind:e.type||e.getAttribute('role'),text:text(label)||name(e),b:bounds(e),target:label?bounds(label):bounds(e),checked:e.checked??e.getAttribute('aria-checked'),disabled:e.disabled};
 });
 const sampleCells=[...root.querySelectorAll('tbody td')].filter(visible).slice(0,380).map(e=>{
  const s=text(e);
  if(!s||s.length>160)return null;
  const r=document.createRange();
  r.selectNodeContents(e);
  const ys=[...r.getClientRects()].filter(b=>b.height&&b.width).map(b=>Math.round(b.top));
  return {text:s,lines:[...new Set(ys)].length,ellipsis:e.scrollWidth>e.clientWidth+2,title:e.title||e.querySelector('[title]')?.title||''};
 }).filter(Boolean);
 const keyRows=[...root.querySelectorAll('tr[data-row-key]')].filter(r=>visible(r)&&!r.matches('.ant-table-measure-row')).slice(0,35).map(r=>({key:r.getAttribute('data-row-key'),cells:[...r.cells].map(text),view:[...r.querySelectorAll('button[type=button]')].find(x=>['查看详情','查看'].includes(text(x))&&!x.disabled)?.innerText.trim()}));
 const active=document.activeElement,focusStyle=active?getComputedStyle(active):null;
 return {view:[innerWidth,innerHeight],path:location.pathname+location.search,title:text(document.querySelector('h1')),menu:[...document.querySelectorAll('aside .nav-link.active')].map(text),
   body:text(root).slice(0,4800),width:document.documentElement.scrollWidth,
   headings:[...root.querySelectorAll('h1,h2,h3,.panel-title,.form-divider')].filter(visible).map(e=>({text:text(e).slice(0,130),b:bounds(e)})).slice(0,35),
   metrics:[...root.querySelectorAll('.summary-strip,.finance-receipt-strip,.summary-card,[class*=metric-label]')].filter(visible).map(text).slice(0,18),
   forms,tables,buttons,selections,sampleCells,keyRows,
   focus:active?{name:name(active),tag:active.tagName,type:active.type,b:bounds(active),class:String(active.className).slice(0,80),outline:focusStyle.outline,shadow:focusStyle.boxShadow}:null};
}
const endpoints={
 '/masterdata/suppliers':'/masterdata/suppliers',
 '/masterdata/customers':'/masterdata/customers',
 '/masterdata/partners':'/masterdata/partners',
 '/sales/quotations':'/sales/quotations',
 '/sales/shipments':'/sales/shipments',
 '/purchase/inquiries':'/purchase/inquiries',
 '/purchase/invoice-notices':'/purchase/invoice-notices',
 '/quality/inspections':'/quality/inspections',
 '/quality/tasks':'/quality/inspections',
 '/sample/deliveries':'/sample/deliveries',
 '/warehouse/inbound-plans':'/warehouse/inbound-plans',
 '/warehouse/outbound-plans':'/warehouse/outbound-plans',
 '/warehouse/stocktakes':'/warehouse/stocktakes',
 '/finance/receipts':'/finance/receipts',
 '/finance/payments':'/finance/supplier-invoices',
 '/finance/fees':'/finance/partner-fee-invoices',
 '/finance/misc':'/finance/misc-fee-items',
 '/finance/settlement':'/finance/settlements',
 '/finance/reimbursements':'/finance/reimbursements',
 '/finance/tax':'/finance/verification-documents',
 '/finance/port-data':'/finance/customs-declaration-records',
};
const finance=['/finance/receipts','/finance/fees','/finance/tax','/finance/misc','/finance/settlement','/finance/reimbursements','/finance/port-data'];
const navigation=['/masterdata/suppliers','/masterdata/customers','/masterdata/partners','/sales/quotations','/sales/shipments','/purchase/inquiries','/purchase/invoice-notices','/quality/inspections','/quality/tasks','/sample/deliveries','/warehouse/inbound-plans','/warehouse/outbound-plans'];
const targetRoutes=[...navigation,...finance];
await fs.writeFile(dir+'/构建.json',JSON.stringify({build})+'\n');
const noMatch='UIQA-NO-MATCH-20261215-594';
const file=dir+'/查询恢复补验实测.json';
const outcomes=await fs.readFile(file,'utf8').then(JSON.parse,()=>[]);
async function observe(){
 return page.evaluate(inspect,'list');
}
function searchControls(view){
 const label=s=>(s||'').replace(/\s/g,'');
 const isQuery=x=>!x.disabled&&/^(查询|搜索)(商品|订单|客户|供应商|合作伙伴)?$/.test(label(x.label));
 const isText=x=>!x.disabled&&['text','search'].includes(x.kind)&&/搜索|关键字|关键词|查询|报关单号/.test(x.owner||x.label);
 const form=view.forms.find(f=>f.widgets.some(isQuery)&&f.widgets.some(isText));
 if(!form)return null;
 return [form.widgets.find(isText).q,form.widgets.find(isQuery).q];
}
function state(snapshot){
 const data=snapshot.tables.map(t=>({head:t.head,count:t.rows,empty:t.empty,first:t.first,pager:t.pager}));
 return {data,metrics:snapshot.metrics,content:snapshot.body,rows:snapshot.keyRows.map(x=>x.cells),buttons:snapshot.buttons.filter(b=>['重试','清空筛选'].includes(b.text.replace(/\s/g,''))&&b.type==='button'&&!b.disabled).map(b=>[b.text.replace(/\s/g,''),b.q])};
}
async function search(snapshot,value,label){
 const actions=searchControls(snapshot);
 if(!actions)throw Error('没有可核对的查询输入与按钮');
 const [input,button]=actions;
 await page.snapshot();await page.fill(input,value);await idle();await click(button,label,true);
 return observe();
}
async function onlyButton(snapshot,label){
 const buttons=state(snapshot).buttons.filter(b=>b[0]===label);
 if(buttons.length!==1)return null;
 return buttons[0][1];
}
for(const route of targetRoutes)for(const view of screens){
 const old=outcomes.findIndex(r=>r.route===route&&r.view[0]===view[0]);
 if(old>=0&&outcomes[old].build===build&&!outcomes[old].error&&(navigation.includes(route)?outcomes[old].flow?.restored:outcomes[old].retried))continue;
 const r={route,view,build};
 const tag=slug(route)+'-query-recovery-'+view[0];
 try{
  await resize(view);await nav(route);
  if(finance.includes(route))await page.reload();
  await ready(page);
  const baseline=await observe();
  r.baseline=state(baseline);
  if(!searchControls(baseline)){r.limited='当前模块未命中已核对的搜索和查询控件组合';continue;}
  const number=baseline.keyRows[0]?.cells.find(x=>/^[A-Z][A-Z\d]{1,8}-[A-Z0-9-]+$/.test(x));
  if(!number){r.limited='没有可核对的现存业务编号';continue;}
  r.sample=number;
  const matched=await search(baseline,number,'按已存在业务编号查询');
  r.matched=state(matched);
  if(!r.matched.rows.some(cells=>cells.includes(number))){r.limited='查询未返回原匹配编号，暂不据此模拟失败';continue;}
  let currentMatch=matched;
  if(navigation.includes(route)){
   const row=matched.keyRows.find(item=>item.cells.includes(number)&&['查看','查看详情'].includes(item.view));
   if(row?.key){
    const entry='xpath=//tr[@data-row-key='+JSON.stringify(row.key)+']//button[@type="button" and normalize-space(.)='+JSON.stringify(row.view)+']';
    const exists=await page.evaluate(q=>document.evaluate(q.slice(6),document,null,XPathResult.ORDERED_NODE_SNAPSHOT_TYPE,null).snapshotLength,entry);
    if(exists===1){
     const flow={matchShot:await screenshot(tag+'-flow-search'),source:matched.path};
     await click(entry,'从命中的原记录打开只读详情',true);
     const details=await page.evaluate(()=>{
      const modal=[...document.querySelectorAll('[role=dialog]')].find(x=>x.getClientRects().length&&getComputedStyle(x).visibility!=='hidden');
      return {path:location.pathname,modal:!!modal,body:(modal||document.querySelector('.react-workspace'))?.innerText.slice(0,7200)||''};
     });
     flow.details=details;
     if(details.modal){
      await click('[role=dialog] button[type=button][aria-label=Close]','关闭当前只读详情',true);
      await page.waitForSelector('[role=dialog]',{state:'hidden',timeout:3500});
     }else{
      const back='xpath=//section[contains(@class,"react-workspace")]//button[@type="button" and translate(normalize-space(.)," ","")="返回列表"]';
      const count=await page.evaluate(q=>document.evaluate(q.slice(6),document,null,XPathResult.ORDERED_NODE_SNAPSHOT_TYPE,null).snapshotLength,back);
      if(count===1)await click(back,'通过详情返回按钮回到原查询',true);
      else await nav(route,true);
     }
     currentMatch=await observe();
     flow.returnPath=currentMatch.path;flow.backShot=await screenshot(tag+'-flow-return');
     flow.restored=currentMatch.path===matched.path&&currentMatch.keyRows.filter(item=>item.cells.includes(number)).length===1;
     flow.matchedDetail=details.body.includes(number)&&(details.modal||details.path!==route);
     r.flow=flow;
    }
   }
  }
  if(navigation.includes(route))continue;
  const empty=await search(currentMatch,noMatch,'查询不存在的测试关键词');
  r.empty=state(empty);
  const path='http://localhost:8080/api/v1'+endpoints[route];
  const verified=await page.evaluate(({path,noMatch})=>performance.getEntriesByType('resource').some(e=>{
   if(!['fetch','xmlhttprequest'].includes(e.initiatorType))return false;
   const url=new URL(e.name);
   return url.origin+url.pathname===path&&[...url.searchParams.values()].includes(noMatch);
  }),{path,noMatch});
  if(!verified){r.limited='未见该查询使用已确认的列表 GET';continue;}
  const matchAgain=await search(empty,number,'还原真实业务编号查询');
  r.beforeFailure=state(matchAgain);
  if(!r.beforeFailure.rows.some(cells=>cells.includes(number)))throw Error('缺失败前的可比已有结果');
  try{
   await page.cdp('Network.enable');
   await page.cdp('Network.setBlockedURLs',{urls:[path,path+'?*']});
   const failed=await search(matchAgain,noMatch,'模拟本标签页只读查询失败');
   try{await page.waitForFunction(()=>![...document.querySelectorAll('.ant-message-notice')].some(e=>e.getClientRects().length),undefined,{timeout:4000});}catch{}
   const stable=await observe();
   r.failed=state(stable);
   r.failedShot=await screenshot(tag+'-failed');
  }finally{
   await page.cdp('Network.setBlockedURLs',{urls:[]});
   await page.cdp('Network.disable');
  }
  const current=await observe();
  const retry=await onlyButton(current,'重试');
  const retried=retry?(await click(retry,'按现有失败提示重试原只读查询',true),await observe()):null;
  if(retried){
   r.retried=state(retried);
   r.retryShot=await screenshot(tag+'-retried');
  }
  const reset=await onlyButton(retried||current,'清空筛选');
  if(reset){await click(reset,'通过空态入口清空查询条件',true);r.restored=state(await observe());}
  else r.restored=state(await search(retried||current,'','清除条件恢复原列表'));
 }catch(error){r.error=String(error).slice(0,220);if(new URL(await page.url()).pathname==='/login')throw error;}
 finally{
  if(old<0)outcomes.push(r);else outcomes[old]=r;
  await fs.writeFile(file,JSON.stringify(outcomes,null,2)+'\n');
  await fs.appendFile(dir+'/采证进度.log',JSON.stringify({step:'query-recovery',route,view,failed:!!r.failed,limited:r.limited,error:r.error})+'\n');
 }
}
await page.cdp('Emulation.clearDeviceMetricsOverride');
console.log(build,outcomes.length);
