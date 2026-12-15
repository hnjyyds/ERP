const fs=await import('node:fs/promises');
const root='/Users/dev/Documents/新裴贸易/docs/uiqa';
const dir=root+'/UIQA-20261215/acceptance-500';
const {ready,menu,noDialog,financeHome}=await import(root+'/UIQA-20261209/read-only-session.mjs');
const task=await useTaskSpace('新裴贸易 三批验收续检');
const page=task.page('p1');
const screens=[[1440,900],[1280,720],[390,844]];
const slug=r=>r==='/'?'dashboard':r.slice(1).replaceAll('/','-');
await ready(page);
const build=await page.evaluate(()=>[...document.scripts].map(x=>x.src).find(x=>x.includes('/assets/index-'))?.split('/').at(-1));
if(build!=='index-DYPG1YiE.js')throw Error('当前构建与范围不一致 '+build);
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
const standardValues={
 code:'UIQA-DRAFT-20261215',
 cn_name:'临时验收草稿',
 en_name:'Unsaved UIQA draft',
 country:'中国',
 customs_code:'0000000000',
 unit:'pcs',
 package_info:'验收临时包装说明',
 display_name:'临时单证验收草稿',
};
const partners=['code','cn_name','en_name','country'];
const routes=[
 {route:'/masterdata/products',open:'新增商品',prefix:'product-field-',fields:['code','cn_name','en_name','customs_code','unit','package_info']},
 {route:'/masterdata/suppliers',open:'新增供应商',prefix:'partner-field-',fields:partners},
 {route:'/masterdata/customers',open:'新增客户',prefix:'partner-field-',fields:partners},
 {route:'/masterdata/partners',open:'新增合作伙伴',prefix:'partner-field-',fields:partners},
 {route:'/masterdata/document-parties',open:'新增单证资料',prefix:'document-party-field-',fields:['code','display_name','country']},
];
const assert=(value,message)=>{if(!value)throw Error(message);};
const hasWarning=()=>page.evaluate(()=>[...document.querySelectorAll('.ant-message-notice')].some(e=>e.getClientRects().length&&e.querySelector('.ant-message-warning')));
function fieldState(id){
 const el=document.getElementById(id);
 const form=el?.closest('form');
 const label=el?.closest('label');
 const dialog=form?.closest('[role=dialog]');
 if(!dialog||!label)return null;
 const describedBy=el.getAttribute('aria-describedby');
 const error=describedBy?document.getElementById(describedBy):null;
 const style=getComputedStyle(el);
 return {value:el.value,aria:el.getAttribute('aria-invalid'),describedBy,error:error?.innerText.trim(),context:label.innerText.replace(/\s+/g,' ').trim(),star:!!label.querySelector('.form-required-mark'),focus:document.activeElement===el,
  border:style.borderLeftColor,outline:style.outline,shadow:style.boxShadow,dialog:dialog.querySelector('.ant-modal-title')?.innerText.trim(),enabled:!el.disabled&&!el.readOnly};
}
async function closeKnown(){
 const selector='[role=dialog] form.entity-modal-form';
 const visible=await page.evaluate(q=>[...document.querySelectorAll(q)].some(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'),selector);
 if(!visible)return;
 const x='[role=dialog]:has(form.entity-modal-form) button[type=button][aria-label="Close"]';
 await click(x,'关闭未保存的校验草稿',true);
 await page.waitForSelector(selector,{state:'hidden',timeout:4500});
 await noDialog(page);
}
const pageData=()=>page.evaluate(()=>[...document.querySelectorAll('tr[data-row-key]')].map(t=>t.getAttribute('data-row-key')));
const output=[];
const file=dir+'/必填校验实测.json';
for(const route of routes){
 for(const view of screens){
  const width=view[0],key=slug(route.route)+'-'+width,record={route:route.route,view,fields:[],build};
  try{
   await resize(view);await nav(route.route,true);
   record.before=await pageData();
   const opener='xpath=//section[contains(@class,"react-workspace")]//button[@type="button" and not(ancestor::*[@role="dialog"]) and normalize-space(.)='+JSON.stringify(route.open)+']';
   await click(opener,'打开已核对的空白新增表单',true);
   const dialog='[role=dialog]:has(form.entity-modal-form)';
   const x=dialog+' button[type=button][aria-label="Close"]';
   const submit='form.entity-modal-form:has(#'+route.prefix+'code) button[type=submit]';
   for(const field of route.fields){
    const id=route.prefix+field,q='#'+id;
    let initial=await page.evaluate(fieldState,id);
    assert(initial?.enabled&&initial.dialog===route.open,'新增模式、字段或必填标记不匹配 '+id);
    if(initial.value){await page.snapshot();await page.fill(q,'');await idle();initial=await page.evaluate(fieldState,id);}
    const newest=await page.evaluate(id=>{
     const e=document.getElementById(id),f=e?.closest('form'),d=f?.closest('[role=dialog]');
     return {empty:e?.value.trim()==='',count:f?.querySelectorAll('button[type=submit]').length,title:d?.querySelector('.ant-modal-title')?.innerText.trim()};
    },id);
    assert(newest.empty&&newest.count===1&&newest.title===route.open,'确认必填空白失败，停止触发 '+id);
    await click(submit,'以确认留空的必填字段触发校验');
    const step={field,id,initial};
    record.fields.push(step);
    await page.waitForFunction(id=>document.getElementById(id)?.getAttribute('aria-invalid')==='true',id,{timeout:4500});
    step.triggered=await page.evaluate(fieldState,id);
    step.warning=await hasWarning();
    step.invalidShot=await screenshot(key+'-invalid-'+field);
    if(field==='code'){
     await page.waitForFunction(()=>![...document.querySelectorAll('.ant-message-notice')].some(e=>e.getClientRects().length&&e.querySelector('.ant-message-warning')),undefined,{timeout:6000});
     await page.snapshot();await page.focus(x);await idle();
     step.afterBlur=await page.evaluate(fieldState,id);
     await page.snapshot();await page.focus(q);await idle();
     step.refocused=await page.evaluate(fieldState,id);
     step.persistentShot=await screenshot(key+'-persistent');
    }
    await page.snapshot();await page.fill(q,standardValues[field]);await idle();
    step.corrected=await page.evaluate(fieldState,id);
    if(field==='code')step.correctedShot=await screenshot(key+'-corrected');
   }
   await closeKnown();await ready(page);record.after=await pageData();
  }catch(error){
   record.error=String(error).slice(0,250);
   try{await closeKnown();}catch{await page.reload();await ready(page);}
  }
  output.push(record);
  await fs.writeFile(file,JSON.stringify(output,null,2)+'\n');
  await fs.appendFile(dir+'/采证进度.log',JSON.stringify({step:'validation',route:route.route,view,fields:record.fields.length,error:record.error})+'\n');
 }
}
await page.cdp('Emulation.clearDeviceMetricsOverride');
console.log(build,output.length);
