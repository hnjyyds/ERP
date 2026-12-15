const fs=await import('node:fs/promises');
const root='/Users/dev/Documents/新裴贸易/docs/uiqa';
const dir=root+'/UIQA-20261214/workflow-500';
const {ready,menu,noDialog,financeHome}=await import(root+'/UIQA-20261209/read-only-session.mjs');
const task=await useTaskSpace('新裴贸易 三批验收续检');
const page=task.page('p1');
const targets=JSON.parse(await fs.readFile(dir+'/覆盖矩阵.json'));
const screens=[[1440,900],[1280,720],[390,844]];
const slug=r=>r==='/'?'dashboard':r.slice(1).replaceAll('/','-');
await ready(page);
const build=await page.evaluate(()=>[...document.scripts].map(x=>x.src).find(x=>x.includes('/assets/index-'))?.split('/').at(-1));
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
 const path='screenshots/'+key+'.png';await page.screenshot({path:dir+'/'+path});return path;
}
const output=dir+'/专项实测.json';
const results=await fs.readFile(output,'utf8').then(JSON.parse,()=>[]);
const partnerFilters=new Set(['/masterdata/suppliers','/masterdata/customers','/masterdata/partners']);
const productDrafts={
 '/purchase/inquiries':{open:'新增采购询价',field:'商品'},
 '/sales/quotations':{open:'新增出口报价',field:'商品'},
 '/sample/records':{open:'新增样品',field:'关联商品|关联产品|商品|产品'},
 '/sample/requests':{open:'新增打样单',field:'打样产品|明细产品|商品|产品'},
};
const targetRoutes=targets.filter(x=>['A01','A03','C05','E06','G02'].includes(x.id)||x.route==='/organization/users'||partnerFilters.has(x.route)||x.route in productDrafts);
const appOrigin='http://localhost:8080';
function popupState(){
 const visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
 return [...document.querySelectorAll('.ant-dropdown:not(.ant-dropdown-hidden),.ant-popover:not(.ant-popover-hidden),.ant-picker-dropdown:not(.ant-picker-dropdown-hidden),.ant-select-dropdown:not(.ant-select-dropdown-hidden)')].filter(visible).map(e=>{
  const p=e.getBoundingClientRect();
  return {className:e.className,position:[p.left,p.top,p.right,p.bottom],viewport:[innerWidth,innerHeight],text:e.innerText.trim().slice(0,900),scrollers:[...e.querySelectorAll('div,ul')].filter(x=>x.clientHeight>4&&x.scrollHeight>x.clientHeight+2&&/auto|scroll/.test(getComputedStyle(x).overflowY)).map(x=>{const p=x.getBoundingClientRect();return {pos:[p.left,p.top,p.right,p.bottom],max:x.scrollHeight-x.clientHeight,top:x.scrollTop};})};
 });
}
function knownTargets(){
 const root=document.querySelector('.react-workspace');
 const visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
 const full=e=>(e.getAttribute('aria-label')||e.title||e.innerText||'').trim().replace(/\s+/g,' ');
 const path=e=>{
  const parts=[];
  while(e.tagName!=='HTML'){const nodes=[...e.parentElement.children].filter(x=>x.tagName===e.tagName);parts.unshift(e.tagName.toLowerCase()+'['+(nodes.indexOf(e)+1)+']');e=e.parentElement;}
  return 'xpath=/html/'+parts.join('/');
 };
 return [
  ...[...root.querySelectorAll('button[type=button]')].filter(x=>visible(x)&&!x.disabled&&/^(列设置|显示列|配置列|自定义列)$/.test(full(x))).map(e=>({q:path(e),name:full(e),kind:'column'})),
  ...[...root.querySelectorAll('.ant-picker input[readonly],.ant-picker input[placeholder]')].filter(x=>visible(x)&&!x.disabled&&!x.closest('.ant-picker-disabled')).map(e=>({q:path(e),name:e.placeholder||e.getAttribute('aria-label')||'日期',kind:'date'})),
 ];
}
async function floating(route){
 const snapshots=[];
 for(const viewport of screens){
  await resize(viewport);
  const targets=await page.evaluate(knownTargets);
  const views=[];
  for(const [i,d] of targets.slice(0,4).entries()){
   try{
    await click(d.q,'展开列设置或日期浮层');
    const before=await page.evaluate(popupState);
    const shot=await screenshot(slug(route)+'-supplement-popup-'+viewport[0]+'-'+i);
    let afterScroll=null;
    const box=before[0]?.scrollers[0];
    if(box&&box.max>5){
     const [x,y,r,b]=box.pos;
     if(x>=0&&y>=0&&r<=viewport[0]&&b<=viewport[1]){
      await page.mouse.move(Math.round((x+r)/2),Math.round((y+b)/2),{label:'定位浮层内部滚动区域'});
      await page.mouse.wheel(0,box.max+50,{label:'滚至浮层最末选项'});await idle();
      afterScroll=await page.evaluate(popupState);
     }
    }
    await page.keyboard.press('Escape');await idle();
    let after=await page.evaluate(popupState);
    if(after.some(x=>x.text)){
     const title=await page.evaluate(()=>document.querySelector('main h1')?.getClientRects().length===1);
     if(title)await click('main h1','点击页头关闭纯查看浮层');
     after=await page.evaluate(popupState);
    }
    views.push({d,before,afterScroll,after,shot});
   }catch(error){views.push({d,error:String(error).slice(0,180)});await page.keyboard.press('Escape');await idle();}
  }
  snapshots.push({viewport,found:targets.length,views});
 }
 return snapshots;
}
function businessDOM(){
 const visible=e=>!!e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
 const root=[...document.querySelectorAll('[role=dialog]')].find(visible)||document.querySelector('.react-workspace');
 const text=e=>e?.innerText?.replace(/\s+/g,' ').trim()??'';
 const metrics=[...root.querySelectorAll('.summary-strip,.summary-card,.finance-receipt-strip,.dashboard-metric,.dashboard-section-count')].filter(visible).slice(0,35).map(text);
 const table=[...root.querySelectorAll('table')].filter(visible).slice(0,18).map(t=>({head:[...t.querySelectorAll('thead th')].map(text),rows:[...t.querySelectorAll('tbody tr')].filter(e=>!e.matches('.ant-table-placeholder,.ant-table-measure-row')).slice(0,24).map(e=>({key:e.getAttribute('data-row-key'),cells:[...e.cells].map(text),view:[...e.querySelectorAll('button[type=button]')].filter(b=>!b.disabled).map(text).find(x=>['查看详情','查看'].includes(x))})),count:[...t.querySelectorAll('tbody tr')].filter(e=>!e.matches('.ant-table-placeholder,.ant-table-measure-row')).length}));
 const fields=[...root.querySelectorAll('dt')].filter(visible).slice(0,70).map(e=>[text(e),text(e.nextElementSibling)]);
 return {path:location.pathname+location.search,view:[innerWidth,innerHeight],title:text(document.querySelector('h1')),metrics,table,fields,body:root.innerText.trim().slice(0,8400)};
}
async function closeReadDialog(){
 const state=await page.evaluate(()=>[...document.querySelectorAll('[role=dialog]')].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden').map(d=>({title:d.querySelector('.ant-modal-title')?.innerText,close:d.querySelectorAll('button[type=button][aria-label="Close"]:not(:disabled)').length})));
 if(!state.length)return;
 if(state.length!==1||state[0].close!==1)throw Error('只读详情没有唯一的关闭按钮');
 await click('[role=dialog] button[type="button"][aria-label="Close"]','关闭已核对的只读详情',true);
 await noDialog(page);
}
function businessSearch(){
 const scope=document.querySelector('.react-workspace');
 const normalize=t=>(t||'').replace(/\s+/g,' ').trim();
 const exact=e=>normalize(e.getAttribute('aria-label')||e.title||e.innerText);
 const visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
 const forms=[...scope.querySelectorAll('form.inline-filters,form[aria-label="财务报表筛选"]')].filter(visible);
 const candidates=[];
 function path(e){
  const parts=[];
  while(e.tagName!=='HTML'){const nodes=[...e.parentElement.children].filter(x=>x.tagName===e.tagName);parts.unshift(e.tagName.toLowerCase()+'['+(nodes.indexOf(e)+1)+']');e=e.parentElement;}
  return 'xpath=/html/'+parts.join('/');
 }
 for(const form of forms){
  const query=[...form.querySelectorAll('button[type=submit]')].filter(e=>visible(e)&&!e.disabled&&/^查\s*询(?:\S*)$/.test(exact(e)));
  const fields=[...form.querySelectorAll('input[type=text],input[type=search],input:not([type])')].filter(e=>visible(e)&&!e.disabled&&!e.readOnly&&!e.closest('.ant-select,.ant-picker')&&/搜索|编号|单号|名称|关键词/.test([e.placeholder,e.getAttribute('aria-label'),e.closest('label')?.innerText].join(' ')));
  if(query.length===1&&fields.length===1)candidates.push({field:path(fields[0]),submit:path(query[0]),initial:fields[0].value,desc:fields[0].placeholder||fields[0].closest('label')?.innerText});
 }
 return candidates.length===1?candidates[0]:null;
}
async function compareFilter(route){
 const results=[];
 for(const size of screens){
  await resize(size);
  const target=await page.evaluate(businessSearch);
  if(!target){results.push({view:size,limited:'没有唯一确认的业务关键词查询控件'});continue;}
  const old=await page.evaluate(businessDOM);
  const code=old.table[0]?.rows.flatMap(r=>r.cells).find(c=>/^[A-Z][A-Z0-9]{1,8}-[A-Z\d][A-Z\d-]{3,29}$/.test(c));
  if(!code){results.push({view:size,limited:'缺可通过搜编号确认的现有单据'});continue;}
  async function query(value){
   await page.snapshot();await page.fill(target.field,value);
   await click(target.submit,'提交当前页的只读关键词查询',true);
   return page.evaluate(businessDOM);
  }
  const row={view:size,old,code,desc:target.desc};
  try{
   row.match=await query(code);
   row.matchShot=await screenshot(slug(route)+'-scope-matching-'+size[0]);
   row.missing=await query('UIQA-NO-MATCH-20261214-WORKFLOW');
   row.missingShot=await screenshot(slug(route)+'-scope-empty-'+size[0]);
  }catch(error){row.error=String(error).slice(0,180);}
  finally{row.restored=await query(target.initial);}
  results.push(row);
 }
 return results;
}
async function organizationRefresh(){
 const data=[];
 const row=(user)=>'xpath=//button[contains(@class,"organization-user-row") and @type="button" and .//small[starts-with(normalize-space(.),'+JSON.stringify(user+' · ')+')]]';
 const state=()=>page.evaluate(()=>{
  const active=document.querySelector('button.organization-user-row[aria-pressed=true]');
  const detail=document.querySelector('.organization-detail .organization-detail-head');
  return {path:location.pathname+location.search,header:document.querySelector('h1')?.innerText,selected:active?.querySelector('small')?.innerText.trim(),account:detail?.querySelector('p')?.innerText.trim(),title:detail?.querySelector('h2')?.innerText.trim()};
 });
 for(const size of screens){
  await resize(size);
  const original=await state();
  const user=original.account==='warehouse'?'qc':'warehouse';
  const hits=await page.evaluate(q=>document.evaluate(q.slice(6),document,null,XPathResult.ORDERED_NODE_SNAPSHOT_TYPE,null).snapshotLength,row(user));
  if(hits!==1){data.push({view:size,limited:'找不到原有仓储或品质账号'});continue;}
  await click(row(user),'查看另一名现有用户的资料',true);
  const opened=await state();
  const openShot=await screenshot('organization-account-selected-'+size[0]);
  await page.reload();await ready(page);
  const refreshed=await state();
  const refreshShot=await screenshot('organization-account-refreshed-'+size[0]);
  data.push({view:size,original,user,opened,refreshed,openShot,refreshShot});
  if(original.account&&original.account!==refreshed.account)await click(row(original.account),'恢复原来选中的账号',true);
 }
 return data;
}
async function safeNotification(){
 const cases=[];
 for(const size of screens){
  await resize(size);await nav('/workspace/notifications',true);
  const selected=await page.evaluate(()=>{
   const read=[...document.querySelectorAll('.dashboard-reminder-list .dashboard-reminder')].filter(a=>[...a.querySelectorAll('.ant-tag')].some(t=>t.innerText.trim()==='已读'));
   for(const article of read){
    const title=article.querySelector('strong')?.innerText.trim();
    const description=article.querySelector(':scope > div > span')?.innerText.trim().replace(/\s+/g,' ');
    if(title&&description&&[...article.querySelectorAll('button[type=button]')].some(b=>!b.disabled&&b.innerText.trim()==='查看单据'))return {title,description,read:read.length};
   }
   return {read:read.length};
  });
  if(!selected.title){cases.push({view:size,selected,limited:'已读消息没有可核对的单据入口'});continue;}
  const selector='xpath=(//article[contains(@class,"dashboard-reminder") and .//strong[normalize-space(.)='+JSON.stringify(selected.title)+'] and .//span[normalize-space(.)='+JSON.stringify(selected.description)+'] and .//*[contains(@class,"ant-tag") and normalize-space(.)="已读"]]//button[@type="button" and normalize-space(.)="查看单据"])[1]';
  const unique=await page.evaluate(q=>document.evaluate(q.slice(6),document,null,XPathResult.ORDERED_NODE_SNAPSHOT_TYPE,null).snapshotLength,selector);
  if(unique!==1){cases.push({view:size,selected,limited:'已读消息的目标按钮不唯一'});continue;}
  const before=await screenshot('notifications-read-source-'+size[0]);
  await click(selector,'查看已读消息关联单据',true);
  const destination=await page.evaluate(businessDOM);
  const after=await screenshot('notifications-read-target-'+size[0]);
  cases.push({view:size,selected,before,destination,after});
 }
 return cases;
}
async function workspaceCounts(route){
 const captures=[];
 for(const view of screens){
  await resize(view);await nav(route,true);
  const list=await page.evaluate(route=>{
   const work=document.querySelector('.react-workspace');
   const text=e=>e?.innerText?.replace(/\s+/g,' ').trim()??'';
   const section=work.querySelector('.dashboard-dedicated-page');
   if(!section)return null;
   const count=text(section.querySelector('.dashboard-section-count'));
   if(route.endsWith('/notifications')){
    const items=[...section.querySelectorAll('.dashboard-reminder-list article')];
    const read=items.filter(a=>[...a.querySelectorAll('.ant-tag')].some(x=>text(x)==='已读')).length;
    const unread=items.filter(a=>[...a.querySelectorAll('button')].some(b=>text(b)==='处理')).length;
    const badge=document.querySelector('.react-topbar .topbar-bell-button .ant-badge-count');
    return {count,total:items.length,read,unread,header:badge?.getAttribute('title')||text(badge)||'0'};
   }
   if(route.endsWith('/schedules')){
    const context=[...section.querySelectorAll('.dashboard-timeline-item')];
    return {count,total:context.length,first:context[0]?.getAttribute('aria-label'),finished:context.filter(x=>text(x).includes('已结束')).length};
   }
   const rows=[...section.querySelectorAll('.dashboard-todo-table tbody tr[data-row-key]')];
   const field=section.querySelector('.dashboard-todo-filters input[type=text]');
   return {count:text(section.querySelector('.dashboard-todo-result-count strong')),total:rows.length,pager:text(section.querySelector('.ant-pagination')),scope:text(section.querySelector('.dashboard-todo-scope')),keyword:rows[0]?.querySelector('strong')?.innerText.trim(),emptyValue:field?.value};
  },route);
  if(!list){captures.push({view,limited:'未观察到已认证的工作台子页'});continue;}
  const record={view,list,listShot:await screenshot(slug(route)+'-workspace-count-'+view[0])};
  captures.push(record);
  if(route.endsWith('/schedules')&&list.first){
   const selector='xpath=(//button[@type="button" and contains(@class,"dashboard-timeline-item") and @aria-label='+JSON.stringify(list.first)+'])[1]';
   await click(selector,'查看现有日程的只读详情',true);
   record.detail=await page.evaluate(()=>[...document.querySelectorAll('[role=dialog]')].find(x=>x.getClientRects().length)?.innerText.trim());
   record.detailShot=await screenshot(slug(route)+'-workspace-detail-'+view[0]);
   record.focusBeforeEscape=await page.evaluate(()=>({label:document.activeElement?.getAttribute('aria-label'),inside:!!document.activeElement?.closest('[role=dialog]')}));
   await page.keyboard.press('Escape');
   try{
    await page.waitForSelector('[role=dialog]',{state:'hidden',timeout:2600});
    record.escaped=true;
   }catch{
    record.escaped=false;
    record.escapeShot=await screenshot(slug(route)+'-workspace-escape-'+view[0]);
    await closeReadDialog();
   }
   await idle();await noDialog(page);
  }
  if(route.endsWith('/todos')&&list.keyword&&list.emptyValue===''){
   const selector='.dashboard-todo-filters input[type=text]';
   async function filter(value){
    await page.snapshot();await page.fill(selector,value);await idle();
    return page.evaluate(()=>({count:document.querySelector('.dashboard-todo-result-count strong')?.innerText.trim(),rows:[...document.querySelectorAll('.dashboard-todo-table tbody tr[data-row-key]')].map(r=>r.innerText.trim()).slice(0,30)}));
   }
   try{
    record.match=await filter(list.keyword);
    record.empty=await filter('UIQA-NO-MATCH-20261214-WORKSPACE');
    record.emptyShot=await screenshot(slug(route)+'-workspace-count-empty-'+view[0]);
   }finally{record.restore=await filter('');}
  }
 }
 return captures;
}
function advancedControls(){
 const section=document.querySelector('.react-workspace');
 const shown=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
 const n=e=>(e.getAttribute('aria-label')||e.title||e.innerText||'').trim().replace(/\s+/g,' ');
 function q(e){
  const parts=[];
  while(e.tagName!=='HTML'){const nodes=[...e.parentElement.children].filter(x=>x.tagName===e.tagName);parts.unshift(e.tagName.toLowerCase()+'['+(nodes.indexOf(e)+1)+']');e=e.parentElement;}
  return 'xpath=/html/'+parts.join('/');
 }
 const lever=[...section.querySelectorAll('form.inline-filters button[type=button][aria-expanded]')].filter(e=>shown(e)&&!e.disabled&&/^(更多筛选|筛选|高级筛选|收起筛选)(?: \(\d+\))?$/.test(n(e)));
 const fields=[...section.querySelectorAll('form.inline-filters input[role=combobox]')].filter(e=>shown(e)&&!e.disabled&&!e.closest('.ant-select-disabled')).map(e=>({q:q(e),label:e.getAttribute('aria-label')||e.closest('label')?.innerText.trim(),value:e.closest('.ant-select')?.querySelector('.ant-select-content')?.innerText.trim(),searchable:!e.readOnly&&e.closest('.ant-select')?.classList.contains('ant-select-show-search')}));
 return {toggle:lever.length===1?{q:q(lever[0]),expanded:lever[0].getAttribute('aria-expanded')==='true'}:null,fields};
}
function advancedChoices(){
 const popup=[...document.querySelectorAll('.ant-select-dropdown:not(.ant-select-dropdown-hidden)')].find(e=>e.getClientRects().length);
 if(!popup)return null;
 const options=[...popup.querySelectorAll('.ant-select-item-option')].map((e,i)=>({i,text:e.innerText.trim(),selected:e.classList.contains('ant-select-item-option-selected'),disabled:e.getAttribute('aria-disabled')==='true'||e.classList.contains('ant-select-item-option-disabled')}));
 return {options,text:popup.innerText.trim()};
}
async function advancedFilters(route){
 const observations=[];
 for(const view of screens){
  await resize(view);
  await nav(route,true);
  const base=await page.evaluate(advancedControls);
  if(!base.toggle){observations.push({view,limited:'未见可唯一定位的高级筛选展开按钮'});continue;}
  if(!base.toggle.expanded)await click(base.toggle.q,'展开列表的高级筛选');
  const open=await page.evaluate(advancedControls);
  const controls=open.fields.filter(e=>!base.fields.some(x=>x.q===e.q&&x.label===e.label)||base.toggle.expanded);
  const cases=[];
  for(const [i,field] of controls.entries()){
   const rec={field};
   cases.push(rec);
   try{
    await click(field.q,'打开高级筛选的可选项',true);
    let options=await page.evaluate(advancedChoices);
    if(field.searchable&&/供应商|合同|客户|伙伴/.test(field.label??'')){
     const raw=options?.options.find(x=>!x.selected&&!x.disabled)?.text;
     const term=raw?.match(/QA261112|PC-HR36RU|UIQA/)?.[0]??(/合同/.test(field.label)?'PC-HR36RU':'QA261112');
     await page.snapshot();await page.fill(field.q,term);await ready(page);
     options=await page.evaluate(advancedChoices);
     rec.search={term,matched:!!options?.options.some(x=>x.text.includes(term))};
    }
    rec.options=options;
    const choice=options?.options.find(x=>!x.selected&&!x.disabled&&x.text);
    if(!choice){await page.keyboard.press('Escape');await idle();continue;}
    await click('.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option >> nth='+choice.i,'选择高级筛选业务值',true);
    rec.choice=choice.text;
    rec.selected=(await page.evaluate(advancedControls)).fields.find(e=>e.q===field.q)?.value;
    rec.shot=await screenshot(slug(route)+'-advanced-medium-'+view[0]+'-'+i);
    if(!await page.evaluate(advancedChoices))await click(field.q,'重开高级筛选的已选项');
    const opened=!!await page.evaluate(advancedChoices);
    if(opened)await click('main h1','从页面外侧关闭高级下拉');
    rec.outside=opened&&!(await page.evaluate(advancedChoices));
   }catch(error){rec.error=String(error).slice(0,180);await page.keyboard.press('Escape');await idle();}
  }
  const currently=await page.evaluate(advancedControls);
  if(currently.toggle?.expanded)await click(currently.toggle.q,'收起高级筛选');
  observations.push({view,cases});
  if(cases.some(q=>q.choice)){
   // Reset the draft filters to their initial state via the visible list route.
   const url=new URL(await page.url());url.search='';await page.goto(url.href);await ready(page);
  }
 }
 return observations;
}
function touchMeasure(selector){
 const control=document.evaluate(selector.slice(6),document,null,XPathResult.FIRST_ORDERED_NODE_TYPE,null).singleNodeValue;
 if(!control)return null;
 const b=control.getBoundingClientRect(),x=b.left+b.width/2,y=b.top+b.height/2;
 const scrollers=[];
 for(let p=control.parentElement;p;p=p.parentElement){
  if(/auto|scroll/.test(getComputedStyle(p).overflowX)&&p.scrollWidth-p.clientWidth>1){
   const r=p.getBoundingClientRect();scrollers.push({box:[r.left,r.top,r.right,r.bottom],x:p.scrollLeft,max:p.scrollWidth-p.clientWidth});
  }
 }
 return {box:[b.left,b.top,b.right,b.bottom],size:[b.width,b.height],hit:control.contains(document.elementFromPoint(x,y)),scrollers};
}
async function showTouch(selector){
 await page.snapshot({scope:'full_page'});
 try{await page.hover(selector,{label:'查看移动端实际命中区域'});}catch{}
 for(let i=0;i<2;i++){
  const m=await page.evaluate(touchMeasure,selector);
  if(!m||m.hit)break;
  const [x,y,right,bottom]=m.box;
  if(y<70||bottom>844){
   await page.mouse.move(269,557,{label:'定位移动端纵向滚动区'});
   await page.mouse.wheel(0,Math.round((y+bottom)/2-575),{label:'将操作移入可视区'});await idle();
  }
  for(const host of m.scrollers){
   const [a,b,c,d]=host.box,lo=Math.max(0,a),hi=Math.min(390,c),top=Math.max(70,b),end=Math.min(844,d);
   const dx=x<lo?x-lo-26:right>hi?right-hi+26:0;
   if(dx&&hi-lo>20&&end-top>20){
    await page.mouse.move(Math.round((lo+hi)/2),Math.round((top+end)/2),{label:'定位列表的横向滚动区'});
    await page.mouse.wheel(Math.round(dx),0,{label:'横滑到详情操作列'});await idle();
   }
  }
 }
 return page.evaluate(touchMeasure,selector);
}
async function touchAudit(route){
 await resize(screens[2]);await nav(route,true);
 const primaryName=route==='/sales/quotations'?'新增出口报价':'生成出货明细';
 const by=(base,name)=>'xpath='+base+'//button[@type="button" and not(@disabled) and (normalize-space(.)='+JSON.stringify(name)+' or normalize-space(@aria-label)='+JSON.stringify(name)+')]';
 const meaningful='//section[contains(@class,"react-workspace")]';
 const main=by(meaningful,primaryName);
 const details='xpath=(//section[contains(@class,"react-workspace")]//tr[@data-row-key]//button[@type="button" and (normalize-space(.)="查看详情" or normalize-space(.)="查看")])[1]';
 const primary=await showTouch(main);
 const primaryShot=primary?.hit?await screenshot(slug(route)+'-touch-primary-390'):null;
 let closure=null,closureShot=null;
 if(primary?.hit){
  await click(main,'打开出货或报价的草稿弹窗',true);
  const close=by('//*[@role="dialog"]','Close');
  closure=await showTouch(close);
  closureShot=closure?.hit?await screenshot(slug(route)+'-touch-close-390'):null;
  if(closure?.hit)await click(close,'关闭未提交的草稿弹窗',true);else await page.keyboard.press('Escape');
  await noDialog(page);
 }
 const rowAction=await showTouch(details);
 const rowShot=rowAction?.hit?await screenshot(slug(route)+'-touch-detail-390'):null;
 let opened=null;
 if(rowAction?.hit){await click(details,'打开手机端单据详情',true);opened=await page.evaluate(businessDOM);}
 return {view:[390,844],primaryName,primary,primaryShot,closure,closureShot,rowAction,rowShot,opened};
}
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
 return {selector:matching.length===1?path(matching[0]):null,matching:matching.map(name),fields:data};
}
async function productDraft(route){
 const cfg=productDrafts[route],results=[];
 for(const size of screens){
  await resize(size);await nav(route,true);
  const open='xpath=//section[contains(@class,"react-workspace")]//button[@type="button" and normalize-space(.)='+JSON.stringify(cfg.open)+']';
  const state={view:size};
  try{
   await click(open,'打开已核对的新增草稿',true);
   state.initial=await page.evaluate(currentDraftProduct,cfg.field);
   if(!state.initial?.selector){state.limited='表单内未找到唯一可搜索的商品关联控件';continue;}
   async function choose(code,tag){
    const current=await page.evaluate(currentDraftProduct,cfg.field);
    if(!current?.selector)return null;
    await click(current.selector,'打开草稿商品选择器');
    await page.snapshot();await page.fill(current.selector,code);await ready(page);
    const options=await page.evaluate(advancedChoices);
    const option=options?.options.find(x=>!x.disabled&&x.text.includes(code));
    if(!option){await page.keyboard.press('Escape');await idle();return null;}
    await click('.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option >> nth='+option.i,'通过业务编号选择现有商品',true);
    const after=await page.evaluate(currentDraftProduct,cfg.field);
    return {option:option.text,fields:after.fields,shot:await screenshot(slug(route)+'-product-'+tag+'-'+size[0])};
   }
   state.first=await choose('UIQA-ACC-01','first');
   state.second=await choose('QA261112-P01','second');
   if(state.second){
    const getter=await page.evaluate(currentDraftProduct,cfg.field);
    if(getter?.selector){
     await page.snapshot();await page.hover(getter.selector,{label:'显示商品选择器的清空按钮'});await idle();
     const clear=getter.selector+'/ancestor::div[contains(concat(" ", normalize-space(@class), " "), " ant-select ")][1]//*[contains(concat(" ", normalize-space(@class), " "), " ant-select-clear ")]';
     const unique=await page.evaluate(q=>document.evaluate(q.slice(6),document,null,XPathResult.ORDERED_NODE_SNAPSHOT_TYPE,null).snapshotLength,clear);
     if(unique===1){
      await click(clear,'清空草稿商品关联',true);
      state.cleared=await page.evaluate(currentDraftProduct,cfg.field);
      state.clearShot=await screenshot(slug(route)+'-product-cleared-'+size[0]);
     }
    }
   }
  }catch(error){state.error=String(error).slice(0,200);}
  finally{
   await page.keyboard.press('Escape');await idle();
   const open=await page.evaluate(()=>[...document.querySelectorAll('[role=dialog]')].filter(e=>e.getClientRects().length).length);
   if(open){await page.keyboard.press('Escape');await idle();}
   try{await noDialog(page);}catch{await page.reload();await ready(page);await noDialog(page);}
   results.push(state);
  }
 }
 return results;
}
async function compare(route){
 await resize(screens[0]);await nav(route,true);
 const list=await page.evaluate(businessDOM);
 const listShot=await screenshot(slug(route)+'-scope-list-1440');
 const sample=list.table.flatMap(t=>t.rows).find(r=>r.key&&r.view&&r.cells.some(c=>/^(PC|PI|SP|SM|SD|IN|OUT|PL|ST|QC|IP|OP|FS|PIN|BR|VD|SR|QA261112|UIQA-)/.test(c)));
 if(!sample)return {list,listShot,limited:'列表没有已核对的同名只读详情按钮'};
 await click('xpath=(//tr[@data-row-key='+JSON.stringify(sample.key)+']//button[@type="button" and normalize-space(.)='+JSON.stringify(sample.view)+'])[1]','打开现有单据核对列表指标',true);
 const detail=await page.evaluate(businessDOM);
 const detailShot=await screenshot(slug(route)+'-scope-details-1440');
  await closeReadDialog();
 return {list,listShot,sample,detail,detailShot};
}
async function attachment(route){
 const original=await page.evaluate(()=>[...document.querySelectorAll('.react-workspace .quality-attachment-list a[href]')].filter(a=>a.getClientRects().length).map(a=>({name:a.innerText.trim(),href:a.href,target:a.target})));
 const only=original.find(x=>new URL(x.href).origin===appOrigin&&x.target==='_blank');
 if(!only)return {seen:original.length,limited:'现有样本无应用同源附件链接'};
 const q='.react-workspace .quality-attachment-list a[href='+JSON.stringify(new URL(only.href).pathname+new URL(only.href).search)+']';
 const matches=await page.evaluate(q=>document.querySelectorAll(q).length,q);
 if(matches!==1)return {seen:original.length,limited:'附件链接不可唯一确认'};
 await page.snapshot();
 const response=await page.click(q,{label:'打开原单据上的只读附件'});
 const target=response.popups?.[0];
 if(!target)return {seen:original.length,limited:'浏览器未打开可核对的文件预览'};
 const file=task.page(target.label);
 try{
  await file.waitForLoadState('load',{timeout:8000});
  const state=await file.evaluate(()=>({url:location.href,title:document.title,type:document.contentType,text:document.body?.innerText.slice(0,300),image:[...document.images].some(i=>i.naturalWidth>0)}));
  const picture='screenshots/'+slug(route)+'-attachment.png';
  await file.screenshot({path:dir+'/'+picture});
  return {seen:original.length,expected:only.name,state,shot:picture};
 }finally{await file.close();}
}
for(const route of [...new Set(targetRoutes.map(r=>r.route))]){
 const previous=results.find(r=>r.route===route&&r.build===build&&!r.error);
 if(previous){
  if(previous.productDraft?.some(v=>v.error?.includes('Invalid regular expression'))){
   previous.productDraft=await productDraft(route);
   await fs.writeFile(output,JSON.stringify(results,null,2)+'\n');
   await fs.appendFile(dir+'/采证进度.log',JSON.stringify({step:'special-product-retry',route,errors:previous.productDraft.flatMap(x=>x.error?[x.error]:[])})+'\n');
  }
  continue;
 }
 const codes=targetRoutes.filter(r=>r.route===route).map(r=>r.id);
 const row={route,codes,build};
 try{
  await resize(screens[0]);await nav(route,true);
  if(route==='/organization/users')row.accountRefresh=await organizationRefresh();
  if(['/workspace/notifications','/workspace/schedules','/workspace/todos'].includes(route))row.workspace=await workspaceCounts(route);
  if(route==='/workspace/notifications')row.readOnlyNotifications=await safeNotification();
  if(codes.includes('G02'))row.touch=await touchAudit(route);
  if(route in productDrafts)row.productDraft=await productDraft(route);
  if(route==='/quality/inspections'||partnerFilters.has(route))row.advanced=await advancedFilters(route);
  if(codes.includes('C05')){await resize(screens[0]);await nav(route,true);row.floating=await floating(route);}
  if(codes.includes('A03')){await resize(screens[0]);await nav(route,true);row.filtered=await compareFilter(route);}
  if(codes.some(c=>c==='A03'||c==='E06'))row.business=await compare(route);
  if(codes.includes('E06')&&row.business?.detail)row.attachment=await attachment(route);
 }catch(e){
  row.error=String(e).slice(0,230);
  if(new URL(await page.url()).pathname==='/login')throw e;
  try{await closeReadDialog();}catch{await page.reload();await ready(page);}
 }
 const idx=results.findIndex(x=>x.route===route);
 if(idx===-1)results.push(row);else results[idx]=row;
 await fs.writeFile(output,JSON.stringify(results,null,2)+'\n');
 await fs.appendFile(dir+'/采证进度.log',JSON.stringify({step:'special',route,errors:row.error?[row.error]:[]})+'\n');
}
await page.cdp('Emulation.clearDeviceMetricsOverride');
console.log(build,results.length);
