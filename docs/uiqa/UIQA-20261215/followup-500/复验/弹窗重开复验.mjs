const fs=await import('node:fs/promises');
const root='/Users/dev/Documents/新裴贸易/docs/uiqa';
const dir=root+'/UIQA-20261215/followup-500/复验';
const {ready,menu,noDialog,financeHome}=await import(root+'/UIQA-20261209/read-only-session.mjs');
const task=await useTaskSpace('新裴贸易 三批验收续检');
const page=task.page('p1');
const screens=[[1440,900],[1280,720],[390,844]];
const slug=r=>r==='/'?'dashboard':r.slice(1).replaceAll('/','-');
await page.cdp('Page.bringToFront');await ready(page);
const build=await page.evaluate(()=>[...document.scripts].map(x=>x.src).find(x=>x.includes('/assets/index-'))?.split('/').at(-1));
const expected=JSON.parse(await fs.readFile(dir+'/构建.json')).build;
if(build!==expected)throw Error('当前构建与范围不一致 '+build);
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
const scope=[
 {route:'/sales/contracts',open:'新增合同',title:'新增出口合同',field:'合同备注'},
 {route:'/purchase/contracts',open:'新增采购合同',title:'新增采购合同',field:'合同备注'},
 {route:'/purchase/inquiries',open:'新增采购询价',title:'新增采购询价',field:'询价备注'},
 {route:'/purchase/invoice-notices',open:'生成开票通知',title:'从报关单证生成开票通知',field:'生成备注'},
];
const file=dir+'/弹窗重开滚动实测.json';
const results=await fs.readFile(file,'utf8').then(JSON.parse,()=>[]);
function readDialog(fieldName){
 const visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
 const modal=[...document.querySelectorAll('[role=dialog]')].find(visible);
 if(!modal)return null;
 const rect=e=>{const r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom];};
 function target(e){
  const parts=[];
  while(e.tagName!=='HTML'){
   const siblings=[...e.parentElement.children].filter(s=>s.tagName===e.tagName);
   parts.unshift(e.tagName.toLowerCase()+'['+(siblings.indexOf(e)+1)+']');e=e.parentElement;
  }
  return 'xpath=/html/'+parts.join('/');
 }
 const name=x=>{
  const label=x.closest('label');
  return (label?.querySelector(':scope > span')?.textContent||label?.innerText||x.getAttribute('aria-label')||x.placeholder||'').replace(/\s+/g,' ').trim();
 };
 const fields=[...modal.querySelectorAll('input[type=text],input:not([type]),textarea')].filter(x=>visible(x)&&!x.disabled&&!x.readOnly&&name(x)===fieldName);
 const cancels=[...modal.querySelectorAll('button[type=button]')].filter(e=>visible(e)&&!e.disabled&&e.innerText.replace(/\s/g,'')==='取消');
 const hosts=[...modal.querySelectorAll('form.record-form,.workflow-modal-content,.ant-modal-body'),modal.closest('.ant-modal-wrap')].filter(e=>e&&visible(e)&&/^(auto|scroll)$/.test(getComputedStyle(e).overflowY)&&e.scrollHeight-e.clientHeight>2).map(e=>({top:e.scrollTop,max:e.scrollHeight-e.clientHeight,box:rect(e),cls:e.className}));
 return {title:modal.querySelector('.ant-modal-title')?.innerText.trim(),field:fields.length===1?target(fields[0]):null,value:fields.length===1?fields[0].value:null,hosts,cancel:cancels.length===1?target(cancels[0]):null};
}
const marker='UIQA 临时滚动验收草稿';
for(const entry of scope)for(const view of screens){
 const prev=results.findIndex(r=>r.route===entry.route&&r.view[0]===view[0]);
 if(prev>=0&&results[prev].build===build&&!results[prev].error&&
    (!results[prev].before.hosts.length||results[prev].bottom?.hosts.some(s=>s.top>5)))continue;
 const rec={route:entry.route,view,build};
 const key=slug(entry.route)+'-scroll-reopen-'+view[0];
 const observe=()=>page.evaluate(readDialog,entry.field);
 const button='xpath=//*[contains(concat(" ",normalize-space(@class)," ")," react-workspace ")]//button[@type="button" and translate(normalize-space(.)," ","")='+JSON.stringify(entry.open.replaceAll(' ',''))+']';
 const open=async()=>{
  await noDialog(page);await click(button,'打开确定的业务草稿',true);
  const state=await observe();
  if(state?.title!==entry.title||!state?.field)throw Error('初始表单标题或备注字段不匹配：'+(state?.title||'无标题')+' / '+entry.field);
  return state;
 };
 const close=async()=>{
  const s=await observe();
  if(!s)return;
  if(s.title!==entry.title)throw Error('本次只允许关闭当前已核对草稿');
  if(s.cancel)await click(s.cancel,'取消未提交的草稿',true);
  else{await page.keyboard.press('Escape');await ready(page);}
  await page.waitForSelector('[role=dialog]',{state:'hidden',timeout:4000});await noDialog(page);
 };
 try{
  await resize(view);await nav(entry.route,true);await page.reload();await ready(page);
  rec.before=await open();
  rec.beforeShot=await screenshot(key+'-before');
  if(!rec.before.hosts.length)rec.limited='该档当前表单无需滚动';
  await page.snapshot();await page.fill(rec.before.field,marker);await idle();
  let current=await observe();
  if(current.value!==marker)throw Error('临时备注未进入待取消的草稿');
  for(const h of current.hosts){
   const left=Math.max(h.box[0],12),right=Math.min(h.box[2],view[0]-12),top=Math.max(h.box[1],70),bottom=Math.min(h.box[3],view[1]-75);
   if(right-left<30||bottom-top<25)continue;
   await page.mouse.move(Math.round(left+12),Math.round((top+bottom)/2),{label:'定位弹窗内非输入控件的滚动区'});
   await page.mouse.wheel(0,Math.max(140,h.max-h.top+65),{label:'实际滚到表单底部'});
   try{
    await page.waitForFunction(()=>[...document.querySelectorAll('[role=dialog] form,[role=dialog] .workflow-modal-content,[role=dialog] .ant-modal-body,.ant-modal-wrap')].some(e=>e.getClientRects().length&&e.scrollTop>5),undefined,{timeout:1400});
   }catch{}
   await idle();
  }
  rec.bottom=await observe();
  rec.bottomShot=await screenshot(key+'-bottom');
  await close();
  rec.after=await open();
  rec.afterShot=await screenshot(key+'-after');
 }catch(error){rec.error=String(error).slice(0,230);if(new URL(await page.url()).pathname==='/login')throw error;}
 finally{
  try{await close();}catch(error){rec.closeError=String(error).slice(0,150);await page.reload();await ready(page);}
  if(prev===-1)results.push(rec);else results[prev]=rec;
  await fs.writeFile(file,JSON.stringify(results,null,2)+'\n');
  await fs.appendFile(dir+'/采证进度.log',JSON.stringify({step:'scroll-reopen',route:entry.route,view,top:rec.after?.hosts.map(s=>s.top),error:rec.error})+'\n');
 }
}
await page.cdp('Emulation.clearDeviceMetricsOverride');
console.log(build,results.length);
