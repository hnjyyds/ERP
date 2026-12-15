const fs=await import('node:fs/promises');
const root='/Users/dev/Documents/新裴贸易/docs/uiqa';
const dir=root+'/UIQA-20261215/acceptance-500/说明对比度复验';
const {ready,menu,noDialog,financeHome}=await import(root+'/UIQA-20261209/read-only-session.mjs');
const space='新裴贸易 三批验收续检';
const entry=(await listTaskSpaces()).find(t=>t.name===space);
const task=entry.ownership==='agentDelegatedToUser'?await takeOverTaskSpace(space):await useTaskSpace(space);
const page=task.page('p1');
const screens=[[1440,900],[1280,720],[390,844]];
const slug=r=>r==='/'?'dashboard':r.slice(1).replaceAll('/','-');
await page.cdp('Page.bringToFront');
const oldBuild=await page.evaluate(()=>[...document.scripts].find(s=>s.src.includes('/assets/index-'))?.src.split('/').at(-1));
if(oldBuild==='index-DYPG1YiE.js')await page.reload();
await page.waitForLoadState('networkidle',{timeout:18000,idleMs:250});
if(new URL(await page.url()).pathname==='/login'){await task.handOff();throw Error('8080 需重新登录');}
await ready(page);
const build=await page.evaluate(()=>[...document.scripts].map(x=>x.src).find(x=>x.includes('/assets/index-'))?.split('/').at(-1));
if(!build||build==='index-DYPG1YiE.js')throw Error('未观察到新部署 '+build);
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
const readContrast=q=>page.evaluate(q=>{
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


const assert=(await import('node:assert/strict')).default;
const selectors={
 company:'.organization-company .organization-departments-head p',
 department:'.organization-departments[aria-label="部门管理"] .organization-departments-head p',
 role:'.organization-departments[aria-label="角色管理"] .organization-departments-head p',
};
const tab=name=>'xpath=//*[@role="tab" and normalize-space(.)='+JSON.stringify(name)+']';
const output=[];
async function safeShot(name,view){
 const link='screenshots/'+name+'.png';
 for(let attempt=0;attempt<2;attempt++){
  try{
   assert.deepEqual(await page.evaluate(()=>[innerWidth,innerHeight]),view);
   assert.equal(new URL(await page.url()).pathname,'/organization/users');
   const result=await page.cdp('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false},{timeout:8000});
   const bytes=Buffer.from(result.data,'base64');
   const pixels=[bytes.readUInt32BE(16),bytes.readUInt32BE(20)];
   const scale=pixels[0]/view[0];
   assert([1,2].includes(scale)&&pixels[1]===view[1]*scale,JSON.stringify({view,pixels}));
   await fs.writeFile(dir+'/'+link,bytes);
   return {link,pixels};
  }catch(error){
   if(attempt)throw error;
   await page.cdp('Page.bringToFront');await idle();
  }
 }
}
for(const view of screens){
 const [w,h]=view;
 await resize(view);await nav('/organization/users',true);
 await click(tab('用户管理'),'显示公司信息及用户说明',true);
 for(const [area,q] of Object.entries(selectors)){
  const record={view,area};output.push(record);
  try{
   if(area==='department')await click(tab('部门与角色'),'打开部门和角色管理页签',true);
   await page.snapshot({scope:'full_page'});await page.hover(q,{label:'定位正常业务说明文字'});
   const seen=await readContrast(q);
   if(seen&&!seen.visible){
    await page.mouse.move(Math.round(w*.65),Math.round(h*.64),{label:'定位组织管理可滚动区域'});
    await page.mouse.wheel(0,Math.round((seen.box[1]+seen.box[3])/2-h*.56),{label:'把完整说明移进视口'});await idle();
   }
   await page.mouse.move(Math.round(w*.50),35,{label:'移开鼠标观察默认说明样式'});await idle();
   record.measurement=await readContrast(q);
   assert(record.measurement?.visible&&record.measurement.ratio>=4.5,JSON.stringify(record.measurement));
   record.shot=await safeShot('Q1207-52-'+area+'-'+w,view);
   record.ok=true;
  }catch(error){record.ok=false;record.error=String(error);}
  await fs.writeFile(dir+'/实测.json',JSON.stringify({build,output},null,2)+'\n');
 }
}
await click(tab('用户管理'),'恢复组织管理原页签',true);
await page.cdp('Emulation.clearDeviceMetricsOverride');
console.log(build,output.map(r=>[r.view,r.area,r.ok,r.measurement?.ratio,r.error]));
if(output.some(r=>!r.ok))throw Error('存在未闭合的对比度复验项');
