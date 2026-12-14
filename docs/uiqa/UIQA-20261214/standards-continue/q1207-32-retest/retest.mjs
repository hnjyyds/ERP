const { mkdir, writeFile } = await import('node:fs/promises');
const { default: assert } = await import('node:assert/strict');
const base = '/Users/dev/Documents/新裴贸易/docs/uiqa';
const directory = base + '/UIQA-20261214/standards-continue/q1207-32-retest';
const { menu, ready, noDialog } = await import(base + '/UIQA-20261209/read-only-session.mjs');
const space = await useTaskSpace('新裴贸易 三批验收续检');
const page = space.page('p1');
const route = '/warehouse/outbound-plans';
const link = 'aside a[href="' + route + '"]';
const opener = 'xpath=//section[contains(@class,"react-workspace")]//button[@type="button" and normalize-space(.)="生成/排库位"]';
const field = '#outbound-plan-shipment-id';
const choice = '.outbound-plan-shipment-popup .ant-select-item-option-content';
const shipment = 'SP-DAEPEG / QA261112 测试客户 / 2026-11-25';
const results = [];

async function screenshot(key) {
  const filename = 'screenshots/' + key + '.png';
  await page.screenshot({ path: directory + '/' + filename });
  return filename;
}

function observe() {
  const input = document.querySelector('#outbound-plan-shipment-id');
  const modal = input.closest('.workflow-modal-content');
  const dialog = input.closest('[role=dialog]');
  const select = input.closest('.ant-select');
  const label = select.querySelector('.ant-select-content');
  const arrow = select.querySelector('.ant-select-suffix');
  const panel = [...document.querySelectorAll('.outbound-plan-shipment-popup')].find(el =>
    el.getClientRects().length && getComputedStyle(el).visibility === 'visible');
  const rect = el => el.getBoundingClientRect().toJSON();
  const textRects = el => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return [...range.getClientRects()].filter(x => x.width && x.height).map(x => x.toJSON());
  };
  const hit = el => {
    const b = rect(el);
    return el.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2));
  };
  const children = panel && [...panel.querySelectorAll('.ant-select-item-option-content')];
  return {
    viewport: [innerWidth, innerHeight],
    label: label.innerText.trim().replace(/\s+/g, ' '),
    labelRect: rect(label), labelText: textRects(label),
    labelWrap: getComputedStyle(label).whiteSpace,
    dialog: rect(dialog),
    modal: rect(modal), modalClientWidth: modal.clientWidth, modalScrollWidth: modal.scrollWidth,
    scrollLeft: modal.scrollLeft, scrollTop: modal.scrollTop,
    select: rect(select), arrow: rect(arrow), arrowHit: hit(arrow),
    date: dialog.querySelector('#outbound-plan-date').value,
    popup: panel && rect(panel),
    options: children?.map(el => ({ text: el.textContent.trim(), rect: rect(el), textRects: textRects(el), hit: hit(el) })),
  };
}

const contained = (inner, outer) => inner.left >= outer.left - 1 && inner.right <= outer.right + 1;
function assertField(state) {
  assert.equal(state.modalClientWidth, state.modalScrollWidth, '弹窗应无横向滚动范围');
  assert.equal(state.scrollLeft, 0, '弹窗应保持起始横向位置');
  assert.ok(contained(state.select, state.modal) && contained(state.arrow, state.select), '选择框及箭头应完整可见');
  assert.ok(state.arrowHit && state.select.height >= (state.viewport[0] === 390 ? 44 : 36));
  assert.ok(state.labelText.every(r => contained(r, state.labelRect) && r.top >= state.labelRect.top - 1 && r.bottom <= state.labelRect.bottom + 1), '文字应完整位于控件内');
}

async function navigate() {
  await ready(page); await menu(page);
  const sections = await page.evaluate(link => {
    const labels = [];
    for (let e = document.querySelector(link)?.parentElement; e; e = e.parentElement) {
      if (e.tagName === 'DETAILS' && !e.open) labels.unshift(e.querySelector(':scope > summary').textContent.trim());
    }
    return labels;
  }, link);
  for (const name of sections) {
    await page.snapshot();
    await page.click('xpath=//aside//summary[normalize-space(.)=' + JSON.stringify(name) + ']');
    await ready(page);
  }
  await menu(page); await page.snapshot(); await page.click(link); await ready(page); await noDialog(page);
}

