const fs=await import('node:fs/promises');
const root='/Users/dev/Documents/新裴贸易/docs/uiqa';
const dir=root+'/UIQA-20261215/continuation-500/复验';
const {ready,menu,noDialog,financeHome}=await import(root+'/UIQA-20261209/read-only-session.mjs');
const task=await useTaskSpace('新裴贸易 三批验收续检');
const page=task.page('p1');
const screens=[[1440,900],[1280,720],[390,844]];
const work='.react-workspace';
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

const fixtures={
 '/masterdata/document-parties':'UIQA-20261117-05-DP01',
 '/sales/contracts':'EC-5FW46R',
 '/purchase/contracts':'PC-HR36RU',
 '/sample/records':'SM-D45XDB',
 '/sample/requests':'SR-DBJZ85',
 '/warehouse/outbound-orders':'XP-OUT-33A95C',
};
const file=dir+'/详情返回实测.json';
const outcomes=await fs.readFile(file,'utf8').then(JSON.parse,()=>[]);
for(const [route,number] of Object.entries(fixtures))for(const view of screens){
 const old=outcomes.findIndex(x=>x.route===route&&x.view[0]===view[0]);
 if(old>=0&&outcomes[old].build===build&&outcomes[old].passed)continue;
 const r={route,view,number,build};
 const tag=slug(route)+'-return-'+view[0];
 try{
  await resize(view);await page.goto('http://localhost:8080'+route);await ready(page);
  const initial=await observe();
  const matched=await search(initial,number,'按原验收业务编号查询');
  const hit=matched.keyRows.filter(row=>row.cells.includes(number)&&['查看','查看详情'].includes(row.view));
  if(hit.length!==1||new URL(matched.path,'http://localhost:8080').searchParams.get('q')!==number)throw Error('列表查询未返回唯一的原单据');
  r.source={path:matched.path,rows:matched.keyRows.map(row=>row.key),firstTable:matched.tables[0]?.pager};
  r.beforeShot=await screenshot(tag+'-search');
  const entry='xpath=//tr[@data-row-key='+JSON.stringify(hit[0].key)+']//button[@type="button" and normalize-space(.)='+JSON.stringify(hit[0].view)+']';
  await click(entry,'进入筛选命中的单据详情',true);
  r.detail=await page.evaluate(({route,number})=>({path:location.pathname+location.search,same:location.pathname.startsWith(route+'/')&&document.querySelector('.react-workspace')?.innerText.includes(number),returnTo:new URLSearchParams(location.search).get('returnTo')}),{route,number});
  if(!r.detail.same||r.detail.returnTo!==r.source.path)throw Error('详情身份或原列表参数未保持');
  await page.reload();await ready(page);
  r.refresh=await page.evaluate(number=>({path:location.pathname+location.search,same:document.querySelector('.react-workspace')?.innerText.includes(number)}),number);
  if(!r.refresh.same||r.refresh.path!==r.detail.path)throw Error('刷新后未保持同一详情');
  r.detailShot=await screenshot(tag+'-detail');
  const back='xpath=//section[contains(@class,"react-workspace")]//button[@type="button" and translate(normalize-space(.)," ","")="返回列表"]';
  await click(back,'通过原生页面按钮返回列表',true);
  const next=await observe();
  r.returned={path:next.path,rows:next.keyRows.map(row=>row.key),firstTable:next.tables[0]?.pager,input:next.forms.flatMap(f=>f.widgets).find(w=>w.val===number)?.val};
  r.afterShot=await screenshot(tag+'-restored');
  r.passed=r.returned.input===number&&r.returned.path===r.source.path&&r.returned.firstTable===r.source.firstTable&&JSON.stringify(r.returned.rows)===JSON.stringify(r.source.rows);
 }catch(error){r.error=String(error).slice(0,300);}
 finally{
  if(old<0)outcomes.push(r);else outcomes[old]=r;
  await fs.writeFile(file,JSON.stringify(outcomes,null,2)+'\n');
  console.log(r.route,r.view[0],r.passed??false,r.error??'');
 }
}
await page.cdp('Emulation.clearDeviceMetricsOverride');
