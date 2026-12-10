const p=(await taskSpace(13)).page('p1'),r=await import('/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261209/concentrated/readonly.mjs'),fs=await import('node:fs/promises'),out=[];
const tabs=['水单使用明细','银行水单汇总','货款支付情况','费用支付情况','报关回单催收','申报退税统计'];
const setDate=async(index,date)=>{for(const [part,name]of ['年','月','日'].entries()){const snap=await p.snapshot({scope:'full_page'});const refs=[...snap.matchAll(new RegExp(String.raw`spinbutton "${name}" \[ref=(\d+)`,'g'))];if(refs.length!==2||!refs[index])throw Error('Unexpected date segment set');await p.click('@'+refs[index][1]);await p.keyboard.type(date.split('-')[part])}await p.keyboard.press('Tab');await p.waitForFunction(({index,date})=>{const e=document.querySelectorAll('form[aria-label="财务报表筛选"] input[type=date]')[index];return e?.value===date&&e.getAttribute('value')===date},{index,date})};
async function cap(id){const x=await r.capture(p,id,out,'.finance-page');out.at(-1).requests=await p.evaluate(()=>performance.getEntriesByType('resource').map(e=>e.name).filter(s=>s.includes('/api/v1/finance/')).slice(-12));await fs.writeFile(r.dir+'/reports-current.json',JSON.stringify(out,null,2));return x}
async function tableEnd(){await r.scrollPage(p,'bottom');const n=await p.evaluate(()=>[...document.querySelectorAll('.finance-page *')].filter(e=>e.querySelector('table')&&e.scrollWidth>e.clientWidth+2&&['auto','scroll'].includes(getComputedStyle(e).overflowX)).length);for(let i=0;i<n;i++){const a=await p.evaluate(i=>{const e=[...document.querySelectorAll('.finance-page *')].filter(e=>e.querySelector('table')&&e.scrollWidth>e.clientWidth+2&&['auto','scroll'].includes(getComputedStyle(e).overflowX))[i],b=e.getBoundingClientRect();return{x:b.x+b.width/2,y:Math.max(100,Math.min(innerHeight-50,b.top+b.height/2)),dx:e.scrollWidth-e.clientWidth-e.scrollLeft}},i);await p.mouse.move(a.x,a.y);await p.mouse.wheel(a.dx,0);await r.ready(p)}}
async function pick(selector,label,id){await p.snapshot();await p.click(selector);await r.ready(p);await p.snapshot();await cap(id);await p.click('.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option-content:text-is('+JSON.stringify(label)+')');await r.ready(p)}
for(const[w,h]of[[1440,900],[1280,720],[390,844]]){
 await p.cdp('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});await r.navigate(p,'/finance/reports');await p.reload();await r.ready(p);
 for(let k=0;k<tabs.length;k++){
  const tab=tabs[k];await r.readButton(p,tab);await r.ready(p);if(tab==='报关回单催收'){await p.snapshot();await p.click('input[type=checkbox][aria-label="包含已登记"]');await r.readButton(p,'查询')}
  await r.scrollPage(p,'top');await cap('report-'+k+'-default-'+w);await tableEnd();await cap('report-'+k+'-end-'+w);
  if(k===4){
   if(await p.evaluate(()=>!!document.querySelector('input[placeholder="如 USD"]')))throw Error('Unsupported currency is still shown');
   await p.snapshot();await p.click('xpath=//label[contains(normalize-space(.),"催收状态")]//input');await r.ready(p);await p.snapshot();await cap('report-reminder-open-'+w);
   const label=await p.evaluate(()=>{const xs=[...document.querySelectorAll('.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option-content')].map(e=>e.innerText).filter(t=>t.includes('逾期'));if(xs.length!==1)throw Error('Unexpected reminder options');return xs[0]});await p.click('.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option-content:text-is('+JSON.stringify(label)+')');await r.readButton(p,'查询');
  }else{await p.fill('input[placeholder="如 USD"]','USD');await r.readButton(p,'查询');await cap('report-'+k+'-currency-'+w);await p.fill('input[placeholder="如 USD"]','ZZZ');await r.readButton(p,'查询')}
  const empty=await cap('report-'+k+'-empty-'+w);if(!empty.text.includes('没有匹配的结果'))throw Error('Missing filtered empty');await r.readButton(p,'清空筛选');await r.ready(p);await cap('report-'+k+'-cleared-'+w);

 }
 await setDate(0,'2026-11-12');await setDate(1,'2026-11-12');
 for(let k=0;k<tabs.length;k++){
  await r.readButton(p,tabs[k]);await r.ready(p);if(tabs[k]==='报关回单催收'&&!await p.evaluate(()=>document.querySelector('input[aria-label="包含已登记"]').checked)){await p.snapshot();await p.click('input[type=checkbox][aria-label="包含已登记"]')}
  await r.readButton(p,'查询');await cap('report-'+k+'-dates-'+w);
  const wait=p.waitForEvent('download',{timeout:30000});await p.snapshot();await p.click('loc=role:button[name="导出 CSV"]');const dl=await wait;await dl.saveAs(r.dir+'/exports/report-'+k+'-dates-'+w+'.csv');out.at(-1).download='exports/report-'+k+'-dates-'+w+'.csv';
 }
 for(const[k,label]of[[2,'已审批'],[3,'已审批'],[5,'已退税']]){await r.readButton(p,tabs[k]);await r.ready(p);await pick('input[aria-label="状态"]',label,'report-'+k+'-status-open-'+w);if(k===3)await pick('input[aria-label="费用类型"]','货代费','report-fee-type-open-'+w);await r.readButton(p,'查询');await cap('report-'+k+'-status-query-'+w)}
 await p.fill('input[placeholder="如 USD"]','ZZZ');await r.readButton(p,'查询');await r.readButton(p,'清空筛选');await r.ready(p);await cap('report-all-reset-'+w);
}
await fs.writeFile(r.dir+'/reports.json',JSON.stringify(out,null,2));console.log({records:out.length});console.log((await p.snapshot()).slice(-200));
