const space = await useTaskSpace('新裴贸易 三批验收续检');
const p = space.page('p1');
const fs = await import('node:fs/promises');
const dir = '/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261214/norm-500';
const {ready, menu, noDialog, financeHome} = await import('/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261209/read-only-session.mjs');
const matrix = JSON.parse(await fs.readFile(dir+'/覆盖矩阵.json','utf8'));
const routes = [...new Set(matrix.map(x=>x.route))];
let data=[];
try{data=JSON.parse(await fs.readFile(dir+'/观测.json','utf8'))}catch(e){if(e.code!=='ENOENT')throw e}
const shot=async(id)=>{const path='screenshots/'+id+'.png';await p.screenshot({path:dir+'/'+path});return path;};
async function navigate(route) {
  await ready(p); await noDialog(p);
  if (route==='/finance') {await financeHome(p);return;}
  if (route.startsWith('/workspace/')) {
    await navigate('/');
    const name={'/workspace/todos':'待办','/workspace/schedules':'今日日程','/workspace/notifications':'未读消息','/workspace/announcements':'公告'}[route];
    const btn='xpath=//section[contains(@class,"react-workspace")]//button[@type="button" and starts-with(normalize-space(.),'+JSON.stringify(name)+')]';
    await p.snapshot();
    await p.click(btn,{label:'打开工作台只读列表'});
    await ready(p);
    return;
  }
  const selector='aside a[href='+JSON.stringify(route)+']';
  await menu(p);
  const groups=await p.evaluate(selector=>{
    const a=document.querySelector(selector);
    if(!a)throw Error('菜单链接未找到');
    const out=[];
    for(let n=a.parentElement;n;n=n.parentElement)if(n.tagName==='DETAILS'&&!n.open)out.unshift(n.querySelector(':scope > summary').textContent.trim());
    return out;
  },selector);
  for(const name of groups){
    await p.snapshot();
    await p.click('xpath=//aside//summary[normalize-space(.)='+JSON.stringify(name)+']',{label:'展开业务菜单'});
    await ready(p);
  }
  await menu(p);await p.snapshot();
  await p.click(selector,{label:'打开规范验收页面'});await ready(p);
}
function measure(){
  const root=document.querySelector('.react-workspace');
  if(!root)throw Error('页面区域未加载');
  const label=e=>(e.getAttribute('aria-label')||e.innerText||e.placeholder||'').trim();
  const rect=e=>e.getBoundingClientRect().toJSON();
  const has=e=>e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';
  const lines=e=>{
   const r=document.createRange();r.selectNodeContents(e);
   return new Set([...r.getClientRects()].filter(x=>x.width>0).map(x=>Math.round(x.y))).size;
  };
  const inline=e=>{
   const r=document.createRange();r.selectNodeContents(e);return r.getBoundingClientRect();
  };
  const visible=e=>{const r=rect(e);return r.left>=-1&&r.right<=innerWidth+1&&r.top>=64&&r.bottom<=innerHeight};
  const headings=[...root.querySelectorAll('h1,h2,h3')].filter(has).map(e=>({text:e.innerText,...rect(e)}));
  const inputSelector='form input:not([type=hidden]):not([type=checkbox]):not([type=radio]),form textarea,form select';
  const fields=[...root.querySelectorAll(inputSelector)].filter(has).map(e=>{
    const shell=e.closest('.ant-select,.ant-picker,.ant-input-affix-wrapper,.ant-input-number')||e;
    const css=getComputedStyle(e);
    return {label:e.closest('label')?.innerText?.slice(0,90)||label(e),type:e.type,disabled:e.disabled,placeholder:e.placeholder,value:e.value?.slice(0,80),rect:rect(shell),fontSize:css.fontSize,lineHeight:css.lineHeight,color:css.color,background:css.backgroundColor,opacity:css.opacity,prefix:shell.querySelector('.ant-input-prefix')?.textContent??null,suffix:shell.querySelector('.ant-input-suffix')?.textContent??null};
  });
  const buttons=[...root.querySelectorAll('button,a[role=button]')].filter(has).map((e,i)=>{
    const r=rect(e),s=getComputedStyle(e),t=label(e);
    const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
    const text=inline(e);
    return {text:t.slice(0,120),aria:e.getAttribute('aria-label'),inTable:!!e.closest('table'),inHeader:!!e.closest('header'),inViewport:visible(e),disabled:!!e.disabled,rect:r,hit:e.contains(hit),clipped:e.scrollWidth>e.clientWidth+2||text.left<r.left-2||text.right>r.right+2,fill:s.backgroundColor,color:s.color,opacity:s.opacity,primary:e.classList.contains('ant-btn-primary')||e.matches('.inline-submit')};
  });
  const checkbox=[...root.querySelectorAll('input[type=checkbox],input[type=radio],[role=switch]')].filter(has).map(e=>({name:e.closest('label')?.innerText||label(e),rect:rect(e),label:e.closest('label')?rect(e.closest('label')):null,checked:e.checked,disabled:e.disabled}));
  const tables=[...root.querySelectorAll('table')].filter(has).map((t,index)=>{
    let host=t.parentElement;
    while(host&&host!==root&&!['auto','scroll'].includes(getComputedStyle(host).overflowX))host=host.parentElement;
    const tm=[...t.querySelectorAll('thead th')].map(e=>({text:e.innerText.trim(),lines:lines(e),rect:rect(e)}));
    const rows=[...t.querySelectorAll('tbody tr')].filter(e=>e.querySelectorAll('td').length>1&&has(e));
    return {index,rect:rect(t),headers:tm,host:host&&host!==root?{rect:rect(host),left:host.scrollLeft,max:host.scrollWidth-host.clientWidth}:null,rows:rows.length,first:rows[0]?.innerText.slice(0,400),last:rows.at(-1)?.innerText.slice(0,400)};
  });
  const hints=[...root.querySelectorAll('.field-hint,.form-hint,.muted-text,.ant-tag,.ant-empty-description')].filter(e=>has(e)&&e.innerText.trim()).slice(0,65).map(e=>{
    const s=getComputedStyle(e),backgrounds=[];
    for(let a=e;a;a=a.parentElement){const x=getComputedStyle(a);backgrounds.push({color:x.backgroundColor,opacity:x.opacity,image:x.backgroundImage});if(a===document.body)break;}
    return{text:e.innerText.slice(0,130),color:s.color,font:s.fontSize,weight:s.fontWeight,backgrounds,rect:rect(e),disabled:!!e.closest('[disabled],[aria-disabled=true]')};
  });
  return {url:location.href,view:[innerWidth,innerHeight],build:[...document.scripts].map(e=>e.src).filter(Boolean),headings,fields,buttons,checkbox,tables,hints,available:document.documentElement.scrollHeight-innerHeight,width:document.documentElement.scrollWidth,y:scrollY,busy:[...root.querySelectorAll('.ant-skeleton,[aria-busy=true]')].some(has),text:root.innerText.slice(0,800)};
}
const active=()=>p.evaluate(()=>{
 const e=document.activeElement,s=getComputedStyle(e),r=e.getBoundingClientRect();
 return {type:e.type,tag:e.tagName,name:e.getAttribute('aria-label')||e.placeholder||e.innerText?.slice(0,100),at:[...document.querySelectorAll('a,button,input,select,textarea,[tabindex]')].indexOf(e),rect:r.toJSON(),outline:s.outline,shadow:s.boxShadow,focusVisible:e.matches(':focus-visible')};
});
async function vscroll(dy,w,h) {
 if(!dy)return;
 await p.mouse.move(w-18,h/2,{label:'定位页面纵向滚动区'});
 await p.mouse.wheel(0,dy,{label:'滚动检查页面可达性'});
 await ready(p);
}
async function probe(route,w,h){
 await navigate(route);
 const key=(route.slice(1).replaceAll('/','-')||'dashboard')+'-'+w;
 const initial=await p.evaluate(measure);
 const first=await shot(key+'-top');
 const controls=await p.evaluate(()=>{
   const q='.react-workspace form input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([disabled])';
   const es=[...document.querySelectorAll(q)];
   const i=es.findIndex(e=>e.getClientRects().length&&e.getBoundingClientRect().top<innerHeight-30&&e.getBoundingClientRect().bottom>95);
   return i>=0?q+' >> nth='+i:null;
 });
 let keys=null,popup=null;
 if(controls){
  await p.snapshot();
  await p.focus(controls);
  const from=await active();
  await p.keyboard.press('Tab');
  const next=await active();
  await p.keyboard.press('Shift+Tab');
  const back=await active();
  keys={from,next,back,moved:next.at!==from.at,returned:back.at===from.at};
 }
 const box=await p.evaluate(()=>{
   const q='.react-workspace form input[role=combobox]:not([disabled])';
   const es=[...document.querySelectorAll(q)];
   const i=es.findIndex(e=>e.getClientRects().length&&e.getBoundingClientRect().width>0);
   return i>=0?q+' >> nth='+i:null;
 });
 if(box){
  await p.snapshot({scope:'full_page'});
  await p.click(box,{label:'展开筛选浮层'});
  await ready(p);
  popup=await p.evaluate(()=>[...document.querySelectorAll('.ant-select-dropdown')].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden').map(e=>({text:e.innerText.slice(0,220),rect:e.getBoundingClientRect().toJSON(),options:[...e.querySelectorAll('.ant-select-item-option')].length})));
  await p.keyboard.press('Escape');
  await ready(p);
 }
 const stable=await p.evaluate(measure);
 const hotspots=[];
 for(const table of stable.tables){
  const h1=table.headers.find(c=>/^[\u3400-\u9fff]{2,7}$/.test(c.text)&&c.lines>=c.text.length&&c.rect.width<50);
  if(h1&&hotspots.length<2){
   const offset=h1.rect.top-140;
   if(h1.rect.bottom>h-40||h1.rect.top<70)await vscroll(offset,w,h);
   hotspots.push({header:h1.text,lines:h1.lines,width:h1.rect.width,sample:table.first,shot:await shot(key+'-wrap-'+table.index)});
  }
 }
 const scrolled=[];
 for(const table of stable.tables){
  if(!table.rows||table.host?.max<=2||!table.host)continue;
  const box=await p.evaluate(index=>{
   const ts=[...document.querySelectorAll('.react-workspace table')].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden');let e=ts[index]?.parentElement;
   while(e&&!e.matches('.react-workspace')&&!['auto','scroll'].includes(getComputedStyle(e).overflowX))e=e.parentElement;
   if(!e||e.matches('.react-workspace'))return null;
   return{rect:e.getBoundingClientRect().toJSON(),max:e.scrollWidth-e.clientWidth,left:e.scrollLeft};
  },table.index);
  if(!box)continue;
  if(box.rect.top<110||box.rect.top>h-120)await vscroll(box.rect.top-150,w,h);
  const fresh=(await p.evaluate(measure)).tables[table.index].host;
  if(!fresh)continue;
  const y=Math.min(h-22,Math.max(90,fresh.rect.top+Math.min(46,fresh.rect.height/2)));
  const x=Math.min(w-18,Math.max(20,fresh.rect.left+fresh.rect.width/2));
  await p.mouse.move(x,y,{label:'定位表格局部滚动区'});
  await p.mouse.wheel(fresh.max-fresh.left+12,0,{label:'横滑查看表格末列'});
  await ready(p);
  const end=(await p.evaluate(measure)).tables[table.index];
  scrolled.push({table:table.index,end:end.host,lastHeader:end.headers.at(-1),lastRow:end.last,shot:await shot(key+'-table-'+table.index)});
 }
 await vscroll(initial.available+100,w,h);
 const bottom=await p.evaluate(measure);
 const last=await shot(key+'-bottom');
 return {route,key,view:[w,h],initial,stable,bottom,keys,popup,scrolled,hotspots,shots:[first,last]};
}
for(const [w,h] of [[1440,900],[1280,720],[390,844]]){
 await p.cdp('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});
 for(const route of routes){
  if(data.some(x=>x.route===route&&x.view[0]===w))continue;
  let result;
  try{result=await probe(route,w,h)}catch(e){
   const url=await p.url();console.log('INTERFACE',route,w,String(e),url);
   const snap=await p.snapshot({scope:'full_page'});
   await fs.writeFile(dir+'/中断-'+(route.slice(1).replaceAll('/','-')||'dashboard')+'-'+w+'.txt',snap);
   if(new URL(url).pathname==='/login')throw e;
   result={route,view:[w,h],error:String(e)};
  }
  data.push(result);
  await fs.writeFile(dir+'/观测.json',JSON.stringify(data,null,2));
  console.log('view',route,w,result.hotspots?.length,result.scrolled?.length);
 }
}
console.log((await p.snapshot()).slice(0,280));
