const fs = await import('node:fs/promises');
const { default: assert } = await import('node:assert/strict');
const base = '/Users/dev/Documents/新裴贸易/docs/uiqa';
const dir = base + '/UIQA-20261214/interaction-500/有效期复验';
const { ready, menu, noDialog } = await import(base + '/UIQA-20261209/read-only-session.mjs');
const spaceName = '新裴贸易 三批验收续检';
const entry = (await listTaskSpaces()).find(x => x.name === spaceName);
const task = entry?.ownership === 'user' ? await claimTaskSpace(spaceName) : await useTaskSpace(spaceName);
const page = task.page('p1');
const views = [[1440,900],[1280,720],[390,844]];
const route = '/finance/tax';
const code = 'VD-DZAUMQ';
const date = '2026-12-12';
const results = [];

async function click(q, label) {
  await page.snapshot({ scope:'full_page' });
  await page.click(q, { label });
  await ready(page);
}

async function resize([width,height]) {
  await page.cdp('Emulation.setDeviceMetricsOverride', {width,height,deviceScaleFactor:1,mobile:false});
  await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(true)))));
  await ready(page);
}

async function navigate() {
  await noDialog(page);
  if (new URL(await page.url()).pathname === route) return;
  await menu(page);
  const link = 'aside a[href="/finance/tax"]';
  const groups = await page.evaluate(link => {
    const labels = [];
    for (let e = document.querySelector(link)?.parentElement; e; e = e.parentElement) {
      if (e.tagName === 'DETAILS' && !e.open) {
        labels.unshift(e.querySelector(':scope > summary').textContent.trim());
      }
    }
    return labels;
  },link);
  for (const name of groups) {
    await click('xpath=//aside//summary[normalize-space(.)=' + JSON.stringify(name) + ']', '展开核销退税所在菜单');
  }
  await menu(page);
  await click(link,'进入核销退税列表');
  assert.equal(new URL(await page.url()).pathname,route);
}

function measure(code) {
  const cell = [...document.querySelectorAll('.react-workspace tbody td.finance-tax-valid-until')].find(e =>
    e.getClientRects().length && e.closest('tr').querySelector('td')?.innerText.trim() === code);
  if (!cell) throw Error('未找到目标核销单有效期');
  const host = cell.closest('.ant-table-content,.ant-table-body');
  const table = cell.closest('.ant-table-wrapper');
  const last = cell.closest('tr').lastElementChild;
  const pane = e => {
    const r = e.getBoundingClientRect();
    return {left:r.left, top:r.top, right:r.right, bottom:r.bottom, width:r.width, height:r.height};
  };
  const textBounds = e => {
    const r = document.createRange();
    r.selectNodeContents(e);
    return [...r.getClientRects()].filter(x => x.width && x.height).map(x => ({
      left:x.left,top:x.top,right:x.right,bottom:x.bottom,
    }));
  };
  const pager = table.querySelector('.ant-pagination');
  const text = textBounds(cell);
  const tailText = textBounds(last);
  return {
    view:[innerWidth,innerHeight], route:location.pathname, code,
    value:cell.innerText.trim(), style:getComputedStyle(cell).whiteSpace, lines:[...new Set(text.map(x => Math.round(x.top)))],
    text, cell:pane(cell), last:pane(last), lastText:last.innerText.trim(), tailText, host:pane(host),
    offset:host.scrollLeft, max:host.scrollWidth-host.clientWidth, page:document.documentElement.scrollWidth,
    pager:pager?{text:pager.innerText.trim(),box:pane(pager)}:null,
  };
}

async function wheel(x,y,dx,dy,label) {
  await page.mouse.move(Math.round(x),Math.round(y),{label});
  await page.mouse.wheel(dx,dy,{label});
  await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(true)))));
  await ready(page);
}

async function screenshot(name) {
  const shot = 'screenshots/' + name + '.png';
  await page.screenshot({path:dir+'/'+shot});
  return shot;
}

