const fs=await import('node:fs/promises');
const root='/Users/dev/Documents/新裴贸易/docs/uiqa';
const dir=root+'/UIQA-20261214/interaction-500';
const {ready,menu,noDialog,financeHome}=await import(root+'/UIQA-20261209/read-only-session.mjs');
const task=await useTaskSpace('新裴贸易 三批验收续检');
const page=task.page('p1');
const targets=JSON.parse(await fs.readFile(dir+'/覆盖矩阵.json'));
const ref=JSON.parse(await fs.readFile(root+'/UIQA-20261214/acceptance-500/已知入口.json'));
const file=dir+'/详情表单实测.json';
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
async function returnToList(route){
 await closePopup();
 await resize(screens[0]);await nav(route,true);
}
async function keyboard(snapshot,route,w){
 let s=snapshot.forms.flatMap(x=>x.widgets).find(x=>!x.disabled&&['text','search','combobox'].includes(x.kind)&&x.b[2]>10);
 if(!s)return {limited:'无可安全进入的筛选控件'};
 await page.snapshot();await page.focus(s.q);await idle();
 const first=(await page.evaluate(inspect,'list')).focus;
 await page.keyboard.press('Tab');await idle();
 const second=(await page.evaluate(inspect,'list')).focus;
 await page.keyboard.press('Shift+Tab');await idle();
 const back=(await page.evaluate(inspect,'list')).focus;
 let escape=null;
 if(s.kind==='combobox'){
  await page.keyboard.press('Enter');await idle();
  const open=await page.evaluate(dropdown);
  if(open)await closePopup();
  escape={opened:!!open,closed:!(await endOpen()),focus:(await page.evaluate(inspect,'list')).focus};
 }
 return {first,second,back,escape,shot:await screenshot(slug(route)+'-focus-'+w)};
}
async function filters(s,route,w,needed){
 const report=[];
 const groupChoices=s.forms.flatMap((f,i)=>f.widgets.filter(w=>!w.disabled&&w.kind==='combobox').map(w=>({...w,form:i,title:f.title})));
 for(const [i,q] of groupChoices.entries()){
  if(i>=5)break;
  try{
   await click(q.q,'展开列表筛选的下拉');
   const open=await page.evaluate(dropdown);
   if(!open){report.push({filter:q,limited:'未观察到展开浮层'});continue;}
   let chosen=open.items.find(x=>!x.disabled&&!x.selected&&x.text&&x.text!==q.val);
   let search=null;
   if(chosen&&needed.includes('C03')){
    const canType=await page.evaluate(q=>document.activeElement?.matches('input[role=combobox]')&&!document.activeElement.readOnly&&document.activeElement.closest('.ant-select')?.classList.contains('ant-select-show-search'),q.q);
    if(canType&&chosen.text.length>2&&chosen.text.length<66&&!/^(未|全部|所有|请选择)/.test(chosen.text)){
     const term=(chosen.title||chosen.text.split('\n')[0]).trim();
     await page.fill(q.q,term);await ready(page);
     const after=await page.evaluate(dropdown);
     search={term,matched:!!after?.items.some(x=>x.text.includes(term)||x.title===term)};
     chosen=after?.items.find(x=>!x.disabled&&!x.selected&&(x.text.includes(term)||x.title===term));
    }
   }
   const shot=i===0||open.box[0]<-1||open.box[2]>w+1?await screenshot(slug(route)+'-popup-'+w+'-'+i):null;
   if(chosen&&needed.includes('C03')){
    await click(comboPopup+' .ant-select-item-option >> nth='+chosen.i,'选择列表筛选业务值');
    const selected=(await page.evaluate(inspect,'list')).forms[q.form]?.widgets.find(x=>x.q===q.q);
    if(await endOpen()){
     const root=await page.evaluate(()=>!!document.querySelector('.react-workspace h1')?.getClientRects().length);
     if(root)await click('.react-workspace h1','点击外部收起筛选浮层');
     else await closePopup();
    }
    report.push({filter:q,open,choice:chosen,search,selected:selected?.val,closed:!(await endOpen()),shot});
   }else{
    await closePopup();
    report.push({filter:q,open,search,closed:!(await endOpen()),shot,limited:chosen?null:'无其他适用选项'});
   }
  }catch(e){report.push({filter:q,error:String(e).slice(0,180)});await closePopup();}
 }
 return {available:groupChoices.length,observations:report};
}
async function dateFilters(s,route,w){
 const items=s.forms.flatMap((f,i)=>f.widgets.filter(x=>x.kind==='date'||x.kind==='datetime-local'||x.cls.includes('ant-picker')||(x.kind==='text'&&/开始日期|结束日期|开始时间|结束时间/.test(x.label))).map(x=>({...x,form:i})));
 if(!items.length)return {available:0};
 const records=[];
 for(const [i,x] of items.entries()){
  if(i>2||x.disabled)continue;
  if(x.kind==='date' || x.kind==='datetime-local'){
   try{await page.snapshot();await page.fill(x.q,x.kind==='date'?(i?'2026-11-30':'2026-11-01'):(i?'2026-11-30T23:00':'2026-11-01T00:00'));await idle();records.push({item:x,changed:true});}
   catch(e){records.push({item:x,error:String(e).slice(0,100)});}
  }else{
   try{
    await click(x.q,'展开日期范围选择器');
    const popup=await page.evaluate(()=>{
     const q=[...document.querySelectorAll('.ant-picker-dropdown')].find(x=>x.getClientRects().length&&getComputedStyle(x).visibility!=='hidden');
     if(!q)return null;
     const r=q.getBoundingClientRect();
     return {bounds:[r.left,r.top,r.right,r.bottom],title:q.querySelector('.ant-picker-header')?.innerText,week:[...q.querySelectorAll('th')].slice(0,7).map(x=>x.innerText)};
    });
    const shot=popup?await screenshot(slug(route)+'-date-'+w+'-'+i):null;
    records.push({item:x,popup,shot});
    await page.keyboard.press('Escape');await idle();
   }catch(e){records.push({item:x,error:String(e).slice(0,100)});}
  }
 }
 return {available:items.length,records};
}
async function paginate(s,route,w){
 const report=[];
 for(const t of s.tables.slice(0,4)){
  if(!t.pageSize&&!t.next&&!t.sorts.length)continue;
  const e={i:t.i,initial:t};
  try{
   if(t.pageSize){
    await click(t.pageSize.q,'打开列表每页条数');
    const popup=await page.evaluate(dropdown);
    const choice=popup?.items.find(q=>!q.selected&&!q.disabled&&/^\d+\s*条/.test(q.text));
    if(choice){
     await click(comboPopup+' .ant-select-item-option >> nth='+choice.i,'切换列表每页条数',true);
     e.size={name:choice.text,state:(await page.evaluate(inspect,'list')).tables[t.i]};
    }else{e.size={popup,limited:'没有可用其他每页条数'};await closePopup();}
   }
   const now=(await page.evaluate(inspect,'list')).tables[t.i];
   if(now?.next&&!now.next.disabled){
    await click(now.next.q,'实际切换到下一页',true);
    const after=(await page.evaluate(inspect,'list')).tables[t.i];
    e.next={before:now,after};
    if(after?.prev&&!after.prev.disabled){
     await click(after.prev.q,'返回分页起点',true);
     e.previous=(await page.evaluate(inspect,'list')).tables[t.i];
    }
   }
   if(t.sorts.length){
    const nowSort=(await page.evaluate(inspect,'list')).tables[t.i]?.sorts?.[0];
    if(nowSort){
     await click(nowSort.q,'切换可用表头排序',true);
     e.sorted=(await page.evaluate(inspect,'list')).tables[t.i];
    }
   }
   if(e.size?.state||e.next||e.sorted)e.shot=await screenshot(slug(route)+'-pager-'+w+'-'+t.i);
   report.push(e);
  }catch(x){e.error=String(x).slice(0,180);report.push(e);await closePopup();}
 }
 return report;
}
async function search(s,route,w){
 const f=s.forms.find(x=>x.widgets.some(j=>['text','search'].includes(j.kind)&&/搜索|关键字|查询/.test(j.owner||j.label)&&!j.disabled)&&x.widgets.some(j=>/^(查询|搜索)(商品|订单)?$/.test(j.label.replace(/\s/g,''))&&!j.disabled));
 if(!f)return {limited:'无可确认的关键词与查询按钮组合'};
 const field=f.widgets.find(j=>['text','search'].includes(j.kind)&&/搜索|关键字|查询/.test(j.owner||j.label)&&!j.disabled);
 const btn=f.widgets.find(j=>/^(查询|搜索)(商品|订单)?$/.test(j.label.replace(/\s/g,''))&&!j.disabled);
 const cell=s.keyRows[0]?.cells.find(x=>/^[A-Z][A-Z\d]{1,8}-[A-Z0-9-]+$/.test(x));
 if(!cell)return {limited:'当前列表没有可确认的业务编号'};
 const pos=Number(f.q.split('/').at(-1)?.match(/\d+/)?.[0]);
 await page.snapshot();await page.fill(field.q,cell);await idle();
 await click(btn.q,'用已有业务编号查询',true);
 const found=await page.evaluate(inspect,'list');
 const foundShot=await screenshot(slug(route)+'-search-'+w);
 await page.snapshot();await page.fill(field.q,'UIQA-NO-MATCH-20261214-73491');await idle();
 await click(btn.q,'查询不存在的安全关键词',true);
 const empty=await page.evaluate(inspect,'list');
 const emptyShot=await screenshot(slug(route)+'-empty-'+w);
 const clear=empty.buttons.filter(b=>b.text.replace(/\s/g,'')==='清空筛选'&&b.type==='button'&&!b.disabled);
 let reset=null;
 if(clear.length===1){
  await click(clear[0].q,'清空筛选恢复已存记录',true);
  reset=await page.evaluate(inspect,'list');
 }else{
  await page.snapshot();await page.fill(field.q,'');await click(btn.q,'清空关键词后重新查询',true);
  reset=await page.evaluate(inspect,'list');
 }
 return {cell,found:found.keyRows.map(r=>r.cells),foundShot,emptyText:empty.body.slice(0,1800),emptyRows:empty.keyRows.length,emptyShot,clear:clear.length,reset:reset.keyRows.map(r=>r.cells)};
}
function pageOverflow(r){return r.width>r.view[0]+1}