async function assertExited() {
  await page.waitForFunction(() => [...document.querySelectorAll('[role=dialog]')].every(e =>
    !e.getClientRects().length || getComputedStyle(e).visibility === 'hidden'));
  await noDialog(page);
  const state = await page.evaluate(() => ({
    focus: document.activeElement?.innerText.trim().replace(/\s/g, ''),
    mask: [...document.querySelectorAll('.ant-modal-mask')].some(e => e.getClientRects().length),
  }));
  assert.equal(state.focus, '生成/排库位');
  assert.equal(state.mask, false);
  return state;
}

await mkdir(directory + '/screenshots', { recursive: true });
await page.cdp('Page.bringToFront');
await page.reload();
await ready(page);
const assets = await page.evaluate(() => [...document.scripts].map(x => x.src).filter(x => x.includes('/assets/')));
const bundle = assets.find(x => x.endsWith('.js'))?.split('/').at(-1);
assert.ok(bundle && bundle !== 'index-QRvSyCSn.js', '应在已更新的构建上复验');
for (const [width, height] of [[1440,900], [1280,720], [390,844]]) {
  const item = { viewport: [width, height], bundle };
  try {
    await page.cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    if (new URL(await page.url()).pathname === route) {
      await page.reload();
      await ready(page);
      await noDialog(page);
    } else {
      await navigate();
    }
    await page.snapshot(); await page.click(opener, { label: '打开生成排库位弹窗' }); await ready(page);
    item.folded = await page.evaluate(observe);
    item.foldedShot = await screenshot(width + '-folded');
    assertField(item.folded);
    assert.equal(item.folded.label, shipment);

    await page.snapshot(); await page.click(field, { label: '展开现有发货计划' }); await ready(page);
    item.opened = await page.evaluate(observe);
    item.openedShot = await screenshot(width + '-open');
    assert.equal(item.opened.scrollLeft, 0);
    assert.equal(item.opened.select.left, item.folded.select.left);
    assert.ok(item.opened.popup && contained(item.opened.popup, { left: 0, right: width }));
    assert.ok(item.opened.popup.top >= 0 && item.opened.popup.bottom <= height);
    const option = item.opened.options.find(x => x.text === shipment);
    assert.ok(option?.hit && option.textRects.every(r => contained(r, option.rect) && r.bottom <= option.rect.bottom + 1), '长选项应完整可读并可选中');

    await page.snapshot();
    await page.click(choice + ':text-is("选择已审批发货计划")', { label: '清空未提交的发货计划选值' });
    await ready(page);
    assert.notEqual((await page.evaluate(observe)).label, shipment);

    await page.snapshot(); await page.click(field, { label: '重开发货计划选择器' }); await ready(page);
    await page.snapshot(); await page.click(choice + ':text-is("' + shipment + '")', { label: '重新选择已有发货计划' });
    await ready(page);
    item.reselected = await page.evaluate(observe);
    assertField(item.reselected);
    assert.equal(item.reselected.label, shipment);
    assert.equal(item.reselected.date, '2026-11-25', '手动选择后应回填所选发货计划的计划日期');
    assert.equal(item.reselected.popup, undefined);

    await page.snapshot(); await page.click(field, { label: '重开发货计划选择器' }); await ready(page);
    await page.snapshot(); await page.click('[role=dialog] .ant-modal-title', { label: '点击弹窗标题收起下拉' });
    await ready(page);
    item.dismissed = await page.evaluate(observe);
    assertField(item.dismissed);
    assert.equal(item.dismissed.popup, undefined);
    assert.equal(item.dismissed.label, shipment);

    await page.snapshot(); await page.click('[role=dialog] button[type=button][aria-label=Close]', { label: '关闭未提交计划草稿' });
    await ready(page);
    item.closed = await assertExited();

    await page.snapshot(); await page.click(opener, { label: '重新打开生成排库位' }); await ready(page);
    item.reopened = await page.evaluate(observe);
    assertField(item.reopened);
    assert.equal(item.reopened.scrollTop, 0);
    assert.equal(item.reopened.label, shipment);
    await page.keyboard.press('Escape');
    await ready(page);
    item.escaped = await assertExited();
    item.result = '通过';
  } catch (error) {
    item.result = '失败';
    item.error = String(error);
    console.log(width, item.error);
    const dialog = '[role=dialog] button[aria-label=Close]';
    if (await page.evaluate(sel => !!document.querySelector(sel)?.getClientRects().length, dialog)) {
      try { await page.snapshot(); await page.click(dialog); await ready(page); }
      catch { await page.reload(); await ready(page); }
    }
  }
  results.push(item);
  console.log(width, item.result, item.error ?? '');
  await writeFile(directory + '/复验记录.json', JSON.stringify(results, null, 2) + '\n');
}
await page.cdp('Emulation.clearDeviceMetricsOverride');
assert.ok(results.every(x => x.result === '通过'), '复验仍有失败');
