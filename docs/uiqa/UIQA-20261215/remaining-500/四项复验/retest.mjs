const fs=await import('node:fs/promises');
const root='/Users/dev/Documents/新裴贸易/docs/uiqa';
const dir=root+'/UIQA-20261215/remaining-500/四项复验';
const {ready,menu,noDialog,financeHome}=await import(root+'/UIQA-20261209/read-only-session.mjs');
const name='新裴贸易 三批验收续检';
const entry=(await listTaskSpaces()).find(x=>x.name===name);
const task=entry.ownership==='agentDelegatedToUser'?await takeOverTaskSpace(name):entry.ownership==='user'?await claimTaskSpace(name):await useTaskSpace(name);
const page=task.page('p1');
const screens=[[1440,900],[1280,720],[390,844]];
const slug=r=>r==='/'?'dashboard':r.slice(1).replaceAll('/','-');
const existing=await page.evaluate(()=>[...document.scripts].find(x=>x.src.includes('/assets/index-'))?.src.split('/').at(-1));
if(existing==='index-BVtlAsVx.js')await page.reload();
await page.waitForLoadState('networkidle',{timeout:18000,idleMs:250});
if(new URL(await page.url()).pathname==='/login'){await task.handOff();throw Error('8080 需重新登录');}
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
async function organizationStatusContrast(){
 const captures=[];
 const targets={list:'.organization-user-row[aria-pressed=true] .organization-status',detail:'.organization-detail .organization-status'};
 for(const view of screens){
  await resize(view);await nav('/organization/users',true);
  for(const [area,q] of Object.entries(targets)){
   const entry={view,area};captures.push(entry);
   try{
    await page.snapshot({scope:'full_page'});await page.hover(q,{label:'定位用户的启用状态标签'});
    const read=()=>page.evaluate(q=>{
     const element=document.querySelector(q);if(!element)return null;
     const context=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
     const parse=color=>{
      context.clearRect(0,0,1,1);context.fillStyle=color;context.fillRect(0,0,1,1);
      const [r,g,b,a]=context.getImageData(0,0,1,1).data;return [r,g,b,a/255];
     };
     const blend=(front,back)=>back.map((x,i)=>front[i]*front[3]+x*(1-front[3]));
     const luminance=c=>c.map(x=>x/255).reduce((sum,x,i)=>sum+[.2126,.7152,.0722][i]*(x<=.04045?x/12.92:((x+.055)/1.055)**2.4),0);
     const layers=[];let opacity=1;
     for(let t=element;t;t=t.parentElement){
      const css=getComputedStyle(t);if(css.backgroundImage!=='none')return null;
      opacity*=Number(css.opacity);const bg=parse(css.backgroundColor);layers.push(bg);if(bg[3]>=.999)break;
     }
     const style=getComputedStyle(element),color=parse(style.color),background=layers.reverse().reduce((a,b)=>blend(b,a),[255,255,255]);
     color[3]*=opacity;
     const [fg,bg]=[luminance(blend(color,background)),luminance(background)],b=element.getBoundingClientRect();
     return {label:element.innerText.trim(),fg:style.color,bg:background.map(Math.round),alpha:color[3],font:style.fontSize,weight:style.fontWeight,ratio:(Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05),box:[b.left,b.top,b.right,b.bottom],visible:b.left>=0&&b.right<=innerWidth&&b.top>65&&b.bottom<=innerHeight&&element.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2))};
    },q);
    let observation=await read();
    if(observation&&!observation.visible){
     const box=observation.box;
     await page.mouse.move(Math.round(view[0]*.68),Math.round(view[1]*.65),{label:'定位组织页滚动区'});
     await page.mouse.wheel(0,Math.round((box[1]+box[3])/2-view[1]*.6),{label:'将启用状态完整滚入视口'});await idle();
    }
    await page.mouse.move(Math.round(view[0]*.55),36,{label:'移开鼠标保留状态默认配色'});await idle();
    observation=await read();
    entry.measurement=observation;
    if(observation?.visible)entry.shot=await screenshot('organization-status-'+area+'-'+view[0]);
   }catch(error){entry.error=String(error).slice(0,180);}
  }
 }
 return captures;
}

