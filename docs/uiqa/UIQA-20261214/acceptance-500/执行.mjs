const fs=await import('node:fs/promises');
const base='/Users/dev/Documents/新裴贸易/docs/uiqa';
const dir=base+'/UIQA-20261214/acceptance-500';
const {ready,menu,noDialog,financeHome}=await import(base+'/UIQA-20261209/read-only-session.mjs');
const task=await useTaskSpace('新裴贸易 三批验收续检');
const page=task.page('p1');
const rows=JSON.parse(await fs.readFile(dir+'/覆盖矩阵.json'));
const refs=JSON.parse(await fs.readFile(dir+'/已知入口.json'));
const observations=dir+'/浏览器实测.json';
const results=await fs.readFile(observations,'utf8').then(JSON.parse,()=>[]);
const screens=[[1440,900],[1280,720],[390,844]];
const routeOrder=[...new Set(rows.map(r=>r.route))];
const slug=route=>route==='/'?'dashboard':route.slice(1).replaceAll('/','-');
const baseView=[1440,900];
const emptyKeyword='UIQA-NO-MATCH-20261214-96827';
await page.cdp('Page.bringToFront');
await page.reload();await ready(page);
const build=await page.evaluate(()=>[...document.scripts].map(e=>e.src).find(x=>x.includes('/assets/index-'))?.split('/').at(-1));
async function idle(){
 await page.waitForFunction(()=>!document.getAnimations().some(a=>a.playState==='running'&&Number.isFinite(a.effect?.getComputedTiming().endTime)),undefined,{timeout:3000});
}
async function viewport([width,height]){
 await page.cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
 await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))));
 await idle();
}
async function click(q,label){
 await page.snapshot({scope:'full_page'});
 await page.click(q,{label});await ready(page);
}
async function nav(route,force=false){
 await ready(page);await noDialog(page);
 if(new URL(await page.url()).pathname===route&&!force)return;
 if(route==='/finance')return financeHome(page);
 if(route.startsWith('/workspace/')){
  await nav('/');
  const name={'/workspace/todos':'待办','/workspace/schedules':'今日日程','/workspace/notifications':'未读消息','/workspace/announcements':'公告'}[route];
  await click('xpath=//section[contains(@class,"react-workspace")]//button[@type="button" and starts-with(normalize-space(.),'+JSON.stringify(name)+')]','进入工作区只读页面');
 }else{
  await menu(page);
  const q='aside a[href='+JSON.stringify(route)+']';
  const groups=await page.evaluate(q=>{
   const names=[];const a=document.querySelector(q);
   if(!a)throw Error('没有对应菜单');
   for(let e=a.parentElement;e;e=e.parentElement)if(e.tagName==='DETAILS'&&!e.open)names.unshift(e.querySelector(':scope > summary').innerText.trim());
   return names;
  },q);
  for(const name of groups)await click('xpath=//aside//summary[normalize-space(.)='+JSON.stringify(name)+']','展开业务菜单分组');
  await menu(page);await click(q,'打开目标业务页面');
 }
 if(new URL(await page.url()).pathname!==route)throw Error('实际路由不同 '+await page.url());
}
const dialog='[role=dialog]';
const openCount=()=>page.evaluate(()=>[...document.querySelectorAll('[role=dialog]')].filter(x=>x.getClientRects().length&&getComputedStyle(x).visibility!=='hidden').length);
async function close(){
 if(!await openCount())return;
 await page.keyboard.press('Escape');
 try{await page.waitForSelector(dialog,{state:'hidden',timeout:2200});}
 catch{
  const cancel=await page.evaluate(()=>[...document.querySelectorAll('[role=dialog] button')].some(b=>b.type==='button'&&b.getAttribute('aria-label')==='Close'&&b.getClientRects().length));
  if(cancel)await click('[role=dialog] button[type=button][aria-label=Close]','关闭只读检查弹窗');
  else throw Error('弹窗未关闭');
 }
 await ready(page);await noDialog(page);
}
function inspect(mode){
 const visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
 const active=[...document.querySelectorAll('[role=dialog]')].find(visible);
 const root=active||document.querySelector('.react-workspace');
 if(!root)throw Error('找不到工作区');
 const box=e=>{
  const b=e.getBoundingClientRect();
  return [b.left,b.top,b.width,b.height].map(n=>Math.round(n*10)/10);
 };
 const text=e=>(e?.innerText||'').trim().replace(/\s+/g,' ');
 const attrs=e=>e.getAttribute('title')||e.getAttribute('aria-label')||e.getAttribute('placeholder')||'';
 function clipped(el){
  const range=document.createRange();range.selectNodeContents(el);
  const r=[...range.getClientRects()].filter(x=>x.width>1&&x.height>1 && x.width<2000);
  if(!r.length)return false;
  const b=el.getBoundingClientRect();
  return r.some(x=>x.left<b.left-2||x.right>b.right+2||x.bottom>b.bottom+2||x.top<b.top-2);
 }
 function color(s){return s.match(/[\d.]+/g)?.map(Number);}
 function blend(a,b){
  const k=a[3]??1;
  return [0,1,2].map(i=>a[i]*k+b[i]*(1-k));
 }
 function contrast(e,pseudo){
  const s=getComputedStyle(e,pseudo);
  const fg=color(s.color);
  if(!fg||fg.length<3)return null;
  let bg=[255,255,255],alpha=Number(pseudo?s.opacity:1),flat=true;
  const layers=[];
  for(let n=e;n;n=n.parentElement){
   const css=getComputedStyle(n);
   if(css.backgroundImage!=='none')flat=false;
   const b=color(css.backgroundColor);
   if(b&&b.length>=3)layers.push(b);
   alpha*=Number(css.opacity);
   if(b&&(b[3]??1)===1)break;
  }
  for(const b of layers.reverse())bg=blend(b,bg);
  const lum=c=>c.map(v=>{const n=v/255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4}).reduce((v,n,i)=>v+n*[.2126,.7152,.0722][i],0);
  const col=blend([...fg.slice(0,3),(fg[3]??1)*alpha],bg),a=lum(col),b=lum(bg);
  return {fg:s.color,bg:bg.map(Math.round),alpha:Math.round(alpha*100)/100,ratio:Math.round((Math.max(a,b)+.05)/(Math.min(a,b)+.05)*100)/100,flat,font:parseFloat(s.fontSize),bold:Number(s.fontWeight)>=700};
 }
 const disabled=e=>e.disabled||e.closest('[disabled],[aria-disabled=true],.ant-select-disabled,.ant-picker-disabled');
 const measured=[...root.querySelectorAll('button,a[href],input,textarea,select,[role=combobox],[role=switch],[role=checkbox],[role=radio],[role=tab]')].filter(visible);
 const controls=measured.filter(e=>!e.matches('input[type=hidden],input[type=file],.ant-select-input')&&!e.closest('.ant-table-filter-dropdown')).map(e=>{
  const b=e.getBoundingClientRect();
  const center=b.x+b.width/2>=0&&b.x+b.width/2<innerWidth&&b.y+b.height/2>=0&&b.y+b.height/2<innerHeight;
  const hit=center?document.elementFromPoint(b.x+b.width/2,b.y+b.height/2):null;
  const wrapper=e.matches('input[type=checkbox],input[type=radio]')?e.closest('label'):null;
  const t=text(e)||attrs(e)||e.name||e.id||e.type;
  return {tag:e.tagName,type:e.type||e.getAttribute('role'),label:t?.slice(0,100),classes:String(e.className).slice(0,120),disabled:!!disabled(e),b:box(e),target:wrapper?box(wrapper):null,hit:center?!!(hit&&(e.contains(hit)||wrapper?.contains(hit))):null,clipped:e.matches('button,a')&&clipped(e),inTable:!!e.closest('table'),color:disabled(e)?contrast(e):undefined};
 });
 const palette=[];
 for(const e of root.querySelectorAll('small,label,th,.field-hint,.form-hint,.ant-tag,.ant-select-placeholder,.ant-select-content,.ant-empty-description,[placeholder]')){
  if(!visible(e)||e.closest('.ant-select-item-option'))continue;
  const placeholder=e.matches('input[placeholder],textarea[placeholder]');
  if(placeholder&&e.value)continue;
  const m=contrast(e,placeholder?'::placeholder':null);
  const t=placeholder?e.placeholder:text(e);
  if(m&&t&&t.length<260){
   const sample={...m,disabled:!!disabled(e),label:t,kind:placeholder?'placeholder':e.tagName,class:String(e.className).slice(0,80),b:box(e)};
   if(!palette.some(x=>x.label===sample.label&&x.kind===sample.kind&&x.fg===sample.fg))palette.push(sample);
  }
 }
 const selectors='.ant-table-wrapper,table';
 const tableList=[...root.querySelectorAll(selectors)].filter(e=>visible(e)&&(e.classList.contains('ant-table-wrapper')||!e.closest('.ant-table-wrapper')));
 const tables=tableList.map((e,i)=>{
  const trs=[...e.querySelectorAll('tbody tr')].filter(r=>visible(r)&&!r.matches('.ant-table-measure-row,.ant-table-placeholder'));
  const last=trs.at(-1);
  const host=e.querySelector('.ant-table-body,.ant-table-content')||e;
  const tail=last?.lastElementChild;
  const header=[...e.querySelectorAll('thead th')].filter(visible);
  return {i,head:header.map(text),headerClips:header.filter(x=>clipped(x)&&!x.matches('[rowspan]')).map(text),rows:trs.length,first:text(trs[0]),last:text(last),b:box(e),host:box(host),tail:tail?box(tail):null,horizontal:[host.scrollLeft,host.scrollWidth-host.clientWidth],vertical:[host.scrollTop,host.scrollHeight-host.clientHeight],page:text(e.querySelector('.ant-pagination')),empty:text(e.querySelector('.ant-empty-description,.ant-table-placeholder'))};
 });
 const targets=[...root.querySelectorAll('h1,h2,h3,.panel-title,.metric,.record-form,.inline-filters,.panel-heading,.form-divider,.modal-actions,.workflow-modal-content,.entity-modal-form,.form-hint,.field-hint')].filter(visible).slice(0,110).map(e=>({tag:e.tagName,cls:String(e.className).slice(0,90),text:text(e).slice(0,75),b:box(e),overflow:e.scrollWidth-e.clientWidth}));
 const groups=[...root.querySelectorAll('form.inline-filters,.list-filters,.panel-heading,.panel-toolbar,[role=toolbar]')].filter(visible).slice(0,25).map(e=>({cls:e.className,b:box(e),controls:[...e.querySelectorAll('button,input:not(.ant-select-input),.ant-select,.ant-picker,select')].filter(visible).map(c=>({b:box(c),tag:c.tagName,cls:String(c.className).slice(0,70),label:text(c)||attrs(c)||c.type}))}));
 const combinations=[...root.querySelectorAll('.ant-input-affix-wrapper,.ant-input-number-affix-wrapper,.ant-input-number-group-wrapper,.input-with-suffix,.ant-picker-range,.product-rate-input')].filter(visible).map(e=>({cls:String(e.className),b:box(e),children:[...e.querySelectorAll('input,.ant-input-suffix,.ant-input-prefix,.ant-input-number-suffix,.ant-picker-separator')].filter(visible).map(x=>({b:box(x),text:text(x),border:getComputedStyle(x).borderLeftWidth,type:x.type})),border:getComputedStyle(e).borderLeftWidth}));
 const scrolls=[...root.querySelectorAll('form,section,article,div')].filter(x=>visible(x)&&x.clientWidth>100&&x.clientHeight>60&&!x.closest('table,.ant-table-wrapper,.ant-select,.ant-image,.ant-picker')&&['auto','scroll'].includes(getComputedStyle(x).overflowY)&&x.scrollHeight>x.clientHeight+2).slice(0,12).map(e=>({cls:e.className,b:box(e),top:e.scrollTop,max:e.scrollHeight-e.clientHeight}));
 if(active){
  const wrap=active.closest('.ant-modal-wrap');
  if(wrap&&wrap.scrollHeight-wrap.clientHeight>2)scrolls.push({cls:'ant-modal-wrap',b:box(wrap),top:wrap.scrollTop,max:wrap.scrollHeight-wrap.clientHeight});
 }
 return {mode,url:location.href,view:[innerWidth,innerHeight],heading:text(document.querySelector('h1')),title:text(active?.querySelector('.ant-modal-title')),body:text(root).slice(0,5500),mainWidth:document.documentElement.scrollWidth,root:box(root),controls,palette,groups,targets,tables,combinations,scrolls};
}
async function snap(name){
 const f='screenshots/'+name+'.png';await page.screenshot({path:dir+'/'+f});return f;
}
async function wheelAt(b,dx,dy,label){
 const [x,y,w,h]=b;
 const l=Math.max(x,2),r=Math.min(x+w,(await page.evaluate(()=>innerWidth))-2);
 const t=Math.max(y,80),d=Math.min(y+h,(await page.evaluate(()=>innerHeight))-2);
 if(r-l<4||d-t<4)return false;
 await page.mouse.move(Math.round((l+r)/2),Math.round((t+d)/2),{label});
 await page.mouse.wheel(dx,dy,{label});
 await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))));
 await idle();return true;
}
async function collect(route,mode,name,screen,codes){
 await viewport(screen);
 const out=await page.evaluate(inspect,mode);
 const key=slug(route)+'-'+name+'-'+screen[0];
 out.shot=await snap(key);
 if(mode!=='form'&&codes.includes('C07')&&out.tables.length){
  out.tableEnds=[];
  for(const table of out.tables){
   if(!table.rows)continue;
   const loc='css=:is(.ant-table-wrapper,table:not(.ant-table-wrapper table)) >> nth='+table.i;
   try{
    await page.snapshot();await page.hover(loc,{label:'定位可滚动的表格'});
    const current=(await page.evaluate(inspect,mode)).tables[table.i];
    if(current.horizontal[1]>1)await wheelAt(current.host,current.horizontal[1]+40,0,'横向滚到表格末列');
    if(current.vertical[1]>1)await wheelAt(current.host,0,current.vertical[1]+50,'纵向滚到表格末行');
    const last=(await page.evaluate(inspect,mode)).tables[table.i];
    if(last.tail&&last.tail[1]+last.tail[3]>screen[1]-20&&!(last.vertical[1]>1)){
     await page.mouse.move(Math.round(screen[0]*.53),Math.round(screen[1]*.7),{label:'定位页面纵向滚动区'});
     await page.mouse.wheel(0,last.tail[1]+last.tail[3]-screen[1]+135,{label:'滚动到表格最后一行'});
     await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))));
    }
    const end=(await page.evaluate(inspect,mode)).tables[table.i];
    out.tableEnds.push({i:table.i,end,shot:await snap(key+'-table-'+table.i)});
   }catch(e){out.tableEnds.push({i:table.i,error:String(e).slice(0,180)});}
  }
 }
 if(mode==='form'&&out.scrolls.length){
  const s=out.scrolls[0];
  if(await wheelAt(s.b,0,s.max+180,'滚动到表单最后一段')){
   const end=await page.evaluate(inspect,mode);
   out.end={scrolls:end.scrolls,controls:end.controls.slice(-15),targets:end.targets.slice(-12),shot:await snap(key+'-end')};
  }
 }
 return out;
}
async function resetScroll(){
 await page.keyboard.press('Home');
}
async function inspectMode(record,mode,name,codes){
 for(const screen of screens){
  if(mode!=='form')await resetScroll();
  record.views.push(await collect(record.route,mode,name,screen,codes));
 }
 await viewport(baseView);
}
async function caseDetail(ref){
 const token=ref.cells.find(x=>/^[A-Z][A-Z0-9]+-/.test(x));
 const row=ref.key?'//tr[@data-row-key='+JSON.stringify(ref.key)+']':'//tr[.//td[normalize-space(.)='+JSON.stringify(token)+']]';
 await click('xpath='+row+'//button[@type="button" and normalize-space(.)='+JSON.stringify(ref.button)+']','打开已有业务记录详情');
 return token;
}
function queryTarget(){
 const forms=[...document.querySelectorAll('.react-workspace form.inline-filters')];
 const identified=forms.map((f,i)=>({f,i})).filter(({f})=>f.getClientRects().length&&[...f.querySelectorAll('input:not(.ant-select-input):not([type=hidden])')].some(x=>['text','search'].includes(x.type)&&!x.readOnly&&!x.disabled));
 if(identified.length!==1)return null;
 const {f,i}=identified[0];
 const inputs=[...f.querySelectorAll('input:not(.ant-select-input):not([type=hidden])')].filter(x=>['text','search'].includes(x.type)&&!x.readOnly&&!x.disabled);
 if(inputs.length!==1)return null;
 const field=inputs[0];
 const buttons=[...f.querySelectorAll('button')];
 const matches=buttons.map((x,n)=>({x,n})).filter(({x})=>!x.disabled&&/^(查询|搜索)(商品|订单)?$/.test((x.getAttribute('aria-label')||x.title||x.innerText).replace(/\s/g,'')));
 if(matches.length!==1)return null;
 return {form:i,id:field.id,placeholder:field.placeholder,button:matches[0].n,buttonText:matches[0].x.innerText, type:matches[0].x.type};
}
async function query(record,codes){
 const verify=codes.includes('C02');
 const focus=codes.includes('B02');
 if(!verify&&!focus)return;
 await viewport(baseView);
 const t=await page.evaluate(queryTarget);
 if(!t){record.query={limited:'没有唯一、已确认的只读关键词查询入口'};return;}
 if(!t.id&&!t.placeholder){record.query={limited:'关键词输入框没有精确标识'};return;}
 const field=t.id?'input[id='+JSON.stringify(t.id)+']':'input[placeholder='+JSON.stringify(t.placeholder)+']';
 const button='.react-workspace form.inline-filters >> nth='+t.form+' >> css=button >> nth='+t.button;
 const evidence=[];
 for(const s of screens){
  await viewport(s);
  await page.snapshot({scope:'full_page'});
  await page.fill(field,emptyKeyword);
  await idle();
  if(focus)evidence.push({mode:'filled',view:s,...await page.evaluate(field=>{
   const e=document.querySelector(field);const r=e.getBoundingClientRect();const s=getComputedStyle(e);
   return {box:[r.left,r.top,r.width,r.height],value:e.value,active:e===document.activeElement,padding:[s.paddingTop,s.paddingBottom],lineHeight:s.lineHeight};
  },field),shot:await snap(slug(record.route)+'-filled-'+s[0])});
  if(verify){
   // Only a search/check button inside a known list filter form is clicked.
   const form='.react-workspace form.inline-filters';
   const exact=await page.evaluate(({form,t})=>{
    const b=document.querySelectorAll(form)[t.form]?.querySelectorAll('button')[t.button];
    if(!b||b.disabled)return false;
    return /^(查询|搜索)(商品|订单)?$/.test((b.getAttribute('aria-label')||b.title||b.innerText).replace(/\s/g,''));
   },{form,t});
   if(!exact)throw Error('查询入口不再匹配');
   await click(button,'查询不会命中现有记录的关键词');
   const captured=await page.evaluate(inspect,'query');
   evidence.push({mode:'noMatch',view:s,text:captured.body.slice(0,2400),tables:captured.tables,shot:await snap(slug(record.route)+'-empty-'+s[0])});
  }
  await nav(record.route,true);
 }
 record.query={target:t,evidence};
}
for(const route of routeOrder){
 const idx=results.findIndex(x=>x.route===route&&x.build===build);
 if(idx>=0&&results[idx].views.filter(v=>v.mode==='list').length===3)continue;
 const codes=rows.filter(x=>x.route===route).map(x=>x.id);
 const record={route,build,views:[],detailRefs:[],errors:[]};
 try{
  await viewport(baseView);await close();await nav(route,true);
  await inspectMode(record,'list','list',codes);
  const resource=refs[route]||{};
  const openers=resource.opener?[resource.opener]:[];
  for(const opener of openers){
   try{
    await viewport(baseView);await nav(route,true);await noDialog(page);
    await click('xpath=//section[contains(@class,"react-workspace")]//button[@type="button" and not(@disabled) and normalize-space(.)='+JSON.stringify(opener)+']','打开未提交的主表单');
    if(!await openCount())throw Error('表单弹窗未出现');
    await inspectMode(record,'form','form',codes);
    await close();
   }catch(e){record.errors.push(['表单',String(e).slice(0,180)]);try{await close();}catch{await page.reload();await ready(page);}}
  }
  const known=resource.details||[];
  const checks=known.length>1&&codes.includes('C08')?known.slice(0,2):known.slice(0,1);
  if(route==='/masterdata/products')checks[0]=known.at(-1);
  if(route==='/purchase/invoice-notices'&&!codes.includes('C08'))checks[0]=known.at(-1);
  for(const [i,detail] of checks.entries()){
   try{
    await viewport(baseView);await nav(route,true);
    const no=await caseDetail(detail);
    if(new URL(await page.url()).pathname===route&&!(await openCount()))throw Error('未进入详情');
    await inspectMode(record,'detail','detail-'+i,codes);
    record.detailRefs.push({code:no,cells:detail.cells,index:i});
    await close();
   }catch(e){record.errors.push(['详情',String(e).slice(0,180)]);try{await close();}catch{await page.reload();await ready(page);}}
  }
  try{await viewport(baseView);await close();await nav(route,true);await query(record,codes);}
  catch(e){record.errors.push(['查询',String(e).slice(0,180)]);await page.reload();await ready(page);}
 }catch(e){
  record.errors.push(['页面',String(e).slice(0,210)]);
  if(new URL(await page.url()).pathname==='/login')throw e;
  try{await close();}catch{await page.reload();await ready(page);}
 }
 if(idx<0)results.push(record);else results[idx]=record;
 await fs.writeFile(observations,JSON.stringify(results,null,2)+'\n');
 console.log(route,record.views.length,record.errors.length,record.query?.evidence?.length||0);
}
await page.cdp('Emulation.clearDeviceMetricsOverride');
console.log(build,results.length);