const desk=screens[0];
const modalOpener={
 '/':'新增日程',
 '/warehouse/stocktakes':'新建盘点单',
 '/organization/users':'新增用户',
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
 return 'xpath='+scope+'//button[@type="button" and not(@disabled) and not(ancestor::*[@role="dialog"]) and translate(normalize-space(.)," ","")='+JSON.stringify(name.replaceAll(' ',''))+']';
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
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))));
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
async function checkForms(rec,codes){
 const route=rec.route;
 const label=modalOpener[route]||ref[route]?.opener;
 if(!label)return;
 await resize(desk);await nav(route,true);
 for(const s of screens){
  await resize(s);
  try{
   const first=await openForm(label);
   const openShot=await screenshot(slug(route)+'-create-'+s[0]);
   await page.keyboard.press('Tab');await idle();
   const f1=await focus();
   await page.keyboard.press('Shift+Tab');await idle();
   const f2=await focus();
   const esc=await closeModal('escape');
   const entry={view:s,first,f1,f2,esc,shot:openShot};
   if(codes.includes('D10')&&s[0]===1440){
    if(first.buttons.some(b=>b.name==='Close'||b.name==='关闭')){
     await openForm(label);entry.x=await closeModal('x');
    }
    if(first.buttons.some(b=>b.name==='取消'&&!b.disabled&&b.type==='button')){
     await openForm(label);entry.cancel=await closeModal('cancel');
    }
   }
   rec.forms.push(entry);
  }catch(e){
   rec.forms.push({view:s,error:String(e).slice(0,210)});
   try{await closeModal('escape');}catch{await page.reload();await ready(page);}
  }
 }
}
function candidates(route,initial,codes){
 const list=initial.keyRows||[];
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
 if(codes.includes('C08')){
  const statuses=/^(草稿|已提交|待审批|已审批|已关闭|已完成|已入库|已出库|已寄出|启用|停用|已锁定|已收票|已报价|待处理|已登记|已退税|已付清)$/;
  const current=new Set(selected.flatMap(x=>x.cells.filter(s=>statuses.test(s))));
  const extra=list.find(x=>x.view&&!selected.some(y=>y.key===x.key)&&x.cells.some(s=>statuses.test(s)&&!current.has(s)));
  if(extra)selected.push(extra);
 }
 return selected.slice(0,codes.includes('C08')||codes.includes('A06')?2:1);
}
for(const route of [...new Set(targets.map(x=>x.route))]){
 if(results.some(x=>x.route===route&&x.build===build&&x.complete))continue;
 const codes=targets.filter(x=>x.route===route).map(x=>x.id);
 const rec={route,build,codes,forms:[],detail:[],tables:[],navigation:[],errors:[]};
 try{
  await resize(desk);await nav(route,true);
  const initial=await page.evaluate(inspect,'list');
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
    await resize(desk);await nav(route,true);
    const selected=await detailOpen(route,item,initial);
    detail.code=selected.code;detail.path=selected.state.path;
    const modal=!!(await modalState());
    for(const size of screens){
     await resize(size);
     const state=await page.evaluate(inspect,modal?'dialog':'list');
     const shot=await screenshot(slug(route)+'-detail-'+i+'-'+size[0]);
     const v={...state,shot};
     if(codes.includes('A01')&&!modal&&new URL(await page.url()).pathname!==route){
      await page.reload();await ready(page);
      const after=await page.evaluate(inspect,'list');v.refresh={path:after.path,title:after.title,matched:!!(detail.code&&after.body.includes(detail.code))};
     }
     if(codes.includes('C07'))v.tails=await tableTail(state,route,size[0],modal?'dialog':'list');
     detail.views.push(v);
    }
    const edit=safeEdit[route];
    if(!modal&&edit&&codes.includes('D01')){
     for(const size of screens){
      try{
       await resize(size);
       const n=await page.evaluate(edit=>[...document.querySelectorAll('.react-workspace button[type=button]')].filter(b=>!b.disabled&&b.getClientRects().length&&b.innerText.replace(/\s/g,'')===edit).length,edit);
       if(n!==1){detail.edit.push({view:size,limited:'当前样本没有可用编辑入口'});continue;}
       const state=await openForm(edit);
       detail.edit.push({view:size,state,shot:await screenshot(slug(route)+'-edit-'+size[0]),escape:await closeModal('escape')});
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
  if(codes.some(c=>['D01','D10','G03','B07'].includes(c)))await checkForms(rec,codes);
 }catch(e){
  rec.errors.push(String(e).slice(0,220));
  if(new URL(await page.url()).pathname==='/login')throw e;
  await page.reload();await ready(page);
 }
 rec.complete=true;
 const k=results.findIndex(x=>x.route===route);
 if(k<0)results.push(rec);else results[k]=rec;
 await fs.writeFile(file,JSON.stringify(results,null,2)+'\n');
 console.log(route,rec.forms.filter(x=>x.first).length,rec.detail.map(x=>x.views.length),rec.errors);
}
await page.cdp('Emulation.clearDeviceMetricsOverride');
console.log(build,results.length);
