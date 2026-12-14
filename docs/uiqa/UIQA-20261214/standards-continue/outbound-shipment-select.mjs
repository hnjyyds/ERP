const space=await useTaskSpace('新裴贸易 三批验收续检');
const page=space.page('p1');
const fs=await import('node:fs/promises');
const base='/Users/dev/Documents/新裴贸易/docs/uiqa';
const dir=base+'/UIQA-20261214/standards-continue';
const {menu,ready,noDialog}=await import(base+'/UIQA-20261209/read-only-session.mjs');
const route='/warehouse/outbound-plans', link='aside a[href="'+route+'"]';
const target='#outbound-plan-shipment-id';
const records=[];
async function shot(key){
  const path='screenshots/'+key+'.png';
  await page.screenshot({path:dir+'/'+path});
  return path;
}
function state(){
  const input=document.querySelector('#outbound-plan-shipment-id');
  const widget=input.closest('.ant-select');
  const label=widget.closest('label');
  const rect=e=>e.getBoundingClientRect().toJSON();
  const observe=e=>e&&{rect:rect(e), scrollWidth:e.scrollWidth, clientWidth:e.clientWidth,
    overflow:getComputedStyle(e).overflowX, minWidth:getComputedStyle(e).minWidth};
  const range=document.createRange();
  const content=widget.querySelector('.ant-select-content');
  const arrow=widget.querySelector('.ant-select-suffix,.ant-select-arrow');
  const clip=[];
  for(let e=widget.parentElement;e;e=e.parentElement){
    const css=getComputedStyle(e);
    if(css.overflowX!=='visible' && css.overflowX!=='clip')clip.push({type:e.className,...observe(e)});
  }
  const popup=[...document.querySelectorAll('.ant-select-dropdown')].find(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden');
  if(content)range.selectNodeContents(content);
  return {size:[innerWidth,innerHeight],label:label?.innerText,widget:observe(widget),field:observe(label),
    content:observe(content),textBounds:content&&range.getBoundingClientRect().toJSON(),
    contentTitle:content?.getAttribute('title'),arrow:observe(arrow),clip,
    popup:popup&&{...observe(popup),options:[...popup.querySelectorAll('[title]')].map(e=>({text:e.innerText,title:e.title,rect:rect(e)}))}};
}
await page.cdp('Page.bringToFront');
for(const [width,height,attempt] of [[1280,720,1],[390,844,1],[390,844,2]]){
  const result={route,viewport:[width,height],attempt};
  try{
    await page.cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
    await ready(page); await menu(page);
    const sections=await page.evaluate(link=>{
      const labels=[];
      for(let e=document.querySelector(link)?.parentElement;e;e=e.parentElement){
        if(e.tagName==='DETAILS'&&!e.open)labels.unshift(e.querySelector(':scope > summary').textContent.trim());
      }
      return labels;
    },link);
    for(const name of sections){
      await page.snapshot();
      await page.click('xpath=//aside//summary[normalize-space(.)='+JSON.stringify(name)+']');
      await ready(page);
    }
    await menu(page);await page.snapshot();await page.click(link);await ready(page);await noDialog(page);
    await page.snapshot();
    await page.click('xpath=//section[contains(@class,"react-workspace")]//button[@type="button" and normalize-space(.)="生成/排库位"]');
    await ready(page);
    result.selected=await page.evaluate(state);
    result.selectionShot=await shot('outbound-plan-source-'+width+'-'+attempt+'-selection');
    await page.snapshot();
    await page.click(target);
    await ready(page);
    result.opened=await page.evaluate(state);
    result.popupShot=await shot('outbound-plan-source-'+width+'-'+attempt+'-popup');
  }catch(error){result.error=String(error);}
  await page.keyboard.press('Escape');
  await ready(page);
  if(await page.evaluate(()=>!!document.querySelector('[role=dialog] button[type=button][aria-label=Close]')?.getClientRects().length)){
    await page.snapshot();
    await page.click('[role=dialog] button[type=button][aria-label=Close]');
    await ready(page);await noDialog(page);
  }
  records.push(result);
  await fs.writeFile(dir+'/出库计划下拉复现.json',JSON.stringify(records,null,2)+'\n');
  console.log(result.viewport,attempt,result.error||{label:result.selected?.label,popup:result.opened?.popup?.rect});
}
