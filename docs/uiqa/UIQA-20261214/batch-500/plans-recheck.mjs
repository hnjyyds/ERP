const p=(await useTaskSpace('新裴贸易 三批验收续检')).page('p1');
const fs=await import('node:fs/promises');
const r=await import('/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261209/read-only-session.mjs');
const dir='/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261214/batch-500';
const rounds=[];
const save=()=>fs.writeFile(dir+'/计划复验.json',JSON.stringify(rounds,null,2));
async function nav(route){
  await r.ready(p);
  await r.menu(p);
  const open=await p.evaluate(()=>[...document.querySelectorAll('aside summary')].find(e=>e.textContent.trim()==='仓库')?.parentElement.open);
  if(!open){await p.snapshot(); await p.click('xpath=//aside//summary[normalize-space(.)="仓库"]',{label:'展开仓库菜单'});}
  await p.snapshot();
  await p.click('aside a[href='+JSON.stringify(route)+']',{label:'打开计划列表'});
  await r.ready(p);
}
async function capture(id){const path='screenshots/'+id+'.png';await p.screenshot({path:dir+'/'+path});return path}
async function state(){
 return p.evaluate(()=>{
  const area=document.querySelector('.product-detail-panel');
  const t=area?.querySelector('table');
  const th=t?.querySelector('thead th:last-child'),td=t?.querySelector('tbody tr td:last-child'),rect=x=>x?.getBoundingClientRect().toJSON()||null;
  let host=t?.parentElement;
  while(host&&host!==area&&!['auto','scroll'].includes(getComputedStyle(host).overflowX))host=host.parentElement;
  return {url:location.href,heading:area?.querySelector('h2')?.innerText,summary:area?.querySelector('.detail-list')?.innerText,tableText:t?.innerText,th:rect(th),td:rect(td),thText:th?.innerText,table:rect(t),host:host!==area&&host?{rect:rect(host),left:host.scrollLeft,max:host.scrollWidth-host.clientWidth}:null,w:innerWidth,h:innerHeight,overflow:document.documentElement.scrollWidth>innerWidth+1};
 });
}
async function form(){
 return p.evaluate(()=>{
   const ds=[...document.querySelectorAll('[role=dialog]')].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden');
   if(ds.length!==1)throw Error('预计一个可见表单');
   const d=ds[0];return {title:d.querySelector('.ant-modal-title')?.innerText,fields:[...d.querySelectorAll('input,textarea')].map(e=>[e.type,e.value,e.disabled]),close:[...d.querySelectorAll('button[aria-label=Close]')].map(e=>({type:e.type,disabled:e.disabled}))};
 });
}
async function close(title){
 const s=await form();
 if(s.title!==title||s.close.length!==1||s.close[0].type!=='button'||s.close[0].disabled)throw Error('关闭按钮未通过安全核对');
 await p.snapshot();await p.click('[role=dialog] button[type=button][aria-label=Close]',{label:'关闭未保存草稿'});await r.ready(p);await r.noDialog(p);
}
async function opener(){
 await r.noDialog(p);await p.snapshot();
 await p.click('xpath=//button[@type="button" and not(ancestor::*[@role="dialog"]) and normalize-space(.)="生成/排库位"]',{label:'打开计划草稿弹窗'});
 await r.ready(p);return form();
}
for(const [w,h] of [[1440,900],[1280,720],[390,844]]){
 await p.cdp('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});
 for(const side of ['inbound','outbound']){
  const route='/warehouse/'+side+'-plans',id='fixed-'+side+'-plan-'+w;
  await nav(route);
  const row=await p.evaluate(()=>{
   const list=[...document.querySelectorAll('.react-workspace tr[data-row-key]')];
   const row=list.find(e=>[...e.querySelectorAll('button')].some(b=>b.innerText.trim()==='查看详情'&&b.type==='button'&&!b.disabled));
   return row&&{key:row.getAttribute('data-row-key'),cells:[...row.querySelectorAll('td')].map(e=>e.innerText.trim())};
  });
  if(!row)throw Error('没有可查看的现有计划');
  const before=await capture(id+'-list');
  await p.snapshot();
  await p.click('xpath=//tr[@data-row-key='+JSON.stringify(row.key)+']//button[@type="button" and normalize-space(.)="查看详情"]',{label:'查看已有计划详情'});
  await r.ready(p);
  const detail=await state(),detailShot=await capture(id+'-detail');
  const detailCorrect=detail.url.endsWith('/'+row.key)&&detail.summary?.includes(row.cells[1])&&detail.summary?.includes(row.cells[3])&&detail.summary?.includes(row.cells[0]);
  rounds.push({id:id+'-view',scenario:'C08-正确对象',route,viewport:[w,h],result:detailCorrect?'通过':'失败',actual:'来源 '+row.cells[3]+'，状态 '+row.cells[1],row,detail,shots:[before,detailShot]});
  const table='.product-detail-panel table';
  await p.snapshot({scope:'full_page'});
  await p.hover(table,{label:'定位计划商品明细'});
  await r.ready(p);
  let end=await state();
  if(end.host?.max>1){
   const b=end.host.rect;
   const point=[Math.min(w-12,b.x+b.width/2),Math.min(h-25,Math.max(120,b.y+b.height/2))];
   await p.mouse.move(...point,{label:'定位明细表格'});
   await p.mouse.wheel(end.host.max+25,0,{label:'滚动到表格末列'});
   await r.ready(p);end=await state();
  }
  const tableShot=await capture(id+'-table-end');
  const visible=end.td&&end.th&&end.td.right<=w+2&&end.td.left>=-2&&end.td.bottom<=h+2&&end.th.top>=0&&(!end.host||end.host.left>=end.host.max-2)&&!end.overflow;
  rounds.push({id:id+'-table',scenario:'C07-详情表末列',route,viewport:[w,h],result:visible?'通过':'待复核',actual:`末列 ${end.thText||'未显示'}，末行位置 ${JSON.stringify(end.td)}`,end,shots:[tableShot]});
  await p.reload();await r.ready(p);
  const refreshed=await state(),refreshedShot=await capture(id+'-refreshed');
  await p.snapshot();
  await p.click('loc=role:button[name="返回列表"]',{label:'返回计划列表'});
  await r.ready(p);
  const returned=new URL(await p.url()).pathname===route;
  rounds.push({id:id+'-refresh',scenario:'A01-详情刷新及返回',route,viewport:[w,h],result:returned&&refreshed.url===detail.url&&refreshed.summary===detail.summary?'通过':'失败',actual:`详情刷新对象一致 ${refreshed.summary===detail.summary}，返回原列表 ${returned}`,shots:[detailShot,refreshedShot]});
  if(w===1440){
   const baseline=await opener(),input='[role=dialog] input#'+side+'-operator-name';
   await p.snapshot({scope:'full_page'});
   await p.fill(input,'UIQA 未保存经办人草稿');
   const draft=await form(),draftShot=await capture(id+'-draft');
   await close(baseline.title);
   const reopened=await opener(),reopenShot=await capture(id+'-reopened');
   const match=JSON.stringify(baseline.fields)===JSON.stringify(reopened.fields);
   await close(reopened.title);
   rounds.push({id:id+'-form',scenario:'D07-草稿退出重开',route,viewport:[w,h],result:match&&draft.fields.some(x=>x[1]==='UIQA 未保存经办人草稿')?'通过':'失败',actual:`已填写未保存草稿，重开默认字段一致 ${match}`,shots:[draftShot,reopenShot]});
  }
  await save();
  console.log(id,rounds.length);
 }
}
console.log((await p.snapshot()).slice(0,320));
