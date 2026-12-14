const fs=await import('node:fs/promises');
const root='/Users/dev/Documents/新裴贸易/docs/uiqa';
const dir=root+'/UIQA-20261214/interaction-500';
const {ready,menu,noDialog,financeHome}=await import(root+'/UIQA-20261209/read-only-session.mjs');
const task=await useTaskSpace('新裴贸易 三批验收续检');
const page=task.page('p1');
const targets=JSON.parse(await fs.readFile(dir+'/覆盖矩阵.json'));
const ref=JSON.parse(await fs.readFile(root+'/UIQA-20261214/acceptance-500/已知入口.json'));
const file=dir+'/键盘复核.json';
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
 await page.click(selector,{label});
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
const main=JSON.parse(await fs.readFile(dir+'/列表实测.json'));
const purpose=targets.filter(x=>x.id==='G03'||x.id==='C03');
const candidates='.react-workspace form.inline-filters input[role=combobox],.react-workspace .dashboard-todo-toolbar input[role=combobox]';
function find(){
 const root=[...document.querySelectorAll('.react-workspace form.inline-filters input[role=combobox],.react-workspace .dashboard-todo-toolbar input[role=combobox]')].find(e=>e.getClientRects().length&&!e.disabled&&!e.closest('.ant-select-disabled'));
 if(!root)return null;
 const css=getComputedStyle(root.closest('.ant-select'));
 return {id:root.id,aria:root.getAttribute('aria-label'),owner:root.closest('label')?.innerText?.trim(),normal:{border:css.borderColor,shadow:css.boxShadow},expanded:root.getAttribute('aria-expanded')};
}
async function state(id){
 return page.evaluate(id=>{
  const box=document.getElementById(id), host=box?.closest('.ant-select');
  if(!box||!host)return null;
  const css=getComputedStyle(host),rect=host.getBoundingClientRect();
  return {value:host.querySelector('.ant-select-content')?.innerText.trim(),aria:box.getAttribute('aria-expanded'),active:box===document.activeElement,owner:host.closest('label')?.innerText.trim(),css:{border:css.borderColor,shadow:css.boxShadow},rect:[rect.left,rect.top,rect.right,rect.bottom],view:[innerWidth,innerHeight]};
 },id);
}
const waitExpanded=(id,value)=>page.waitForFunction(({id,value})=>document.getElementById(id)?.getAttribute('aria-expanded')===value,{id,value},{timeout:1600});
for(const route of [...new Set(purpose.map(x=>x.route))]){
 if(results.some(x=>x.route===route))continue;
 const base=main.find(x=>x.route===route);
 if(!base?.views.some(v=>v.forms.some(f=>f.widgets.some(w=>!w.disabled&&w.kind==='combobox'))))continue;
 const record={route,build,views:[],errors:[]};
 try{
  await resize(screens[0]);await nav(route,true);
  for(const size of screens){
   await resize(size);
   const row={view:size};
   try{
    const target=await page.evaluate(find);
    if(!target?.id){record.views.push({...row,limited:'当前状态无可用列表组合框'});continue;}
    row.normal=target.normal;
    const q='input[id='+JSON.stringify(target.id)+']';
    await page.snapshot();
    await page.focus(q);
    row.focused=await state(target.id);
    await page.keyboard.press('Enter');await waitExpanded(target.id,'true');
    row.enter=await state(target.id);
    await page.keyboard.press('Escape');await waitExpanded(target.id,'false');
    row.escape=await state(target.id);
    if(purpose.some(x=>x.route===route&&x.id==='C03')){
     const before=await state(target.id);
     await click(q,'再次展开同一筛选控件');
     await waitExpanded(target.id,'true');
     await click('.react-workspace h1','点击标题收起筛选控件');
     await waitExpanded(target.id,'false');
     const after=await state(target.id);
     row.outside={before,after,closed:after?.aria==='false',unchanged:after?.value===before?.value};
    }
    row.shot=await screenshot(slug(route)+'-focus-retest-'+size[0]);
   }catch(e){row.error=String(e).slice(0,200);await page.keyboard.press('Escape');await idle();}
   record.views.push(row);
  }
 }catch(e){
  record.errors.push(String(e).slice(0,220));
  if(new URL(await page.url()).pathname==='/login')throw e;
  await page.reload();await ready(page);
 }
 results.push(record);await fs.writeFile(file,JSON.stringify(results,null,2)+'\n');console.log(route,record.views.length,record.errors);
}
await page.cdp('Emulation.clearDeviceMetricsOverride');
console.log(build,results.length);
