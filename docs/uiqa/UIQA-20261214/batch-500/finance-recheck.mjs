const p=(await useTaskSpace('新裴贸易 三批验收续检')).page('p1');
const fs=await import('node:fs/promises');
const r=await import('/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261209/read-only-session.mjs');
const dir='/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261214/batch-500';
const results=JSON.parse(await fs.readFile(dir+'/补测结果.json','utf8'));
const save=()=>fs.writeFile(dir+'/补测结果.json',JSON.stringify(results,null,2));
async function nav(route){
 await r.menu(p);
 const selector='aside a[href='+JSON.stringify(route)+']';
 const groups=await p.evaluate(selector=>{
  const a=document.querySelector(selector);
  if(!a)throw Error('没有菜单入口');
  const out=[];
  for(let e=a.parentElement;e;e=e.parentElement)if(e.tagName==='DETAILS'&&!e.open)out.unshift(e.querySelector(':scope > summary').textContent.trim());
  return out;
 },selector);
 for(const name of groups){await p.snapshot();await p.click('xpath=//aside//summary[normalize-space(.)='+JSON.stringify(name)+']',{label:'展开业务菜单'});}
 await r.menu(p);await p.snapshot();await p.click(selector,{label:'打开验收页面'});await r.ready(p);
}
async function shot(id){const s='screenshots/'+id+'.png';await p.screenshot({path:dir+'/'+s});return s}
const rowIds=()=>p.evaluate(()=>[...document.querySelectorAll('.react-workspace tr[data-row-key]')].map(e=>e.getAttribute('data-row-key')));
async function planSearch(query){
 const spec=await p.evaluate(()=>{
   const forms=[...document.querySelectorAll('.react-workspace form.inline-filters')].filter(f=>f.getClientRects().length);
   if(forms.length!==1)return null;
   const f=forms[0],inputs=[...f.querySelectorAll('input')].filter(e=>e.placeholder.startsWith('计划号 / '));
   const safe=[...f.querySelectorAll('button[type=submit]')].filter(b=>b.innerText.replace(/\s/g,'')==='查询'&&!b.disabled);
   return inputs.length===1&&safe.length===1?inputs[0].placeholder:null;
 });
 if(!spec)throw Error('只读查询按钮及字段未唯一匹配');
 await p.snapshot({scope:'full_page'});await p.fill('.react-workspace form.inline-filters input[placeholder='+JSON.stringify(spec)+']',query);
 await p.click('xpath=//form[contains(@class,"inline-filters")]//button[@type="submit" and normalize-space(.)="查询"]',{label:'执行计划只读查询'});await r.ready(p);
}
await p.cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});
for(const [route,title]of [['/finance/receipts','性质'],['/finance/misc','默认分摊'],['/finance/port-data','进出口']]){
 await nav(route);
 const selector='xpath=//table//th[normalize-space(.)='+JSON.stringify(title)+']';
 await p.snapshot({scope:'full_page'});await p.hover(selector,{label:'查看手机表头'});
 await r.ready(p);
 const audit=await p.evaluate(title=>{
  const e=[...document.querySelectorAll('th')].find(x=>x.innerText.trim()===title);
  const range=document.createRange();range.selectNodeContents(e);
  const lineRects=[...range.getClientRects()].map(b=>({w:b.width,y:b.y}));
  return {header:e.innerText,lines:new Set(lineRects.map(b=>Math.round(b.y))).size,width:e.getBoundingClientRect().width,viewport:[innerWidth,innerHeight],bundle:[...document.scripts].map(s=>s.src).find(Boolean),rows:[...e.closest('table').querySelectorAll('tr[data-row-key]')].map(e=>e.innerText)};
 },title);
 const id=route.slice(1).replaceAll('/','-')+'-390-header';const picture=await shot(id);
 results.push({id,route,viewport:audit.viewport,scenario:'B08-手机窄列逐字换行',result:audit.lines>=title.length?'失败':'通过',actual:`“${title}”表头共 ${audit.lines} 行，列宽 ${audit.width.toFixed(1)}px`,audit,shots:[picture]});
 await save();
}
console.log(results.map(x=>[x.id,x.result,x.actual]));
console.log((await p.snapshot()).slice(0,320));
