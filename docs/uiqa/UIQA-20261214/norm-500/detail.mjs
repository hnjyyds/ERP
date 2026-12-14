const p=(await useTaskSpace('新裴贸易 三批验收续检')).page('p1');
const fs=await import('node:fs/promises');
const dir='/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261214/norm-500';
const {ready,menu}=await import('/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261209/read-only-session.mjs');
const data=[];
async function nav(route){
 await menu(p);
 const q='aside a[href='+JSON.stringify(route)+']';
 const groups=await p.evaluate(q=>{const a=document.querySelector(q),g=[];if(!a)throw Error('菜单未找到');for(let e=a.parentElement;e;e=e.parentElement)if(e.tagName==='DETAILS'&&!e.open)g.unshift(e.querySelector(':scope > summary').textContent.trim());return g},q);
 for(const g of groups){await p.snapshot();await p.click('xpath=//aside//summary[normalize-space(.)='+JSON.stringify(g)+']',{label:'展开财务菜单'});await ready(p);}
 await menu(p);await p.snapshot();await p.click(q,{label:'进入财务列表'});await ready(p);
}
const measure=()=>p.evaluate(()=>({url:location.href,heading:document.querySelector('h1')?.innerText,sections:[...document.querySelectorAll('.react-workspace h2,.react-workspace h3')].map(e=>e.innerText),text:document.querySelector('.react-workspace')?.innerText.slice(0,2200),bundle:[...document.scripts].map(e=>e.src).filter(Boolean)}));
async function shot(id){const f='screenshots/'+id+'.png';await p.screenshot({path:dir+'/'+f});return f;}
for(const [w,h] of [[1440,900],[1280,720],[390,844]]){
 await p.cdp('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});
 for(const [route,name] of [['/finance/misc','QA261112-MISC01'],['/finance/settlement','FS-PT3G9T']]){
  const id=route.split('/').at(-1)+'-'+w;
  try{
   await nav(route);
   const list=await measure(),listShot=await shot(id+'-A01-list');
   await p.snapshot({scope:'full_page'});
   await p.click('xpath=//tr[@data-row-key]//button[@type="button" and contains(@class,"row-button") and normalize-space(.)='+JSON.stringify(name)+']',{label:'打开已有单据详情'});
   await ready(p);
   const detail=await measure(),detailShot=await shot(id+'-A01-detail');
   await p.reload();await ready(p);
   const refreshed=await measure(),refreshShot=await shot(id+'-A01-refresh');
   await p.snapshot({scope:'full_page'});
   const back=await p.evaluate(()=>[...document.querySelectorAll('.react-workspace button[type=button]')].find(e=>e.innerText.replace(/\s/g,'')==='返回列表')?.innerText);
   let menuFallback=false;
   if(back){
    await p.click('xpath=//button[@type="button" and translate(normalize-space(.)," ","")="返回列表"]',{label:'从单据返回列表'});
    await ready(p);
   }else{menuFallback=true;await nav(route);}
   const end=await measure(),endShot=await shot(id+'-A01-return');
   const pass=detail.url!==list.url&&refreshed.url===detail.url&&refreshed.text.includes(name)&&end.url===list.url&&end.text.includes(name)&&!menuFallback;
   data.push({route,viewport:[w,h],name,pass,list,detail,refreshed,end,menuFallback,shots:[listShot,detailShot,refreshShot,endShot]});
  }catch(e){
   data.push({route,viewport:[w,h],name,error:String(e),shots:[]});
   if(new URL(await p.url()).pathname==='/login')throw e;
  }
  await fs.writeFile(dir+'/详情往返.json',JSON.stringify(data,null,2)+'\n');
 }
}
console.log(data.map(e=>[e.route,e.viewport,e.pass,e.error,e.menuFallback]));
console.log((await p.snapshot()).slice(0,400));
