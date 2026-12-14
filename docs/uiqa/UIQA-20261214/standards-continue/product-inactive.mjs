const space=await useTaskSpace('新裴贸易 三批验收续检');
const page=space.page('p1');
const fs=await import('node:fs/promises');
const base='/Users/dev/Documents/新裴贸易/docs/uiqa';
const dir=base+'/UIQA-20261214/standards-continue';
const {menu,ready,readButton}=await import(base+'/UIQA-20261209/read-only-session.mjs');
const route='/masterdata/products', link='aside a[href="'+route+'"]';
const expected='UIQA-20261117-05-P02';
const records=[];
async function navigate(){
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
  await menu(page); await page.snapshot();
  await page.click(link);
  await page.waitForURL('http://localhost:8080'+route);
  await ready(page);
}
await page.cdp('Page.bringToFront');
for(const [width,height] of [[1440,900],[1280,720],[390,844]]){
  const result={route,viewport:[width,height]};
  try{
    await page.cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
    await navigate();
    await page.click('input[role=combobox][aria-label="状态筛选"]',{label:'打开商品状态筛选'});
    await ready(page); await page.snapshot();
    await page.click('.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option[title="停用"]',{label:'选择停用商品'});
    await ready(page); await page.snapshot();
    const query=await page.evaluate(()=>[...document.querySelectorAll('form.inline-filters button[type="submit"]')].filter(e=>e.getClientRects().length&&!e.disabled).map(e=>[e.getAttribute('aria-label'),e.title]));
    if(query.length!==1 || !query[0].includes('查询商品'))throw Error('查询入口未匹配');
    await page.click('form.inline-filters button[type="submit"]',{label:'查询停用商品'});
    await ready(page);
    await page.waitForFunction(code=>[...document.querySelectorAll('tr[data-row-key]')].some(row=>row.innerText.includes(code)),expected,{timeout:3500});
    const row=await page.evaluate(code=>{
      const rows=[...document.querySelectorAll('tr[data-row-key]')].filter(r=>[...r.cells].some(c=>c.innerText===code));
      if(rows.length!==1||![...rows[0].cells].some(c=>c.innerText==='停用'))return null;
      return {key:rows[0].getAttribute('data-row-key'),text:rows[0].innerText};
    },expected);
    if(!row)throw Error('没有唯一匹配的停用商品');
    result.row=row;
    const selector='xpath=//tr[@data-row-key='+JSON.stringify(row.key)+']//button[@type="button" and normalize-space(.)="查看详情"]';
    await page.snapshot();
    await page.click(selector,{label:'打开该停用商品的现有详情'});
    await ready(page);
    result.detail=await page.evaluate(code=>({url:location.href,hasCode:document.querySelector('.react-workspace')?.innerText.includes(code)}),expected);
    result.shot='screenshots/masterdata-products-'+width+'-inactive-detail.png';
    await page.screenshot({path:dir+'/'+result.shot});
  }catch(error){result.error=String(error);}
  records.push(result);
  await fs.writeFile(dir+'/停用商品详情.json',JSON.stringify(records,null,2)+'\n');
  console.log(width,result.error||result.detail);
}
