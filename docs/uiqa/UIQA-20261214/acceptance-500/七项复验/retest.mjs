const fs = await import('node:fs/promises');
const { default: assert } = await import('node:assert/strict');
const base = '/Users/dev/Documents/新裴贸易/docs/uiqa';
const dir = base + '/UIQA-20261214/acceptance-500/七项复验';
const { ready, menu, noDialog } = await import(base + '/UIQA-20261209/read-only-session.mjs');
const taskName = '新裴贸易 三批验收续检';
const current = (await listTaskSpaces()).find(space => space.name === taskName);
const task = current?.ownership === 'user' ? await claimTaskSpace(taskName) : await useTaskSpace(taskName);
const page = task.page('p1');
const sizes = [[1440, 900], [1280, 720], [390, 844]];
const cases = [
  { route: '/masterdata/suppliers', issue: 'Q1207-39', code: 'UIQA-20261117-05-S01', label: '主要联系人' },
  { route: '/masterdata/customers', issue: 'Q1207-39', code: 'UIQA-20261117-05-C01', label: '主要联系人' },
  { route: '/masterdata/partners', issue: 'Q1207-39', code: 'UIQA-20261117-05-B01', label: '主要联系人' },
  { route: '/masterdata/document-parties', issue: 'Q1207-39', code: 'UIQA-20261117-05-DP01', label: '默认' },
  { route: '/warehouse/stocktakes', issue: 'Q1207-40', label: '实盘数', selector: '[role=dialog] input[placeholder="实盘数"]', pseudo: '::placeholder' },
  { route: '/finance/settlement', issue: 'Q1207-41', code: 'FS-PT3G9T', status: '已锁定' },
  { route: '/organization/users', issue: 'Q1207-42', label: '暂无英文名称或单证抬头', selector: '.organization-company-identity small' },
];
const results = [];

async function resize([width, height]) {
  await page.cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor:1, mobile:false });
  await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(true)))));
  await ready(page);
}

async function click(selector, label) {
  await page.snapshot({ scope:'full_page' });
  await page.click(selector, { label });
  await ready(page);
}

async function enter(route) {
  await ready(page);
  await noDialog(page);
  if (new URL(await page.url()).pathname === route) return;
  await menu(page);
  const selector = 'aside a[href=' + JSON.stringify(route) + ']';
  const groups = await page.evaluate(q => {
    const labels = [];
    for (let e = document.querySelector(q)?.parentElement; e; e = e.parentElement) {
      if (e.tagName === 'DETAILS' && !e.open) {
        labels.unshift(e.querySelector(':scope > summary').textContent.trim());
      }
    }
    return labels;
  }, selector);
  for (const name of groups) {
    await click('xpath=//aside//summary[normalize-space(.)=' + JSON.stringify(name) + ']', '展开业务菜单分组');
  }
  await menu(page);
  await click(selector, '打开验收问题所在页面');
  assert.equal(new URL(await page.url()).pathname, route);
}

async function photo(name) {
  const shot = 'screenshots/' + name + '.png';
  await page.screenshot({ path:dir + '/' + shot });
  return shot;
}

function colors({ label, selector, pseudo }) {
  const nodes = [...document.querySelectorAll(selector || '.ant-tag')];
  const node = nodes.find(e => e.getClientRects().length && (pseudo ? e.placeholder : e.innerText.trim()) === label);
  if (!node) return null;
  const context = document.createElement('canvas').getContext('2d', { willReadFrequently:true });
  function rgba(value) {
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = value;
    context.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
  }
  const composite = (a, b) => [0,1,2].map(i => a[i] * a[3] + b[i] * (1 - a[3]));
  const layers = [];
  let opacity = 1;
  for (let e = node; e; e = e.parentElement) {
    const s = getComputedStyle(e);
    if (s.backgroundImage !== 'none') return null;
    opacity *= Number(s.opacity);
    const background = rgba(s.backgroundColor);
    layers.push(background);
    if (background[3] >= 0.999) break;
  }
  const background = layers.reverse().reduce((under, over) => composite(over, under), [255,255,255]);
  const style = getComputedStyle(node, pseudo || null);
  const foreground = rgba(style.color);
  foreground[3] *= opacity * (pseudo ? Number(style.opacity) : 1);
  const visibleColor = composite(foreground, background);
  const luminance = rgb => rgb.reduce((value, channel, i) => {
    const c = channel / 255;
    return value + [0.2126, 0.7152, 0.0722][i] * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  }, 0);
  const a = luminance(background);
  const b = luminance(visibleColor);
  const rect = node.getBoundingClientRect();
  return {
    label, foreground:style.color, background:background.map(Math.round), opacity:foreground[3],
    ratio:Math.round((Math.max(a,b) + 0.05) / (Math.min(a,b) + 0.05) * 100) / 100,
    disabled:!!node.closest('[disabled],[aria-disabled=true],.ant-input-number-disabled'),
    viewport:[innerWidth,innerHeight],
    rect:{ left:rect.left, top:rect.top, right:rect.right, bottom:rect.bottom },
  };
}

