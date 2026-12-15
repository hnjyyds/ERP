const fs=await import('node:fs/promises');
const root='/Users/dev/Documents/新裴贸易/docs/uiqa';
const dir=root+'/UIQA-20261214/workflow-500/三项复验';
const {ready,menu,noDialog,financeHome}=await import(root+'/UIQA-20261209/read-only-session.mjs');
const name='新裴贸易 三批验收续检';
const space=(await listTaskSpaces()).find(item=>item.name===name);
const task=space.ownership==='agentDelegatedToUser'?await takeOverTaskSpace(name):await useTaskSpace(name);
const page=task.page('p1');
const screens=[[1440,900],[1280,720],[390,844]];
const slug=r=>r==='/'?'dashboard':r.slice(1).replaceAll('/','-');
const previousBuild=await page.evaluate(()=>[...document.scripts].map(x=>x.src).find(x=>x.includes('/assets/index-'))?.split('/').at(-1));
if(previousBuild==='index-Ch30npn5.js')await page.reload();
if(new URL(await page.url()).pathname==='/login'){await task.handOff();throw new Error('请重新登录 8080');}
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
const verify=(condition,message)=>{if(!condition)throw Error(message);};
verify(build&&build!=='index-Ch30npn5.js','8080 未切换到新构建');
const result=[];
const dialog='[role=dialog]';
const primary=(name)=>'xpath=//section[contains(@class,"react-workspace")]//button[@type="button" and normalize-space(.)='+JSON.stringify(name)+']';
const close=()=>click(dialog+' button[aria-label="Close"][type=button]','关闭未提交内容',true);
const product=dialog+' input[role=combobox][aria-label="商品"]';
const popup='.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option';
function form(){
 const area=document.querySelector('[role=dialog]');
 const entries=[...area.querySelectorAll('label')].map(l=>[l.firstChild?.textContent.trim(),l.querySelector('input:not([role=combobox]),textarea')?.value]);
 const selected=area.querySelector('.ant-select:has(input[aria-label="商品"]) .ant-select-content')?.innerText.trim();
 return {fields:Object.fromEntries(entries.filter(([,v])=>v!==undefined)),selected};
}
async function choose(code){
 await click(product,'打开采购询价商品选择');
 await page.snapshot();await page.fill(product,code);
 await page.waitForFunction(({selector,code})=>[...document.querySelectorAll(selector)].some(e=>e.innerText.includes(code)),{selector:popup,code},{timeout:7000});
 const option='xpath=//div[contains(@class,"ant-select-dropdown") and not(contains(@class,"ant-select-dropdown-hidden"))]//*[contains(concat(" ",normalize-space(@class)," ")," ant-select-item-option ") and contains(normalize-space(.),'+JSON.stringify(code)+')]';
 await click(option,'按原业务编号选择商品',true);
 return page.evaluate(form);
}
async function inquiry(view){
 await nav('/purchase/inquiries',true);
 await click(primary('新增采购询价'),'打开新增采购询价草稿',true);
 try {
  const note=dialog+' textarea';
  await page.snapshot();await page.fill(note,'UIQA 未保存复验备注');
  const first=await choose('UIQA-ACC-01');
  const second=await choose('QA261112-P01');
  const switchedShot=await screenshot('Q1207-47-switched-'+view[0]);
  verify(first.fields['商品编号']==='UIQA-ACC-01','首个商品编号未回填');
  verify(second.fields['商品编号']==='QA261112-P01'&&second.fields['型号']==='QA-M01'&&second.fields['规格'].includes('含中文与符号'),'第二个商品未回填详情');
  await page.snapshot();await page.hover(product,{label:'显示商品清空入口'});
  await click(dialog+' .ant-select:has(input[aria-label="商品"]) .ant-select-clear','清空商品选择并核对字段',true);
  const cleared=await page.evaluate(form);
  verify(['商品编号','商品名称','规格','型号'].every(name=>cleared.fields[name]===''),'清空后派生字段残留 '+JSON.stringify(cleared));
  verify(cleared.fields['单位']==='pcs'&&cleared.fields['询价数量']==='1000'&&cleared.fields['询价备注']==='UIQA 未保存复验备注','单位或独立草稿字段异常 '+JSON.stringify(cleared));
  const clearedShot=await screenshot('Q1207-47-cleared-'+view[0]);
  return {first,second,cleared,switchedShot,clearedShot};
 }finally{await close();}
}
async function quotation(view){
 await nav('/sales/quotations',true);
 const before=await page.evaluate(()=>({path:location.pathname+location.search,pager:document.querySelector('.ant-pagination')?.innerText.trim(),rows:[...document.querySelectorAll('tr[data-row-key]')].map(r=>[...r.cells].map(x=>x.innerText.trim()))}));
 await click(primary('新增出口报价'),'打开空白新增出口报价',true);
 let created,createShot;
 try {
  created=await page.evaluate(()=>{const d=document.querySelector('[role=dialog]');return {title:d.querySelector('.ant-modal-title').innerText.trim(),code:d.querySelector('input').value,submit:[...d.querySelectorAll('button[type=submit]')].map(b=>b.innerText.trim())};});
  verify(created.title==='新增出口报价'&&created.code===''&&created.submit.join('')==='新增出口报价','新增模式标题或操作错误 '+JSON.stringify(created));
  createShot=await screenshot('Q1207-48-create-'+view[0]);
 }finally{await close();}
 const editable=before.rows.find(row=>row.some(x=>x==='草稿'||x==='已驳回'));
 if(!editable)return {before,created,createShot,edit:'当前未筛选列表没有草稿或已驳回报价'};
 const identity=editable[0];
 await click('xpath=//tr[@data-row-key][td[normalize-space(.)='+JSON.stringify(identity)+']]//button[@type="button" and normalize-space(.)="查看详情"]','打开现有可编辑报价',true);
 await click(primary('载入编辑'),'载入报价进入编辑模式',true);
 try{
  const edited=await page.evaluate(()=>{const d=document.querySelector('[role=dialog]');return {title:d.querySelector('.ant-modal-title').innerText.trim(),code:d.querySelector('input').value,submit:[...d.querySelectorAll('button[type=submit]')].map(b=>b.innerText.trim())};});
  verify(edited.title==='编辑出口报价'&&edited.code===identity&&edited.submit.join('')==='保存草稿编辑','编辑模式不匹配');
  return {before,created,createShot,edited,editShot:await screenshot('Q1207-48-edit-'+view[0])};
 }finally{await close();}
}
async function organization(view){
 await nav('/organization/users',true);
 const state=()=>page.evaluate(()=>({path:location.pathname,selection:new URLSearchParams(location.search).get('user'),account:document.querySelector('.organization-detail .organization-detail-head p')?.innerText.trim(),active:document.querySelector('.organization-user-row[aria-pressed=true] small')?.innerText.trim()}));
 const choose=account=>click('xpath=//button[@type="button" and contains(@class,"organization-user-row") and .//small[starts-with(normalize-space(.),'+JSON.stringify(account+' · ')+')]]','切换现有账号的只读详情',true);
 const show=async()=>{
  await page.snapshot({scope:'full_page'});
  await page.hover('.organization-detail .organization-detail-head',{label:'定位所选用户详情标题'});
  if(view[0]===390){
   await page.mouse.move(258,710,{label:'定位手机工作区的滚动范围'});
   await page.mouse.wheel(0,350,{label:'滚到账号明细'});await idle();
  }
 };
 await choose('qc');
 await choose('warehouse');
 await show();
 const selected=await state();
 const selectedShot=await screenshot('Q1207-49-selected-'+view[0]);
 await page.reload();await ready(page);
 await show();
 const refreshed=await state();
 const refreshShot=await screenshot('Q1207-49-refreshed-'+view[0]);
 verify(selected.path==='/organization/users'&&selected.selection&&selected.account==='warehouse'&&selected.active.startsWith('warehouse'),'选择未写入页面状态');
 verify(JSON.stringify(refreshed)===JSON.stringify(selected),'刷新未恢复同一账号 '+JSON.stringify(refreshed));
 return {selected,refreshed,selectedShot,refreshShot};
}
for(const view of screens){
 await resize(view);
 for(const [id,run] of [['Q1207-47',inquiry],['Q1207-48',quotation],['Q1207-49',organization]]){
  try{result.push({id,view,ok:true,...await run(view)});}
  catch(e){result.push({id,view,ok:false,error:String(e),path:await page.url()});}
  await fs.writeFile(dir+'/实测.json',JSON.stringify({build,result},null,2)+'\n');
 }
}
await page.cdp('Emulation.clearDeviceMetricsOverride');
console.log(build,result.map(r=>[r.id,r.view,r.ok,r.error]));
if(result.some(r=>!r.ok))throw Error('三档复验存在未闭合场景');