const assert=(await import('node:assert/strict')).default;
assert(build&&build!=='index-BVtlAsVx.js');
const cases=[
 {route:'/purchase/contracts',code:'PC-HR36RU',atoms:['QA261112-P01','180×70cm','QA-M01','250.00'],last:'0 pcs'},
 {route:'/quality/inspections',code:'QC-8TXV57',atoms:['QA261112','验收测试围巾'],last:'-'},
 {route:'/quality/tasks',code:'QC-8TXV57',atoms:['QA261112','验收测试围巾'],last:'-'},
];
const row='.product-detail-table tbody tr:first-child';
const output=[];
function readTarget({atom,last}){
 const row=document.querySelector('.product-detail-table tbody tr:first-child');
 if(!row)return null;
 const host=row.closest('.table-scroll');
 const cells=[...row.cells];
 const cell=last?cells.at(-1):cells.find(td=>td.innerText.includes(atom));
 if(!cell)return null;
 const range=document.createRange();
 if(last)range.selectNodeContents(cell);
 else {
  const nodes=document.createTreeWalker(cell,NodeFilter.SHOW_TEXT);
  for(let n=nodes.nextNode();n;n=nodes.nextNode()){
   const i=n.data.indexOf(atom);
   if(i>=0){range.setStart(n,i);range.setEnd(n,i+atom.length);break;}
  }
 }
 const rect=e=>{const b=e.getBoundingClientRect();return [b.left,b.top,b.right,b.bottom];};
 const bounds=rect(range),clip=rect(host);
 const lines=[...new Set([...range.getClientRects()].filter(r=>r.width&&r.height).map(r=>Math.round(r.top)))];
 const visible=lines.length>0&&bounds[0]>=Math.max(clip[0],0)-1&&bounds[2]<=Math.min(clip[2],innerWidth)+1&&bounds[1]>=Math.max(clip[1],67)-1&&bounds[3]<=Math.min(clip[3],innerHeight)+1;
 return {text:range.toString().trim(),bounds,clip,lines,visible,width:document.documentElement.scrollWidth,left:host.scrollLeft,max:host.scrollWidth-host.clientWidth,tabIndex:host.tabIndex,column:cells.indexOf(cell)+1};
}
async function show(item,view){
 const w=view[0],h=view[1];
 for(let attempt=0;attempt<4;attempt++){
  let current=await page.evaluate(readTarget,item);
  if(!current||current.visible)return current;
  const [x,y,r,b]=current.bounds;
  if(y<70||b>h-8){
   await page.mouse.move(Math.round(w*.72),Math.round(h*.67),{label:'定位详情纵向滚动区'});
   await page.mouse.wheel(0,Math.round((y+b)/2-h*.60),{label:'滚至原合同或查验的商品明细'});await idle();
  }
  current=await page.evaluate(readTarget,item);
  const [left,top,right,bottom]=current.clip;
  const l=Math.max(left,0),t=Math.max(top,69),rr=Math.min(right,w),bb=Math.min(bottom,h);
  if(rr-l<15||bb-t<15)continue;
  const dx=x<l?x-l-20:r>rr?r-rr+20:0;
  if(dx){
   await page.mouse.move(Math.round((l+rr)/2),Math.round((t+bb)/2),{label:'定位商品表自身的滚动区'});
   await page.mouse.wheel(Math.round(dx),0,{label:'横滑到目标字段或最末列'});await idle();
  }
 }
 return page.evaluate(readTarget,item);
}
for(const detail of cases){
 for(const view of screens){
  const tag=slug(detail.route)+'-'+view[0];
  try{
   await resize(view);await nav(detail.route,true);
   const entry='xpath=//tr[@data-row-key][td[normalize-space(.)='+JSON.stringify(detail.code)+']]//button[@type="button" and (normalize-space(.)="查看详情" or normalize-space(.)="查看")]';
   await click(entry,'打开原始待复验单据',true);
   assert.notEqual(new URL(await page.url()).pathname,detail.route);
   await page.snapshot({scope:'full_page'});
   await page.hover(row+' td:first-child',{label:'定位商品明细首列'});await idle();
   const atoms=[];
   for(const [i,atom] of detail.atoms.entries()){
    const m=await show({atom},view);
    assert(m?.visible&&m.text===atom&&m.lines.length===1&&m.width===view[0],JSON.stringify({atom,m}));
    atoms.push({atom,...m,shot:await screenshot(tag+'-field-'+i)});
   }
   const end=await show({last:true},view);
   assert(end?.visible&&end.text===detail.last&&end.width===view[0],JSON.stringify(end));
   if(view[0]===390)assert(end.left>0&&end.max>0&&end.tabIndex===0,JSON.stringify(end));
   const tail=await screenshot(tag+'-tail');
   output.push({id:'Q1207-50',route:detail.route,code:detail.code,view,ok:true,atoms,end,tail});
  }catch(e){output.push({id:'Q1207-50',route:detail.route,view,ok:false,error:String(e),path:await page.url()});}
  await fs.writeFile(dir+'/实测.json',JSON.stringify({build,output},null,2)+'\n');
 }
}
const contrast=await organizationStatusContrast();
for(const view of screens){
 const pair=contrast.filter(x=>x.view[0]===view[0]);
 output.push({id:'Q1207-51',route:'/organization/users',view,pair,ok:pair.length===2&&pair.every(x=>x.measurement?.visible&&x.measurement.ratio>=4.5&&x.shot)});
}
await page.cdp('Emulation.clearDeviceMetricsOverride');
await fs.writeFile(dir+'/实测.json',JSON.stringify({build,output},null,2)+'\n');
console.log(build,output.map(x=>[x.route,x.view,x.ok,x.error]));
if(output.some(x=>!x.ok))throw Error('存在未闭合场景');
