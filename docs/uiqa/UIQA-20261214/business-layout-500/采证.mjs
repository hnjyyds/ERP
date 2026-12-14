const fs=await import('node:fs/promises');
const root='/Users/dev/Documents/新裴贸易/docs/uiqa';
const dir=root+'/UIQA-20261214/business-layout-500';
const {ready,menu,noDialog,financeHome}=await import(root+'/UIQA-20261209/read-only-session.mjs');
const task=await useTaskSpace('新裴贸易 三批验收续检');
const page=task.page('p1');
const targets=JSON.parse(await fs.readFile(dir+'/覆盖矩阵.json'));
const ref=JSON.parse(await fs.readFile(root+'/UIQA-20261214/acceptance-500/已知入口.json'));
const file=dir+'/三档实测.json';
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
const normalSizes=[[1440,900],[1280,720],[390,844]];
const sourceExamples={
 '/masterdata/products':['UIQA-20261117-05-P01','UIQA-NAMES-01'],
 '/masterdata/suppliers':['UIQA-20261117-05-S01'],
 '/masterdata/customers':['UIQA-20261117-05-C01'],
 '/masterdata/partners':['UIQA-20261117-05-B01'],
 '/masterdata/document-parties':['UIQA-20261117-05-DP01'],
 '/sales/contracts':['EC-F8D7RX','EC-5FW46R'],
 '/purchase/invoice-notices':['PIN-UIQA-20261117-04-01','PIN-UIQA-20261117-02-01'],
 '/finance/receipts':['BR-MWYV53'],
 '/finance/payments':['QA261112-INV01','UIQA-20261117-04-INV01'],
 '/finance/fees':['QA261112-FEE01'],
 '/finance/tax':['VD-DZAUMQ'],
 '/finance/misc':['QA261112-MISC01'],
 '/finance/settlement':['FS-PT3G9T'],
 '/finance/reimbursements':['QA261112-RB01'],
};
const knownOpeners={'/':'新增日程','/finance/tax':'领用核销单','/warehouse/stocktakes':'新建盘点单','/organization/users':'新增用户'};
const modalCount=()=>page.evaluate(()=>[...document.querySelectorAll('[role=dialog]')].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden').length);
async function close(){
 if(!await modalCount())return;
 await page.keyboard.press('Escape');
 await page.waitForSelector('[role=dialog]',{state:'hidden',timeout:2600});
 await ready(page);
}
function collect(mode){
 const visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
 const modal=[...document.querySelectorAll('[role=dialog]')].filter(visible).at(-1);
 const root=modal||document.querySelector('.react-workspace');
 if(!root)throw Error('无可见业务区');
 const text=e=>(e?.innerText||'').trim().replace(/\s+/g,' ');
 const name=e=>e?.getAttribute('aria-label')||e?.title||text(e)||e?.placeholder||e?.id||e?.type||'';
 const box=e=>{
  const r=e.getBoundingClientRect();
  return [r.x,r.y,r.width,r.height].map(n=>Math.round(n*10)/10);
 };
 function path(e){
  const parts=[];
  while(e&&e.tagName!=='HTML'){
   const nodes=[...e.parentElement.children].filter(x=>x.tagName===e.tagName);
   parts.unshift(e.tagName.toLowerCase()+'['+(nodes.indexOf(e)+1)+']');e=e.parentElement;
  }
  return 'xpath=/html/'+parts.join('/');
 }
 function textBox(e){
  const range=document.createRange();range.selectNodeContents(e);
  const bbox=range.getBoundingClientRect();
  return [bbox.left,bbox.top,bbox.width,bbox.height].map(n=>Math.round(n*10)/10);
 }
 const work=document.querySelector('.react-workspace');
 const excluded=e=>e.closest('.ant-select-dropdown,.ant-picker-dropdown,.ant-dropdown,.ant-image-preview');
 const disabled=e=>!!(e.disabled||e.closest('[disabled],[aria-disabled=true],.ant-select-disabled,.ant-picker-disabled,.ant-input-number-disabled'));
 const widgets=[...root.querySelectorAll('button,input:not([type=hidden]):not([type=password]):not([type=file]),textarea,select,.ant-select,.ant-input-number,.ant-picker,[role=switch],a[href]')].filter(e=>visible(e)&&!excluded(e)&&!e.matches('input.ant-select-input')).slice(0,430);
 function describe(e){
  const s=getComputedStyle(e),r=e.getBoundingClientRect();
  const x=r.left+r.width/2,y=r.top+r.height/2;
  const inView=x>=0&&x<innerWidth&&y>=0&&y<innerHeight;
  const hit=inView?document.elementFromPoint(x,y):null;
  const owner=e.closest('label');
  const local=e.matches('input[type=checkbox],input[type=radio]')?owner:e;
  const clip=e.closest('.ant-table-content,.ant-table-body,.ant-modal-wrap,.workflow-modal-content,.entity-modal-form');
  const line=e.matches('button,a')?textBox(e):null;
  const inner=e.querySelector(':scope > .ant-select-content,:scope > .ant-input-number-input-wrap,:scope > .ant-picker-input');
  const adorn=[...e.querySelectorAll('.ant-input-prefix,.ant-input-suffix,.ant-select-arrow,.ant-picker-suffix,.ant-picker-separator')].filter(visible).map(k=>({cls:k.className,b:box(k)}));
  return {q:path(e),type:e.type||e.getAttribute('role')||e.tagName,label:name(e).slice(0,100),own:text(owner).slice(0,90),cls:String(e.className).slice(0,90),tag:e.tagName,disabled:disabled(e),b:box(e),
   hit:!inView?null:!!(hit&&local?.contains(hit)),cover:hit&&!(local?.contains(hit))?{cls:String(hit.className).slice(0,90),label:name(hit).slice(0,35)}:null,
   target:local?box(local):null,clip:clip?box(clip):null,inner:inner?box(inner):null,adorn,line,
   border:s.borderLeftWidth,outline:s.outline,whiteSpace:s.whiteSpace,overflow:s.overflowX,val:e.value??null,lineHeight:s.lineHeight,padding:[s.paddingTop,s.paddingRight,s.paddingBottom,s.paddingLeft]};
 }
 const controls=widgets.map(describe);
 const forms=[...root.querySelectorAll('form.inline-filters,.list-filters,.organization-toolbar,.dashboard-todo-toolbar,.panel-heading')].filter(visible).slice(0,28).map(e=>({label:text(e).slice(0,160),q:path(e),cls:String(e.className),b:box(e),items:widgets.filter(x=>e.contains(x)).map(x=>[name(x),box(x),x.tagName]).slice(0,32)}));
 const combos=[...root.querySelectorAll('.ant-input-affix-wrapper,.ant-input-number-affix-wrapper,.ant-input-number-group-wrapper,.ant-picker-range,.product-rate-input')].filter(visible).slice(0,45).map(e=>{
  const s=getComputedStyle(e);
  return {q:path(e),label:text(e.closest('label'))||e.getAttribute('aria-label')||e.querySelector('input')?.placeholder||'',cls:String(e.className),border:s.borderLeftWidth,b:box(e),children:[...e.querySelectorAll('input,.ant-input-suffix,.ant-input-prefix,.ant-input-number-suffix,.ant-picker-separator')].filter(visible).map(k=>({b:box(k),cls:String(k.className),text:text(k),border:getComputedStyle(k).borderLeftWidth,type:k.type}))};
 });
 const headings=[...root.querySelectorAll('h1,h2,h3,.panel-title,.metric,.finance-receipt-strip,.summary-strip,.form-divider,.ant-modal-title,.modal-actions,.ant-modal-footer,.field-hint,.form-hint')].filter(visible).slice(0,100).map(e=>({tag:e.tagName,cls:String(e.className).slice(0,95),b:box(e),text:text(e).slice(0,320)}));
 const tables=[...root.querySelectorAll('.ant-table-wrapper,table')].filter(e=>visible(e)&&(e.classList.contains('ant-table-wrapper')||!e.closest('.ant-table-wrapper'))).slice(0,18).map((t,i)=>{
  const rows=[...t.querySelectorAll('tbody tr')].filter(x=>visible(x)&&!x.matches('.ant-table-placeholder,.ant-table-measure-row'));
  const heads=[...t.querySelectorAll('thead th')].filter(visible).map(text);
  const host=t.querySelector('.ant-table-content,.ant-table-body')||t;
  const body=rows.slice(0,52).map(x=>({key:x.getAttribute('data-row-key'),c:[...x.cells].map(text),view:[...x.querySelectorAll('button[type=button]')].find(b=>!b.disabled&&['查看详情','查看'].includes(text(b)))?.innerText.trim()}));
  return {i,q:path(t),heads,rows:body,count:rows.length,empty:text(t.querySelector('.ant-empty-description,.ant-table-placeholder')),pager:text(t.querySelector('.ant-pagination')),b:box(t),wide:host.scrollWidth-host.clientWidth};
 });
 const ranges=[];
 for(const td of [...root.querySelectorAll('td')].filter(visible).slice(0,650)){
  const it=document.createTreeWalker(td,NodeFilter.SHOW_TEXT);
  for(let n=it.nextNode();n;n=it.nextNode()){
   for(const m of n.data.matchAll(/-?\d[\d,]*\.\d{2}(?!\d)|\b20\d{2}-\d{2}-\d{2}\b/g)){
    const r=document.createRange();r.setStart(n,m.index);r.setEnd(n,m.index+m[0].length);
    const ln=[...r.getClientRects()].filter(x=>x.width>0&&x.height>0);
    if(!ln.length)continue;
    const lines=[...new Set(ln.map(x=>Math.round(x.top)))];
    if(lines.length>1||ranges.length<18)ranges.push({value:m[0],text:text(td),lines,q:path(td),b:box(td),column:[...td.parentElement.cells].indexOf(td),head:[...td.closest('table').querySelectorAll('thead th')].map(text).slice(0,18)});
   }
  }
 }
 const canvas=document.createElement('canvas');
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 function rgba(c){
  ctx.clearRect(0,0,1,1);ctx.fillStyle=c;ctx.fillRect(0,0,1,1);
  const a=ctx.getImageData(0,0,1,1).data;return [a[0],a[1],a[2],a[3]/255];
 }
 const compose=(a,b)=>[0,1,2].map(i=>a[i]*a[3]+b[i]*(1-a[3]));
 function colorSample(e,pseudo){
  let alpha=1;const backgrounds=[];
  for(let k=e;k;k=k.parentElement){
   const s=getComputedStyle(k);
   if(s.backgroundImage!=='none')return null;
   const bg=rgba(s.backgroundColor);backgrounds.push(bg);alpha*=Number(s.opacity);
   if(bg[3]>=.999)break;
  }
  const css=getComputedStyle(e,pseudo);
  if(pseudo)alpha*=Number(css.opacity);
  const bg=backgrounds.reverse().reduce((b,a)=>compose(a,b),[255,255,255]),fg=rgba(css.color);
  fg[3]*=alpha;
  const shade=compose(fg,bg);
  const lum=a=>a.reduce((r,k,i)=>{const c=k/255;return r+[.2126,.7152,.0722][i]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4);},0);
  const a=lum(shade),b=lum(bg);
  return {color:css.color,bg:bg.map(Math.round),alpha:Math.round(fg[3]*100)/100,ratio:Math.round((Math.max(a,b)+.05)/(Math.min(a,b)+.05)*100)/100,font:parseFloat(css.fontSize),weight:Number(css.fontWeight)};
 }
 const palette=[];
 for(const e of [...root.querySelectorAll('small,label,.field-hint,.form-hint,.ant-tag,.ant-select-placeholder,.ant-select-content,.ant-empty-description,[placeholder],.organization-company-identity small')].filter(visible).slice(0,280)){
  if(excluded(e))continue;
  const isPlaceholder=e.matches('input[placeholder],textarea[placeholder]');
  if(isPlaceholder&&(e.value||e.matches('input.ant-select-input')))continue;
  const label=isPlaceholder?e.placeholder:text(e);
  if(!label||label.length>175||e.matches('label')&&e.querySelector('input,textarea,button,.ant-select'))continue;
  const pixel=colorSample(e,isPlaceholder?'::placeholder':null);
  if(pixel)palette.push({...pixel,label,kind:isPlaceholder?'placeholder':e.tagName,disabled:disabled(e),cls:String(e.className).slice(0,100),q:path(e),b:box(e)});
 }
 const scrollers=[...root.querySelectorAll('form,section,article,div')].filter(e=>visible(e)&&e.clientWidth>100&&e.clientHeight>40&&!e.closest('table,.ant-table-wrapper,.ant-select,.ant-picker')&&/^(auto|scroll)$/.test(getComputedStyle(e).overflowY)&&e.scrollHeight-e.clientHeight>2).slice(0,12);
 if(modal){
  const wrap=modal.closest('.ant-modal-wrap');
  if(wrap&&wrap.scrollHeight>wrap.clientHeight+2)scrollers.push(wrap);
 }
 return {mode,view:[innerWidth,innerHeight],path:location.pathname+location.search,title:text(work?.querySelector('h1')),dialog:text(modal?.querySelector('.ant-modal-title')),b:box(root),width:document.documentElement.scrollWidth,body:text(root).slice(0,4900),
  headings,tables,controls,forms,combos,ranges,palette,scrollers:scrollers.map(e=>({b:box(e),cls:String(e.className).slice(0,100),top:e.scrollTop,max:e.scrollHeight-e.clientHeight}))};
}
async function take(name){
 const shot='screenshots/'+name+'.png';await page.screenshot({path:dir+'/'+shot});return shot;
}
async function scrollFoot(state){
 if(!state.scrollers.length)return;
 const [w,h]=state.view;
 const b=state.scrollers[0].b;
 const x=Math.round(Math.min(w-18,Math.max(25,b[0]+b[2]/2)));
 const y=Math.round((Math.max(65,b[1])+Math.min(h-15,b[1]+b[3]))/2);
 await page.mouse.move(x,y,{label:'定位表单内部滚动区'});
 await page.mouse.wheel(0,state.scrollers[0].max+140,{label:'滚至表单最后字段与按钮'});
 await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))));
 await idle();
}
async function focusExample(state,route,tag){
 const v=state.controls.find(x=>x.tag==='INPUT'&&['text','search'].includes(x.type)&&!x.disabled&&x.b[2]>=60&&x.b[1]>65&&x.b[1]<state.view[1]-44);
 if(!v)return null;
 await page.snapshot();await page.focus(v.q);await idle();
 const read=q=>{const e=document.evaluate(q.slice(6),document,null,XPathResult.FIRST_ORDERED_NODE_TYPE,null).singleNodeValue;if(!e)return null;const s=getComputedStyle(e),r=e.getBoundingClientRect();return {value:e.value,active:document.activeElement===e,position:[r.x,r.y,r.width,r.height],padding:[s.paddingTop,s.paddingBottom],line:s.lineHeight,outline:s.outline};};
 const focused=await page.evaluate(read,v.q);
 if(!focused?.active)return {target:v,focused};
 await page.fill(v.q,'UIQA 只读布局 20261214');await idle();
 const filled=await page.evaluate(read,v.q);
 const shot=await take(slug(route)+'-'+tag+'-filled-'+state.view[0]);
 await page.fill(v.q,v.val||'');await ready(page);
 return {target:v,focused,filled,shot};
}
async function capture(rec,mode,tag){
 for(const s of normalSizes){
  await resize(s);
  const state=await page.evaluate(collect,mode);
  state.shot=await take(slug(rec.route)+'-'+tag+'-'+s[0]);
  if(mode==='form'&&rec.codes.includes('D06')&&state.scrollers.length){
   await scrollFoot(state);
   const last=await page.evaluate(collect,mode);
   state.tail={scrollers:last.scrollers,controls:last.controls.slice(-25),headings:last.headings.slice(-12),shot:await take(slug(rec.route)+'-'+tag+'-end-'+s[0])};
  }
  if(mode==='list'&&rec.codes.includes('B02')&&!rec.focused){
   try{rec.focused=await focusExample(state,rec.route,tag);}catch(e){rec.limits.push(['聚焦',String(e).slice(0,110)]);}
  }
  rec.views.push(state);
 }
 await resize(normalSizes[0]);
}
async function openSample(route,code,state){
 let c=state.tables.flatMap(t=>t.rows).find(r=>r.c.includes(code));
 if(!c)return false;
 if(c.view){
  const q='xpath=(//tr[@data-row-key='+JSON.stringify(c.key)+']//button[@type="button" and normalize-space(.)='+JSON.stringify(c.view)+'])[1]';
  await click(q,'查看现有记录和统计明细',true);
 }else if(['/finance/receipts','/finance/payments','/finance/fees','/finance/tax','/finance/misc','/finance/settlement','/finance/reimbursements'].includes(route)&&c.key){
  const q='xpath=(//tr[@data-row-key='+JSON.stringify(c.key)+'][td[1][normalize-space(.)='+JSON.stringify(code)+']]/td[1])[1]';
  await click(q,'打开财务列表中的既有记录',true);
 }else return false;
 return new URL(await page.url()).pathname!==route||!!await modalCount()||route==='/finance/reimbursements';
}
async function openMain(label){
 const x='xpath=//section[contains(@class,"react-workspace")]//button[@type="button" and not(@disabled) and normalize-space(.)='+JSON.stringify(label)+']';
 await click(x,'打开未提交的主表单');
 if(!await modalCount())throw Error('未显示预期表单');
}
for(const route of [...new Set(targets.map(x=>x.route))]){
 if(results.some(r=>r.route===route&&r.build===build&&r.views.filter(x=>x.mode==='list').length===3))continue;
 const rec={route,build,codes:targets.filter(x=>x.route===route).map(x=>x.id),views:[],features:[],limits:[]};
 try{
  await resize(normalSizes[0]);await nav(route,true);
  await capture(rec,'list','list');
  const init=rec.views[0];
  let code=sourceExamples[route]?.[0];
  if(!code)code=(ref[route]?.details?.[0]?.cells||[]).find(x=>/^[A-Z][A-Z0-9]+-/.test(x));
  if(code){
   try{
    await resize(normalSizes[0]);await nav(route,true);
    const actual=await page.evaluate(collect,'list');
    if(await openSample(route,code,actual)){
     rec.detail=code;
     await capture(rec,'detail','detail');
     await close();await nav(route,true);
    }else rec.limits.push(['详情','当前找不到已知记录或只读入口 '+code]);
   }catch(e){rec.limits.push(['详情',String(e).slice(0,170)]);try{await close();}catch{await page.reload();await ready(page);}}
  }
  const label=knownOpeners[route]||ref[route]?.opener;
  if(label){
   try{
    await resize(normalSizes[0]);await nav(route,true);
    await openMain(label);
    rec.form=label;
    await capture(rec,'form','form');
    await close();
   }catch(e){rec.limits.push(['表单',String(e).slice(0,170)]);try{await close();}catch{await page.reload();await ready(page);}}
  }
 }catch(e){rec.limits.push(['列表',String(e).slice(0,190)]);if(new URL(await page.url()).pathname==='/login')throw e;await page.reload();await ready(page);}
 const old=results.findIndex(r=>r.route===route);
 if(old<0)results.push(rec);else results[old]=rec;
 await fs.writeFile(file,JSON.stringify(results,null,2)+'\n');
 console.log(route,rec.views.map(x=>x.mode).join(' '),rec.limits);
}
await page.cdp('Emulation.clearDeviceMetricsOverride');
console.log(build,results.length);
