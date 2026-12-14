const fs=await import('node:fs/promises');
const root='/Users/dev/Documents/新裴贸易/docs/uiqa';
const dir=root+'/UIQA-20261214/interaction-500';
const {ready,menu,noDialog,financeHome}=await import(root+'/UIQA-20261209/read-only-session.mjs');
const task=await useTaskSpace('新裴贸易 三批验收续检');
const page=task.page('p1');
const targets=JSON.parse(await fs.readFile(dir+'/覆盖矩阵.json'));
const ref=JSON.parse(await fs.readFile(root+'/UIQA-20261214/acceptance-500/已知入口.json'));
const file=dir+'/筛选浮层补验.json';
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
}
async function click(selector,label,wait=false){
 await page.click(selector,{label});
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
 const sampleCells=[];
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
const advancedRoutes=new Set(['/masterdata/suppliers','/masterdata/customers','/masterdata/partners']);
const dateRoutes=new Set(['/sample/requests','/sample/deliveries']);
const originalList=JSON.parse(await fs.readFile(dir+'/列表实测.json'));
const routes=[...new Set(targets.map(x=>x.route))];
const statusSelector='button.topbar-bell-button[type=button]';
function panel(selector) {
 const p=[...document.querySelectorAll(selector)].find(x=>x.getClientRects().length&&getComputedStyle(x).visibility!=='hidden');
 if(!p)return null;
 const r=p.getBoundingClientRect();
 const items=[...p.querySelectorAll('button,[role=menuitem],[role=button]')].filter(e=>e.getClientRects().length&&!e.disabled&&e.getAttribute('aria-disabled')!=='true').map(e=>{
  const b=e.getBoundingClientRect(), x=b.left+b.width/2,y=b.top+b.height/2;
  const hit=x>=0&&x<innerWidth&&y>=0&&y<innerHeight?e.contains(document.elementFromPoint(x,y)):null;
  return {label:e.getAttribute('aria-label')||e.innerText.trim().slice(0,65),hit};
 });
 return {box:[r.left,r.top,r.right,r.bottom],view:[innerWidth,innerHeight],text:p.innerText.slice(0,380),items};
}
async function filterDate(route,s,size){
 const form=s.forms.find(f=>f.widgets.filter(x=>x.kind==='date'&&!x.disabled).length===2&&f.widgets.some(x=>x.type==='submit'||x.kind==='submit'));
 if(!form)return {limited:'未找到确定的日期范围和只读查询表单'};
 const inputs=form.widgets.filter(x=>x.kind==='date'&&!x.disabled);
 const button=form.widgets.find(x=>x.kind==='submit'&&/查\s*询/.test(x.label)&&!x.disabled);
 if(!button)return {limited:'未找到明确的日期查询按钮'};
 const read=()=>page.evaluate(qs=>{
  const get=q=>document.evaluate(q.slice(6),document,null,XPathResult.FIRST_ORDERED_NODE_TYPE,null).singleNodeValue;
  return qs.map(q=>get(q)?.value??null);
 },inputs.map(v=>v.q));
 await page.snapshot();
 await page.fill(inputs[0].q,'2026-11-01');
 await page.fill(inputs[1].q,'2026-11-30');
 const matchingValues=await read();
 await click(button.q,'按日期范围查询已有样本',true);
 const present=await page.evaluate(inspect,'list');
 const presentShot=await screenshot(slug(route)+'-range-existing-'+size[0]);
 await page.snapshot();
 await page.fill(inputs[0].q,'2001-01-01');
 await page.fill(inputs[1].q,'2001-01-31');
 const missingValues=await read();
 await click(button.q,'查询无匹配日期区间',true);
 const missing=await page.evaluate(inspect,'list');
 const missingShot=await screenshot(slug(route)+'-range-empty-'+size[0]);
 const clear=missing.buttons.find(x=>x.text.replace(/\s/g,'')==='清空筛选'&&x.type==='button'&&!x.disabled);
 let reset;
 if(clear){
  await click(clear.q,'清空日期筛选条件',true);
  reset={values:await read(),rows:(await page.evaluate(inspect,'list')).keyRows,shot:await screenshot(slug(route)+'-range-reset-'+size[0])};
 }
 return {matchingValues,missingValues,present:present.keyRows,missing:missing.keyRows,empty:missing.body.slice(0,1100),reset,presentShot,missingShot};
}
async function extraKeyboard(s){
 const component=s.forms.flatMap(f=>f.widgets).find(x=>x.kind==='combobox'&&!x.disabled);
 if(!component)return null;
 await page.snapshot();await page.focus(component.q);await idle();
 await page.keyboard.press('Enter');await idle();
 const opened=await page.evaluate(dropdown);
 if(!opened)return {opened:false,target:component};
 await page.keyboard.press('ArrowDown');await idle();
 await page.keyboard.press('Escape');await idle();
 const focus=(await page.evaluate(inspect,'list')).focus;
 return {target:component,opened:!!opened.items.length,closed:!(await endOpen()),focus};
}
for(const route of routes){
 const codes=targets.filter(x=>x.route===route).map(x=>x.id);
 // Global notification popover is shared. Its viewport boundaries are recorded
 // on each evaluated parent layout without clicking notification rows.
 if(!codes.some(i=>['C05','C06','B02','B08'].includes(i))&&!advancedRoutes.has(route)&&!dateRoutes.has(route))continue;
 if(results.some(r=>r.route===route&&r.views.length===3))continue;
 const record={route,build,views:[],errors:[]};
 try{
  await resize(screens[0]);await nav(route,true);
  for(const size of screens){
   await resize(size);
   const v={view:size};
   try{
    if(advancedRoutes.has(route)){
     const q='button.advanced-filter-toggle[type=button]';
     const expanded=await page.evaluate(q=>document.querySelector(q)?.getAttribute('aria-expanded'),q);
     if(expanded==='false')await click(q,'打开往来资料高级筛选');
     const full=await page.evaluate(inspect,'list');
     v.advanced={count:full.forms.flatMap(f=>f.widgets).length,shot:await screenshot(slug(route)+'-advanced-'+size[0]),filters:await filters(full,route,size[0],codes),dates:await dateFilters(full,route,size[0])};
     if(await page.evaluate(q=>document.querySelector(q)?.getAttribute('aria-expanded')==='true',q))await click(q,'收起高级筛选');
    }
    if(dateRoutes.has(route))v.range=await filterDate(route,await page.evaluate(inspect,'list'),size);
    if(route==='/finance/port-data'){
     const view=await page.evaluate(inspect,'list');
     const panel=view.forms.find(f=>f.widgets.some(w=>w.owner==='报关单号'&&w.kind==='text'));
     const field=panel?.widgets.find(w=>w.owner==='报关单号'&&w.kind==='text');
     const query=panel?.widgets.find(w=>w.kind==='submit'&&/^查\s*询$/.test(w.label)&&!w.disabled);
     if(field&&query){
      await page.snapshot();await page.fill(field.q,'UIQA-NO-MATCH-20261214-73491');
      await click(query.q,'查询不存在的报关编号',true);
      const after=await page.evaluate(inspect,'list');
      const clear=after.buttons.find(x=>x.type==='button'&&x.text.replace(/\s/g,'')==='清空筛选'&&!x.disabled);
      v.portQuery={after:after.tables[0],before:view.tables[0],body:after.body.slice(0,1800),shot:await screenshot(slug(route)+'-no-match-'+size[0]),clear:!!clear};
      if(clear){
       await click(clear.q,'清空报关编号筛选',true);
       v.portQuery.restored=(await page.evaluate(inspect,'list')).tables[0];
      }
     }
    }
    if(codes.includes('C05')){
     await closePopup();
     const q='.ant-popover:not(.ant-popover-hidden)';
     await click(statusSelector,'打开通知列表浮层');
     const state=await page.evaluate(panel,q);
     v.notification=state?{...state,shot:await screenshot(slug(route)+'-notification-'+size[0])}:null;
     await click(statusSelector,'收起通知列表浮层');
     const list=await page.evaluate(inspect,'list');
     v.popoverTargets={selectCount:list.forms.flatMap(f=>f.widgets).filter(w=>w.kind==='combobox'&&!w.disabled).length,dateCount:list.forms.flatMap(f=>f.widgets).filter(w=>w.kind==='date'||w.kind==='datetime-local'||w.cls.includes('ant-picker')).length};
     const column=list.buttons.find(x=>x.type==='button'&&!x.disabled&&/^(列设置|显示列|列显示设置|自定义列|设置列视图)$/.test(x.text));
     v.popoverTargets.column=!!column;
     if(column){
      await click(column.q,'打开列显示设置');
      const panelState=await page.evaluate(panel,'.ant-popover:not(.ant-popover-hidden),.ant-dropdown:not(.ant-dropdown-hidden)');
      if(panelState)v.columns={...panelState,shot:await screenshot(slug(route)+'-columns-'+size[0])};
      await click(column.q,'收起列显示设置');
     }
    }
    if(codes.includes('C06')&&size[0]===390){
     const active=await page.evaluate(inspect,'list');
     const t=active.tables.find(t=>t.pageSize);
     if(t){
      const control=await page.evaluate(q=>{
       const input=document.evaluate(q.slice(6),document,null,XPathResult.FIRST_ORDERED_NODE_TYPE,null).singleNodeValue;
       const root=input?.closest('.ant-select');
       if(!root)return null;
       const p=[];let x=root;
       while(x&&x.tagName!=='HTML'){
        const siblings=[...x.parentElement.children].filter(k=>k.tagName===x.tagName);
        p.unshift(x.tagName.toLowerCase()+'['+(siblings.indexOf(x)+1)+']');x=x.parentElement;
       }
       return 'xpath=/html/'+p.join('/');
      },t.pageSize.q);
      if(control){
       try{
        const geometry=q=>{
          const e=document.evaluate(q.slice(6),document,null,XPathResult.FIRST_ORDERED_NODE_TYPE,null).singleNodeValue;
          if(!e)return null;
          const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
          const hit=e.contains(document.elementFromPoint(x,y));
          return {x,y,hit,top:r.top,bottom:r.bottom,w:r.width,h:r.height,view:[innerWidth,innerHeight],optionsDisplay:getComputedStyle(e.closest('.ant-pagination-options')||e).display};
        };
        let g=await page.evaluate(geometry,control);
        if(g&&g.h>2&&(g.y<75||g.y>g.view[1]-30)){
          await page.mouse.move(370,Math.round(g.view[1]*.7),{label:'定位手机分页纵向滚动区'});
          await page.mouse.wheel(0,g.y-g.view[1]*.63,{label:'滚动至手机分页控制区'});
          await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))));
          g=await page.evaluate(geometry,control);
        }
        if(g?.optionsDisplay==='none'||(g&&g.w===0&&g.h===0)){
         v.mobilePager={before:t,geometry:g,limited:'手机断点隐藏每页条数选择器，上一页和下一页仍在分页栏'};
        }else{
         if(g?.hit)await click(control,'打开手机分页的条数选择框');
         else if(g&&g.h>0&&g.w>0){
          await page.snapshot({scope:'full_page'});
          await page.focus(t.pageSize.q);
          await page.keyboard.press('Enter');await idle();
         }
         const open=await page.evaluate(dropdown),option=open?.items.find(x=>!x.selected&&!x.disabled&&/^\d+\s*条/.test(x.text));
         if(option){
          await click(comboPopup+' .ant-select-item-option >> nth='+option.i,'切换手机分页条数',true);
          const state=(await page.evaluate(inspect,'list')).tables[t.i];
          v.mobilePager={before:t,open,option,geometry:g,after:state,shot:await screenshot(slug(route)+'-mobile-pager')};
         }else v.mobilePager={before:t,open,geometry:g,limited:'当前条数选择不可进入'};
         await closePopup();
        }
       }catch(e){
        v.mobilePager={before:t,error:String(e).slice(0,180)};await closePopup();
       }
      }
     }
    }
    if(codes.includes('B02')){
     const focusable=(await page.evaluate(inspect,'list')).forms.flatMap(f=>f.widgets).find(x=>!x.disabled&&['text','search'].includes(x.kind)&&!x.cls.includes('ant-select'));
     if(focusable){
      const sample=q=>{
       const e=document.evaluate(q.slice(6),document,null,XPathResult.FIRST_ORDERED_NODE_TYPE,null).singleNodeValue;
       if(!e)return null;
       const c=getComputedStyle(e),r=e.getBoundingClientRect(),w=e.closest('.ant-input-affix-wrapper');
       const siblings=[...(w?.querySelectorAll('.ant-input-prefix,.ant-input-suffix')||[])].map(k=>{const b=k.getBoundingClientRect();return {kind:k.className,y:b.y+b.height/2};});
       return {value:e.value,active:document.activeElement===e,padding:[parseFloat(c.paddingTop),parseFloat(c.paddingBottom)],line:parseFloat(c.lineHeight),box:[r.x,r.y,r.width,r.height],borders:[parseFloat(c.borderTopWidth),parseFloat(c.borderBottomWidth)],icons:siblings};
      };
      const before=await page.evaluate(sample,focusable.q);
      await page.snapshot();await page.focus(focusable.q);await idle();
      const focus=await page.evaluate(sample,focusable.q);
      await page.fill(focusable.q,'UIQA 可读文字 20261214');await idle();
      const filled=await page.evaluate(sample,focusable.q);
      const shot=await screenshot(slug(route)+'-text-center-'+size[0]);
      await page.fill(focusable.q,before?.value||'');await ready(page);
      v.textCenter={before,focus,filled,shot};
     }
    }
    if(codes.includes('B08')){
     v.numeric=await page.evaluate(()=>{
      const cells=[...document.querySelectorAll('.react-workspace tbody td')].filter(x=>x.getClientRects().length).slice(0,380);
      const verified=[],split=[];
      for(const cell of cells){
       const walker=document.createTreeWalker(cell,NodeFilter.SHOW_TEXT);
       let text;
       while((text=walker.nextNode())){
        for(const m of text.data.matchAll(/-?\d[\d,]*\.\d{2}(?!\d)|\b20\d{2}-\d{2}-\d{2}\b/g)){
         const range=document.createRange();range.setStart(text,m.index);range.setEnd(text,m.index+m[0].length);
         const rects=[...range.getClientRects()].filter(r=>r.width&&r.height);
         const lines=new Set(rects.map(r=>Math.round(r.y)));
         if(lines.size>1)split.push({value:m[0],cell:cell.innerText});
         else if(lines.size)verified.push(m[0]);
        }
       }
      }
      return {checked:verified.length,examples:[...new Set(verified)].slice(0,8),split:split.slice(0,12)};
     });
    }
    if(codes.includes('G03'))v.keyboard=await extraKeyboard(await page.evaluate(inspect,'list'));
    if(codes.includes('C03')){
     const state=await page.evaluate(inspect,'list');
     const control=state.forms.flatMap(f=>f.widgets).find(q=>q.kind==='combobox'&&!q.disabled);
     if(control&&state.headings.some(h=>h.tag==='H1')){
      await click(control.q,'打开选择器核对外部点击');
      const opened=await page.evaluate(dropdown);
      if(opened){
       await click('.react-workspace h1','点击标题收起选择器');
       const later=await page.evaluate(inspect,'list');
       const same=later.forms.flatMap(f=>f.widgets).find(x=>x.q===control.q);
       v.outside={open:true,closed:!(await endOpen()),unchanged:same?.val===control.val,shot:await screenshot(slug(route)+'-outside-'+size[0])};
      }
     }
    }
   }catch(e){v.error=String(e).slice(0,185);await closePopup();}
   record.views.push(v);
   if(advancedRoutes.has(route)||dateRoutes.has(route)||route==='/finance/port-data')await returnToList(route);
  }
 }catch(e){record.errors.push(String(e).slice(0,220));if(new URL(await page.url()).pathname==='/login')throw e;await page.reload();await ready(page);}
 results.push(record);await fs.writeFile(file,JSON.stringify(results,null,2)+'\n');console.log(route,record.views.length,record.errors);
}