await fs.mkdir(dir + '/screenshots', { recursive:true });
await page.cdp('Page.bringToFront');
await page.reload();
await ready(page);
const build = await page.evaluate(() => [...document.scripts].find(s => s.src.includes('/assets/index-'))?.src.split('/').at(-1));
assert.ok(build && build !== 'index-BwXFwN9I.js', '须在新部署构建上复测');
for (const item of cases) {
  const result = { route:item.route, code:item.code, issue:item.issue, build, views:[] };
  const slug = item.route.slice(1).replaceAll('/', '-');
  try {
    await resize(sizes[0]);
    await enter(item.route);
    if (item.status) {
      const matched = await page.evaluate(code => {
        const table = document.querySelector('.react-workspace .ant-table-wrapper');
        const row = [...table.querySelectorAll('tr[data-row-key]')].find(r => r.cells[0]?.innerText.trim() === code);
        return row && { key:row.getAttribute('data-row-key'), text:row.innerText };
      }, item.code);
      assert.ok(matched?.text.includes(item.status));
      result.list = matched.text;
      result.listShot = await photo(slug + '-list-1440');
      await click('xpath=(//tr[@data-row-key=' + JSON.stringify(matched.key) + '][td[1][normalize-space(.)=' + JSON.stringify(item.code) + ']]/td[1])[1]', '打开现有已锁定结算单');
      assert.ok((await page.url()).includes(item.route + '/' + matched.key));
    } else if (item.code) {
      await click('xpath=//tr[.//td[normalize-space(.)=' + JSON.stringify(item.code) + ']]//button[@type="button" and normalize-space(.)="查看详情"]', '查看原有业务记录');
    } else if (item.pseudo) {
      await click('xpath=//section[contains(@class,"react-workspace")]//button[@type="button" and normalize-space(.)="新建盘点单"]', '打开未提交的盘点表单');
    }
    for (const size of sizes) {
      await resize(size);
      let measurement;
      if (item.status) {
        measurement = await page.evaluate(() => {
          const summary = document.querySelector('.finance-settlement-descriptions');
          return {
            viewport:[innerWidth,innerHeight],
            summary:summary?.innerText.replace(/\s+/g,' ').trim(),
            status:summary?.querySelector('.ant-tag')?.innerText.trim(),
          };
        });
        assert.equal(measurement.status, item.status);
        assert.ok(measurement.summary.includes(item.code) && measurement.summary.includes('状态'));
      } else {
        const selector = item.selector || 'xpath=//span[contains(@class,"ant-tag") and normalize-space(.)=' + JSON.stringify(item.label) + ']';
        await page.snapshot({ scope:'full_page' });
        await page.hover(selector, { label:'定位待复测的文字' });
        await ready(page);
        measurement = await page.evaluate(colors, item);
        if (measurement?.rect.bottom > size[1] - 12) {
          await page.mouse.move(
            Math.round((measurement.rect.left + measurement.rect.right) / 2),
            Math.min(size[1] - 8, Math.round(measurement.rect.top + 6)),
            { label:'将验收文字滚入视口' },
          );
          await page.mouse.wheel(0, Math.ceil(measurement.rect.bottom - size[1] + 150), {
            label:'显示完整的测量控件',
          });
          await page.waitForFunction(selector => {
            const rect = document.querySelector(selector)?.getBoundingClientRect();
            return rect && rect.top >= 0 && rect.bottom < innerHeight - 8;
          }, item.selector, {timeout:2800});
          await ready(page);
          measurement = await page.evaluate(colors, item);
        }
        assert.ok(measurement && !measurement.disabled && measurement.ratio >= 4.5, JSON.stringify(measurement));
        assert.ok(measurement.rect.top >= 0 && measurement.rect.bottom <= size[1], '目标文字必须完整进入截图');
      }
      assert.deepEqual(measurement.viewport, size);
      result.views.push({ ...measurement, shot:await photo(slug + '-' + size[0]) });
    }
    if (item.pseudo) {
      await page.keyboard.press('Escape');
      await page.waitForSelector('[role=dialog]', {state:'hidden'});
      await ready(page);
      await noDialog(page);
    }
    result.result = '通过';
  } catch(error) {
    result.result = '失败';
    result.error = String(error);
    if (new URL(await page.url()).pathname === '/login') throw error;
    await page.reload();
    await ready(page);
  }
  results.push(result);
  await fs.writeFile(dir + '/复验记录.json', JSON.stringify(results,null,2) + '\n');
  console.log(item.route, result.result, result.views.map(x => x.ratio ?? x.status), result.error || '');
}
await page.cdp('Emulation.clearDeviceMetricsOverride');
assert.ok(results.length === 7 && results.every(r => r.result === '通过' && r.views.length === 3));
