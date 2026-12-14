const t=await useTaskSpace('新裴贸易 三批验收续检'),p=t.page('p1');
const fs=await import('node:fs/promises');
const dir='/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261214/batch-500';
const helper=await import('/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261209/read-only-session.mjs');
const {pages,viewports}=JSON.parse(await fs.readFile(dir+'/覆盖矩阵.json','utf8'));
let results=[];
try {results=JSON.parse(await fs.readFile(dir+'/页面结果.json','utf8'))} catch(e){if(e.code!=='ENOENT')throw e}
const ready=helper.ready;
const cssLink=route=>'aside a[href='+JSON.stringify(route)+']';
async function openAncestors(selector){
  await helper.menu(p);
  const groups=await p.evaluate(selector=>{
    const all=[...document.querySelectorAll(selector)];
    if(all.length!==1)return null;
    const result=[];
    for(let e=all[0].parentElement;e;e=e.parentElement)if(e.tagName==='DETAILS'&&!e.open)result.unshift(e.querySelector(':scope > summary').textContent.trim());
    return result;
  },selector);
  if(!groups)throw Error('菜单入口未唯一匹配 '+selector);
  for(const g of groups){
    await p.snapshot();
    await p.click('xpath=//aside//summary[normalize-space(.)='+JSON.stringify(g)+']',{label:'展开业务菜单'});
  }
}
async function nav(route){
  await ready(p);
  await helper.noDialog(p);
  if(route==='/finance'){
    await helper.financeHome(p);
  }else if(route.startsWith('/workspace/')){
    await nav('/');
    const name=route==='/workspace/todos'?'待办':'今日日程';
    const button=await p.evaluate(name=>[...document.querySelectorAll('.react-workspace button[type=button]')].find(e=>e.innerText.startsWith(name))?.innerText,name);
    if(!button)throw Error('工作台入口未找到');
    await p.snapshot();
    await p.click('xpath=//section[contains(@class,"react-workspace")]//button[@type="button" and starts-with(normalize-space(.),'+JSON.stringify(name)+')]',{label:'打开工作台子页'});
  }else{
    await openAncestors(cssLink(route));
    await p.snapshot();
    await p.click(cssLink(route),{label:'打开业务页面'});
  }
  await ready(p);
}
const measure=()=>p.evaluate(()=>{
  const root=document.querySelector('.react-workspace');
  const rect=e=>e.getBoundingClientRect();
  const onScreen=e=>{const r=rect(e);return r.width>0&&r.height>0&&r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight&&getComputedStyle(e).visibility!=='hidden'};
  const actions=[...root.querySelectorAll('button')].filter(e=>onScreen(e)&&!e.disabled&&e.innerText.trim()&&!e.closest('table')).map(e=>{
    const r=rect(e);const tr=document.createRange();tr.selectNodeContents(e);const a=tr.getBoundingClientRect();
    return {text:e.innerText.trim(),size:[r.width,r.height],clipped:e.scrollWidth>e.clientWidth+2||a.left<r.left-2||a.right>r.right+2};
  });
  return {url:location.href,heading:root.querySelector('h1')?.innerText||'',content:root.innerText.slice(0,400),bundle:[...document.scripts].map(e=>e.src).filter(Boolean),scrollWidth:document.documentElement.scrollWidth,clientWidth:document.documentElement.clientWidth,scrollY,available:document.documentElement.scrollHeight-innerHeight,innerWidth,innerHeight,actions};
});
const active=()=>p.evaluate(()=>{
  const e=document.activeElement;
  const r=e.getBoundingClientRect(),s=getComputedStyle(e);
  return {tag:e.tagName,text:(e.getAttribute('aria-label')||e.textContent||'').trim().slice(0,100),path:e.id||[...document.querySelectorAll('a,button,input,select,textarea,[tabindex]')].indexOf(e),shown:r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight,outline:s.outlineStyle,shadow:s.boxShadow};
});
async function run(page,w,h){
  const slug=page.route.slice(1).replaceAll('/','-')||'dashboard',id=slug+'-'+w;
  await nav(page.route);
  const top=await measure();
  const shot='screenshots/'+id+'.png';
  await p.screenshot({path:dir+'/'+shot});
  // Tab from the first focusable control in the visible header, then reverse once.
  const trigger=await p.evaluate(()=>{
    const e=[...document.querySelectorAll('.react-workspace button[aria-label]')].find(e=>e.getAttribute('aria-label')==='通知'&&e.getClientRects().length);
    return e?'button[aria-label="通知"]':null;
  });
  let keyboard=null;
  if(trigger){
    await p.focus(trigger);
    const first=await active();
    await p.keyboard.press('Tab');
    const next=await active();
    await p.keyboard.press('Shift+Tab');
    const back=await active();
    keyboard={first,next,back,returned:first.path===back.path,moved:first.path!==next.path&&next.shown};
  }
  let movement=top.available<3?'页面内容已在一屏内':'';
  if(top.available>=3){
    await p.mouse.move(w-18,h*.65,{label:'定位页面滚动区'});
    await p.mouse.wheel(0,top.available+100,{label:'滚动查看页面底部'});
    await ready(p);
  }
  const end=await measure();
  if(!movement)movement='滚动 '+top.scrollY+' → '+end.scrollY+'，页面可滚范围 '+end.available;
  const layout=top.scrollWidth<=w+1&&end.scrollWidth<=w+1;
  const clipped=top.actions.filter(x=>x.clipped);
  const scrollOK=end.available<3||end.scrollY>=end.available-3;
  if(!layout||!scrollOK||clipped.length||!keyboard?.returned||!keyboard?.moved)await p.screenshot({path:dir+'/screenshots/'+id+'-review.png'});
  const sameRoute=new URL(top.url).pathname===page.route;
  results.push({id,page:page.page,route:page.route,viewport:[w,h],top,end,shot,keyboard,checks:[
    {scenario:'A01-菜单导航与页头',result:sameRoute&&top.heading?'通过':'失败',actual:top.heading+' · '+top.url},
    {scenario:'G01-滚动与整页横溢',result:layout&&scrollOK?'通过':'待复核',actual:movement+'，整页宽 '+top.scrollWidth+' / '+end.scrollWidth},
    {scenario:'B04-首屏操作标签裁切',result:clipped.length?'待复核':top.actions.length?'通过':'不适用',actual:top.actions.length?top.actions.length+' 个可见操作，'+clipped.length+' 处疑似文字裁切':'首屏没有可测的文字按钮'},
    {scenario:'G03-正反向焦点移动',result:keyboard?.moved&&keyboard?.returned?'通过':keyboard?'待复核':'未测',actual:keyboard?keyboard.first.text+' → '+keyboard.next.text+' → '+keyboard.back.text:'窗口内通知焦点入口不可见'},
  ]});
  await fs.writeFile(dir+'/页面结果.json',JSON.stringify(results,null,2));
  console.log(id,results.at(-1).checks.map(c=>c.result).join('/'));
}
for(const [w,h] of viewports){
  await p.cdp('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});
  for(const page of pages){
    const id=(page.route.slice(1).replaceAll('/','-')||'dashboard')+'-'+w;
    if(results.some(x=>x.id===id))continue;
    try {await run(page,w,h)} catch(e){
      console.log('RECOVERY',id,String(e),await p.url());
      const snap=await p.snapshot({scope:'full_page'});
      await fs.writeFile(dir+'/'+id+'-中断.txt',snap);
      if(new URL(await p.url()).pathname==='/login'||String(e).includes('Unsafe'))throw e;
      results.push({id,page:page.page,route:page.route,viewport:[w,h],error:String(e),checks:['A01-菜单导航与页头','G01-滚动与整页横溢','B04-首屏操作标签裁切','G03-正反向焦点移动'].map(s=>({scenario:s,result:'未测',actual:String(e)}))});
      await fs.writeFile(dir+'/页面结果.json',JSON.stringify(results,null,2));
    }
  }
}
console.log('page views',results.length);
console.log((await p.snapshot()).slice(0,350));
