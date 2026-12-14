const fs=await import('node:fs/promises');
const root='/Users/dev/Documents/新裴贸易/docs/uiqa';
const dir=root+'/UIQA-20261214/business-layout-500';
const {ready,menu,noDialog,financeHome}=await import(root+'/UIQA-20261209/read-only-session.mjs');
const task=await useTaskSpace('新裴贸易 三批验收续检');
const page=task.page('p1');
const targets=JSON.parse(await fs.readFile(dir+'/覆盖矩阵.json'));
const ref=JSON.parse(await fs.readFile(root+'/UIQA-20261214/acceptance-500/已知入口.json'));
const file=dir+'/问题与口径复核.json';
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
const baseRuns=JSON.parse(await fs.readFile(dir+'/三档实测.json'));
const queryCases={
 '/masterdata/products':{metric:'商品',code:'UIQA-20261117-05-P01'},
 '/purchase/followup':{code:'PC-HR36RU'},
 '/finance/receipts':{code:'BR-MWYV53'},
 '/finance/payments':{code:'QA261112-INV01'},
 '/finance/tax':{code:'VD-DZAUMQ'},
 '/finance/fees':{code:'QA261112-FEE01'},
 '/finance/settlement':{code:'FS-PT3G9T'},
 '/warehouse/stocktakes':{code:'ST-Z5VPWB'},
};
const narrowCandidates=[];
for(const row of baseRuns){
 const applicable=new Set(row.codes);
 for(const view of row.views.filter(v=>v.view[0]===390)){
  const pick=view.ranges.find(x=>x.lines.length>1);
  if(pick&&applicable.has('B08'))narrowCandidates.push({route:row.route,mode:view.mode,focus:pick,code:row.detail,check:'B08'});
  const contrast=view.palette.find(x=>x.font<19&&!x.disabled&&x.ratio<4.35);
  if(contrast&&applicable.has('B06'))narrowCandidates.push({route:row.route,mode:view.mode,focus:contrast,code:row.detail,check:'B06'});
  const button=view.controls.find(x=>x.tag==='BUTTON'&&x.hit===true&&!x.disabled&&x.label&&minSize(x.b)<43.5&&/新增|生成|查\s*询|查看|停用|删除|关闭|Close|保存|编辑|审批|返回列表|新增/.test(x.label));
  if(button&&applicable.has('G02'))narrowCandidates.push({route:row.route,mode:view.mode,focus:button,code:row.detail,check:'G02'});
 }
}
function minSize(b){return Math.min(...b.slice(2));}
function readRect(q){
 const e=document.evaluate(q.slice(6),document,null,XPathResult.FIRST_ORDERED_NODE_TYPE,null).singleNodeValue;
 if(!e)return null;
 const put=k=>{const b=k.getBoundingClientRect();return [b.x,b.y,b.width,b.height]};
 const host=[];
 for(let n=e.parentElement;n;n=n.parentElement){
  const css=getComputedStyle(n);
  if(/auto|scroll/.test(css.overflowX)&&n.scrollWidth>n.clientWidth+2)host.push({rect:put(n),max:n.scrollWidth-n.clientWidth,x:n.scrollLeft,cls:String(n.className).slice(0,80)});
 }
 const rect=put(e),above=document.elementFromPoint(rect[0]+rect[2]/2,rect[1]+rect[3]/2);
 return {center:!!(above&&e.contains(above)),rect,host,text:e.innerText?.trim()||e.getAttribute('aria-label')||e.placeholder||e.title,view:[innerWidth,innerHeight]};
}
async function makeVisible(q,width,height){
 await page.snapshot({scope:'full_page'});
 try{await page.hover(q,{label:'定位疑点控件并进入视口'});await idle();}catch{}
 for(let i=0;i<2;i++){
  const now=await page.evaluate(readRect,q);
  if(!now)break;
  const [x,y,w,h]=now.rect;
  if(y<77||y+h>height-10){
   await page.mouse.move(Math.round(width*.72),Math.round(height*.67),{label:'定位纵向滚动的工作区'});
   await page.mouse.wheel(0,Math.round(y+h-height*.72),{label:'滚动确保疑点完整可见'});
   await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))));
  }
  for(const hst of now.host){
   const [hx,hy,hw,hh]=hst.rect;
   const l=Math.max(0,hx),r=Math.min(width,hx+hw),top=Math.max(hy,75),bottom=Math.min(height,hy+hh);
   if(r-l<15||bottom-top<15)continue;
   if(x>=l&&x+w<=r)continue;
   await page.mouse.move(Math.round((l+r)/2),Math.round((top+bottom)/2),{label:'定位表格自身横向滚动区'});
   await page.mouse.wheel(x<l?Math.round(x-l-22):Math.round(x+w-r+38),0,{label:'横滑让目标列完整显示'});
   await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))));
  }
  await idle();
 }
}
function findMatching({check,focus}){
 const modal=[...document.querySelectorAll('[role=dialog]')].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden').at(-1);
 const root=modal||document.querySelector('.react-workspace');
 const path=e=>{const p=[];while(e.tagName!=='HTML'){const s=[...e.parentElement.children].filter(k=>k.tagName===e.tagName);p.unshift(e.tagName.toLowerCase()+'['+(s.indexOf(e)+1)+']');e=e.parentElement;}return 'xpath=/html/'+p.join('/');};
 const visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
 if(check==='B08'){
  const cells=[...root.querySelectorAll('td')].filter(e=>visible(e)&&e.innerText.includes(focus.value)&&[...e.parentElement.cells].indexOf(e)===focus.column);
  const coltext=focus.head?.join(' ');
  const match=cells.find(e=>[...e.closest('table').querySelectorAll('thead th')].map(x=>x.innerText.trim().replace(/\s+/g,' ')).join(' ')===coltext);
  return match?path(match):null;
 }
 const sel=check==='G02'?'button':'small,label,.field-hint,.form-hint,.ant-tag,.ant-select-placeholder,.ant-select-content,.ant-empty-description,[placeholder]';
 const candidates=[...root.querySelectorAll(sel)].filter(e=>visible(e)&&!e.disabled&&(e.getAttribute('aria-label')||e.title||e.innerText.trim().replace(/\s+/g,' ')||e.placeholder)===focus.label.trim());
 return candidates[0]?path(candidates[0]):null;
}
for(const [idx,plan] of narrowCandidates.entries()){
 if(results.some(x=>x.route===plan.route&&x.check===plan.check&&x.mode===plan.mode))continue;
 const row={route:plan.route,mode:plan.mode,check:plan.check,build,focus:plan.focus,views:[]};
 try{
  await resize(normalSizes[0]);await nav(plan.route,true);
  const start=await page.evaluate(collect,'list');
  if(plan.mode==='detail'&&!await openSample(plan.route,plan.code,start))throw Error('缺现成记录查看入口');
  if(plan.mode==='form')await openMain(knownOpeners[plan.route]||ref[plan.route]?.opener);
  for(const [w,h] of (plan.check==='G02'?[[390,844]]:normalSizes)){
   await resize([w,h]);
   const q=await page.evaluate(findMatching,plan);
   if(!q){row.views.push({view:[w,h],error:'未能再次定位原对象'});continue;}
   await makeVisible(q,w,h);
   const position=await page.evaluate(readRect,q);
   const s=await page.evaluate(collect,plan.mode);
   const r=plan.check==='B08'?s.ranges.filter(a=>a.q===q):plan.check==='B06'?s.palette.filter(a=>a.q===q):s.controls.filter(a=>a.q===q);
   row.views.push({view:[w,h],position,r,shot:await take(slug(plan.route)+'-problem-'+plan.check+'-'+idx+'-'+w)});
  }
  await close();
 }catch(e){row.error=String(e).slice(0,200);try{await close();}catch{await page.reload();await ready(page);}}
 results.push(row);await fs.writeFile(file,JSON.stringify(results,null,2)+'\n');console.log(plan.route,plan.check,row.views.length,row.error);
}
const ledger=[];
for(const [route,fixture] of Object.entries(queryCases)){
 const item={route,build,views:[]};
 try{
  await resize(normalSizes[0]);await nav(route,true);
  const s=await page.evaluate(collect,'list');
  item.list={tables:s.tables,headings:s.headings,body:s.body,shot:await take(slug(route)+'-ledger-list')};
  if(fixture.metric){
   const t=s.tables.find(x=>x.rows.length>25);
   if(t){
    const next=await page.evaluate(()=>{
     const e=document.querySelector('.react-workspace .ant-pagination-next');
     return !!e&&e.getAttribute('aria-disabled')!=='true'&&!e.classList.contains('ant-pagination-disabled');
    });
    if(next){
     await click('.react-workspace .ant-pagination-next','查看商品列表下一页',true);
     const later=await page.evaluate(collect,'list');
     item.pageTwo={tables:later.tables,headings:later.headings,shot:await take(slug(route)+'-ledger-page-two')};
     await nav(route,true);
    }
   }
  }
  const at=await page.evaluate(collect,'list');
  if(await openSample(route,fixture.code,at)){
   const current=await page.evaluate(collect,'detail');
   item.detail={tables:current.tables,headings:current.headings,body:current.body,shot:await take(slug(route)+'-ledger-detail')};
   const host=await page.evaluate(()=>({max:document.documentElement.scrollHeight-innerHeight,x:innerWidth-25,y:innerHeight*.7}));
   if(host.max>10){
    await page.mouse.move(host.x,Math.round(host.y),{label:'定位业务详情末段'});
    await page.mouse.wheel(0,host.max,{label:'查阅财务或库存明细末段'});
    await idle();
    item.tail=await take(slug(route)+'-ledger-end');
   }
   await close();
  }
 }catch(e){item.error=String(e).slice(0,220);try{await close();}catch{await page.reload();await ready(page);}}
 ledger.push(item);await fs.writeFile(dir+'/汇总与金额对照.json',JSON.stringify(ledger,null,2)+'\n');console.log(route,!!item.detail,item.error);
}
await resize(normalSizes[0]);await nav('/finance/tax',true);
await page.cdp('Emulation.clearDeviceMetricsOverride');