const stateFile=dir+'/完成态补验.json';
const states=[];
for(const [route,code] of [['/masterdata/products','UIQA-20261117-05-P02'],['/workspace/schedules','QA261112 测试日程'],['/','QA261112 测试日程']]){
 const row={route,code,views:[],build};
 try{
  await resize(screens[0]);await nav(route,true);
  let listText='';
  if(route==='/masterdata/products'){
   await click('input[role=combobox][aria-label="状态筛选"]','展开商品状态筛选');
   await click(comboPopup+' .ant-select-item-option[title="停用"]','选择停用商品状态');
   const verify=await page.evaluate(()=>[...document.querySelectorAll('form.inline-filters button[type="submit"]')].filter(x=>x.getClientRects().length&&!x.disabled).map(x=>[x.getAttribute('aria-label'),x.title]));
   if(verify.length!==1||!verify[0].includes('查询商品'))throw Error('商品列表查询入口不一致');
   await click('form.inline-filters button[type=submit]','查询已有停用商品',true);
   const a=await page.evaluate(inspect,'list');
   const match=a.keyRows.find(z=>z.cells.includes(code)&&z.cells.includes('停用'));
   if(!match)throw Error('没有找到指定的停用商品');
   listText=match.cells.join(' ');
   await click('xpath=//tr[@data-row-key='+JSON.stringify(match.key)+']//button[@type="button" and normalize-space(.)="查看详情"]','打开停用商品详情',true);
  }else{
   const q='button.dashboard-timeline-item:has-text('+JSON.stringify(code)+')';
   listText=await page.evaluate(code=>[...document.querySelectorAll('button.dashboard-timeline-item')].find(x=>x.innerText.includes(code))?.innerText,code);
   if(!listText?.includes('已结束'))throw Error('缺结束日程样本');
   await click(q,'打开已结束日程的详情');
  }
  for(const s of screens){
   await resize(s);
   const read=await page.evaluate(inspect,route==='/masterdata/products'?'list':'dialog');
   row.views.push({view:s,list:listText,details:read.body,path:read.path,shot:await screenshot(slug(route)+'-complete-state-'+s[0])});
  }
  if(route!=='/masterdata/products'){
   await page.keyboard.press('Escape');await page.waitForSelector('[role=dialog]',{state:'hidden'});await ready(page);
  }
 }catch(e){
  row.error=String(e).slice(0,220);
  if(new URL(await page.url()).pathname==='/login')throw e;
  await page.reload();await ready(page);
 }
 states.push(row);await fs.writeFile(stateFile,JSON.stringify(states,null,2)+'\n');
}
await page.cdp('Emulation.clearDeviceMetricsOverride');
console.log(build,results.length);
