const fs=await import('node:fs/promises');
const root='/Users/dev/Documents/新裴贸易/docs/uiqa';
const dir=root+'/UIQA-20261215/followup-500/复验';
const {ready,menu,noDialog,financeHome}=await import(root+'/UIQA-20261209/read-only-session.mjs');
const space='新裴贸易 三批验收续检';
const entry=(await listTaskSpaces()).find(t=>t.name===space);
const task=entry.ownership==='user'?await claimTaskSpace(space):entry.ownership==='agentDelegatedToUser'?await takeOverTaskSpace(space):await useTaskSpace(space);
const page=task.page('p1');
const screens=[[1440,900],[1280,720],[390,844]];
const slug=r=>r==='/'?'dashboard':r.slice(1).replaceAll('/','-');
await page.reload();await ready(page);
const build=await page.evaluate(()=>[...document.scripts].map(x=>x.src).find(x=>x.includes('/assets/index-'))?.split('/').at(-1));
if(!/^index-[\w-]+\.js$/.test(build||'')||build==='index-yeKGSV3K.js')throw Error('8080 未加载新构建 '+build);
await fs.writeFile(dir+'/构建.json',JSON.stringify({build})+'\n');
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
const catalog=[
 {route:'/sales/contracts',open:'新增合同',title:'新增出口合同',guard:'empty-lines',field:'#export-contract-add-products',submit:'新增出口合同'},
 {route:'/purchase/contracts',open:'新增采购合同',title:'新增采购合同',guard:'blank',field:'#purchase-contract-supplier-name',submit:'新增采购合同'},
 {route:'/quality/inspections',open:'新增 QC 单',title:'新增 QC 任务',guard:'contract',field:'#quality-contract-id',submit:'创建QC任务'},
 {route:'/warehouse/outbound-orders',open:'生成/审批出库单',title:'出库单生成和审批',guard:'native',submit:'生成出库单',field:'#outbound-order-operator'},
 {route:'/warehouse/stocktakes',open:'新建盘点单',title:'新建盘点单',guard:'blank',field:'#stocktake-operator',focus:'#stocktake-warehouse',submit:'创建'},
 {route:'/',open:'新增日程',title:'新增日程',guard:'blank',field:'#dashboard-schedule-title',submit:'新增日程'},
 {route:'/workspace/schedules',title:'编辑日程',guard:'blank',field:'#workspace-schedule-title',submit:'保存修改',edit:true},
 {route:'/organization/users',open:'新增用户',title:'新增用户',guard:'blank',field:'#organization-user-username',submit:'创建用户'},
];
const dialog='[role=dialog]';
const nameSelector=(scope,name,kind='button')=>'xpath='+scope+'//'+kind+'[@type="button" and (normalize-space(@aria-label)='+JSON.stringify(name)+' or translate(normalize-space(.)," ","")='+JSON.stringify(name.replaceAll(' ',''))+')]';
const ids=()=>page.evaluate(()=>[...document.querySelectorAll('.react-workspace tr[data-row-key]')].map(e=>e.getAttribute('data-row-key')));
async function close(){
 await page.waitForFunction(()=>[...document.querySelectorAll('[role=dialog]')].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden').length<=1);
 const q=dialog+' button[type=button][aria-label=Close]';
 const hit=await page.evaluate(q=>[...document.querySelectorAll(q)].filter(x=>x.getClientRects().length&&getComputedStyle(x).visibility!=='hidden').length,q);
 if(hit===1)await click(q,'关闭未保存的校验草稿',true);
 await page.waitForSelector(dialog,{state:'hidden',timeout:4000});await noDialog(page);
}
function point(spec){
 const visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
 const all=[...document.querySelectorAll('[role=dialog]')].filter(visible);
 if(all.length!==1)return {problem:'可见弹窗数量不为 1'};
 const d=all[0];
 const title=d.querySelector('.ant-modal-title')?.innerText.trim();
 if(title!==spec.title)return {problem:'当前弹窗标题不同',title};
 const clean=t=>(t||'').replace(/\s+/g,'').trim();
 function loc(e){
  if(!e)return null;
  const list=[];
  while(e.tagName!=='HTML'){
   const peers=[...e.parentElement.children].filter(x=>x.tagName===e.tagName);list.unshift(e.tagName.toLowerCase()+'['+(peers.indexOf(e)+1)+']');e=e.parentElement;
  }return 'xpath=/html/'+list.join('/');
 }
 const buttons=[...d.querySelectorAll('button')].filter(e=>visible(e)&&clean(e.innerText)===clean(spec.submit));
 if(buttons.length!==1)return {problem:'没有唯一且已核对的表单操作',title};
 const button=buttons[0];
 const form=button.form;
 const field=spec.field?d.querySelector(spec.field): spec.label?[...d.querySelectorAll('label')].find(e=>clean(e.innerText).startsWith(clean(spec.label)))?.querySelector('input,textarea'):
  spec.guard==='contract'?d.querySelector('input[role=combobox][aria-label="采购合同"]'):
  spec.guard==='native'?[...form?.elements||[]].find(e=>e.matches('input[required]:not([type=hidden])')&&!e.disabled&&!e.readOnly&&visible(e)):null;
 const state={title,action:loc(button),disabled:button.disabled,field:loc(field),value:field?.value??null,invalid:!!field?.validity?.valueMissing,fieldEnabled:!!field&&!field.disabled&&!field.readOnly,
  safeNative:!!(field&&form&&field.form===form&&field.willValidate&&field.validity.valueMissing&&!form.noValidate&&!button.formNoValidate&&button.type==='submit'),
  emptyLines:d.innerText.includes('暂未添加商品')&&!d.querySelector('input[aria-label$="销售单价"]'),
  selectPlaceholder:field?.closest('.ant-select')?.querySelector('.ant-select-content,.ant-select-selection-placeholder')?.innerText.trim()??'',
  selectEmpty:!!field?.closest('.ant-select')?.querySelector('.ant-select-placeholder,.ant-select-selection-placeholder')};
 return state;
}
function currentEvidence(spec){
 const modal=[...document.querySelectorAll('[role=dialog]')].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden').at(-1);
 const field=spec.field?modal?.querySelector(spec.field):spec.path?document.evaluate(spec.path.slice(6),document,null,XPathResult.FIRST_ORDERED_NODE_TYPE,null).singleNodeValue:null;
 const text=e=>e?.innerText?.trim().replace(/\s+/g,' ')||'';
 const label=field?.closest('label,.contract-line-toolbar')||field?.labels?.[0];
 const group=field?.closest('.ant-form-item,.dashboard-field,.field-group')||label;
 const describedBy=(field?.getAttribute('aria-describedby')||'').split(/\s+/).filter(Boolean);
 const description=describedBy.map(id=>text(document.getElementById(id))).filter(Boolean).join(' ');
 const localErrors=[...group?.querySelectorAll('[role=alert],.ant-form-item-explain-error,.dashboard-field-error,.form-field-error,.field-error')||[]].map(text).filter(Boolean);
 const frame=field?.closest('.ant-select')?.querySelector('.ant-select-selector')||field?.closest('.ant-select')||field;
 const alerts=[...document.querySelectorAll('[role=alert],.ant-message-notice,.dashboard-feedback.error,.organization-page .dashboard-feedback,.stocktake-create-error')].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden').map(e=>({text:text(e),inside:!!modal?.contains(e),toast:!!e.closest('.ant-message') })).filter(x=>x.text);
 const invalid=[...modal?.querySelectorAll('[aria-invalid=true],.ant-input-status-error,.ant-select-status-error')||[]].slice(0,20).map(e=>({label:e.getAttribute('aria-label')||text(e.closest('label')),tag:e.tagName}));
 return {title:text(modal?.querySelector('.ant-modal-title')),text:text(modal).slice(0,2400),fieldValue:field?.value,fieldInvalid:field?.getAttribute('aria-invalid'),native:field?.validationMessage,focused:field===document.activeElement,focusId:document.activeElement?.id,active:text(document.activeElement).slice(0,100),description,localErrors,label:text(label),star:!!(label&&(/[*＊]/.test(text(label))||label.classList.contains('ant-form-item-required')||!!label.querySelector('.form-required-mark')||getComputedStyle(label,'::before').content==='"*"'||getComputedStyle(label,'::after').content==='"*"')),border:frame?getComputedStyle(frame).borderColor:null,shadow:frame?getComputedStyle(frame).boxShadow:null,invalid,alerts};
}
const file=dir+'/无效草稿校验实测.json';
const results=await fs.readFile(file,'utf8').then(JSON.parse,()=>[]);
for(const source of catalog)for(const view of screens){
 const earlier=results.findIndex(r=>r.route===source.route&&r.view[0]===view[0]);
 if(earlier>=0&&results[earlier].build===build&&results[earlier].corrected&&!results[earlier].error)continue;
 const item={route:source.route,view,guard:source.guard,build};
 const key=slug(source.route)+'-invalid-draft-'+view[0];
 try{
  await resize(view);await nav(source.route,true);
  item.before=await ids();
  if(source.edit){
   await click('xpath=(//button[@type="button" and contains(@class,"dashboard-timeline-item") and @aria-label="QA261112 测试日程"])[1]','查看发起校验的原有日程',true);
   await click(nameSelector('//*[@role="dialog"]','编辑日程'),'打开日程未保存编辑态',true);
   await page.waitForFunction(()=>[...document.querySelectorAll('[role=dialog]')].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden').length===1,undefined,{timeout:4500});
  }else{
   if(source.route==='/organization/users')await click('xpath=//*[@role="tab" and normalize-space(.)="用户管理"]','核对组织管理的用户页签',true);
   await click(nameSelector('//section[contains(@class,"react-workspace") and not(ancestor::*[@role="dialog"])]',source.open),'打开确定的未保存业务表单',true);
  }
  let observed=await page.evaluate(point,source);
  if(observed.problem)throw Error(observed.problem+' '+JSON.stringify(observed));
  if(observed.disabled){item.limited='表单操作在当前数据和初始状态下已禁用';item.pre=observed;item.shot=await screenshot(key+'-disabled');continue;}
  if(['blank','native'].includes(source.guard)&&observed.fieldEnabled&&observed.value){
   await page.snapshot();await page.fill(observed.field,'');await idle();observed=await page.evaluate(point,source);
  }
  item.pre=observed;
  const safe=!observed.disabled&&(
   source.guard==='blank'&&observed.fieldEnabled&&observed.value==='' ||
   source.guard==='native'&&observed.safeNative ||
   source.guard==='empty-lines'&&observed.emptyLines ||
   source.guard==='contract'&&observed.fieldEnabled&&observed.value===''&&(observed.selectEmpty||observed.selectPlaceholder==='输入合同号或供应商搜索')
  );
  if(!safe){item.limited='没有通过空白必填触发条件的操作护栏';item.shot=await screenshot(key+'-guard');continue;}
  await click(observed.action,'以已确认缺失的必填项触发校验');
  const query={field:source.field,path:observed.field};
  item.triggered=await page.evaluate(currentEvidence,query);
  item.shot=await screenshot(key+'-initial');
  try{await page.waitForFunction(()=>![...document.querySelectorAll('.ant-message-notice')].some(e=>e.getClientRects().length),undefined,{timeout:5500});}catch{}
  const x=dialog+' button[aria-label="Close"][type=button]';
  await page.snapshot();await page.focus(x);await idle();
  item.afterBlur=await page.evaluate(currentEvidence,query);
  item.persistentShot=await screenshot(key+'-persistent');
  if(source.guard==='contract'){
   await page.snapshot();await page.focus(source.field);await idle();
   item.refocused=await page.evaluate(currentEvidence,query);
   item.refocusedShot=await screenshot(key+'-refocused');
   await page.fill(source.field,'PC-HR36RU');await ready(page);
   const options='xpath=//*[contains(concat(" ",normalize-space(@class)," ")," ant-select-dropdown ") and not(contains(concat(" ",normalize-space(@class)," ")," ant-select-dropdown-hidden "))]//*[contains(concat(" ",normalize-space(@class)," ")," ant-select-item-option-content ") and contains(.,"PC-HR36RU")]';
   await page.waitForSelector(options,{state:'visible',timeout:4500});
   await click(options,'选择现有采购合同以确认联动解除提示',true);
   item.corrected=await page.evaluate(currentEvidence,query);
   item.correctedShot=await screenshot(key+'-corrected');
  }else if(source.guard==='empty-lines'){
   await page.snapshot();await page.focus(source.field);await idle();
   item.refocused=await page.evaluate(currentEvidence,query);
   item.refocusedShot=await screenshot(key+'-refocused');
   await click(source.field,'打开商品选择抽屉以补齐空明细',true);
   const search='.ant-drawer input[aria-label="搜索商品"]';
   await page.snapshot();await page.fill(search,'QA261112-P01');await ready(page);
   const pick='xpath=//*[contains(concat(" ",normalize-space(@class)," ")," ant-drawer ")]//label[.//input[@type="checkbox" and contains(@aria-label,"QA261112-P01")]]';
   await page.waitForSelector(pick,{state:'visible',timeout:7000});
   await click(pick,'选择验收商品，仅加入草稿');
   await click('xpath=//*[contains(concat(" ",normalize-space(@class)," ")," ant-drawer ")]//button[@type="button" and not(@disabled) and translate(normalize-space(.)," ","")="添加1项"]','把商品加入未保存的合同明细',true);
   await page.waitForSelector('.ant-drawer-open',{state:'hidden',timeout:6000});
   item.corrected=await page.evaluate(currentEvidence,query);
   item.correctedShot=await screenshot(key+'-corrected');
  }else if(observed.field){
   await page.snapshot();await page.focus(source.field||observed.field);await idle();
   item.refocused=await page.evaluate(currentEvidence,query);
   item.refocusedShot=await screenshot(key+'-refocused');
   const kind=await page.evaluate(q=>document.evaluate(q.slice(6),document,null,XPathResult.FIRST_ORDERED_NODE_TYPE,null).singleNodeValue?.type,observed.field);
   if(['text','search','textarea','number','date'].includes(kind)){
    const value=kind==='number'?'1':kind==='date'?'2026-12-15':'UIQA-未保存校验草稿';
    await page.fill(source.field||observed.field,value);await idle();
    item.corrected=await page.evaluate(currentEvidence,query);
    item.correctedShot=await screenshot(key+'-corrected');
   }
  }
 }catch(error){item.error=String(error).slice(0,240);}
 finally{
  try{await close();item.after=await ids();}catch(error){item.closeError=String(error).slice(0,180);await page.reload();await ready(page);}
  if(earlier===-1)results.push(item);else results[earlier]=item;
  await fs.writeFile(file,JSON.stringify(results,null,2)+'\n');
  await fs.appendFile(dir+'/采证进度.log',JSON.stringify({step:'invalid-draft',route:source.route,view,triggered:!!item.triggered,error:item.error??item.closeError,limited:item.limited})+'\n');
 }
}
await page.cdp('Emulation.clearDeviceMetricsOverride');
console.log(build,results.length);
