const fs=await import('node:fs/promises');
const root='/Users/dev/Documents/新裴贸易/docs/uiqa';
const dir=root+'/UIQA-20261215/next-500';
const {ready,menu,noDialog,financeHome}=await import(root+'/UIQA-20261209/read-only-session.mjs');
const space='新裴贸易 三批验收续检';
const entry=(await listTaskSpaces()).find(t=>t.name===space);
const task=entry.ownership==='agentDelegatedToUser'?await takeOverTaskSpace(space):await useTaskSpace(space);
const page=task.page('p1');
const targets=JSON.parse(await fs.readFile(dir+'/覆盖矩阵.json'));
const screens=[[1440,900],[1280,720],[390,844]];
const slug=r=>r==='/'?'dashboard':r.slice(1).replaceAll('/','-');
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
const output=dir+'/专项实测.json';
const results=await fs.readFile(output,'utf8').then(JSON.parse,()=>[]);
const partnerFilters=new Set(['/masterdata/suppliers','/masterdata/customers','/masterdata/partners']);
const productDrafts={
 '/purchase/inquiries':{open:'新增采购询价',field:'商品'},
 '/sales/quotations':{open:'新增出口报价',field:'商品'},
 '/sample/records':{open:'新增样品',field:'关联商品|关联产品|商品|产品'},
 '/sample/requests':{open:'新增打样单',field:'打样产品|明细产品|商品|产品'},
};
const readFlows=new Set(['/','/reporting','/finance/reports','/workspace/todos']);
const searchFixtures={
 '/sales/quotations':{number:'QT-A33KVZ',alternative:'QA261112 测试客户'},
 '/warehouse/inbound-orders':{number:'XP-IN-MVU9CU',alternative:'PC-HR36RU'},
 '/warehouse/inbound-plans':{number:'IP-PC-HR36RU',alternative:'PC-HR36RU'},
};
const extraRoutes=new Set(['/','/masterdata/products','/organization/users','/system/mcp','/system/audit-logs','/workspace/schedules','/workspace/notifications']);
const targetRoutes=targets.filter(x=>['A01','A03','C05','E06','G02'].includes(x.id)||extraRoutes.has(x.route)||readFlows.has(x.route)||partnerFilters.has(x.route)||x.route in searchFixtures||x.route==='/purchase/inquiries'&&x.id==='B07'||(x.route in productDrafts&&(x.id==='D02'||x.id==='D03')));
const appOrigin='http://localhost:8080';
async function mcpReadStates(){
 const reads=[];
 const endpoint=appOrigin+'/api/v1/system/mcp';
 const observe=()=>page.evaluate(()=>{
  const root=document.querySelector('.react-workspace');
  const card=root?.querySelector('.mcp-empty-panel'),status=root?.querySelector('.mcp-status-panel');
  const bot=card?.querySelector('svg'),caption=card?.querySelector('div');
  const p=card?.querySelector('p'),range=p&&document.createRange();if(range)range.selectNodeContents(p);
  const bounds=e=>{const r=e?.getBoundingClientRect();return r&&[r.left,r.top,r.right,r.bottom];};
  const css=card&&getComputedStyle(card),other=status&&getComputedStyle(status);
  return {title:root?.querySelector('h1,h2,h3')?.innerText,body:root?.innerText,
   disabled:status?.querySelector('button[role=switch]')?.getAttribute('aria-checked')==='false',
   card:bounds(card),bot:bounds(bot),caption:bounds(caption),content:bounds(range),
   padding:css&&[css.paddingLeft,css.paddingRight],otherPadding:other&&[other.paddingLeft,other.paddingRight],
   alert:root?.querySelector('.ant-alert-error')?.innerText.trim()};
 });
 for(const view of screens){
  await resize(view);await nav('/system/mcp',true);await page.reload();await ready(page);
  const r={view};
  reads.push(r);
  try{
   r.initial=await observe();
   if(!r.initial.disabled||!r.initial.card){r.limited='当前未出现服务关闭且无连接信息的界面';continue;}
   r.initialShot=await screenshot('mcp-disabled-layout-'+view[0]);
   const observed=await page.evaluate(url=>performance.getEntriesByType('resource').some(e=>e.name===url&&['fetch','xmlhttprequest'].includes(e.initiatorType)),endpoint);
   if(!observed){r.limited='当前未观察到 MCP 设置的已知读取';continue;}
   try{
    await page.cdp('Network.enable');
    await page.cdp('Network.setBlockedURLs',{urls:[endpoint]});
    await page.reload();await ready(page);
    r.failed=await observe();
    r.failedShot=await screenshot('mcp-read-error-'+view[0]);
   }finally{
    await page.cdp('Network.setBlockedURLs',{urls:[]});
    await page.cdp('Network.disable');
   }
   const retry='xpath=//*[contains(concat(" ",normalize-space(@class)," ")," ant-alert-error ")]//button[@type="button" and translate(normalize-space(.)," ","")="重试"]';
   const count=await page.evaluate(q=>document.evaluate(q.slice(6),document,null,XPathResult.ORDERED_NODE_SNAPSHOT_TYPE,null).snapshotLength,retry);
   if(count===1){
    await click(retry,'通过页面的重试按钮读取已关闭的 MCP 设置',true);
    r.retried=await observe();
    r.retryShot=await screenshot('mcp-read-retry-'+view[0]);
   }
  }catch(error){r.error=String(error).slice(0,210);}
 }
 return reads;
}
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
 const table=[...root.querySelectorAll('table')].filter(visible).slice(0,18).map(t=>({head:[...t.querySelectorAll('thead th')].map(text),rows:[...t.querySelectorAll('tbody tr')].filter(e=>!e.matches('.ant-table-placeholder,.ant-table-measure-row')).slice(0,24).map(e=>({key:e.getAttribute('data-row-key'),cells:[...e.cells].map(text),view:[...e.querySelectorAll('button[type=button]')].filter(b=>!b.disabled).map(text).find(x=>['查看详情','查看'].includes(x))})),count:[...t.querySelectorAll('tbody tr')].filter(e=>!e.matches('.ant-table-placeholder,.ant-table-measure-row')).length,pager:text(t.closest('.ant-table-wrapper')?.querySelector('.ant-pagination'))}));
 const fields=[...root.querySelectorAll('dt')].filter(visible).slice(0,70).map(e=>[text(e),text(e.nextElementSibling)]);
 return {path:location.pathname+location.search,view:[innerWidth,innerHeight],title:text(document.querySelector('h1')),metrics,table,fields,body:root.innerText.trim().slice(0,8400)};
}
function productEnd(){
 const root=document.querySelector('.react-workspace');
 const table=[...root.querySelectorAll('.ant-table-wrapper')].find(t=>t.querySelector('tbody tr[data-row-key]')&&t.querySelector('.ant-pagination'));
 if(!table)return null;
 const rows=[...table.querySelectorAll('tbody tr[data-row-key]')];
 const row=rows.at(-1);
 const host=table.querySelector('.ant-table-content,.ant-table-body');
 const pager=table.querySelector('.ant-pagination');
 const next=pager.querySelector('.ant-pagination-next');
 const rect=e=>{const b=e?.getBoundingClientRect();return b?[b.left,b.top,b.right,b.bottom]:null;};
 const button=[...row.querySelectorAll('button[type=button]')].find(b=>b.innerText.trim()==='查看详情');
 const b=rect(button),clip=rect(host);
 const hit=b&&button.contains(document.elementFromPoint((b[0]+b[2])/2,(b[1]+b[3])/2));
 return {rows:rows.length,record:row.getAttribute('data-row-key'),row:rect(row),button:b,hit,clip,left:host.scrollLeft,max:host.scrollWidth-host.clientWidth,page:pager.querySelector('.ant-pagination-item-active')?.innerText.trim(),pager:pager.innerText.trim().replace(/\s+/g,' '),width:document.documentElement.scrollWidth,nextDisabled:next?.classList.contains('ant-pagination-disabled'),next:rect(next)};
}
async function productsTail(){
 const results=[];
 for(const view of screens){
  await resize(view);await nav('/masterdata/products',true);
  const [w,h]=view;
  const item={view};results.push(item);
  const scroll=()=>page.evaluate(productEnd);
  async function moveToLast(){
   const start=await scroll();
   if(!start?.record)throw Error('缺可见商品数据');
   const cell='tr[data-row-key='+JSON.stringify(start.record)+'] td:first-child';
   await page.snapshot({scope:'full_page'});
   try{await page.hover(cell,{label:'滚动到当前页最后一条商品'});}catch{}
   for(let i=0;i<4;i++){
    const s=await scroll();if(s?.hit&&s.button[1]>68&&s.button[3]<h&&s.left>=s.max-3)return s;
    const [,y,,b]=s.row;
    if(y<72||b>h-16){
     await page.mouse.move(Math.round(w*.74),Math.round(h*.64),{label:'定位商品列表的纵向滚动区'});
     await page.mouse.wheel(0,Math.round((y+b)/2-h*.6),{label:'把最后一行移到可见位置'});await idle();
    }
    const now=await scroll();
    const [l,t,r,bottom]=now.clip,top=Math.max(70,t,now.row[1]),end=Math.min(h-5,bottom,now.row[3]);
    if(end-top>8&&now.max-now.left>2){
     await page.mouse.move(Math.round((Math.max(l,0)+Math.min(w,r))/2),Math.round((top+end)/2),{label:'定位当前末行的表内滚动区'});
     await page.mouse.wheel(now.max+80,0,{label:'把末列操作横滑进视口'});await idle();
    }
   }
   return scroll();
  }
  try{
   item.pageOne=await moveToLast();
   item.firstShot=await screenshot('products-last-row-page-one-'+w);
   if(item.pageOne?.page==='1'&&!item.pageOne.nextDisabled){
    await click('.react-workspace .ant-pagination-next:not(.ant-pagination-disabled)','从第一页翻到最后一页',true);
    item.lastPage=await moveToLast();
    item.lastShot=await screenshot('products-last-row-last-page-'+w);
    await page.snapshot({scope:'full_page'});
    await page.hover('.react-workspace .ant-pagination-item-active',{label:'将当前页码及分页控件移入视口'});await idle();
    item.pager=await scroll();
    item.pagerShot=await screenshot('products-last-row-pager-'+w);
   }
  }catch(error){item.error=String(error).slice(0,200);}
  finally{const url=new URL(await page.url());if(url.search){url.search='';await page.goto(url.href);await ready(page);}}
 }
 return results;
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
   row.missing=await query('UIQA-NO-MATCH-20261215-ACCEPTANCE');
   row.missingShot=await screenshot(slug(route)+'-scope-empty-'+size[0]);
  }catch(error){row.error=String(error).slice(0,180);}
  finally{row.restored=await query(target.initial);}
  results.push(row);
 }
 return results;
}
async function searchOriginalNumber(route){
 const spec=searchFixtures[route],checks=[];
 for(const view of screens){
  await resize(view);await nav(route,true);
  const before=await page.evaluate(businessDOM);
  const search=await page.evaluate(businessSearch);
  const entry={view,before,number:spec.number};checks.push(entry);
  if(!search||!before.table[0]?.rows.some(row=>row.cells.includes(spec.number))){entry.limited='原未筛选列表中缺少待复核单据或唯一搜索框';continue;}
  entry.beforeShot=await screenshot(slug(route)+'-exact-search-source-'+view[0]);
  async function submit(term){
   await page.snapshot();await page.fill(search.field,term);
   const input=await page.evaluate(q=>document.evaluate(q.slice(6),document,null,XPathResult.FIRST_ORDERED_NODE_TYPE,null).singleNodeValue?.value,search.field);
   await click(search.submit,'提交现有单据的只读编号查询',true);
   await page.waitForLoadState('networkidle',{timeout:15000,idleMs:650});
   return {input,term,...await page.evaluate(businessDOM)};
  }
  try{
   entry.exact=await submit(spec.number);
   entry.exactShot=await screenshot(slug(route)+'-exact-search-result-'+view[0]);
   entry.alternative=await submit(spec.alternative);
   entry.alternativeShot=await screenshot(slug(route)+'-exact-search-alternative-'+view[0]);
  }catch(error){entry.error=String(error).slice(0,220);}
  finally{entry.restored=await submit(search.initial);}
 }
 return checks;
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
async function organizationEmpty(){
 await resize(screens[0]);await nav('/organization/users',true);
 const field='input[placeholder="搜索用户、部门或角色"]';
 const state=()=>page.evaluate(()=>{const list=document.querySelector('.organization-list');return {rows:[...list.querySelectorAll('.organization-user-row small')].map(x=>x.innerText.trim()),text:list.innerText.trim()};});
 const before=await state();
 await page.snapshot();await page.fill(field,'UIQA-NO-MATCH-20261215-ORG');await idle();
 try{
  const empty=await state();
  const shot=await screenshot('organization-users-search-empty-1440');
  const q='xpath=//section[contains(@class,"organization-list")]//button[@type="button" and normalize-space(.)="清空筛选"]';
  const available=await page.evaluate(q=>!!document.evaluate(q.slice(6),document,null,XPathResult.FIRST_ORDERED_NODE_TYPE,null).singleNodeValue,q);
  if(available)await click(q,'使用空态按钮恢复用户列表');
  else{await page.snapshot();await page.fill(field,'');await idle();}
  const restored=await state();
  return {before,empty,restored,available,shot};
 }finally{
  const value=await page.evaluate(q=>document.querySelector(q)?.value,field);
  if(value){await page.snapshot();await page.fill(field,'');await idle();}
 }
}
const readContrast=q=>page.evaluate(q=>{
     const element=document.querySelector(q);if(!element)return null;
     const context=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
     const parse=color=>{
      context.clearRect(0,0,1,1);context.fillStyle=color;context.fillRect(0,0,1,1);
      const [r,g,b,a]=context.getImageData(0,0,1,1).data;return [r,g,b,a/255];
     };
     const blend=(front,back)=>back.map((x,i)=>front[i]*front[3]+x*(1-front[3]));
     const luminance=c=>c.map(x=>x/255).reduce((sum,x,i)=>sum+[.2126,.7152,.0722][i]*(x<=.04045?x/12.92:((x+.055)/1.055)**2.4),0);
     const layers=[];let opacity=1;
     for(let t=element;t;t=t.parentElement){
      const css=getComputedStyle(t);if(css.backgroundImage!=='none')return null;
      opacity*=Number(css.opacity);const bg=parse(css.backgroundColor);layers.push(bg);if(bg[3]>=.999)break;
     }
     const style=getComputedStyle(element),color=parse(style.color),background=layers.reverse().reduce((a,b)=>blend(b,a),[255,255,255]);
     color[3]*=opacity;
     const [fg,bg]=[luminance(blend(color,background)),luminance(background)],b=element.getBoundingClientRect();
     return {label:element.innerText.trim(),fg:style.color,bg:background.map(Math.round),alpha:color[3],font:style.fontSize,weight:style.fontWeight,ratio:(Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05),box:[b.left,b.top,b.right,b.bottom],visible:b.left>=0&&b.right<=innerWidth&&b.top>65&&b.bottom<=innerHeight&&element.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2))};
    },q);

