const fs=await import('node:fs/promises');
const root='/Users/dev/Documents/新裴贸易/docs/uiqa';
const dir=root+'/UIQA-20261214/interaction-500';
const {ready,menu,noDialog,financeHome}=await import(root+'/UIQA-20261209/read-only-session.mjs');
const task=await useTaskSpace('新裴贸易 三批验收续检');
const page=task.page('p1');
const targets=JSON.parse(await fs.readFile(dir+'/覆盖矩阵.json'));
const ref=JSON.parse(await fs.readFile(root+'/UIQA-20261214/acceptance-500/已知入口.json'));
const file=dir+'/日期控件复核.json';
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
async function readDate(q){
 return page.evaluate(q=>document.evaluate(q.slice(6),document,null,XPathResult.FIRST_ORDERED_NODE_TYPE,null).singleNodeValue?.value,q);
}
async function dateByKeys(q,value){
 await page.snapshot({scope:'full_page'});
 await page.hover(q,{label:'定位日期输入区'});
 const r=await page.evaluate(q=>{
  const e=document.evaluate(q.slice(6),document,null,XPathResult.FIRST_ORDERED_NODE_TYPE,null).singleNodeValue;
  const b=e.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height,min:e.min,max:e.max};
 },q);
 await page.mouse.click(Math.round(r.x+25),Math.round(r.y+r.h/2),{label:'定位原生日期的年份段'});
 await page.keyboard.press('Backspace');
 for(const digit of value.replaceAll('-',''))await page.keyboard.press(digit);
 const actual=await readDate(q);
 if(actual===value){await page.keyboard.press('Tab');await idle();return await readDate(q);}
 // Some browser date editors advance only after explicit movement.
 await page.mouse.click(Math.round(r.x+25),Math.round(r.y+r.h/2),{label:'重新聚焦日期年份段'});
 await page.keyboard.press('Backspace');
 for(const digit of value.slice(0,4))await page.keyboard.press(digit);
 await page.mouse.click(Math.round(r.x+54),Math.round(r.y+r.h/2),{label:'定位原生日期的月份段'});
 await page.keyboard.press('Backspace');
 for(const digit of value.slice(5,7))await page.keyboard.press(digit);
 await page.mouse.click(Math.round(r.x+76),Math.round(r.y+r.h/2),{label:'定位原生日期的日期段'});
 await page.keyboard.press('Backspace');
 for(const digit of value.slice(8,10))await page.keyboard.press(digit);
 await page.keyboard.press('Tab');await idle();
 return readDate(q);
}
for(const route of ['/sample/requests','/sample/deliveries']){
 const result={route,build,views:[],errors:[]};
 try{
  await resize(screens[0]);await nav(route,true);
  for(const size of screens){
   await resize(size);
   const s=await page.evaluate(inspect,'list');
   const form=s.forms.find(f=>f.widgets.filter(q=>q.kind==='date').length===2);
   const controls=form?.widgets.filter(q=>q.kind==='date')||[];
   const query=form?.widgets.find(q=>q.kind==='submit'&&/^查\s*询$/.test(q.label));
   const row={view:size};
   try{
    if(controls.length!==2||!query)throw Error('未找到单一安全日期筛选表单');
    row.matchingValues=[await dateByKeys(controls[0].q,'2026-11-01'),await dateByKeys(controls[1].q,'2026-11-30')];
    await click(query.q,'按原生日期范围查询',true);
    const matched=await page.evaluate(inspect,'list');
    row.present=matched.keyRows;row.presentShot=await screenshot(slug(route)+'-date-key-existing-'+size[0]);
    row.missingValues=[await dateByKeys(controls[0].q,'2001-01-01'),await dateByKeys(controls[1].q,'2001-01-31')];
    await click(query.q,'查询无样本日期区间',true);
    const filtered=await page.evaluate(inspect,'list');
    row.missing=filtered.keyRows;row.emptyText=filtered.body.slice(0,1600);row.missingShot=await screenshot(slug(route)+'-date-key-empty-'+size[0]);
    const reset=filtered.buttons.find(b=>b.type==='button'&&b.text.replace(/\s/g,'')==='清空筛选'&&!b.disabled);
    if(reset){
     await click(reset.q,'清空日期并恢复原列表',true);
     row.reset={values:[await readDate(controls[0].q),await readDate(controls[1].q)],rows:(await page.evaluate(inspect,'list')).keyRows,shot:await screenshot(slug(route)+'-date-key-reset-'+size[0])};
    }
   }catch(e){row.error=String(e).slice(0,220);}
   result.views.push(row);
   await resize(screens[0]);await nav(route,true);
  }
 }catch(e){result.errors.push(String(e).slice(0,220));await page.reload();await ready(page);}
 results.push(result);
 await fs.writeFile(file,JSON.stringify(results,null,2)+'\n');
 console.log(route,result.views.map(x=>[x.matchingValues,x.missingValues,x.reset?.values]));
}
await page.cdp('Emulation.clearDeviceMetricsOverride');
// Recheck the overview table cell that was measured on multiple text lines.
const split={route:'/finance/tax',value:'2026-12-12',build,views:[]};
await resize(screens[0]);await nav(split.route,true);
for(const size of screens){
 try{
  await resize(size);
  const list=await page.evaluate(value=>{
   const cells=[...document.querySelectorAll('.react-workspace tbody td')];
   return cells.filter(c=>c.innerText.trim()===value&&c.getClientRects().length).map((e,i)=>{
    const r=document.createRange();r.selectNodeContents(e);
    const b=e.getBoundingClientRect();
    return {i,box:[b.x,b.y,b.width,b.height],lines:[...new Set([...r.getClientRects()].filter(r=>r.width>1&&r.height>1).map(r=>Math.round(r.top)))],head:e.closest('table').querySelector('thead')?.innerText.slice(0,160)};
   });
  },split.value);
  const target=list.find(x=>x.lines.length>1)||list[0];
  if(!target){split.views.push({view:size,limited:'指定原核销单有效期未出现'});continue;}
  const selector='css=.react-workspace tbody td:text-is('+JSON.stringify(split.value)+') >> nth='+target.i;
  await page.snapshot({scope:'full_page'});
  await page.hover(selector,{label:'定位原核销单的有效期'});
  const measure=await page.evaluate(({value,index})=>{
   const cell=[...document.querySelectorAll('.react-workspace tbody td')].filter(c=>c.innerText.trim()===value&&c.getClientRects().length)[index];
   const b=cell.getBoundingClientRect(),r=document.createRange();r.selectNodeContents(cell);
   return {text:cell.innerText.trim(),box:[b.x,b.y,b.width,b.height],lines:[...new Set([...r.getClientRects()].filter(r=>r.width>1&&r.height>1).map(r=>Math.round(r.top)))],heads:cell.closest('table').querySelector('thead')?.innerText.replace(/\s+/g,' ').trim()};
  },{value:split.value,index:target.i});
  split.views.push({view:size,measure,shot:await screenshot('finance-tax-due-date-'+size[0])});
 }catch(e){split.views.push({view:size,error:String(e).slice(0,180)});}
}
await fs.writeFile(dir+'/核销单日期折行.json',JSON.stringify(split,null,2)+'\n');
await page.cdp('Emulation.clearDeviceMetricsOverride');
