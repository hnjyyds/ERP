const t=await useTaskSpace('新裴贸易 三批验收续检');
const p=await t.newPage();
await p.goto('http://localhost:8080/');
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
const results=[];
const slug=route=>route.slice(1).replaceAll('/','-')||'dashboard';
const xpathText=text=>JSON.stringify(text);
async function save(){await fs.writeFile(dir+'/追加退出及日期.json',JSON.stringify(results,null,2)+'\n');}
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
function inventory(){
 const root=document.querySelector('.react-workspace');
 const rect=e=>e.getBoundingClientRect().toJSON();
 const shown=e=>e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';
 const normalize=s=>s.replace(/\s+/g,' ').trim();
 const dialogs=[...document.querySelectorAll('[role=dialog]')].filter(shown);
 const scope=dialogs[0]||root;
 const text=e=>normalize(e.innerText||e.getAttribute('aria-label')||'');
 const controls=[...scope.querySelectorAll('button,a,input,textarea,select')].filter(shown).map(e=>({
  tag:e.tagName,type:e.type,label:text(e),aria:e.getAttribute('aria-label'),id:e.id,disabled:!!e.disabled,readonly:!!e.readOnly,value:typeof e.value==='string'&&(e.type!=='password')?e.value.slice(0,100):null,inside:!!e.closest('form'),rect:rect(e)
 }));
 const tables=[...scope.querySelectorAll('table')].filter(shown).map(t=>{
  const rows=[...t.querySelectorAll('tbody tr[data-row-key]')].filter(shown);
  return {headers:[...t.querySelectorAll('thead th')].map(text),count:rows.length,rows:rows.slice(0,65).map(row=>({key:row.getAttribute('data-row-key'),cells:[...row.cells].map(text),buttons:[...row.querySelectorAll('button,a')].filter(shown).map(b=>({text:text(b),type:b.type,disabled:!!b.disabled}))}))};
 });
 const active=document.activeElement;
 return {url:location.href,bundle:[...document.scripts].map(e=>e.src).filter(Boolean),viewport:[innerWidth,innerHeight],heading:root.querySelector('h1')?.innerText,text:scope.innerText.slice(0,10000),controls,tables,dialogCount:dialogs.length,title:dialogs[0]?.querySelector('.ant-modal-title')?.innerText||dialogs[0]?.getAttribute('aria-label'),focus:{id:active.id,label:text(active),aria:active.getAttribute('aria-label'),tag:active.tagName},overWidth:document.documentElement.scrollWidth>innerWidth+1,files:[...scope.querySelectorAll('input[type=file]')].length,pictures:[...scope.querySelectorAll('img')].filter(shown).map(e=>({alt:e.alt,loaded:e.complete&&e.naturalWidth>0}))};
}
async function exactButton(label,inside=false){
 const scope=inside?'//*[@role="dialog"]':'//section[contains(@class,"react-workspace")]';
 const sel='xpath='+scope+'//button[@type="button" and normalize-space(.)='+xpathText(label)+']';
 await p.snapshot({scope:'full_page'});await p.click(sel,{label:inside?'关闭未提交草稿':'打开只读检查入口'});await ready(p);
}
const dialogCount=()=>p.evaluate(()=>[...document.querySelectorAll('[role=dialog]')].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden').length);
const waitClosed=()=>p.waitForFunction(()=>[...document.querySelectorAll('[role=dialog]')].every(e=>!e.getClientRects().length||getComputedStyle(e).visibility==='hidden'),undefined,{timeout:2500});
async function closeVerified(){
 if(!await dialogCount())return 'already-hidden';
 const close=await p.evaluate(()=>{
  const nodes=[...document.querySelectorAll('[role=dialog] button[type=button]')].filter(e=>!e.disabled&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden');
  const candidates=nodes.filter(e=>/^取消$/.test(e.innerText.replace(/\s/g,'')));
  if(candidates.length===1)return 'cancel';
  const xs=nodes.filter(e=>e.getAttribute('aria-label')==='Close');
  return xs.length===1?'close':null;
 });
 if(!close)throw Error('无法安全关闭弹窗');
 await p.snapshot({scope:'full_page'});
 const selector=close==='cancel'?'xpath=//*[@role="dialog"]//button[@type="button" and translate(normalize-space(.)," ","")="取消"]':'[role=dialog] button[type=button][aria-label=Close]';
 await p.click(selector,{label:'关闭未提交草稿'});
 await waitClosed();await ready(p);await noDialog(p);return close;
}
async function checkForm(route,view,id,list){
 const allowed=openers[route]||[];
 const name=allowed.find(n=>list.controls.filter(c=>c.type==='button'&&c.label===n&&!c.disabled).length===1);
 if(!name)return null;
 await exactButton(name);
 const baseline=await p.evaluate(inventory);
 if(baseline.dialogCount!==1)throw Error('预期唯一弹窗');
 const opened=await shot(id+'-form');
 const safe=await p.evaluate(()=>{
   const el=document.querySelector('[role=dialog]');if(!el)return null;
   const inputs=[...el.querySelectorAll('textarea,input[type=text]')];
   const index=inputs.findIndex(e=>e.getClientRects().length&&!e.disabled&&!e.readOnly&&
    /备注|说明|经办人|盘点人|中文名称|显示名称|项目名称/.test(e.closest('label')?.innerText||e.getAttribute('aria-label')||e.placeholder||''));
   return index<0?null:index;
 });
 let edited=null,reset=null;
 if(safe!==null){
   const text='UIQA未保存复测草稿';
   await p.snapshot({scope:'full_page'});
   await p.fill('[role=dialog] textarea,[role=dialog] input[type=text] >> nth='+safe,text);
   await ready(p);
   edited=(await p.evaluate(inventory)).controls.some(e=>e.value===text);
 }
 const bottom=await p.evaluate(()=>{
   const d=[...document.querySelectorAll('[role=dialog]')].find(e=>e.getClientRects().length);
   return [...d.querySelectorAll('button[type=submit]')].filter(e=>e.getClientRects().length).length;
 });
 if(bottom>0){
   await p.snapshot({scope:'full_page'});
   await p.hover('[role=dialog] button[type=submit] >> nth='+(bottom-1),{label:'滚动到表单底部'});
   await ready(p);
 }
 const bottomState=await p.evaluate(inventory);
 const end=await shot(id+'-form-end');
 await p.keyboard.press('Escape');
 try{await waitClosed();}catch{}
 await ready(p);
 const afterEscape=await p.evaluate(inventory);
 if(afterEscape.dialogCount)await closeVerified();
 await exactButton(name);
 const reopened=await p.evaluate(inventory);
 const reopenShot=await shot(id+'-form-reopen');
 if(edited){
   const fieldValues=s=>s.controls.filter(c=>c.tag==='INPUT'||c.tag==='TEXTAREA'||c.tag==='SELECT').map(c=>[c.type,c.value,c.disabled]);
   reset=JSON.stringify(fieldValues(baseline))===JSON.stringify(fieldValues(reopened));
 }
 const closeMode=await closeVerified();
 const afterClose=await p.evaluate(inventory);
 return {name,baseline,bottomState,edited,reset,afterEscape:afterEscape.dialogCount===0,afterEscapeFocus:afterEscape.focus,closeMode,afterCloseFocus:afterClose.focus,shots:[opened,end,reopenShot]};
}
async function details(route,id,list){
 const samples=[];
 const max=2;
 for(const table of list.tables){
  for(const row of table.rows){
    const match=row.buttons.find(b=>b.type==='button'&&!b.disabled&&['查看详情','查看'].includes(b.text));
    if(match&&!samples.some(z=>z.key===row.key))samples.push({key:row.key,button:match.text,cells:row.cells});
  }
 }
 const distinct=new Map();
 for(const s of samples) if(!distinct.has(s.cells[1]))distinct.set(s.cells[1],s);
 const chosen=[...distinct.values()].slice(0,max);
 const data=[];
 for(const s of chosen){
  await p.snapshot({scope:'full_page'});
  await p.click('xpath=//tr[@data-row-key='+JSON.stringify(s.key)+']//button[@type="button" and normalize-space(.)='+xpathText(s.button)+']',{label:'查看已存在单据'});
  await ready(p);
  const detail=await p.evaluate(inventory);
  const pic=await shot(id+'-detail-'+data.length);
  const base=list.url.split('?')[0];
  if(!detail.dialogCount&&detail.url.split('?')[0]!==base){
   await p.reload();await ready(p);
   const refreshed=await p.evaluate(inventory);
   const refreshShot=await shot(id+'-detail-refresh-'+data.length);
   await nav(route);
   const end=await p.evaluate(inventory);
   data.push({s,detail,refreshed,end: end.url,shots:[pic,refreshShot]});
  }else{
   if(detail.dialogCount)await closeVerified();
   data.push({s,detail,shots:[pic]});
  }
 }
 return {total:samples.length,distinct:[...distinct.keys()],data};
}
const dateRoutes=['/masterdata/products','/masterdata/suppliers','/masterdata/customers'];
const observed=JSON.parse(await fs.readFile(dir+'/界面执行记录.json','utf8'));
const d10=targets.filter(x=>x.id==='D10').map(x=>x.route);
const formRoutes=[...new Set(observed.filter(x=>d10.includes(x.route)&&x.form?.closeMode==='cancel'&&x.form?.baseline.controls.some(c=>c.aria==='Close')).map(x=>x.route))];
for(const [w,h]of[[1440,900],[1280,720],[390,844]]){
 await p.cdp('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});
 for(const route of [...new Set(dateRoutes.concat(formRoutes))]){
  const id=slug(route)+'-'+w;
  const result={route,viewport:[w,h]};
  try{
   await nav(route);
   let entry=await p.evaluate(inventory);
   if(dateRoutes.includes(route)){
    let open=false;
    const adv=entry.controls.find(x=>x.type==='button'&&(x.aria||x.label)==='高级筛选');
    if(adv){
     await p.snapshot(); await p.click(adv.aria?'button[aria-label="高级筛选"]':'xpath=//button[@type="button" and normalize-space(.)="高级筛选"]',{label:'展开列表高级筛选'});await ready(p);open=true;
    }
    const selectors=await p.evaluate(()=>[...document.querySelectorAll('.react-workspace form input')].filter(e=>e.getClientRects().length).map(e=>({type:e.type,placeholder:e.placeholder,label:e.closest('label')?.innerText,aria:e.getAttribute('aria-label')})));
    result.date={open,selectors,shot:await shot(id+'-date-availability')};
    await nav(route);
    entry=await p.evaluate(inventory);
   }
   if(formRoutes.includes(route)){
    const name=(openers[route]||[]).find(n=>entry.controls.filter(c=>c.type==='button'&&c.label===n&&!c.disabled).length===1);
    if(name){
     await exactButton(name);
     const shown=await p.evaluate(inventory);
     const button=shown.controls.filter(c=>c.aria==='Close'&&c.type==='button'&&!c.disabled);
     if(shown.dialogCount!==1||button.length!==1)throw Error('关闭控件不是唯一的安全按钮');
     const evidence=await shot(id+'-explicit-close');
     await p.snapshot({scope:'full_page'});await p.click('[role=dialog] button[type=button][aria-label=Close]',{label:'测试弹窗关闭按钮'});
     await waitClosed();await ready(p);const after=await p.evaluate(inventory);
     result.exit={name,focus:after.focus,visibleDialog:after.dialogCount,shot:evidence};
    }
   }
  }catch(e){
   result.error=String(e);
   if(await dialogCount()){await p.reload();await ready(p);}
  }
  results.push(result);await save();console.log(id,!!result.exit,!!result.date);
 }
}
console.log((await p.snapshot()).slice(0,260));