await fs.mkdir(dir+'/screenshots',{recursive:true});
await page.cdp('Page.bringToFront');
await page.reload();await ready(page);
const build = await page.evaluate(() => [...document.scripts].map(s => s.src).find(s => s.includes('/assets/index-'))?.split('/').at(-1));
assert.ok(build && build!=='index-DnV-oDtP.js','需要确认 8080 已加载修复构建');
await resize(views[0]);await navigate();
for (const view of views) {
  const row={view,build};
  const [w,h]=view;
  try {
    await resize(view);
    let state=await page.evaluate(measure,code);
    assert.equal(state.value,date);
    assert.deepEqual(state.view,view);
    assert.equal(state.lines.length,1,'有效期应完整显示在一行');
    assert.equal(state.style,'nowrap');
    assert.ok(state.text.every(r => r.left>=state.cell.left && r.right<=state.cell.right),'日期文字应留在有效期单元格内');
    if (state.host.bottom>h-100 || state.host.top<75) {
      await wheel(w-23,Math.round(h*.72),0,Math.round(state.host.bottom-h*.7),'滚动到核销单列表行');
      state=await page.evaluate(measure,code);
    }
    row.initial=state;
    if (state.max>2) {
      const x=(state.host.left+state.host.right)/2;
      const y=Math.min(h-14,Math.max(84,state.host.top+state.host.height*.55));
      await wheel(x,y,Math.max(0,state.text[0].right-state.host.right+32),0,'向右滑动显示有效期');
      await page.waitForFunction(code=>{
        const c=[...document.querySelectorAll('.finance-tax-valid-until')].find(e=>e.closest('tr')?.querySelector('td')?.innerText.trim()===code);
        const r=c.getBoundingClientRect(),b=c.closest('.ant-table-content').getBoundingClientRect();
        return r.left>=b.left-1&&r.right<=b.right+1;
      },code,{timeout:2500});
    }
    row.expiry=await page.evaluate(measure,code);
    assert.ok(row.expiry.cell.top>=64&&row.expiry.cell.bottom<=h,'有效期单元格完整进入视口');
    assert.ok(row.expiry.cell.left>=row.expiry.host.left-1&&row.expiry.cell.right<=row.expiry.host.right+1);
    assert.equal(row.expiry.lines.length,1);
    row.shot=await screenshot('valid-until-'+w);
    if (row.expiry.max>2) {
      const x=(row.expiry.host.left+row.expiry.host.right)/2;
      const y=Math.min(h-14,Math.max(84,row.expiry.host.top+row.expiry.host.height*.55));
      await wheel(x,y,row.expiry.max-row.expiry.offset+80,0,'横滑到核销单末列');
      await page.waitForFunction(code=>{
        const c=[...document.querySelectorAll('.finance-tax-valid-until')].find(e=>e.closest('tr')?.querySelector('td')?.innerText.trim()===code);
        const e=c.closest('.ant-table-content');
        return e.scrollLeft+2>=e.scrollWidth-e.clientWidth;
      },code,{timeout:2500});
    }
    row.tail=await page.evaluate(measure,code);
    assert.equal(row.tail.page,w,'仅表格容器横向滚动');
    assert.ok(row.tail.last.left>=row.tail.host.left-1&&row.tail.last.right<=row.tail.host.right+1,'末列完整可达');
    assert.match(row.tail.lastText,/USD\s+10\.00/);
    assert.ok(row.tail.pager?.text.includes('1'));
    assert.ok(row.tail.pager.box.top>=64&&row.tail.pager.box.bottom<=h,'分页完整可达');
    row.tailShot=await screenshot('table-end-'+w);
    row.result='通过';
  } catch(e) { row.result='失败'; row.error=String(e); }
  results.push(row);
  await fs.writeFile(dir+'/复验记录.json',JSON.stringify(results,null,2)+'\n');
  console.log(w,row.result,row.error||{offset:row.expiry.offset,max:row.tail.max});
}
await page.cdp('Emulation.clearDeviceMetricsOverride');
assert.ok(results.length===3&&results.every(x=>x.result==='通过'));
