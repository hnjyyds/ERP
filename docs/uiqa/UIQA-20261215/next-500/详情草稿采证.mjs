const fs=await import('node:fs/promises');
const root='/Users/dev/Documents/新裴贸易/docs/uiqa';
const dir=root+'/UIQA-20261215/next-500';
const {ready,menu,noDialog,financeHome}=await import(root+'/UIQA-20261209/read-only-session.mjs');
const task=await useTaskSpace('新裴贸易 三批验收续检');
const page=task.page('p1');
const targets=JSON.parse(await fs.readFile(dir+'/覆盖矩阵.json'));
const ref=JSON.parse(await fs.readFile(root+'/UIQA-20261214/acceptance-500/已知入口.json'));
const file=dir+'/详情表单实测.json';
const results=await fs.readFile(file,'utf8').then(JSON.parse,()=>[]);
const screens=[[1440,900],[1280,720],[390,844]];
const slug=r=>r==='/'?'dashboard':r.slice(1).replaceAll('/','-');
const comboPopup='.ant-select-dropdown:not(.ant-select-dropdown-hidden)';
await page.cdp('Page.bringToFront');await ready(page);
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
   contactCount:[...root.querySelectorAll('.contact-card')].filter(visible).length,
   detailFacts:[...root.querySelectorAll('dl dt')].filter(visible).map(e=>[text(e),text(e.nextElementSibling)]),
   detailHero:[...root.querySelectorAll('.entity-detail-hero')].filter(visible).map(text),
   focus:active?{name:name(active),tag:active.tagName,type:active.type,b:bounds(active),class:String(active.className).slice(0,80),outline:focusStyle.outline,shadow:focusStyle.boxShadow}:null};
}
function dropdown(){
 const p=[...document.querySelectorAll('.ant-select-dropdown:not(.ant-select-dropdown-hidden)')].find(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden');
 if(!p)return null;
 const b=p.getBoundingClientRect();
 const items=[...p.querySelectorAll('.ant-select-item-option')].map((x,i)=>({i,text:x.innerText.trim(),title:x.title,disabled:x.getAttribute('aria-disabled')==='true'||x.classList.contains('ant-select-item-option-disabled'),selected:x.classList.contains('ant-select-item-option-selected')}));
 return {box:[b.left,b.top,b.right,b.bottom],width:innerWidth,height:innerHeight,items};
}
const endOpen=()=>page.evaluate(()=>!!document.querySelector('.ant-select-dropdown:not(.ant-select-dropdown-hidden)'));
async function closePopup(){
 if(await endOpen()){await page.keyboard.press('Escape');await idle();}
}
const desk=screens[0];
const modalOpener={
 '/':'新增日程',
 '/warehouse/stocktakes':'新建盘点单',
 '/organization/users':'新增用户',
 '/workspace/schedules':'新增日程',
 '/workspace/todos':'新增待办',
 '/finance/port-data':'新增口岸数据',
};
const primaryDetails={
 '/masterdata/products':['UIQA-20261117-05-P01','UIQA-NAMES-01'],
 '/masterdata/suppliers':['UIQA-20261117-05-S01','UI261114-S01'],
 '/masterdata/customers':['UIQA-20261117-05-C01','UIQA-ACC-P03'],
 '/masterdata/partners':['UIQA-20261117-05-B01','UIQA-ACC-P04'],
 '/masterdata/document-parties':['UIQA-20261117-05-D01','UIQA-20261117-05-DP01'],
 '/sales/contracts':['EC-F8D7RX','EC-5FW46R'],
 '/purchase/invoice-notices':['PIN-UIQA-20261117-04-01','PIN-UIQA-20261117-02-01'],
 '/finance/receipts':['BR-MWYV53'],
 '/finance/payments':['QA261112-INV01','UIQA-20261117-04-INV01'],
 '/finance/fees':['QA261112-FEE01'],
 '/finance/tax':['VD-DZAUMQ'],
 '/finance/misc':['QA261112-MISC01'],
 '/finance/settlement':['FS-PT3G9T'],
 '/finance/reimbursements':['QA261112-RB01'],
};
const safeEdit={
 '/masterdata/products':'编辑商品',
 '/masterdata/suppliers':'编辑资料',
 '/masterdata/customers':'编辑资料',
 '/masterdata/partners':'编辑资料',
 '/masterdata/document-parties':'编辑资料',
 '/sales/contracts':'载入编辑',
 '/sales/quotations':'载入编辑',
 '/purchase/contracts':'编辑合同',
 '/purchase/inquiries':'编辑询价',
 '/organization/users':'编辑资料',
 '/sample/deliveries':'编辑草稿',
};
const modalState=()=>page.evaluate(inspectDialog);
function inspectDialog(){
 const modal=[...document.querySelectorAll('[role=dialog]')].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden').at(-1);
 if(!modal)return null;
 const active=document.activeElement,style=getComputedStyle(active);
 const b=e=>{const r=e.getBoundingClientRect();return [r.left,r.top,r.width,r.height];};
 const name=e=>e?.getAttribute('aria-label')||e?.innerText?.replace(/\s+/g,' ').trim()||e?.placeholder||e?.id||e?.type||'';
 const visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
 const fields=[...modal.querySelectorAll('input:not(.ant-select-input),textarea,select,[role=combobox],[role=switch]')].filter(e=>visible(e)&&!['password','hidden','file'].includes(e.type)).map(e=>({name:name(e),value:e.closest('.ant-select')?.querySelector('.ant-select-content')?.innerText||e.value,type:e.type||e.getAttribute('role'),checked:e.type==='checkbox'?e.checked:undefined,disabled:e.disabled,box:b(e)}));
 const sections=[...modal.querySelectorAll('.record-form,.workflow-modal-content,.entity-modal-form,.ant-modal-body,.contract-modal-form,.modal-actions')].filter(visible).map(e=>({class:String(e.className),box:b(e),left:e.scrollLeft,top:e.scrollTop,scroll:e.scrollHeight-e.clientHeight,wide:e.scrollWidth-e.clientWidth}));
 const buttons=[...modal.querySelectorAll('button')].filter(visible).map(e=>({name:name(e).replace(/\s/g,''),type:e.type,disabled:e.disabled,box:b(e)}));
 return {view:[innerWidth,innerHeight],title:modal.querySelector('.ant-modal-title')?.innerText||modal.getAttribute('aria-label')||'',fields,sections,buttons,active:{name:name(active),tag:active.tagName,type:active.type,b:b(active),outline:style.outline,shadow:style.boxShadow},inside:modal.contains(active),text:modal.innerText.trim().slice(0,2500)};
}
async function focus(){
 return page.evaluate(()=>{
  const a=document.activeElement,b=a?.getBoundingClientRect(),s=a?getComputedStyle(a):null;
  return {name:a?.getAttribute('aria-label')||a?.innerText?.trim()||a?.placeholder||a?.id||a?.type||'',tag:a?.tagName,box:b?[b.x,b.y,b.width,b.height]:[],outline:s?.outline,shadow:s?.boxShadow,dialog:!!a?.closest('[role=dialog]'),overflow:getComputedStyle(document.body).overflow,mask:[...document.querySelectorAll('.ant-modal-mask,.ant-drawer-mask')].some(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden')};
 });
}
async function closeModal(kind){
 if(!await modalState())return null;
 await closePopup();
 if(kind==='x')await click('[role=dialog] button[type=button][aria-label=Close]','用弹窗关闭按钮退出');
 else if(kind==='cancel')await click('xpath=//*[@role="dialog"]//button[@type="button" and not(@disabled) and translate(normalize-space(.)," ","")="取消"]','取消未提交的表单草稿');
 else await page.keyboard.press('Escape');
 await page.waitForSelector('[role=dialog]',{state:'hidden',timeout:2700});await idle();
 return focus();
}
function opener(name,onlyPage=true){
 const scope=onlyPage?'//section[contains(@class,"react-workspace")]':'';
 const label=JSON.stringify(name.replaceAll(' ',''));
 return 'xpath='+scope+'//button[@type="button" and not(@disabled) and not(ancestor::*[@role="dialog"]) and (translate(normalize-space(.)," ","")='+label+' or translate(normalize-space(@aria-label)," ","")='+label+')]';
}
async function openForm(name){
 await click(opener(name),'打开未提交的业务表单');
 const current=await modalState();if(!current)throw Error('未出现预期业务表单');
 return current;
}
async function hoverOrScroll(table,current){
 const h=current.viewportClip;
 const {w,height}=await page.evaluate(()=>({w:innerWidth,height:innerHeight}));
 const x=Math.round(Math.max(10,Math.min(w-8,h[0]+Math.min(h[2],w)*.5)));
 const y=Math.round(Math.min(height-10,Math.max(90,h[1]+Math.min(h[3],100)*.45)));
 if(current.x[1]-current.x[0]>2){
  await page.mouse.move(x,y,{label:'定位表格横向滚动区'});
  await page.mouse.wheel(current.x[1]-current.x[0]+100,0,{label:'横向到达表格最后一列'});
  await idle();
 }
}
async function tableTail(s,route,w,mode){
 const tails=[];
 for(const t of s.tables){
  if(!t.rows)continue;
  try{
   await page.snapshot();await page.hover(t.q,{label:'检查表格末行末列'});
   for(let attempt=0;attempt<2;attempt++){
    const current=(await page.evaluate(inspect,mode)).tables[t.i];
    const [,y,,h]=current.end||[];
    if(y+h>s.view[1]-20||y<65){
     await page.mouse.move(s.view[0]-17,Math.round(s.view[1]*.72),{label:'定位页面纵向滚动区'});
     await page.mouse.wheel(0,y+h-s.view[1]*.68,{label:'滚动到最后一条记录'});
     await idle();
    }
    await hoverOrScroll(t,(await page.evaluate(inspect,mode)).tables[t.i]);
   }
   const end=(await page.evaluate(inspect,mode)).tables[t.i];
   tails.push({i:t.i,end,shot:await screenshot(slug(route)+'-tail-'+mode+'-'+w+'-'+t.i)});
  }catch(e){tails.push({i:t.i,error:String(e).slice(0,165)});}
 }
 return tails;
}
async function detailOpen(route,candidate,list){
 const key=candidate.key;
 const code=candidate.code||candidate.cells.find(x=>/^[A-Z][A-Z0-9]+-/.test(x));
 if(!key&&!code)throw Error('缺明确的业务记录标识');
 const row=key?'//tr[@data-row-key='+JSON.stringify(key)+']':'//tr[.//td[normalize-space(.)='+JSON.stringify(code)+']]';
 if(candidate.view){
  await click('xpath=('+row+'//button[@type="button" and normalize-space(.)='+JSON.stringify(candidate.view)+'])[1]','查看原有业务记录',true);
 }else if(route.startsWith('/finance/')&&code){
  const permitted=['receipts','payments','fees','tax','misc','settlement','reimbursements'].includes(route.split('/').at(-1));
  if(!permitted)throw Error('当前财务行没有已核对的查看动作');
  // First occurrence belongs to the primary list; secondary tables may repeat the document.
  await click('xpath=('+row+'[td[1][normalize-space(.)='+JSON.stringify(code)+']]/td[1])[1]','打开财务原有记录详情',true);
 }else throw Error('缺安全只读详情入口');
 const state=await page.evaluate(inspect,(await modalState())?'dialog':'list');
 if(new URL(await page.url()).pathname===route&&!await modalState()&&!route.endsWith('/reimbursements'))throw Error('未打开详情');
 return {key,code,state};
}
async function leaveDetail(route){
 if(await modalState()){await closeModal('escape');return;}
 await resize(desk);
 const s=await page.evaluate(inspect,'list');
 const back=s.buttons.filter(b=>!b.disabled&&b.type==='button'&&(/^(返回列表|返回|结算核算|入仓和库存确认|出库管理)$/.test(b.text)||b.cls.includes('finance-back-button')));
 if(back.length===1)await click(back[0].q,'从记录详情返回列表',true);
 else await nav(route,true);
}
function collect(mode){
 const visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
 const modal=[...document.querySelectorAll('[role=dialog]')].filter(visible).at(-1);
 const root=modal||document.querySelector('.react-workspace');
 if(!root)throw Error('无可见业务区');
 const text=e=>(e?.innerText||'').trim().replace(/\s+/g,' ');
 const name=e=>e?.getAttribute('aria-label')||e?.title||text(e)||e?.placeholder||e?.id||e?.type||'';
 const box=e=>{
  const r=e.getBoundingClientRect();
  return [r.x,r.y,r.width,r.height].map(n=>Math.round(n*10)/10);
 };
 function path(e){
  const parts=[];
  while(e&&e.tagName!=='HTML'){
   const nodes=[...e.parentElement.children].filter(x=>x.tagName===e.tagName);
   parts.unshift(e.tagName.toLowerCase()+'['+(nodes.indexOf(e)+1)+']');e=e.parentElement;
  }
  return 'xpath=/html/'+parts.join('/');
 }
 function textBox(e){
  const range=document.createRange();range.selectNodeContents(e);
  const bbox=range.getBoundingClientRect();
  return [bbox.left,bbox.top,bbox.width,bbox.height].map(n=>Math.round(n*10)/10);
 }
 const work=document.querySelector('.react-workspace');
 const excluded=e=>e.closest('.ant-select-dropdown,.ant-picker-dropdown,.ant-dropdown,.ant-image-preview');
 const disabled=e=>!!(e.disabled||e.closest('[disabled],[aria-disabled=true],.ant-select-disabled,.ant-picker-disabled,.ant-input-number-disabled'));
 const widgets=[...root.querySelectorAll('button,input:not([type=hidden]):not([type=password]):not([type=file]),textarea,select,.ant-select,.ant-input-number,.ant-picker,[role=switch],a[href]')].filter(e=>visible(e)&&!excluded(e)&&!e.matches('input.ant-select-input')).slice(0,430);
 function describe(e){
  const s=getComputedStyle(e),r=e.getBoundingClientRect();
  const x=r.left+r.width/2,y=r.top+r.height/2;
  const inView=x>=0&&x<innerWidth&&y>=0&&y<innerHeight;
  const hit=inView?document.elementFromPoint(x,y):null;
  const owner=e.closest('label');
  const local=e.matches('input[type=checkbox],input[type=radio]')?owner:e;
  const clip=e.closest('.ant-table-content,.ant-table-body,.ant-modal-wrap,.workflow-modal-content,.entity-modal-form');
  const line=e.matches('button,a')?textBox(e):null;
  const inner=e.querySelector(':scope > .ant-select-content,:scope > .ant-input-number-input-wrap,:scope > .ant-picker-input');
  const adorn=[...e.querySelectorAll('.ant-input-prefix,.ant-input-suffix,.ant-select-arrow,.ant-picker-suffix,.ant-picker-separator')].filter(visible).map(k=>({cls:k.className,b:box(k)}));
  return {q:path(e),type:e.type||e.getAttribute('role')||e.tagName,label:name(e).slice(0,100),own:text(owner).slice(0,90),cls:String(e.className).slice(0,90),tag:e.tagName,disabled:disabled(e),b:box(e),
   hit:!inView?null:!!(hit&&local?.contains(hit)),cover:hit&&!(local?.contains(hit))?{cls:String(hit.className).slice(0,90),label:name(hit).slice(0,35)}:null,
   target:local?box(local):null,clip:clip?box(clip):null,inner:inner?box(inner):null,adorn,line,
   border:s.borderLeftWidth,outline:s.outline,whiteSpace:s.whiteSpace,overflow:s.overflowX,val:e.value??null,lineHeight:s.lineHeight,padding:[s.paddingTop,s.paddingRight,s.paddingBottom,s.paddingLeft]};
 }
 const controls=widgets.map(describe);
 const forms=[...root.querySelectorAll('form.inline-filters,.list-filters,.organization-toolbar,.dashboard-todo-toolbar,.panel-heading')].filter(visible).slice(0,28).map(e=>({label:text(e).slice(0,160),q:path(e),cls:String(e.className),b:box(e),items:widgets.filter(x=>e.contains(x)).map(x=>[name(x),box(x),x.tagName]).slice(0,32)}));
 const combos=[...root.querySelectorAll('.ant-input-affix-wrapper,.ant-input-number-affix-wrapper,.ant-input-number-group-wrapper,.ant-picker-range,.product-rate-input')].filter(visible).slice(0,45).map(e=>{
  const s=getComputedStyle(e);
  return {q:path(e),label:text(e.closest('label'))||e.getAttribute('aria-label')||e.querySelector('input')?.placeholder||'',cls:String(e.className),border:s.borderLeftWidth,b:box(e),children:[...e.querySelectorAll('input,.ant-input-suffix,.ant-input-prefix,.ant-input-number-suffix,.ant-picker-separator')].filter(visible).map(k=>({b:box(k),cls:String(k.className),text:text(k),border:getComputedStyle(k).borderLeftWidth,type:k.type}))};
 });
 const headings=[...root.querySelectorAll('h1,h2,h3,.panel-title,.metric,.finance-receipt-strip,.summary-strip,.form-divider,.ant-modal-title,.modal-actions,.ant-modal-footer,.field-hint,.form-hint')].filter(visible).slice(0,100).map(e=>({tag:e.tagName,cls:String(e.className).slice(0,95),b:box(e),text:text(e).slice(0,320)}));
 const tables=[...root.querySelectorAll('.ant-table-wrapper,table')].filter(e=>visible(e)&&(e.classList.contains('ant-table-wrapper')||!e.closest('.ant-table-wrapper'))).slice(0,18).map((t,i)=>{
  const rows=[...t.querySelectorAll('tbody tr')].filter(x=>visible(x)&&!x.matches('.ant-table-placeholder,.ant-table-measure-row'));
  const heads=[...t.querySelectorAll('thead th')].filter(visible).map(text);
  const host=t.querySelector('.ant-table-content,.ant-table-body')||t;
  const body=rows.slice(0,52).map(x=>({key:x.getAttribute('data-row-key'),c:[...x.cells].map(text),view:[...x.querySelectorAll('button[type=button]')].find(b=>!b.disabled&&['查看详情','查看'].includes(text(b)))?.innerText.trim()}));
  return {i,q:path(t),heads,rows:body,count:rows.length,empty:text(t.querySelector('.ant-empty-description,.ant-table-placeholder')),pager:text(t.querySelector('.ant-pagination')),b:box(t),wide:host.scrollWidth-host.clientWidth};
 });
 const ranges=[];
 for(const td of [...root.querySelectorAll('td')].filter(visible).slice(0,650)){
  const it=document.createTreeWalker(td,NodeFilter.SHOW_TEXT);
  for(let n=it.nextNode();n;n=it.nextNode()){
   for(const m of n.data.matchAll(/-?\d[\d,]*\.\d{2}(?!\d)|\b20\d{2}-\d{2}-\d{2}\b/g)){
    const r=document.createRange();r.setStart(n,m.index);r.setEnd(n,m.index+m[0].length);
    const ln=[...r.getClientRects()].filter(x=>x.width>0&&x.height>0);
    if(!ln.length)continue;
    const lines=[...new Set(ln.map(x=>Math.round(x.top)))];
    if(lines.length>1||ranges.length<18)ranges.push({value:m[0],text:text(td),lines,q:path(td),b:box(td),column:[...td.parentElement.cells].indexOf(td),head:[...td.closest('table').querySelectorAll('thead th')].map(text).slice(0,18)});
   }
  }
 }
 const canvas=document.createElement('canvas');
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 function rgba(c){
  ctx.clearRect(0,0,1,1);ctx.fillStyle=c;ctx.fillRect(0,0,1,1);
  const a=ctx.getImageData(0,0,1,1).data;return [a[0],a[1],a[2],a[3]/255];
 }
 const compose=(a,b)=>[0,1,2].map(i=>a[i]*a[3]+b[i]*(1-a[3]));
 function colorSample(e,pseudo){
  let alpha=1;const backgrounds=[];
  for(let k=e;k;k=k.parentElement){
   const s=getComputedStyle(k);
   if(s.backgroundImage!=='none')return null;
   const bg=rgba(s.backgroundColor);backgrounds.push(bg);alpha*=Number(s.opacity);
   if(bg[3]>=.999)break;
  }
  const css=getComputedStyle(e,pseudo);
  if(pseudo)alpha*=Number(css.opacity);
  const bg=backgrounds.reverse().reduce((b,a)=>compose(a,b),[255,255,255]),fg=rgba(css.color);
  fg[3]*=alpha;
  const shade=compose(fg,bg);
  const lum=a=>a.reduce((r,k,i)=>{const c=k/255;return r+[.2126,.7152,.0722][i]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4);},0);
  const a=lum(shade),b=lum(bg);
  return {color:css.color,bg:bg.map(Math.round),alpha:Math.round(fg[3]*100)/100,ratio:Math.round((Math.max(a,b)+.05)/(Math.min(a,b)+.05)*100)/100,font:parseFloat(css.fontSize),weight:Number(css.fontWeight)};
 }
 const palette=[];
 for(const e of [...root.querySelectorAll('small,label,.field-hint,.form-hint,.ant-tag,.ant-select-placeholder,.ant-select-content,.ant-empty-description,[placeholder],.organization-company-identity small')].filter(visible).slice(0,280)){
  if(excluded(e))continue;
  const isPlaceholder=e.matches('input[placeholder],textarea[placeholder]');
  if(isPlaceholder&&(e.value||e.matches('input.ant-select-input')))continue;
  const label=isPlaceholder?e.placeholder:text(e);
  if(!label||label.length>175||e.matches('label')&&e.querySelector('input,textarea,button,.ant-select'))continue;
  const pixel=colorSample(e,isPlaceholder?'::placeholder':null);
  if(pixel)palette.push({...pixel,label,kind:isPlaceholder?'placeholder':e.tagName,disabled:disabled(e),cls:String(e.className).slice(0,100),q:path(e),b:box(e)});
 }
 const scrollers=[...root.querySelectorAll('form,section,article,div')].filter(e=>visible(e)&&e.clientWidth>100&&e.clientHeight>40&&!e.closest('table,.ant-table-wrapper,.ant-select,.ant-picker')&&/^(auto|scroll)$/.test(getComputedStyle(e).overflowY)&&e.scrollHeight-e.clientHeight>2).slice(0,12);
 if(modal){
  const wrap=modal.closest('.ant-modal-wrap');
  if(wrap&&wrap.scrollHeight>wrap.clientHeight+2)scrollers.push(wrap);
 }
 const sharedRows=[];
 for(const tr of [...root.querySelectorAll('tbody tr[data-row-key]')].filter(visible).slice(0,50)){
  const tag=tr.querySelector('.ant-tag,.status-pill,.status-badge');
  const action=[...tr.querySelectorAll('button[type=button]')].find(e=>/^(查看详情|查看)$/.test(text(e)));
  const plain=[...tr.cells].find(td=>text(td)&&!td.querySelector('button,input,.ant-tag,.status-pill,.status-badge,[role=img]'));
  if(!(tag&&action&&plain))continue;
  const rects=[['普通内容',text(plain),textBox(plain)],['状态',text(tag),box(tag)],['操作',text(action),box(action)]];
  const centers=rects.map(([, ,b])=>Math.round((b[1]+b[3]/2)*10)/10);
  sharedRows.push({key:tr.getAttribute('data-row-key'),q:path(tr),rects,centers,delta:Math.max(...centers)-Math.min(...centers)});
  if(sharedRows.length>=7)break;
 }
 const modalLayouts=[];
 if(modal){
  const body=modal.querySelector('.ant-modal-body');
  const rootForm=[...modal.querySelectorAll('.entity-modal-form,.record-form,.workflow-modal-content')].find(visible);
  if(body&&rootForm){
   const cs=getComputedStyle(rootForm), bs=getComputedStyle(body);
   const formLabels=[...rootForm.querySelectorAll('label')].filter(e=>visible(e)&&e.querySelector('input,textarea,select,[role=combobox]')).slice(0,8);
   modalLayouts.push({title:text(modal.querySelector('.ant-modal-title')),body:box(body),form:box(rootForm),formInset:[cs.paddingLeft,cs.paddingRight],bodyInset:[bs.paddingLeft,bs.paddingRight],labels:formLabels.map(x=>({label:text(x).slice(0,45),box:box(x)}))});
  }
 }
 return {mode,view:[innerWidth,innerHeight],path:location.pathname+location.search,title:text(work?.querySelector('h1')),dialog:text(modal?.querySelector('.ant-modal-title')),b:box(root),width:document.documentElement.scrollWidth,body:text(root).slice(0,4900),
  headings,tables,controls,forms,combos,ranges,palette,sharedRows,modalLayouts,scrollers:scrollers.map(e=>({b:box(e),cls:String(e.className).slice(0,100),top:e.scrollTop,max:e.scrollHeight-e.clientHeight}))};
}

function locateSuspect(suspect){
 const node=document.evaluate(suspect.q.slice(6),document,null,XPathResult.FIRST_ORDERED_NODE_TYPE,null).singleNodeValue;
 if(!node)return null;
 const coord=e=>{const b=e.getBoundingClientRect();return [b.left,b.top,b.right,b.bottom];};
 let range=null;
 if(suspect.kind==='B08'){
  const it=document.createTreeWalker(node,NodeFilter.SHOW_TEXT);
  for(let n=it.nextNode();n;n=it.nextNode()){
   const index=n.data.indexOf(suspect.value);
   if(index>=0){range=document.createRange();range.setStart(n,index);range.setEnd(n,index+suspect.value.length);break;}
  }
  if(!range)return null;
 }
 const pos=coord(range||node);
 const bounds=[0,0,innerWidth,innerHeight];
 const hosts=[];
 for(let p=node.parentElement;p;p=p.parentElement){
  const css=getComputedStyle(p);
  const [left,top]=coord(p);
  if(/hidden|clip|scroll|auto/.test(css.overflowX)&&p.clientWidth){
   bounds[0]=Math.max(bounds[0],left+p.clientLeft);
   bounds[2]=Math.min(bounds[2],left+p.clientLeft+p.clientWidth);
  }
  if(/hidden|clip|scroll|auto/.test(css.overflowY)&&p.clientHeight){
   bounds[1]=Math.max(bounds[1],top+p.clientTop);
   bounds[3]=Math.min(bounds[3],top+p.clientTop+p.clientHeight);
  }
  if(/auto|scroll/.test(css.overflowX)&&p.scrollWidth>p.clientWidth+2)hosts.push({pos:coord(p),left:p.scrollLeft,max:p.scrollWidth-p.clientWidth});
 }
 const x=(pos[0]+pos[2])/2,y=(pos[1]+pos[3])/2;
 const hit=node.contains(document.elementFromPoint(x,y));
 const lines=range?[...new Set([...range.getClientRects()].map(r=>Math.round(r.top)))]:null;
 return {pos,bounds,hosts,hit,lines,shown:pos.every((n,i)=>i<2?n>=bounds[i]-1:n<=bounds[i]+1)&&pos[1]>=64};
}
async function holdVisual(visual,route,codes,mode){
 const [w,h]=visual.view;
 if(w!==390)return [];
 const choose=[];
 if(codes.includes('B06')){
  const tested=visual.palette.filter(p=>p.ratio<4.48&&!p.disabled&&p.alpha>=.99&&p.font<19&&p.label.length>1&&!(p.kind==='placeholder'&&p.label==='请选择'));
  tested.sort((a,b)=>a.ratio-b.ratio);
  if(tested[0])choose.push({...tested[0],kind:'B06'});
 }
 if(codes.includes('B08')){
  const tested=visual.ranges.filter(p=>p.lines.length>1);
  if(tested[0])choose.push({kind:'B08',...tested[0]});
 }
 if(codes.includes('G02')){
  const tested=visual.controls.filter(p=>p.tag==='BUTTON'&&!p.disabled&&p.b[2]>12&&p.b[3]>10&&Math.min(p.b[2],p.b[3])<43.75&&/查看详情|生成|新增|删除|作废|关闭|保存|编辑|审批|Close/.test(p.label));
  if(tested[0])choose.push({kind:'G02',...tested[0]});
 }
 const outcomes=[];
 for(const pick of choose){
  try{
   await page.snapshot({scope:'full_page'});
   try{await page.hover(pick.q,{label:'定位原控件进行稳定状态复核'});}catch{}
   for(let k=0;k<3;k++){
    const current=await page.evaluate(locateSuspect,pick);
    if(!current||current.shown&&current.hit)break;
    const [x,y,r,b]=current.pos;
    if(y<70||b>h-10){
     await page.mouse.move(Math.round(w*.71),Math.round(h*.64),{label:'定位页面纵向滚动区'});
     await page.mouse.wheel(0,Math.round((y+b)/2-h*.61),{label:'滚到疑点所在区域'});await idle();
    }
    for(const host of current.hosts){
     const [left,top,right,bottom]=host.pos;
     const l=Math.max(0,left),t=Math.max(70,top),rr=Math.min(w,right),bb=Math.min(h,bottom);
     if(rr-l<15||bb-t<15)continue;
     const delta=x<l?x-l-24:r>rr?r-rr+24:0;
     if(!delta)continue;
     await page.mouse.move(Math.round((l+rr)/2),Math.round((t+bb)/2),{label:'定位表格内部横向滚动区'});
     await page.mouse.wheel(Math.round(delta),0,{label:'横滑显示完整控件'});await idle();
    }
   }
   await page.mouse.move(Math.round(w*.57),35,{label:'移开鼠标以恢复默认外观'});await idle();
   const state=await page.evaluate(locateSuspect,pick);
   const fresh=await page.evaluate(collect,mode);
   const value=pick.kind==='B06'?fresh.palette.find(x=>x.q===pick.q):pick.kind==='B08'?fresh.ranges.find(x=>x.q===pick.q&&x.value===pick.value):fresh.controls.find(x=>x.q===pick.q);
   if(state?.shown&&value){
    const shot=await screenshot(slug(route)+'-candidate-'+mode+'-'+pick.kind+'-'+w);
    outcomes.push({kind:pick.kind,mode,state,value,shot});
   }else outcomes.push({kind:pick.kind,mode,state,value,limited:'目标无法完整移入可用区域'});
  }catch(e){outcomes.push({kind:pick.kind,mode,error:String(e).slice(0,150)});}
 }
 return outcomes;
}

function representativeCells(){
 const visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
 const root=[...document.querySelectorAll('[role=dialog]')].filter(visible).at(-1)||document.querySelector('.react-workspace');
 if(!root)return [];
 const text=e=>e.innerText?.trim().replace(/\s+/g,' ')??'';
 function path(el){
  const selectors=[];
  for(let e=el;e.tagName!=='HTML';e=e.parentElement){
   const peers=[...e.parentElement.children].filter(c=>c.tagName===e.tagName);
   selectors.unshift(e.tagName.toLowerCase()+'['+(peers.indexOf(e)+1)+']');
  }
  return 'xpath=/html/'+selectors.join('/');
 }
 const result=[];
 for(const table of [...root.querySelectorAll('table')].filter(visible).slice(0,8)){
  const headers=[...table.querySelectorAll('thead th')].map(text);
  const rows=[...table.querySelectorAll('tbody tr')].filter(e=>visible(e)&&!e.matches('.ant-table-placeholder,.ant-table-measure-row')).slice(0,54);
  const pool=rows.flatMap(row=>[...row.cells].filter(e=>text(e)&&!e.querySelector('button,input,select')).map(e=>({e,field:headers[e.cellIndex]??'',text:text(e),row:row.rowIndex,action:row.getAttribute('data-row-key')})));
  const long=pool.filter(x=>x.text.length>=13&&/名称|客户|供应商|编号|单号|商品|备注|产品|项目/.test(x.field)).sort((a,b)=>b.text.length-a.text.length)[0];
  const amount=pool.find(x=>/\b(?:USD|RMB|CNY|EUR)\s+[−-]?\d[\d,.]+/.test(x.text));
  const date=pool.find(x=>/\b20\d\d[-/]\d\d[-/]\d\d\b/.test(x.text));
  for(const entry of [long,amount,date].filter(Boolean)){
   if(result.some(x=>x.q===path(entry.e)))continue;
   const atom=entry.text.match(/\b20\d\d[-/]\d\d[-/]\d\d\b/)?.[0]??entry.text.match(/[−-]?\d[\d,]*\.\d{2,4}(?!\d)/)?.[0]??null;
   result.push({q:path(entry.e),field:entry.field,text:entry.text,atom,header:headers.join(' / '),row:entry.row});
  }
  if(result.length>=5)break;
 }
 if(result.length)return result.slice(0,5);
 const descriptions=[...root.querySelectorAll('.dashboard-reminder > div:first-child > span,.dashboard-timeline-note,.dashboard-task-title strong,.dashboard-announcement p, dd')].filter(e=>visible(e)&&text(e).length>=13).sort((a,b)=>text(b).length-text(a).length);
 return descriptions.slice(0,2).map(e=>({q:path(e),text:text(e),atom:null,field:'说明或详情字段',header:'',row:null}));
}
function measureCell(input){
 const el=document.evaluate(input.q.slice(6),document,null,XPathResult.FIRST_ORDERED_NODE_TYPE,null).singleNodeValue;
 if(!el)return null;
 const meter=document.createRange();
 meter.selectNodeContents(el);
 if(input.atom){
  const finder=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
  for(let t=finder.nextNode();t;t=finder.nextNode()){
   const i=t.data.indexOf(input.atom);
   if(i>=0){meter.setStart(t,i);meter.setEnd(t,i+input.atom.length);break;}
  }
 }
 const bounds=node=>{const r=node.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom];};
 const r=bounds(meter),limit=[0,0,innerWidth,innerHeight],scroll=[];
 for(let a=el.parentElement;a;a=a.parentElement){
  const style=getComputedStyle(a),b=bounds(a);
  if(/hidden|clip|auto|scroll/.test(style.overflowX)&&a.clientWidth){
   limit[0]=Math.max(limit[0],b[0]+a.clientLeft);
   limit[2]=Math.min(limit[2],b[0]+a.clientLeft+a.clientWidth);
  }
  if(/hidden|clip|auto|scroll/.test(style.overflowY)&&a.clientHeight){
   limit[1]=Math.max(limit[1],b[1]+a.clientTop);
   limit[3]=Math.min(limit[3],b[1]+a.clientTop+a.clientHeight);
  }
  if(/auto|scroll/.test(style.overflowX)&&a.scrollWidth-a.clientWidth>2)scroll.push({bounds:b,x:a.scrollLeft,max:a.scrollWidth-a.clientWidth});
 }
 const ls=[...new Set([...meter.getClientRects()].filter(x=>x.width>0&&x.height>0).map(x=>Math.round(x.y)))];
 const overflow=el.scrollWidth>el.clientWidth+2;
 return {text:el.innerText.trim().replace(/\s+/g,' '),bounds:r,clip:limit,scroll,lines:ls, overflow,
  shown:ls.length>0&&r.every((x,i)=>i<2?x>=limit[i]-1:x<=limit[i]+1)&&r[1]>64,
  title:el.title||el.querySelector('[title]')?.title||null,doc:document.documentElement.scrollWidth};
}
async function cellEvidence(route,group,viewport){
 const samples=await page.evaluate(representativeCells);
 const [w,h]=viewport;
 const output=[];
 for(const [index,item] of samples.entries()){
  let measured=await page.evaluate(measureCell,item);
  if(!measured?.shown){
   await page.snapshot({scope:'full_page'});
   try{await page.hover(item.q,{label:'定位长文本或数字样本'});}catch{}
   for(let attempt=0;attempt<2;attempt++){
    measured=await page.evaluate(measureCell,item);
    if(!measured||measured.shown)break;
    const [x,y,r,b]=measured.bounds;
    if(y<70||b>h-8){
     await page.mouse.move(Math.round(w*.68),Math.round(h*.61),{label:'定位工作区滚动位置'});
     await page.mouse.wheel(0,Math.round((y+b)/2-h*.62),{label:'滚动至选中的表格文本'});await idle();
    }
    const current=await page.evaluate(measureCell,item);
    for(const host of current?.scroll??[]){
     const [a,c,d,e]=host.bounds,left=Math.max(0,a),right=Math.min(w,d),top=Math.max(65,c),bottom=Math.min(h,e);
     const dx=x<left?x-left-22:r>right?r-right+22:0;
     if(!dx||right-left<16||bottom-top<16)continue;
     await page.mouse.move(Math.round((left+right)/2),Math.round((top+bottom)/2),{label:'定位表格内的横向滚动区'});
     await page.mouse.wheel(Math.round(dx),0,{label:'横滑查看目标日期或金额列'});await idle();
    }
   }
   measured=await page.evaluate(measureCell,item);
  }
  const shot=measured?.shown&&(w===390||index===0||item.atom&&measured.lines.length>1)
   ?await screenshot(slug(route)+'-cell-'+group+'-'+w+'-'+index):null;
  output.push({item,measured,shot});
 }
 return output;
}

function draftControls(){
 const dialog=[...document.querySelectorAll('[role=dialog]')].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden').at(-1);
 if(!dialog)return null;
 const v=e=>!!e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
 const name=e=>(e.closest('label')?.querySelector(':scope > span')?.textContent||e.closest('label')?.innerText||e.getAttribute('aria-label')||e.placeholder||'').replace(/\s+/g,' ').trim().slice(0,110);
 function path(e){
  const pieces=[];
  while(e.tagName!=='HTML'){
   const siblings=[...e.parentElement.children].filter(x=>x.tagName===e.tagName);
   pieces.unshift(e.tagName.toLowerCase()+'['+(siblings.indexOf(e)+1)+']');e=e.parentElement;
  }
  return 'xpath=/html/'+pieces.join('/');
 }
 const inputs=[...dialog.querySelectorAll('input:not([type=hidden]):not([type=file]):not([type=password]),select,textarea')]
   .filter(v).map(e=>({q:path(e),name:name(e),value:e.closest('.ant-select')?.querySelector('.ant-select-content')?.innerText.trim()||e.value,kind:e.type||e.tagName,disabled:e.disabled||!!e.closest('.ant-select-disabled'),readOnly:e.readOnly,combo:e.matches('[role=combobox]'),native:e.matches('select'),checked:e.checked,option:e.matches('select')?[...e.options].filter(o=>!o.disabled).map(o=>({name:o.textContent.trim(),value:o.value})):[]}));
 const box=e=>{ const b=e.getBoundingClientRect(); return [b.left,b.top,b.right,b.bottom]; };
 const buttons=[...dialog.querySelectorAll('button')].filter(v).map(e=>{
  const b=box(e),x=(b[0]+b[2])/2,y=(b[1]+b[3])/2;
  return {q:path(e),name:e.innerText.trim()||e.getAttribute('aria-label'),type:e.type,box:b,disabled:e.disabled,hit:e.contains(document.elementFromPoint(x,y))};
 });
 const scrollers=[...dialog.querySelectorAll('div,form,section'),dialog.closest('.ant-modal-wrap')].filter(Boolean);
 return {inputs,buttons,viewport:[innerWidth,innerHeight],head:dialog.querySelector('.ant-modal-title')?.innerText,
  scroll:scrollers.filter(e=>v(e)&&e.clientHeight>0&&e.scrollHeight-e.clientHeight>2&&/auto|scroll/.test(getComputedStyle(e).overflowY)).map(e=>({q:path(e),box:box(e),top:e.scrollTop,max:e.scrollHeight-e.clientHeight}))};
}
const draftToken='UIQA 临时验收草稿';
function draftFields(state){return state?.inputs.map(e=>[e.name,e.kind,e.value,e.disabled,e.checked]);}
async function selectDraftRelation(inventory,route,width,codes){
 const supported=/客户|供应商|商品|产品|伙伴|仓库|库位|合同|单号|发货计划|入库计划|样品|采购询价|来源|部门|角色|参与人|负责人/;
 const rel=inventory.inputs.filter(e=>(e.combo||e.native)&&!e.disabled&&supported.test(e.name)&&!/分类|类型|拆分|范围|状态/.test(e.name));
 if(!rel.length)return {available:0,limited:'当前打开的表单没有可辨认且可用的关联选择器'};
 const outcomes=[];
 for(const [index,e] of rel.slice(0,5).entries()){
  const result={label:e.name,control:e.kind,before:e.value};
  try{
   if(e.native){
    const options=e.option.filter(x=>x.value&&x.value!==e.value);
    if(!options.length){outcomes.push({...result,limited:'无另一个有效业务选项'});continue;}
    await page.snapshot();await page.selectOption(e.q,{label:options[0].name});await ready(page);
    result.first={name:options[0].name,fields:draftFields(await page.evaluate(draftControls))};
    result.firstShot=await screenshot(slug(route)+'-relation-selected-'+width+'-'+index);
    if(codes.includes('D03')&&options.length>1){
     await page.snapshot();await page.selectOption(e.q,{label:options[1].name});await ready(page);
     result.second={name:options[1].name,fields:draftFields(await page.evaluate(draftControls))};
     result.secondShot=await screenshot(slug(route)+'-relation-switched-'+width+'-'+index);
    }
    const empty=e.option.find(x=>!x.value);
    if(codes.includes('D03')&&empty){
     await page.snapshot();await page.selectOption(e.q,{label:empty.name});await ready(page);
     result.cleared=draftFields(await page.evaluate(draftControls));
    }
   }else{
    async function choose(previous){
     await click(e.q,'展开未保存草稿的关联选择');
     const p=await page.evaluate(dropdown);
     if(!p)return null;
     const match=p.items.find(x=>!x.disabled&&!x.selected&&x.text&&x.text!==previous&&!/^(全部|请选择|不关联|未分配|无)$/.test(x.text));
     if(!match){await closePopup();return null;}
     await click(comboPopup+' .ant-select-item-option >> nth='+match.i,'选择现有业务关联项',true);
     return {name:match.text,options:p.items.filter(x=>!x.disabled).map(x=>x.text),fields:draftFields(await page.evaluate(draftControls))};
    }
    result.first=await choose(e.value);
    if(result.first){
     result.firstShot=await screenshot(slug(route)+'-relation-selected-'+width+'-'+index);
     if(codes.includes('D03')){
      result.second=await choose(result.first.name);
      if(result.second)result.secondShot=await screenshot(slug(route)+'-relation-switched-'+width+'-'+index);
      await page.snapshot();await page.hover(e.q,{label:'显示草稿关联清空入口'});await idle();
      const clear=e.q+'/ancestor::div[contains(concat(" ",normalize-space(@class)," ")," ant-select ")][1]//*[contains(concat(" ",normalize-space(@class)," ")," ant-select-clear ")]';
      const canClear=await page.evaluate(query=>{
       const e=document.evaluate(query.slice(6),document,null,XPathResult.FIRST_ORDERED_NODE_TYPE,null).singleNodeValue;
       return !!e?.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
      },clear);
      if(canClear){await click(clear,'清空未提交的业务关联',true);result.cleared=draftFields(await page.evaluate(draftControls));}
     }
    }
   }
   if(result.cleared)result.clearShot=await screenshot(slug(route)+'-relation-cleared-'+width+'-'+index);
  }catch(error){result.error=String(error).slice(0,170);await closePopup();}
  outcomes.push(result);
  if(outcomes.filter(x=>x.first).length>=3)break;
 }
 return {available:rel.length,outcomes};
}
async function checkForms(rec,codes){
 const route=rec.route;
 const label=modalOpener[route]||ref[route]?.opener;
 if(!label)return;
 await resize(desk);await nav(route);
 for(const size of screens){
  const width=size[0];
  await resize(size);
  const entry={view:size,opener:label};
  rec.forms.push(entry);
  try{
   await noDialog(page);
   entry.first=await openForm(label);
   entry.shot=await screenshot(slug(route)+'-create-'+width);
   if(codes.some(c=>c.startsWith('B')||c.startsWith('G'))){
    entry.visual=await page.evaluate(collect,'form');
    entry.visual.issues=await holdVisual(entry.visual,route,codes,'form');
   }
   const baseline=await page.evaluate(draftControls);
   entry.baseline=baseline;
   if(codes.includes('B07')){
    const choice=baseline.inputs.find(e=>e.kind==='checkbox'&&!e.disabled&&e.name&&e.q.startsWith('xpath=/html/'));
    if(choice){
     try{
      const target=choice.q+'/ancestor::label[count(.//input[@type="checkbox"])=1][1]';
      await click(target,'切换未保存草稿的复选框');
      const selected=(await page.evaluate(draftControls)).inputs.find(x=>x.q===choice.q);
      const selectedShot=await screenshot(slug(route)+'-draft-checkbox-'+width);
      await click(target,'恢复未保存草稿的复选框');
      const restored=(await page.evaluate(draftControls)).inputs.find(x=>x.q===choice.q);
      entry.checkbox={choice,selected,restored,shot:selectedShot};
     }catch(error){entry.checkbox={choice,error:String(error).slice(0,160)};}
    }
   }
   if(codes.includes('D07')||codes.includes('B02')){
    const field=baseline.inputs.find(e=>!e.readOnly&&!e.disabled&&!e.combo&&['text','textarea'].includes(e.kind)&&/备注|说明|摘要|中文名称|显示名称|标题|经办人|盘点人|项目名称/.test(e.name));
    if(field){
     await page.snapshot();await page.focus(field.q);await idle();
     if(codes.includes('B02'))entry.focusedVisual=await page.evaluate(collect,'form-focus');
     await page.fill(field.q,draftToken);await idle();
     if(codes.includes('B02')){
      entry.filledVisual=await page.evaluate(collect,'form-filled');
      entry.filledShot=await screenshot(slug(route)+'-form-filled-'+width);
     }
     entry.filled=(await page.evaluate(draftControls)).inputs.find(x=>x.q===field.q)?.value===draftToken;
     entry.field=field.name;
    }
   }
   if(codes.some(c=>c==='D02'||c==='D03'))entry.association=await selectDraftRelation(await page.evaluate(draftControls),route,width,codes);
   if(codes.some(c=>c==='D06'||c==='D07')){
    const current=await page.evaluate(draftControls);
    const lastField=[...current.inputs].reverse().find(e=>!e.disabled&&e.kind!=='checkbox'&&e.kind!=='radio');
    if(lastField){
     await page.snapshot();
     try{await page.hover(lastField.q,{label:'定位表单的最后字段'});}catch{}
    }
    for(const scroll of current.scroll.filter(s=>s.max-s.top>3)){
     const [left,top,right,bottom]=scroll.box;
     const l=Math.max(0,left),r=Math.min(size[0],right),t=Math.max(50,top),b=Math.min(size[1]-20,bottom);
     if(r-l<30||b-t<25)continue;
     await page.mouse.move(Math.round((l+r)/2),Math.round((t+b)/2),{label:'定位弹窗内部滚动区域'});
     await page.mouse.wheel(0,scroll.max+30,{label:'滚动到表单末段'});await idle();
    }
    const last=current.buttons.at(-1);
    if(last){
     await page.snapshot();await page.hover(last.q,{label:'滚动到表单的最后一个按钮'});await idle();
     entry.bottom=await page.evaluate(draftControls);
     entry.bottomShot=await screenshot(slug(route)+'-form-bottom-'+width);
    }
   }
   if(codes.includes('G03')||codes.includes('D10')){
    await page.keyboard.press('Tab');await idle();entry.tab=await focus();
    await page.keyboard.press('Shift+Tab');await idle();entry.shiftTab=await focus();
   }
   const cancel=entry.first.buttons.some(b=>b.name==='取消'&&b.type==='button'&&!b.disabled);
   const closeKind=codes.includes('D07')&&cancel?'cancel':'escape';
   entry.closed=await closeModal(closeKind);
   if(codes.includes('D10'))entry[closeKind]=entry.closed;
   entry.closedShot=await screenshot(slug(route)+'-form-closed-'+width);
   if(codes.includes('D07')){
    entry.reopened=await openForm(label);
    const again=await page.evaluate(draftControls);
    entry.reset=entry.filled&&JSON.stringify(draftFields(baseline))===JSON.stringify(draftFields(again));
    entry.scrollReset=again.scroll.every(s=>s.top<=1);
    entry.reopenShot=await screenshot(slug(route)+'-form-reopen-'+width);
    await closeModal(cancel?'cancel':'escape');
   }
   if(codes.includes('D10')){
    if(entry.first.buttons.some(b=>b.name==='Close')){
     await openForm(label);entry.x=await closeModal('x');
    }
    if(cancel&&!entry.cancel){await openForm(label);entry.cancel=await closeModal('cancel');}
    if(!entry.escape){await openForm(label);entry.escape=await closeModal('escape');}
   }
  }catch(e){
   entry.error=String(e).slice(0,210);
   try{await closeModal('escape');}catch{await page.reload();await ready(page);}
  }
 }
}
function candidates(route,initial,codes){
 const list=initial.keyRows||[];
 if(codes.includes('F02')&&['/masterdata/suppliers','/masterdata/customers','/masterdata/partners','/masterdata/document-parties'].includes(route)&&list.length<=8&&list.length&&list.every(r=>r.view)){
  return list;
 }
 let selected=[];
 for(const code of primaryDetails[route]||[]){
  const r=list.find(x=>x.cells.includes(code));
  if(r&&(r.view||route.startsWith('/finance/')))selected.push({...r,code});
 }
 if(!selected.length){
  selected=list.filter(x=>x.view).slice(0,1);
  const known=ref[route]?.details||[];
  if(!selected.length){
   selected=known.filter(x=>x.button).slice(0,1).map(x=>({...x,view:x.button}));
  }
 }
 if(codes.includes('C08')||codes.includes('D07')){
  const statuses=/^(草稿|已提交|待审批|已审批|已关闭|已完成|已入库|已出库|已寄出|启用|停用|已锁定|已收票|已报价|待处理|已登记|已退税|已付清)$/;
  const current=new Set(selected.flatMap(x=>x.cells.filter(s=>statuses.test(s))));
  const extra=list.find(x=>x.view&&!selected.some(y=>y.key===x.key)&&x.cells.some(s=>statuses.test(s)&&!current.has(s)));
  if(extra)selected.push(extra);
  if(codes.includes('D07')&&selected.length<2){
   const second=list.find(x=>x.view&&!selected.some(y=>y.key===x.key));
   if(second)selected.push(second);
  }
 }
 return selected.slice(0,codes.some(c=>['C08','A06','D07'].includes(c))?2:1);
}
for(const route of [...new Set(targets.map(x=>x.route))]){
 if(results.some(x=>x.route===route&&x.build===build&&x.complete&&!x.errors.length))continue;
 const codes=targets.filter(x=>x.route===route).map(x=>x.id);
 const rec={route,build,codes,visual:[],forms:[],detail:[],tables:[],navigation:[],errors:[]};
 try{
  await resize(desk);await nav(route,true);
  const initial=await page.evaluate(inspect,'list');
  if(codes.some(c=>c.startsWith('B')||['G01','G02','G04'].includes(c))){
   for(const size of screens){
    await resize(size);
    const section={...await page.evaluate(collect,'list'),shot:await screenshot(slug(route)+'-visual-'+size[0])};
    section.issues=await holdVisual(section,route,codes,'list');
    if(codes.includes('B08'))section.cells=await cellEvidence(route,'list',size);
    rec.visual.push(section);
   }
   await resize(desk);
  }
  if(codes.includes('A01')){
   for(const size of screens){
    await resize(size);
    const state=await page.evaluate(inspect,'list');
    await page.reload();await ready(page);
    const fresh=await page.evaluate(inspect,'list');
    rec.navigation.push({view:size,before:state.path,after:fresh.path,title:fresh.title,selected:fresh.menu,text:fresh.body.slice(0,360),stable:state.path===fresh.path&&state.title===fresh.title,shot:await screenshot(slug(route)+'-refresh-'+size[0])});
   }
   await resize(desk);await nav(route,true);
  }
  if(codes.includes('C07')){
   for(const size of screens){
    await resize(size);
    const state=await page.evaluate(inspect,'list');
    rec.tables.push({mode:'list',view:size,found:state.tables.length,tails:await tableTail(state,route,size[0],'list')});
   }
   await resize(desk);await nav(route,true);
  }
  for(const [i,item] of candidates(route,initial,codes).entries()){
   const detail={original:item.cells,views:[],edit:[]};
   try{
    await resize(desk);await nav(route);
    const selected=await detailOpen(route,item,initial);
    detail.code=selected.code;detail.path=selected.state.path;
    const modal=!!(await modalState());
    for(const size of screens){
     await resize(size);
     const state=await page.evaluate(inspect,modal?'dialog':'list');
     const shot=await screenshot(slug(route)+'-detail-'+i+'-'+size[0]);
     const v={...state,shot};
     if(codes.some(c=>c.startsWith('B')||c.startsWith('F')||c.startsWith('G'))){
      v.visual=await page.evaluate(collect,'detail');
      v.visual.issues=await holdVisual(v.visual,route,codes,'detail-'+i);
      if(codes.includes('B08'))v.visual.cells=await cellEvidence(route,'detail-'+i,size);
     }
     if(codes.includes('A01')&&!modal&&new URL(await page.url()).pathname!==route){
      await page.reload();await ready(page);
      const after=await page.evaluate(inspect,'list');v.refresh={path:after.path,title:after.title,matched:!!(detail.code&&after.body.includes(detail.code))};
     }
     if(codes.includes('C07'))v.tails=await tableTail(state,route,size[0],modal?'dialog':'list');
     detail.views.push(v);
    }
    const edit=safeEdit[route];
    if(!modal&&edit&&codes.some(c=>c==='D01'||c==='D07')){
     for(const size of screens){
      try{
       await resize(size);
       const n=await page.evaluate(edit=>[...document.querySelectorAll('.react-workspace button[type=button]')].filter(b=>!b.disabled&&b.getClientRects().length&&b.innerText.replace(/\s/g,'')===edit).length,edit);
       if(n!==1){detail.edit.push({view:size,limited:'当前样本没有可用编辑入口'});continue;}
       const state=await openForm(edit);
       const hasCancel=state.buttons.some(b=>b.name==='取消'&&b.type==='button'&&!b.disabled);
       detail.edit.push({view:size,state,shot:await screenshot(slug(route)+'-edit-'+i+'-'+size[0]),closed:await closeModal(hasCancel?'cancel':'escape')});
      }catch(e){detail.edit.push({view:size,error:String(e).slice(0,120)});await closeModal('escape');}
     }
    }
    await leaveDetail(route);
    detail.returned=new URL(await page.url()).pathname===route;
   }catch(e){
    detail.error=String(e).slice(0,210);
    try{await closeModal('escape');}catch{await page.reload();await ready(page);}
   }
   rec.detail.push(detail);
  }
  if(codes.some(c=>['D01','D02','D03','D06','D07','D09','D10','G03','B07','G04'].includes(c)))await checkForms(rec,codes);
 }catch(e){
  rec.errors.push(String(e).slice(0,220));
  if(new URL(await page.url()).pathname==='/login')throw e;
  await page.reload();await ready(page);
 }
 rec.complete=true;
 const k=results.findIndex(x=>x.route===route);
 if(k<0)results.push(rec);else results[k]=rec;
 await fs.writeFile(file,JSON.stringify(results,null,2)+'\n');
 await fs.appendFile(dir+'/采证进度.log',JSON.stringify({step:'details',route,forms:rec.forms.filter(x=>x.first).length,details:rec.detail.map(x=>x.views.length),errors:rec.errors})+'\n');
 console.log(route,rec.forms.filter(x=>x.first).length,rec.detail.map(x=>x.views.length),rec.errors);
}
await page.cdp('Emulation.clearDeviceMetricsOverride');
console.log(build,results.length);