async function organizationStatusContrast(){
 const captures=[];
 const targets={
  list:'.organization-user-row[aria-pressed=true] .organization-status',
  detail:'.organization-detail .organization-status',
  companyHelp:'.organization-company .organization-departments-head p',
  departmentHelp:'.organization-departments[aria-label="部门管理"] .organization-departments-head p',
  roleHelp:'.organization-departments[aria-label="角色管理"] .organization-departments-head p',
 };
 for(const view of screens){
  await resize(view);await nav('/organization/users',true);
  await click('xpath=//*[@role="tab" and normalize-space(.)="用户管理"]','显示用户管理及启用状态',true);
  for(const [area,q] of Object.entries(targets)){
   if(area==='departmentHelp'){
    await click('xpath=//*[@role="tab" and normalize-space(.)="部门与角色"]','打开组织管理的部门与角色页签',true);
   }
   const entry={view,area};captures.push(entry);
   try{
    await page.snapshot({scope:'full_page'});await page.hover(q,{label:'定位用户的启用状态标签'});
    let observation=await readContrast(q);
    if(observation&&!observation.visible){
     const box=observation.box;
     await page.mouse.move(Math.round(view[0]*.68),Math.round(view[1]*.65),{label:'定位组织页滚动区'});
     await page.mouse.wheel(0,Math.round((box[1]+box[3])/2-view[1]*.6),{label:'将启用状态完整滚入视口'});await idle();
    }
    await page.mouse.move(Math.round(view[0]*.55),36,{label:'移开鼠标保留状态默认配色'});await idle();
    observation=await readContrast(q);
    entry.measurement=observation;
    if(observation?.visible)entry.shot=await screenshot('organization-status-'+area+'-'+view[0]);
   }catch(error){entry.error=String(error).slice(0,180);}
  }
 }
 return captures;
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
  const focus=()=>page.evaluate(q=>{
   const target=document.evaluate(q.slice(6),document,null,XPathResult.FIRST_ORDERED_NODE_TYPE,null).singleNodeValue;
   const b=document.activeElement,s=b&&getComputedStyle(b);
   return {same:b===target,tag:b?.tagName,name:b?.innerText.trim().slice(0,45),outline:s?.outline,shadow:s?.boxShadow};
  },selector);
  await page.snapshot({scope:'full_page'});await page.focus(selector);await idle();
  const first=await focus();
  await page.keyboard.press('Tab');await idle();const next=await focus();
  await page.keyboard.press('Shift+Tab');await idle();const backFocus=await focus();
  let keyShot=null;
  if(first.same&&!next.same&&backFocus.same){
   keyShot=await screenshot('notifications-read-keyboard-'+size[0]);
   await page.keyboard.press('Enter');await ready(page);
  }else await click(selector,'查看已读消息关联单据',true);
  const destination=await page.evaluate(businessDOM);
  const after=await screenshot('notifications-read-target-'+size[0]);
  const rec={view:size,selected,before,destination,after,keyboard:{first,next,back:backFocus,shot:keyShot}};
  cases.push(rec);
  const number=selected.description.match(/\bQT-[A-Z0-9]+\b/)?.[0];
  if(!number||new URL(await page.url()).pathname!=='/sales/quotations'||!destination.table.some(t=>t.rows.some(r=>r.cells.includes(number))))continue;
  const quote='xpath=//tr[@data-row-key][td[normalize-space(.)='+JSON.stringify(number)+']]//button[@type="button" and normalize-space(.)="查看详情"]';
  try{
   await click(quote,'打开已读通知中的原出口报价',true);
   const detail=await page.evaluate(businessDOM);
   const detailShot=await screenshot('notifications-quote-detail-'+size[0]);
   await page.reload();await ready(page);
   const refreshed=await page.evaluate(businessDOM);
   const refreshShot=await screenshot('notifications-quote-refreshed-'+size[0]);
   const back='xpath=//section[contains(@class,"react-workspace")]//button[@type="button" and normalize-space(.)="返回列表"]';
   await click(back,'从出口报价详情返回列表',true);
   const returned=await page.evaluate(businessDOM);
   rec.quote={number,detail,refreshed,returned,detailShot,refreshShot};
  }catch(error){rec.quoteError=String(error).slice(0,200);}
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
   return {count:text(section.querySelector('.dashboard-todo-result-count strong')),total:rows.length,keys:rows.map(r=>r.getAttribute('data-row-key')),overdue:rows.filter(r=>text(r).includes('已逾期')).length,pager:text(section.querySelector('.ant-pagination')),scope:text(section.querySelector('.dashboard-todo-scope')),keyword:rows[0]?.querySelector('strong')?.innerText.trim(),emptyValue:field?.value};
  },route);
  if(!list){captures.push({view,limited:'未观察到已认证的工作台子页'});continue;}
  const record={view,list,listShot:await screenshot(slug(route)+'-workspace-count-'+view[0])};
  captures.push(record);
  if(route.endsWith('/schedules')&&list.first){
   const selector='xpath=(//button[@type="button" and contains(@class,"dashboard-timeline-item") and @aria-label='+JSON.stringify(list.first)+'])[1]';
   await click(selector,'查看现有日程的只读详情',true);
   record.detail=await page.evaluate(()=>[...document.querySelectorAll('[role=dialog]')].find(x=>x.getClientRects().length)?.innerText.trim());
   record.detailShot=await screenshot(slug(route)+'-workspace-detail-'+view[0]);
   record.timeContrast=await readContrast('[role=dialog] .dashboard-detail-heading span');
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
  if(route.endsWith('/todos')){
   const byScope=label=>'xpath=//div[contains(@class,"dashboard-todo-scope")]//label[starts-with(normalize-space(.),'+JSON.stringify(label)+')]';
   const scopeState=()=>page.evaluate(()=>[...document.querySelectorAll('.dashboard-todo-scope label')].map(label=>{
    const input=label.querySelector('input[type=radio]');
    const caption=label.querySelector('[class*=segmented-item-label]');
    const bounds=e=>{const b=e?.getBoundingClientRect();return b?[b.left,b.top,b.width,b.height]:null;};
    return {label:label.innerText.trim().replace(/\s+/g,' '),checked:input?.checked,hidden:input?getComputedStyle(input).opacity==='0'||input.getBoundingClientRect().width<=1:false,click:bounds(label),caption:bounds(caption)};
   }));
   record.scopeBefore=await scopeState();
   await click(byScope('我创建的'),'核对我创建的待办范围');
   record.scopeMine=await scopeState();
   record.mine=await page.evaluate(()=>{
    const rows=[...document.querySelectorAll('.dashboard-todo-table tbody tr[data-row-key]')];
    return {count:document.querySelector('.dashboard-todo-result-count strong')?.innerText.trim(),keys:rows.map(r=>r.getAttribute('data-row-key'))};
   });
   record.mineShot=await screenshot('workspace-todos-created-'+view[0]);
   await click(byScope('全局业务待办'),'恢复全局业务待办列表');
   record.scopeAfter=await scopeState();
  }
 }
 return captures;
}
async function scheduleDrafts(){
 const findings=[];
 const dialog='[role=dialog]';
 const button=label=>'xpath=//*[@role="dialog"]//button[@type="button" and translate(normalize-space(.)," ","")='+JSON.stringify(label)+']';
 const note=dialog+' textarea';
 const state=()=>page.evaluate(()=>{
  const dialog=[...document.querySelectorAll('[role=dialog]')].find(e=>e.getClientRects().length&&e.querySelector('form.modal-dashboard-form'));
  if(!dialog)return null;
  const f=dialog.querySelector('form'),bt=f.querySelector('button[type=submit]'),r=bt.getBoundingClientRect();
  return {title:dialog.querySelector('.ant-modal-title')?.innerText.trim(),values:[...f.querySelectorAll('input,textarea,select')].map(e=>[e.getAttribute('aria-label'),e.value]),scroll:f.scrollHeight-f.clientHeight,
   submit:[r.left,r.top,r.right,r.bottom],hit:bt.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))};
 });
 for(const view of screens){
  const sample={view};findings.push(sample);
  try{
   await resize(view);await nav('/workspace/schedules',true);
   const titles=await page.evaluate(()=>[...document.querySelectorAll('button.dashboard-timeline-item[aria-label]')].filter(b=>b.getClientRects().length).map(b=>b.getAttribute('aria-label')));
   if(new Set(titles).size<2){sample.limited='未找到两条现有日程';continue;}
   const open=async title=>{
    await click('xpath=(//button[@type="button" and contains(@class,"dashboard-timeline-item") and @aria-label='+JSON.stringify(title)+'])[1]','打开既有日程详情',true);
    await click(button('编辑日程'),'载入已有日程的未保存编辑',true);
    return state();
   };
   const cancel=async()=>{await click(button('取消'),'取消未保存的日程草稿',true);await page.waitForSelector('[role=dialog]',{state:'hidden',timeout:4000});await noDialog(page);};
   sample.first=await open(titles[0]);
   if(!sample.first)throw Error('未观察到日程编辑表单');
   await page.snapshot();await page.focus(note);await page.fill(note,'UIQA 未保存日程备注');await idle();
   sample.changed=await state();
   sample.editShot=await screenshot('schedule-edit-draft-'+view[0]);
   await cancel();
   sample.reopened=await open(titles[0]);
   sample.reopenShot=await screenshot('schedule-edit-reopened-'+view[0]);
   await cancel();
   sample.other=await open(titles.find(v=>v!==titles[0]));
   sample.otherShot=await screenshot('schedule-edit-other-'+view[0]);
   await page.keyboard.press('Escape');
   await page.waitForSelector('[role=dialog]',{state:'hidden',timeout:4000});await ready(page);
   sample.escaped=await page.evaluate(()=>({hasMask:[...document.querySelectorAll('.ant-modal-mask')].some(m=>m.getClientRects().length),active:document.activeElement?.getAttribute('aria-label')||document.activeElement?.innerText.trim().slice(0,55)}));
  }catch(error){sample.error=String(error).slice(0,200);try{await closeReadDialog();}catch{await page.reload();await ready(page);}}
 }
 return findings;
}
async function todoDrafts(){
 const cases=[];
 const dialog='[role=dialog]';
 const specific='xpath=(//section[contains(@class,"dashboard-dedicated-page")]//table//button[@type="button" and translate(normalize-space(.)," ","")="改派"])[1]';
 const combo=dialog+' input[role=combobox]';
 const again=()=>page.evaluate(()=>document.querySelector('[role=dialog] .ant-select-content')?.innerText.trim());
 const safeOpen=()=>click(specific,'打开待办改派的未提交选择',true);
 for(const view of screens){
  const entry={view};cases.push(entry);
  try{
   await resize(view);await nav('/workspace/todos',true);
   const mine='xpath=//div[contains(@class,"dashboard-todo-scope")]//label[starts-with(normalize-space(.),"我创建的")]';
   await click(mine,'切换到我创建的待办列表');
   if(!await page.evaluate(q=>!!document.evaluate(q.slice(6),document,null,XPathResult.FIRST_ORDERED_NODE_TYPE,null).singleNodeValue,specific)){
    entry.limited='当前自建待办没有可安全打开的改派入口';continue;
   }
   await safeOpen();entry.initial=await again();
   if(await page.evaluate(()=>[...document.querySelectorAll('[role=dialog]')].filter(x=>x.getClientRects().length).map(x=>x.querySelector('.ant-modal-title')?.innerText.trim()).join(',')!=='改派'))throw Error('未显示改派选择框');
   async function choose(previous){
    await click(combo,'展开待办的负责人选择器');
    const options=await page.evaluate(advancedChoices);
    const one=options?.options.find(x=>!x.disabled&&!x.selected&&x.text!==previous);
    if(!one)return null;
    await click('.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option >> nth='+one.i,'切换未提交的待办负责人',true);
    return {label:one.text,selected:await again()};
   }
   entry.first=await choose();entry.second=entry.first?await choose(entry.first.label):null;
   entry.shot=await screenshot('workspace-todos-assignee-draft-'+view[0]);
   const cancel='xpath=//*[@role="dialog"]//button[@type="button" and translate(normalize-space(.)," ","")="取消"]';
   await click(cancel,'取消负责人草稿');await noDialog(page);
   await safeOpen();entry.reopened=await again();
   entry.reopenedShot=await screenshot('workspace-todos-assignee-reopened-'+view[0]);
   await page.keyboard.press('Escape');await page.waitForSelector(dialog,{state:'hidden',timeout:3500});await ready(page);
   entry.closed=true;
  }catch(error){entry.error=String(error).slice(0,220);try{await closeReadDialog();}catch{await page.reload();await ready(page);}}
 }
 return cases;
}
async function auditSelectors(){
 const output=[];
 for(const view of screens){
  await resize(view);await nav('/system/audit-logs',true);
  const fields=[];
  for(const part of ['resource','action']){
   const q='.audit-filter-'+part+' input[role=combobox]';
   const target={part};fields.push(target);
   try{
    const border=q=>page.evaluate(q=>{const s=document.querySelector(q)?.closest('.ant-select');return s?getComputedStyle(s).borderLeftColor:null;},q);
    const focus=()=>page.evaluate(()=>{
     const e=document.activeElement,c=e&&getComputedStyle(e),parent=e?.closest('.ant-select,.ant-input-affix-wrapper');
     const style=parent&&getComputedStyle(parent);
     return {label:e?.closest('label')?.querySelector('span')?.innerText,role:e?.getAttribute('role'),outline:c?.outline,shadow:c?.boxShadow,parentShadow:style?.boxShadow,parentBorder:style?.borderLeftColor};
    });
    target.blurBorder=await border(q);
    await page.snapshot();await page.focus(q);await idle();
    target.first=await focus();
    await page.keyboard.press('Tab');await idle();target.next=await focus();
    await page.keyboard.press('Shift+Tab');await idle();target.back=await focus();
    await page.keyboard.press('Enter');await idle();
    const keyboard=await page.evaluate(advancedChoices);
    target.openByEnter=!!keyboard;
    if(keyboard){await page.keyboard.press('Escape');await idle();target.escaped=!(await page.evaluate(advancedChoices));}
    if(await page.evaluate(advancedChoices)){await page.keyboard.press('Escape');await idle();}
    await click(q,'打开审计日志的枚举筛选');
    const popup=await page.evaluate(advancedChoices);
    const choice=popup?.options.find(x=>!x.selected&&!x.disabled&&x.text);
    if(!choice){target.limited='无其他选项';await page.keyboard.press('Escape');continue;}
    await click('.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option >> nth='+choice.i,'选择审计日志筛选条件',true);
    target.choice=choice.text;
    target.selected=await page.evaluate(q=>document.querySelector(q)?.closest('.ant-select')?.querySelector('.ant-select-content')?.innerText.trim(),q);
    target.shot=await screenshot('audit-logs-selector-'+part+'-'+view[0]);
    await click(q,'重开审计日志筛选浮层');
    const open=!!await page.evaluate(advancedChoices);
    if(open)await click('main h1','点击外侧关闭审计日志浮层');
    target.outside=open&&!(await page.evaluate(advancedChoices));
   }catch(error){target.error=String(error).slice(0,170);await page.keyboard.press('Escape');await idle();}
  }
  output.push({view,fields});
  if(fields.some(x=>x.choice)){const url=new URL(await page.url());url.search='';await page.goto(url.href);await ready(page);}
 }
 return output;
}
async function inquiryCheckbox(){
 const output=[];
 const source='xpath=//tr[@data-row-key][td[normalize-space(.)="PI-KTPXTU"]]//button[@type="button" and normalize-space(.)="查看详情"]';
 const opener='xpath=//button[@type="button" and not(ancestor::*[@role="dialog"]) and normalize-space(.)="登记供应商报价"]';
 const q='[role=dialog] label:has(input[type=checkbox])';
 const selection=()=>page.evaluate(q=>{
  const label=document.querySelector(q);const input=label?.querySelector('input');
  if(!label||!input)return null;
  const r=e=>{const b=e.getBoundingClientRect();return [b.x,b.y,b.width,b.height];};
  const b=label.getBoundingClientRect();const x=b.left+b.width/2,y=b.top+b.height/2;
  return {name:input.getAttribute('aria-label')||label.innerText.trim(),value:input.checked,icon:r(input),label:r(label),hit:label.contains(document.elementFromPoint(x,y))};
 },q);
 for(const view of screens){
  const item={view};output.push(item);
  try{
   await resize(view);await nav('/purchase/inquiries',true);
   await click(source,'打开原采购询价单的详情',true);
   await click(opener,'打开供应商报价的未保存草稿',true);
   await page.snapshot();await page.hover(q,{label:'定位报价草稿的样品可用复选框'});
   item.before=await selection();
   await click(q,'通过标签切换草稿中的复选框');
   item.selected=await selection();
   item.shot=await screenshot('purchase-inquiries-checkbox-'+view[0]);
   await click(q,'恢复原报价草稿的复选框');
   item.restored=await selection();
   await closeReadDialog();
  }catch(error){item.error=String(error).slice(0,220);try{await closeReadDialog();}catch{await page.reload();await ready(page);}}
 }
 return output;
}
async function homeAssignees(){
 const {openKnownDraft,closeKnownDraft}=await import(root+'/UIQA-20261207/continuous/safe-dialog-driver.mjs');
 const scope='[role=dialog] form.todo-compose-form';
 const toggle=scope+' button.todo-assignee-button[type=button]';
 const results=[];
 const sample=()=>page.evaluate(scope=>{
  const form=document.querySelector(scope);
  const r=e=>{const b=e.getBoundingClientRect();return [b.x,b.y,b.width,b.height];};
  return {labels:[...form.querySelectorAll('.dashboard-assignee-tag')].map(x=>x.innerText.trim()),placeholder:form.querySelector('.todo-composer-assignees')?.innerText.trim(),
   options:[...form.querySelectorAll('button.dashboard-assignee-option[type=button]')].map(e=>{
    const icon=e.querySelector(':scope > svg');
    return {name:e.querySelector('strong')?.innerText.trim(),pressed:e.getAttribute('aria-pressed'),box:r(e),icon:icon?r(icon):null};
   })};
 },scope);
 for(const view of screens){
  const row={view};results.push(row);
  try{
   await resize(view);await nav('/',true);
   await openKnownDraft(page,'新增待办');await ready(page);
   await click(toggle,'展开待办草稿的指派选择',true);
   row.initial=await sample();
   const people=row.initial.options.filter(x=>x.name&&x.pressed==='false').slice(0,2);
   if(people.length<2){row.limited='无法找到两条可选的指派人';continue;}
   const byName=name=>'xpath=//*[@role="dialog"]//button[@type="button" and contains(@class,"dashboard-assignee-option") and .//strong[normalize-space(.)='+JSON.stringify(name)+']]';
   await click(byName(people[0].name),'选择第一名草稿指派人');
   row.first=await sample();
   await click(byName(people[1].name),'选择另一名草稿指派人');
   row.both=await sample();
   row.directIconMeasurement=true;
   row.selectedShot=await screenshot('dashboard-assignees-draft-'+view[0]);
   await click(byName(people[0].name),'移除第一名草稿指派人');
   await click(byName(people[1].name),'移除另一名草稿指派人');
   row.cleared=await sample();
   row.clearedShot=await screenshot('dashboard-assignees-cleared-'+view[0]);
  }catch(error){row.error=String(error).slice(0,200);}
  finally{
   try{await noDialog(page);}catch{await closeKnownDraft(page);}
  }
 }
 return results;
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
 const wrapper=matching.length===1?matching[0].closest('.ant-select'):null;
 return {selector:matching.length===1?path(matching[0]):null,wrapper:wrapper?path(wrapper):null,matching:matching.map(name),fields:data};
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
    await page.snapshot({scope:'full_page'});await page.focus(current.selector);
    if(!await page.evaluate(advancedChoices))await page.keyboard.press('ArrowDown');
    await page.fill(current.selector,code);
    try{await page.waitForFunction(code=>[...document.querySelectorAll('.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option')].some(e=>e.innerText.includes(code)),code,{timeout:6500});}catch{}
    const options=await page.evaluate(advancedChoices);
    const option=options?.options.find(x=>!x.disabled&&x.text.includes(code));
    if(!option){await page.keyboard.press('Escape');await idle();return null;}
    await click('.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option >> nth='+option.i,'通过业务编号选择现有商品',true);
    const after=await page.evaluate(currentDraftProduct,cfg.field);
    return {option:option.text,fields:after.fields,shot:await screenshot(slug(route)+'-product-'+tag+'-'+size[0])};
   }
   state.first=await choose('UIQA-ACC-01','first');
   const secondCode=route==='/sample/records'?'UIQA-20261117-05-P17':'QA261112-P01';
   state.second=await choose(secondCode,'second');
   if(state.second){
    const getter=await page.evaluate(currentDraftProduct,cfg.field);
    if(getter?.selector){
     const target=getter.wrapper||getter.selector;
     const rect=await page.evaluate(q=>{
      const n=document.evaluate(q.slice(6),document,null,XPathResult.FIRST_ORDERED_NODE_TYPE,null).singleNodeValue;
      const r=n?.getBoundingClientRect();return r?[r.x,r.y,r.width,r.height]:null;
     },target);
     if(rect&&(rect[1]<110||rect[1]+rect[3]>size[1]-150)){
      await page.mouse.move(Math.round(size[0]*.64),Math.round(size[1]*.56),{label:'定位草稿表单内部滚动区'});
      await page.mouse.wheel(0,Math.round(rect[1]+rect[3]/2-size[1]*.54),{label:'滚到商品选择和清空按钮'});await idle();
     }
     await page.snapshot({scope:'full_page'});await page.hover(target,{label:'显示商品选择器的清空按钮'});await idle();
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
async function sampleQuotationDraft(route){
 const request=route==='/sample/requests';
 const title=request?'新增打样单':'新增寄样单';
 const read=()=>page.evaluate(()=>{
  const scope=document.querySelector('[role=dialog]');
  const fields={};
  for(const input of scope?.querySelectorAll('input[role=combobox][aria-label]')??[]){
   const root=input.closest('.ant-select');
   const content=root?.querySelector('.ant-select-content');
   fields[input.getAttribute('aria-label')]={text:content?.innerText.trim(),placeholder:!!root?.querySelector('.ant-select-placeholder')};
  }
  return fields;
 });
 const label='关联报价';
 const selector='[role=dialog] input[role=combobox][aria-label="'+label+'"]';
 const results=[];
 for(const view of screens){
  await resize(view);await nav(route,true);
  const row={view};results.push(row);
  try{
   const opener='xpath=//section[contains(@class,"react-workspace")]//button[@type="button" and not(ancestor::*[@role="dialog"]) and normalize-space(.)='+JSON.stringify(title)+']';
   await click(opener,'打开样品业务的未提交表单',true);
   row.initial=await read();
   if(!row.initial[label]){row.limited='当前表单没有可识别的关联报价选择器';continue;}
   await page.snapshot({scope:'full_page'});await page.focus(selector);
   if(!await page.evaluate(advancedChoices))await page.keyboard.press('ArrowDown');
   await page.fill(selector,'QT-A33KVZ');
   try{await page.waitForFunction(()=>[...document.querySelectorAll('.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option')].some(e=>e.innerText.includes('QT-A33KVZ')),undefined,{timeout:6500});}catch{}
   const open=await page.evaluate(advancedChoices);
   const option=open?.options.find(x=>!x.disabled&&x.text.includes('QT-A33KVZ'));
   if(!option){await page.keyboard.press('Escape');row.limited='没有可选的原报价 QT-A33KVZ';continue;}
   await click('.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option >> nth='+option.i,'选中原出口报价作关联资料',true);
   row.selected=await read();
   row.selectedShot=await screenshot(slug(route)+'-quotation-linked-'+view[0]);
   await page.snapshot();await page.hover('[role=dialog] .ant-select:has(input[aria-label="关联报价"])',{label:'显示关联报价的清空操作'});await idle();
   await click('[role=dialog] .ant-select:has(input[aria-label="关联报价"]) .ant-select-clear','清空草稿的关联报价',true);
   row.cleared=await read();
   row.clearShot=await screenshot(slug(route)+'-quotation-cleared-'+view[0]);
  }catch(error){row.error=String(error).slice(0,200);}
  finally{try{await closeReadDialog();}catch{await page.reload();await ready(page);}}
 }
 return results;
}
async function replaceDraftLine(route){
 const usePurchase=route==='/purchase/contracts';
 const openLabel=usePurchase?'新增采购合同':'新增合同';
 const opener='xpath=//section[contains(@class,"react-workspace")]//button[@type="button" and normalize-space(.)='+JSON.stringify(openLabel)+']';
 const draft='//*[@role="dialog" and contains(concat(" ",normalize-space(@class)," ")," ant-modal ")]';
 const drawer='//div[contains(concat(" ",normalize-space(@class)," ")," ant-drawer ")]';
 const openPicker='xpath='+draft+'//button[@type="button" and translate(normalize-space(.)," ","")="添加商品"]';
 const add='xpath='+drawer+'//div[contains(@class,"product-picker-actions")]//button[@type="button" and not(@disabled) and translate(normalize-space(.)," ","")="添加1项"]';
 const search='.ant-drawer input[aria-label="搜索商品"]';
 const results=[];
 const sample=code=>page.evaluate(c=>{
  const modal=document.querySelector('.ant-modal[role=dialog]');
  const tr=[...modal.querySelectorAll('tr')].find(x=>x.innerText.includes(c));
  if(!tr)return null;
  return {text:tr.innerText.trim().replace(/\s+/g,' '),values:[...tr.querySelectorAll('input,textarea')].map(e=>[e.getAttribute('aria-label'),e.value])};
 },code);
 async function addCode(code){
  await click(openPicker,'打开未保存合同的商品抽屉',true);
  await page.snapshot();await page.fill(search,code);await ready(page);
  await page.waitForFunction(code=>[...document.querySelectorAll('.ant-drawer input[type=checkbox]')].some(e=>e.getAttribute('aria-label')?.includes(code)),code,{timeout:6000});
  await click('xpath='+drawer+'//label[.//input[@type="checkbox" and contains(@aria-label,'+JSON.stringify(code)+')]]','勾选已知商品资料',true);
  await click(add,'把商品加入未保存的合同明细',true);
  await page.waitForSelector('.ant-drawer-open',{state:'hidden',timeout:4000});
  return sample(code);
 }
 async function removeCode(code){
  const q='xpath='+draft+'//tr[.//td[contains(normalize-space(.),'+JSON.stringify(code)+')]]//button[@type="button" and translate(normalize-space(.)," ","")="移除"]';
  await click(q,'移除当前草稿中的本地商品行',true);
  return !(await sample(code));
 }
 const captureLine=async(name)=>{
  try{
   await page.snapshot({scope:'full_page'});
   await page.hover('.ant-modal[role=dialog] .record-form',{label:'定位合同草稿明细区域'});await idle();
   return await screenshot(name);
  }catch(error){
   // Keep a valid UI trace when capture fails after the drawer animation.
   return null;
  }
 };
 for(const view of screens){
  const row={view};results.push(row);
  try{
   await resize(view);await nav(route,true);
   await click(opener,'打开明确的新增合同草稿',true);
   row.first=await addCode('QA261112-P01');
   if(!row.first)throw Error('原商品未回填到草稿');
   row.removed=await removeCode('QA261112-P01');
   row.second=await addCode('UIQA-ACC-01');
   row.beforeAbsent=!(await sample('QA261112-P01'));
   row.secondShot=await captureLine(slug(route)+'-replace-second-'+view[0]);
   row.cleared=await removeCode('UIQA-ACC-01');
   row.clearShot=await captureLine(slug(route)+'-replace-cleared-'+view[0]);
   await closeReadDialog();
  }catch(error){row.error=String(error).slice(0,240);try{await page.keyboard.press('Escape');await idle();await closeReadDialog();}catch{await page.reload();await ready(page);}}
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
async function knownFlow(route){
 await resize(screens[0]);await nav(route,true);
 const available=selector=>page.evaluate(q=>{
  const items=document.evaluate(q.slice(6),document,null,XPathResult.ORDERED_NODE_SNAPSHOT_TYPE,null);
  return [...Array(items.snapshotLength)].some((_,i)=>items.snapshotItem(i)?.getClientRects().length);
 },selector);
 let target,pattern,expectedNumber,reason;
 const shots=[];
 if(route==='/finance/reports'){
  expectedNumber='BR-MWYV53';
  target='xpath=(//tr[td[normalize-space(.)="BR-MWYV53"]]//button[@type="button" and translate(normalize-space(.)," ","")="来源"])[1]';
  if(!await available(target))return {passed:false,limited:'报表无原银行水单的来源入口'};
  await click(target,'查看财务报表中原水单的来源',true);
  const link='xpath=//section[contains(@class,"finance-action-block")]//a[starts-with(@href,"/finance/receipts") and contains(@href,"BR-MWYV53")]';
  if(!await available(link))return {passed:false,limited:'来源面板无指向原水单的只读入口'};
  target=link;
  pattern='/finance/receipts';
  reason='从财务报表水单使用明细打开来源面板，再进入收款管理。目标保留原水单编号，列表可找到同一水单，返回报表后原条目仍可读取。';
 }else if(route==='/reporting'){
  target='xpath=(//tr[td[normalize-space(.)="QA261112 测试客户"]]//button[@type="button" and translate(normalize-space(.)," ","")="查看出货明细"])[1]';
  expectedNumber='QA261112 测试客户';
  pattern='/sales/shipments';
  reason='从老板看板的客户行打开出货明细，目标保留客户筛选和对应记录，随后由菜单返回老板看板。';
 }else if(route==='/'){
  target='xpath=(//article[contains(@class,"dashboard-task") and .//strong[contains(normalize-space(.),"PC-HR36RU") and contains(normalize-space(.),"确认样提交日期")]]//button[@type="button" and translate(normalize-space(.)," ","")="去处理"])[1]';
  expectedNumber='PC-HR36RU';
  pattern='/purchase/followup';
  reason='从工作台「今日优先处理」的确认样提醒进入对应采购合同节点，目标保留原单据及节点内容，返回工作台后同一待办仍可定位。';
 }else{
  target='xpath=(//tr[td[contains(normalize-space(.),"PC-HR36RU") and contains(normalize-space(.),"确认样提交日期")]]//button[@type="button" and translate(normalize-space(.)," ","")="去处理"])[1]';
  expectedNumber='PC-HR36RU';
  pattern='/purchase/followup';
  reason='从待办工作区的确认样提醒点击去处理，进入同一采购合同的跟单节点，随后返回待办列表。关联节点可读，待办状态保持。';
 }
 if(!await available(target))return {passed:false,limited:'缺少原样本或对应的只读操作入口'};
 await page.snapshot({scope:'full_page'});await page.hover(target,{label:'定位原单据的只读来源'});
 const original=await page.evaluate(businessDOM);
 shots.push(await screenshot(slug(route)+'-flow-source-1440'));
 await click(target,'从原页面进入关联业务对象',true);
 const destination=await page.evaluate(businessDOM);
 shots.push(await screenshot(slug(route)+'-flow-target-1440'));
 const targetUrl=new URL(await page.url());
 const exact=targetUrl.pathname.startsWith(pattern)&&destination.body.includes(expectedNumber);
 const hasContext=route!=='/reporting'||!!targetUrl.searchParams.get('customer_id');
 await nav(route,true);
 const returned=await page.evaluate(businessDOM);
 const retained=returned.body.includes(expectedNumber)||returned.table.some(t=>t.rows.some(r=>r.cells.some(v=>v.includes(expectedNumber))));
 return {passed:exact&&hasContext&&retained&&new URL(await page.url()).pathname===route,reason,shots,original,destination,returned,expectedNumber};
}
async function financeReportTabs(){
 await resize(screens[0]);await nav('/finance/reports',true);
 const names=['水单使用明细','银行水单汇总','货款支付情况','费用支付情况','报关回单催收','申报退税统计'];
 const records=[];
 for(const [i,title] of names.entries()){
  const q='xpath=//section[contains(@class,"react-workspace")]//button[@type="button" and normalize-space(.)='+JSON.stringify(title)+']';
  const found=await page.evaluate(q=>document.evaluate(q.slice(6),document,null,XPathResult.ORDERED_NODE_SNAPSHOT_TYPE,null).snapshotLength,q);
  if(found!==1){records.push({title,limited:'没有唯一可点击的报表入口'});continue;}
  await click(q,'切换财务报表的只读指标页',true);
  records.push({title,...await page.evaluate(businessDOM),shot:await screenshot('finance-reports-tab-'+i+'-1440')});
 }
 return records;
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
const proofRetry=new Set(['/sample/records','/sample/requests','/sample/deliveries','/organization/users','/workspace/schedules','/workspace/todos','/workspace/notifications','/finance/reports','/sales/contracts','/purchase/contracts']);
for(const route of [...new Set(targetRoutes.map(r=>r.route))]){
 const previous=results.find(r=>r.route===route&&r.build===build&&!r.error);
 const codes=targets.filter(r=>r.route===route).map(r=>r.id);
 const missingDrafts=route==='/'&&codes.some(c=>['B07','D02','D03'].includes(c))&&(!previous?.homeAssignees||previous.homeAssignees.some(v=>!v.directIconMeasurement)) || route==='/workspace/schedules'&&codes.some(c=>['D01','D06','D07','D10'].includes(c))&&(!previous?.scheduleDrafts||previous.scheduleDrafts.some(v=>v.error)) || route==='/sample/records'&&previous?.productDraft?.some(v=>!v.second) || ['/sample/requests','/sample/deliveries'].includes(route)&&previous?.quotationDraft?.some(v=>!v.selected);
 if(previous&&!missingDrafts&&!proofRetry.has(route)){
  if(previous.productDraft?.some(v=>v.error?.includes('Invalid regular expression'))){
   previous.productDraft=await productDraft(route);
   await fs.writeFile(output,JSON.stringify(results,null,2)+'\n');
   await fs.appendFile(dir+'/采证进度.log',JSON.stringify({step:'special-product-retry',route,errors:previous.productDraft.flatMap(x=>x.error?[x.error]:[])})+'\n');
  }
  continue;
 }
 const row={route,codes,build};
 try{
  await resize(screens[0]);await nav(route,true);
  if(route==='/masterdata/products'&&codes.includes('C07'))row.productTail=await productsTail();
  if(route==='/organization/users'&&codes.includes('A01'))row.accountRefresh=await organizationRefresh();
  if(route==='/organization/users')row.organizationEmpty=await organizationEmpty();
  if(route==='/organization/users'&&codes.includes('B06'))row.organizationContrast=await organizationStatusContrast();
  if(route==='/system/mcp')row.mcpReadStates=await mcpReadStates();
  if(route in searchFixtures&&codes.includes('C01'))row.exactSearch=await searchOriginalNumber(route);
  if(['/workspace/notifications','/workspace/schedules','/workspace/todos'].includes(route))row.workspace=await workspaceCounts(route);
  if(route==='/workspace/schedules'&&codes.some(c=>['D01','D06','D07','D10'].includes(c)))row.scheduleDrafts=await scheduleDrafts();
  if(route==='/workspace/todos'&&codes.some(c=>['D02','D03','D07','D10'].includes(c)))row.todoDrafts=await todoDrafts();
  if(route==='/system/audit-logs')row.audit=await auditSelectors();
  if(route==='/purchase/inquiries'&&codes.includes('B07'))row.inquiryCheckbox=await inquiryCheckbox();
  if(route==='/'&&codes.some(c=>['B07','D02','D03'].includes(c)))row.homeAssignees=await homeAssignees();
  if(route==='/workspace/notifications')row.readOnlyNotifications=await safeNotification();
  if(readFlows.has(route)&&codes.includes('F05'))row.knownFlow=await knownFlow(route);
  if(route==='/finance/reports')row.reportTabs=await financeReportTabs();
  if(codes.includes('G02'))row.touch=await touchAudit(route);
  if(route in productDrafts&&codes.some(c=>c==='D02'||c==='D03'))row.productDraft=await productDraft(route);
  if(['/sample/requests','/sample/deliveries'].includes(route)&&codes.some(c=>c==='D02'||c==='D03'))row.quotationDraft=await sampleQuotationDraft(route);
  if(['/sales/contracts','/purchase/contracts'].includes(route)&&codes.includes('D03'))row.contractLine=await replaceDraftLine(route);
  if((route==='/quality/inspections'||partnerFilters.has(route))&&codes.includes('C03'))row.advanced=await advancedFilters(route);
  if(codes.includes('C05')){await resize(screens[0]);await nav(route,true);row.floating=await floating(route);}
  if(codes.includes('A03')){await resize(screens[0]);await nav(route,true);row.filtered=await compareFilter(route);}
  if(codes.includes('A05')&&partnerFilters.has(route)){await resize(screens[0]);await nav(route,true);row.filtered=await compareFilter(route);}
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
