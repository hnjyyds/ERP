const space = await useTaskSpace('新裴贸易 三批验收续检');
const page = space.page('p1');
const fs = await import('node:fs/promises');
const base = '/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261214';
const dir = base + '/standards-continue';
const { ready, menu } = await import(base + '/../UIQA-20261209/read-only-session.mjs');
const file = dir + '/口岸表单滚动.json';
const results = await fs.readFile(file, 'utf8').then(JSON.parse, () => []);
const form = '.react-workspace form.record-form';
const fields = form + ' input,' + form + ' select,' + form + ' [role=combobox],' + form + ' button[type=submit],' + form + ' .form-divider';
async function screenshot(name) {
  const path = 'screenshots/' + name + '.png';
  await page.screenshot({path: dir + '/' + path});
  return path;
}
await page.cdp('Page.bringToFront');
for (const [width, height] of [[1440, 900], [1280, 720], [390, 844]]) {
  const previous=results.findIndex(x => x.viewport[0]===width);
  if (previous>=0 && !results[previous].error) continue;
  if (previous>=0) results.splice(previous,1);
  const result = {route:'/finance/port-data', viewport:[width,height], controls:[]};
  try {
    await page.cdp('Emulation.setDeviceMetricsOverride', {width,height,deviceScaleFactor:1,mobile:false});
    await ready(page);
    await menu(page);
    const link='aside a[href="/finance/port-data"]';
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
    await menu(page);
    await page.snapshot();
    await page.click(link, {label:'打开口岸数据'});
    await ready(page);
    if (new URL(await page.url()).pathname !== result.route) throw new Error('入口未进入口岸数据');
    const initial = await page.evaluate(({form,fields}) => {
      const forms = document.querySelectorAll(form);
      return {formCount:forms.length, viewport:[innerWidth,innerHeight],
        bundle:[...document.scripts].map(s => s.src), count:document.querySelectorAll(fields).length};
    }, {form,fields});
    result.initial = initial;
    if (initial.formCount !== 1 || initial.count !== 11) throw new Error('内嵌表单清单与实际控件不一致');
    for (let i=0; i<initial.count; i++) {
      const y=await page.evaluate(({fields,i})=>{
        const r=document.querySelectorAll(fields)[i].getBoundingClientRect();
        return r.top+r.height/2;
      }, {fields,i});
      if (y<135 || y>height-70) {
        await page.mouse.move(width-24,Math.floor(height/2),{label:'定位页面滚动区域'});
        await page.mouse.wheel(0,y-height/2,{label:'滚动到内嵌表单控件中部'});
        await ready(page);
      }
      await page.snapshot();
      await page.hover('css=:is(' + fields + ') >> nth=' + i, {label:'安全滚动到口岸表单控件'});
      await ready(page);
      const state = await page.evaluate(({fields,i}) => {
        const e = document.querySelectorAll(fields)[i];
        const b=e.getBoundingClientRect();
        const x=b.left+b.width/2,y=b.top+b.height/2;
        const hit=document.elementFromPoint(x,y);
        return {label:e.closest('label')?.innerText || e.innerText || e.getAttribute('aria-label') || e.placeholder,
          type:e.type || e.getAttribute('role') || e.tagName, value:e.value,
          bounds:b.toJSON(), scrollY, visible:b.left>=0 && b.top>=0 && b.right<=innerWidth && b.bottom<=innerHeight &&
            !!(hit && (e.contains(hit) || hit === e || e.closest('.ant-select')?.contains(hit)))};
      }, {fields,i});
      result.controls.push(state);
      if ([0,10].includes(i) || !state.visible) {
        try { state.shot=await screenshot('finance-port-data-' + width + '-form-field-' + i); }
        catch (error) { state.screenshotError=String(error); await ready(page); }
      }
    }
  } catch (error) {
    result.error=String(error);
  }
  results.push(result);
  await fs.writeFile(file, JSON.stringify(results,null,2)+'\n');
  console.log(width,result.controls.length,result.error || result.controls.every(x => x.visible));
}
