const fs=await import('node:fs/promises');
const root='/Users/dev/Documents/新裴贸易/docs/uiqa';
const dir=root+'/UIQA-20261215/continuation-500/复验';
const {ready,menu,noDialog,financeHome}=await import(root+'/UIQA-20261209/read-only-session.mjs');
const task=await useTaskSpace('新裴贸易 三批验收续检');
const page=task.page('p1');
const screens=[[1440,900],[1280,720],[390,844]];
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
const catalog=[
 {route:'/sales/quotations',opener:'新增出口报价',title:'新增出口报价',button:'新增出口报价',label:'数量',guard:'range'},
 {route:'/sales/shipments',opener:'生成出货明细',title:'从出口合同生成出货明细',button:'生成出货明细',label:'合同 A 出货数量',guard:'range'},
 {route:'/purchase/inquiries',opener:'新增采购询价',title:'新增采购询价',button:'新增采购询价',label:'询价数量',guard:'range'},
 {route:'/sample/records',opener:'新增样品',title:'新增样品',button:'新增样品',label:'收样数量',guard:'range'},
 {route:'/sample/requests',opener:'新增打样单',title:'新增打样单',button:'新增打样单',label:'明细数量',guard:'range'},
 {route:'/sample/deliveries',opener:'新增寄样单',title:'新增寄样单',button:'新增寄样单',label:'寄样数量',guard:'range'},
];
const file=dir+'/数量校验实测.json';
const records=await fs.readFile(file,'utf8').then(JSON.parse,()=>[]);
const xy=(scope,label)=>'xpath='+scope+'//button[@type="button" and translate(normalize-space(.)," ","")='+JSON.stringify(label.replaceAll(' ',''))+']';
const work='//*[contains(concat(" ",normalize-space(@class)," ")," react-workspace ")]';
function locate({spec,readiness}){
 const shown=e=>!!e&&e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';
 const compact=s=>(s||'').replace(/\s+/g,'');
 const getText=e=>e?.innerText?.trim().replace(/\s+/g,' ')||'';
 function path(e){
  if(!e)return null;
  const parts=[];
  for(;e.tagName!=='HTML';e=e.parentElement){
   const peers=[...e.parentElement.children].filter(x=>x.tagName===e.tagName);
   parts.unshift(e.tagName.toLowerCase()+'['+(peers.indexOf(e)+1)+']');
  }
  return 'xpath=/html/'+parts.join('/');
 }
 const root=spec.title
  ? [...document.querySelectorAll('[role=dialog]')].filter(shown).find(d=>getText(d.querySelector('.ant-modal-title'))===spec.title)
  : spec.tax?document.querySelector('.finance-tax-process-panel')
  : [...document.querySelectorAll('.react-workspace section.workspace-panel')].find(d=>[...d.querySelectorAll('h2,h3,.panel-title')].some(n=>getText(n)===spec.region));
 if(!root)return null;
 const actions=[...root.querySelectorAll('button[type=submit]')].filter(e=>shown(e)&&compact(getText(e))===compact(spec.button));
 if(actions.length!==1)return {problem:'业务操作不是唯一可见提交控件',count:actions.length};
 const button=actions[0],form=button.form;
 if(!form)return {problem:'提交控件没有和已确认的表单绑定'};
 const fields=[...form.elements].filter(e=>e.matches('input:not([type=hidden]):not([type=password]):not([type=file]),textarea')&&shown(e)&&!e.readOnly&&!e.disabled);
 const label=e=>e.getAttribute('aria-label')||getText(e.labels?.[0])||getText(e.closest('label'));
 const field=spec.field?fields.find(f=>f.matches(spec.field)):spec.label?fields.find(f=>label(f).startsWith(spec.label)):fields.find(e=>e.required&&e.willValidate&&e.validity.valueMissing)||fields.find(e=>e.required&&e.willValidate);
 const marker=spec.marker?fields.find(f=>label(f).startsWith(spec.marker)):null;
 const frame=field?.closest('.ant-select,.ant-input-number')||field;
 const nearby=field?.closest('label')||field?.labels?.[0];
 const notes=(field?.getAttribute('aria-describedby')||'').split(/\s+/).map(id=>getText(document.getElementById(id))).filter(Boolean);
 const local=[...nearby?.querySelectorAll('.form-field-error,.ant-form-item-explain-error,[role=alert]')||[]].filter(shown).map(getText).filter(Boolean);
 const errors=[...root.querySelectorAll('[aria-invalid=true],.ant-select-status-error,.ant-input-status-error')].filter(shown).map(e=>e.getAttribute('aria-label')||getText(e.closest('label')));
 const alerts=[...root.querySelectorAll('[role=alert],.ant-alert-error')].filter(shown).map(getText);
 const native=!!(field&&field.form===form&&field.tagName==='INPUT'&&field.type==='number'&&field.value==='0'&&Number(field.min)>0&&field.willValidate&&field.validity.rangeUnderflow&&!form.noValidate&&!button.formNoValidate);
 return {ready:readiness,button:path(button),disabled:button.disabled,field:path(field),marker:path(marker),markerValue:marker?.value,name:field?label(field):null,type:field?.type,value:field?.value,
  native,validationMessage:field?.validationMessage,invalid:field?.getAttribute('aria-invalid'),focus:field===document.activeElement,
  active:document.activeElement?.id||document.activeElement?.type,description:notes,local,errors,alerts,
  star:!!(nearby?.querySelector('.form-required-mark,.ant-form-item-required')||/[*＊]/.test(getText(nearby))||nearby&&[nearby,...nearby.querySelectorAll('span')].some(e=>getComputedStyle(e,'::after').content==='"*"'||getComputedStyle(e,'::before').content==='"*"')),
  border:frame?getComputedStyle(frame).borderColor:null};
}
async function close(spec){
 if(!spec.title)return;
 const visible=await page.evaluate(title=>[...document.querySelectorAll('[role=dialog]')].filter(e=>e.getClientRects().length&&e.querySelector('.ant-modal-title')?.innerText.trim()===title).length,spec.title);
 if(visible===1){
  await click('[role=dialog] button[type=button][aria-label=Close]','关闭当前未保存校验表单',true);
  await page.waitForSelector('[role=dialog]',{state:'hidden',timeout:4500});
 }
 await noDialog(page);
}
const readRows=()=>page.evaluate(()=>[...document.querySelectorAll('.react-workspace tr[data-row-key]')].map(e=>e.getAttribute('data-row-key')));
const openDraft=async spec=>{if(spec.opener)await click(xy(work,spec.opener),'打开已确认的校验表单',true);};
for(const spec of catalog)for(const view of screens){
 const old=records.findIndex(x=>x.route===spec.route&&x.view[0]===view[0]);
 if(old>=0&&records[old].build===build&&records[old].passed)continue;
 const r={route:spec.route,view,build,guard:spec.guard};
 const key=slug(spec.route)+'-required-'+view[0];
 const state=()=>page.evaluate(locate,{spec,readiness:true});
 try{
  await resize(view);await nav(spec.route,true);
  r.before=await readRows();
  await openDraft(spec);
  let s=await state();
  if(!s||s.problem)throw Error(s?.problem||'已观察的校验表单未显示');
  if(s.disabled){r.limited='参与校验的按钮在现有样本上禁用';r.pre=s;r.initialShot=await screenshot(key+'-disabled');continue;}
  if(!s.field){r.limited='未找到经确认的必填字段';r.pre=s;continue;}
  if(s.type!=='number'){r.limited='当前控件不是已核对的数量输入';r.pre=s;continue;}
  await page.snapshot();await page.fill(s.field,'0');await idle();
  s=await state();
  if(s.field&&s.type==='number'&&s.value!=='0'){
   await page.snapshot();await page.focus(s.field);
   await page.keyboard.press('Meta+A');await page.keyboard.press('0');await idle();
   s=await state();
  }
  r.pre=s;
  if(!s.field||s.value!=='0'||s.disabled||!s.native){r.limited='当前表单未确认数量下限会阻止提交';r.initialShot=await screenshot(key+'-guard');continue;}
  await click(s.button,'只触发会被原生控件阻止的数量下限校验',true);
  r.trigger=r.pre&&await state();
  r.initialShot=await screenshot(key+'-initial');
  if(!r.trigger?.field)continue;
  const blur=spec.title?'[role=dialog] button[aria-label=Close][type=button]':null;
  if(blur){await page.snapshot();await page.focus(blur);}else{await page.keyboard.press('Tab');}
  await idle();r.blurred=await state();r.blurredShot=await screenshot(key+'-blurred');
  if(r.blurred?.field){
   await page.snapshot();await page.focus(r.blurred.field);await idle();
   r.refocused=await state();r.refocusedShot=await screenshot(key+'-refocused');
   const value=r.blurred.type==='date'?'2026-12-15':r.blurred.type==='number'?'1':'UIQA-未保存字段';
   await page.fill(r.blurred.field,value);await idle();
   r.corrected=await state();r.correctedShot=await screenshot(key+'-corrected');
  }
 }catch(error){r.error=String(error).slice(0,250);if(new URL(await page.url()).pathname==='/login')throw error;}
 finally{
  try{
   if(spec.title)await close(spec);
   else{await page.reload();await ready(page);}
   r.after=await readRows();
  }catch(error){r.closeError=String(error).slice(0,140);await page.reload();await ready(page);}
  const feedback=x=>x?.invalid==='true'&&x.local?.length>0&&x.description?.some(text=>x.local.includes(text));
  r.passed=!r.error&&!r.closeError&&r.pre?.native&&r.trigger?.focus&&feedback(r.trigger)&&feedback(r.blurred)&&!r.blurred.focus&&feedback(r.refocused)&&r.corrected?.value==='1'&&r.corrected.invalid!=='true'&&!r.corrected.local?.length&&JSON.stringify(r.before)===JSON.stringify(r.after);
  if(old<0)records.push(r);else records[old]=r;
  await fs.writeFile(file,JSON.stringify(records,null,2)+'\n');
  await fs.appendFile(dir+'/采证进度.log',JSON.stringify({step:'range-validation',route:spec.route,view,guard:spec.guard,triggered:!!r.initialShot&&'trigger' in r,error:r.error??r.closeError,limited:r.limited})+'\n');
 }
}
await page.cdp('Emulation.clearDeviceMetricsOverride');
console.log(build,records.length);
