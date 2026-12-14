const task = await useTaskSpace('新裴贸易 三批验收续检');
const page = task.page('p1');
const fs = await import('node:fs/promises');
const { ready, menu } = await import('/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261209/read-only-session.mjs');
const folder = '/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261214/norm-500/finance-retest';
const samples = [
  { route: '/finance/fees', title: '费用类型', code: 'QA261112-FEE01', value: '货代费', companion: '未付', slug: 'fees-invoice' },
  { route: '/finance/fees', title: '费用类型', code: 'QA261112-FEE01', value: '货代费', companion: '已付费', slug: 'fees-payable' },
  { route: '/finance/tax', title: '业务员', code: 'VD-DZAUMQ', value: '-', companion: '核销编号', slug: 'tax-usage' },
  { route: '/finance/misc', title: '分类', code: 'MFA-SN2JDU', value: '其他杂费', companion: '分摊单号', slug: 'misc-allocation' },
  { route: '/finance/receipts', title: '性质', code: 'BR-MWYV53', value: '普通收款' },
  { route: '/finance/misc', title: '默认分摊', code: 'QA261112-MISC01', value: '手工分摊' },
  { route: '/finance/port-data', title: '进出口', code: 'QA261112-CD01', value: '出口' },
  { route: '/finance/port-data', title: '记录数', code: 'QA261112-PORT01', value: '1', slug: 'port-batches' },
];

async function navigate(route) {
  await menu(page);
  const selector = 'aside a[href='+JSON.stringify(route)+']';
  const groups = await page.evaluate(selector => {
    const link = document.querySelector(selector);
    if (!link) throw Error('菜单链接未找到');
    const result = [];
    for (let node = link.parentElement; node; node = node.parentElement) {
      if (node.tagName === 'DETAILS' && !node.open) {
        result.unshift(node.querySelector(':scope > summary').textContent.trim());
      }
    }
    return result;
  }, selector);
  for (const group of groups) {
    await page.snapshot();
    await page.click('xpath=//aside//summary[normalize-space(.)='+JSON.stringify(group)+']', { label: '展开财务菜单' });
    await ready(page);
  }
  await menu(page);
  await page.snapshot();
  await page.click(selector, { label: '打开财务列表' });
  await ready(page);
}

async function measure(sample) {
  return page.evaluate(sample => {
    const head = [...document.querySelectorAll('.react-workspace th')].find(e =>
      e.innerText.trim()===sample.title &&
      (!sample.companion || [...e.closest('table').querySelectorAll('th')].some(th=>th.innerText.trim()===sample.companion))
    );
    if (!head) throw Error('未找到原表头');
    const table = head.closest('table');
    const slot = table.closest('.ant-table-content');
    if (!slot) throw Error('表格没有局部滚动容器');
    const row = [...table.querySelectorAll('tbody tr[data-row-key]')].find(e => e.cells[0]?.innerText.trim()===sample.code);
    if (!row) throw Error('未找到原单据 '+sample.code);
    const cell = row.cells[head.cellIndex];
    const rect = e => e.getBoundingClientRect().toJSON();
    const lineCount = e => {
      const range = document.createRange();
      range.selectNodeContents(e);
      return new Set([...range.getClientRects()].filter(r => r.width>0).map(r => Math.round(r.y))).size;
    };
    const last = table.querySelector('thead tr').lastElementChild;
    return {
      url: location.href,
      build: [...document.scripts].map(e => e.src).filter(Boolean),
      viewport: [innerWidth, innerHeight],
      pageWidth: document.documentElement.scrollWidth,
      header: { text: head.innerText, rect: rect(head), lines: lineCount(head) },
      value: { text: cell.innerText, rect: rect(cell), lines: lineCount(cell) },
      end: { text: last.innerText, rect: rect(last), rowText: row.lastElementChild.innerText },
      slot: { rect: rect(slot), left: slot.scrollLeft, max: slot.scrollWidth-slot.clientWidth }
    };
  }, sample);
}

async function wheel(delta, data) {
  const box = data.slot.rect;
  const [w,h] = data.viewport;
  await page.mouse.move(Math.min(w-18,box.x+box.width*.45),Math.min(h-22,Math.max(120,box.y+43)), { label: '定位财务表格滚动区' });
  await page.mouse.wheel(delta,0,{ label: '横向滚动财务表格' });
  await ready(page);
}

const verdicts = [];
for (const [width,height] of [[1440,900],[1280,720],[390,844]]) {
  await page.cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
  for (const sample of samples) {
    await navigate(sample.route);
    await page.snapshot({scope:'full_page'});
    const current = await measure(sample);
    if(current.slot.rect.top < 100 || current.slot.rect.top > height-170){
      await page.mouse.move(width-18,height/2,{label:'定位财务页面滚动区'});
      await page.mouse.wheel(0,current.slot.rect.top-125,{label:'定位原问题表格'});
      await ready(page);
    }
    let value = await measure(sample);
    const desired = value.header.rect.left - value.slot.rect.left - 12;
    if (value.slot.max>2 && value.header.rect.right>value.slot.rect.right+1) {
      await wheel(Math.min(value.slot.max,desired),value);
      value = await measure(sample);
    }
    const slug = (sample.slug ?? sample.route.split('/').at(-1))+'-'+width;
    const headerShot = 'screenshots/'+slug+'-label.png';
    await page.screenshot({path:folder+'/'+headerShot});

    if (value.slot.max-value.slot.left>2) await wheel(value.slot.max-value.slot.left+20,value);
    const end = await measure(sample);
    const endShot = 'screenshots/'+slug+'-last.png';
    await page.screenshot({path:folder+'/'+endShot});
    const passed = value.header.lines===1 && value.value.lines===1 &&
      value.value.text.trim()===sample.value &&
      value.header.rect.left>=value.slot.rect.left-2 &&
      value.header.rect.right<=value.slot.rect.right+2 &&
      value.value.rect.bottom<=height+2 &&
      end.slot.left>=end.slot.max-2 && end.end.rect.right<=end.slot.rect.right+2 &&
      value.pageWidth<=width+1 && end.pageWidth<=width+1;
    verdicts.push({sample,beforeScroll:value,afterScroll:end,passed,shots:[headerShot,endShot]});
    await fs.writeFile(folder+'/复验记录.json',JSON.stringify(verdicts,null,2)+'\n');
    console.log(slug,passed,'name',value.header.lines,'value',value.value.text,value.value.lines,'end',end.slot.left,end.slot.max);
  }
}
console.log((await page.snapshot()).slice(0,350));
