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
const sampleImage='iVBORw0KGgoAAAANSUhEUgAAAFAAAAA0CAIAAACSFii2AAAAV0lEQVR4nO3PAQkAIBDAQJPYyn5GNYawP1iA3drnjmp9PwAGBgYGBgYeE3A94HrA9YDrAdcDrgdcD7gecD3gesD1gOsB1wOuB1wPuB5wPeB6wPWA6wHXe53gdcAWZ3vUAAAAAElFTkSuQmCC';

const sample='/tmp/UIQA517-RETEST-IMAGE.png', invalid='/tmp/UIQA517-RETEST-INVALID.txt';
await fs.writeFile(sample,Buffer.from(sampleImage,'base64'));
await fs.writeFile(invalid,'UIQA517 harmless text fixture for file-format validation\n','utf8');
const recordsFile=dir+'/图片与单号实测.json';
const records=await fs.readFile(recordsFile,'utf8').then(JSON.parse,()=>[]);
const scopedButton=(root,name)=>'xpath='+root+'//button[translate(normalize-space(.)," ","")='+JSON.stringify(name.replaceAll(' ',''))+']';
const picker='[role=dialog] .sample-image-upload-head button:first-of-type';
const gallery='[role=dialog] .sample-image-upload';
async function choose(path){
 await page.snapshot();await page.focus(picker);
 for(let i=0;i<2;i++){
  const placement=await page.evaluate(q=>{
   const button=document.querySelector(q),b=button.getBoundingClientRect();
   const form=button.closest('form').getBoundingClientRect();
   return {hit:button.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)),x:form.left+form.width/2,y:Math.min(innerHeight*.63,form.top+form.height/2),wheel:Math.round(b.bottom-innerHeight*.62)};
  },picker);
  if(placement.hit)break;
  await page.mouse.move(Math.round(placement.x),Math.round(placement.y),{label:'定位样品图片上传区'});
  await page.mouse.wheel(0,placement.wheel||100);await idle();
 }
 await page.snapshot();
 const pending=page.waitForFileChooser({timeout:7000}).then(value=>({value}),error=>({error}));
 await page.click(picker,{label:'在文件选择器内选合成测试文件'});
 const result=await pending;
 if(!result.value)throw result.error;
 await result.value.setFiles([path]);await ready(page);
}
const files=()=>page.evaluate(()=>{
 const region=document.querySelector('[role=dialog] .sample-image-upload');
 const img=region.querySelector('.sample-image-upload-preview img');
 const feedback=region.querySelector('.form-field-error[role=alert]');
 const button=region.querySelector('button');
 return {name:img?.alt,src:img?.getAttribute('src'),width:img?.naturalWidth,
  error:feedback?.innerText,linked:!!feedback&&button.getAttribute('aria-describedby')===feedback.id,
  draft:document.querySelector('[role=dialog] textarea')?.value};
});
async function upload(r){
 const route='/sample/records';
 await page.goto('http://localhost:8080'+route);await ready(page);
 const name='新增样品';
 await click(scopedButton('//*[contains(concat(" ", normalize-space(@class), " "), " react-workspace ")]',name),'打开新增样品草稿',true);
 if(!(await page.evaluate(()=>document.querySelector('[role=dialog] .ant-modal-title')?.innerText.trim()==='新增样品')))throw Error('样品草稿标题未确认');
 const marker='UIQA517-RETEST-'+r.view[0];
 await page.snapshot();await page.fill('[role=dialog] textarea',marker);
 try{
  await choose(sample);
  await page.waitForFunction(()=>document.querySelector('[role=dialog] .sample-image-upload-preview img')?.naturalWidth>0,undefined,{timeout:7500});
  r.valid=await files();
  if(r.valid.src)await fs.appendFile(dir+'/上传回执.jsonl',JSON.stringify({route,view:r.view,src:r.valid.src,name:r.valid.name,marker})+'\n');
  r.uploadShot=await screenshot('sample-file-'+r.view[0]+'-uploaded');
  await choose(invalid);
  await page.waitForSelector(gallery+' .form-field-error[role=alert]',{state:'visible',timeout:4200});
  r.rejected=await files();
  await page.snapshot();await page.focus(gallery+' input:not([type=file])');await idle();
  r.blurred=await files();
  r.rejectedShot=await screenshot('sample-file-'+r.view[0]+'-rejected');
  r.passed=!!r.valid.src&&r.valid.width>0&&r.valid.draft===marker&&r.blurred.draft===marker&&r.rejected.name===r.valid.name&&r.valid.src===r.rejected.src&&r.rejected.src===r.blurred.src&&r.rejected.error==='请选择图片文件'&&r.blurred.error===r.rejected.error&&r.rejected.linked&&r.blurred.linked;
 }finally{
  await click('[role=dialog] button[type=button][aria-label=Close]','退出未保存的样品草稿',true);
  await noDialog(page);
 }
}
const quotes={1440:'QT-9JKQ6X',1280:'QT-GF4E7Q',390:'QT-FDJ2GC'};
async function quote(r){
 const route='/sales/quotations';
 await page.goto('http://localhost:8080'+route);await ready(page);
 const code=quotes[r.view[0]];
 r.code=code;
 const row='//tr[@data-row-key and td[normalize-space(.)='+JSON.stringify(code)+']]';
 await click(scopedButton(row,'查看详情'),'打开本档测试报价单详情',true);
 const inspect=()=>page.evaluate(code=>{
  const title=document.querySelector('.react-workspace .detail-panel .panel-title');
  return {title:title?.innerText,url:location.href,showsCode:title?.innerText.includes(code)};
 },code);
 r.first=await inspect();
 r.openShot=await screenshot('quotation-code-'+r.view[0]+'-detail');
 await page.reload();await ready(page);
 r.reload=await inspect();
 r.reloadedShot=await screenshot('quotation-code-'+r.view[0]+'-reload');
 r.passed=r.first.showsCode&&r.reload.showsCode&&r.first.url===r.reload.url;
}
for(const [route,action] of [['/sample/records',upload],['/sales/quotations',quote]])for(const view of screens){
 const previous=records.findIndex(x=>x.route===route&&x.view[0]===view[0]);
 if(previous>=0&&records[previous].passed&&records[previous].build===build)continue;
 const r={route,view,build};
 try{await resize(view);await action(r);}
 catch(error){r.error=String(error).slice(0,280);await page.reload();await ready(page);}
 finally{
  if(previous<0)records.push(r);else records[previous]=r;
  await fs.writeFile(recordsFile,JSON.stringify(records,null,2)+'\n');
  console.log(route,view[0],r.passed??false,r.error??'');
 }
}
await page.cdp('Emulation.clearDeviceMetricsOverride');
