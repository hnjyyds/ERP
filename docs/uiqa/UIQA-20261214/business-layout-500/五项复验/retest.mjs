const fs = await import('node:fs/promises')
const assert = (await import('node:assert/strict')).default
const root = '/Users/dev/Documents/新裴贸易/docs/uiqa'
const output = root + '/UIQA-20261214/business-layout-500/五项复验'
const { ready, menu, noDialog } = await import(root + '/UIQA-20261209/read-only-session.mjs')
const space = '新裴贸易 三批验收续检'
const entry = (await listTaskSpaces()).find(item => item.name === space)
assert(entry, '未找到原验收空间')
const task = entry.ownership === 'user' ? await claimTaskSpace(space) : await useTaskSpace(space)
const page = task.page('p1')
const views = [[1440, 900], [1280, 720], [390, 844]]
const results = []
const pageCases = [
  { id: 'purchase-contracts', route: '/purchase/contracts', code: 'PC-HR36RU', dates: ['2026-11-12', '2026-11-19'], title: '到期日', head: '状态' },
  { id: 'sample-records', route: '/sample/records', code: 'SM-D45XDB', dates: ['2026-11-12'], title: '日期', head: '寄样单号' },
  { id: 'sample-deliveries', route: '/sample/deliveries', code: 'SD-CXE849', dates: ['2026-11-12'], title: '日期', head: '快递' },
]
const xpath = value => 'xpath=' + value
const snapshot = () => page.snapshot({ scope: 'full_page' })
const idle = () => page.waitForFunction(() => !document.getAnimations().some(a => a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming().endTime)), undefined, { timeout: 4000 })
const frames = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))))
async function click(selector, label) {
  await snapshot()
  await page.click(selector, { label })
  await ready(page)
}
async function resize([width, height]) {
  await page.cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
  await frames()
  await idle()
  assert.deepEqual(await page.evaluate(() => [innerWidth, innerHeight]), [width, height])
}
async function nav(route) {
  if (new URL(await page.url()).pathname === route) return
  await noDialog(page)
  await menu(page)
  const selector = 'aside a[href=' + JSON.stringify(route) + ']'
  const groups = await page.evaluate(selector => {
    const link = document.querySelector(selector)
    if (!link) throw new Error('找不到目标菜单')
    const groups = []
    for (let section = link.parentElement; section; section = section.parentElement) {
      if (section.tagName === 'DETAILS' && !section.open) groups.unshift(section.querySelector(':scope > summary').textContent.trim())
    }
    return groups
  }, selector)
  for (const group of groups) {
    await click(xpath('//aside//summary[normalize-space(.)=' + JSON.stringify(group) + ']'), '展开业务菜单')
  }
  await menu(page)
  await click(selector, '进入业务列表')
  assert.equal(new URL(await page.url()).pathname, route)
}
async function shot(id, view) {
  const file = 'screenshots/' + id + '-' + view[0] + '.png'
  await page.screenshot({ path: output + '/' + file })
  return file
}
async function record(data) {
  results.push(data)
  await fs.writeFile(output + '/实测.json', JSON.stringify({ build, results }, null, 2) + '\n')
  console.log(data.id, data.view, data.ok, data.error ?? '')
}
function inspect(target) {
  const e = document.evaluate(target.slice(6), document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue
  if (!e) return null
  const rect = el => {
    const r = el.getBoundingClientRect()
    return [r.left, r.top, r.right, r.bottom].map(n => Math.round(n * 100) / 100)
  }
  const range = document.createRange()
  range.selectNodeContents(e)
  const bounds = [0, 0, innerWidth, innerHeight]
  const scrollHosts = []
  for (let p = e.parentElement; p; p = p.parentElement) {
    const css = getComputedStyle(p)
    const [left, top, right, bottom] = rect(p)
    if (/hidden|clip|auto|scroll/.test(css.overflowX) && p.clientWidth) {
      bounds[0] = Math.max(bounds[0], left + p.clientLeft)
      bounds[2] = Math.min(bounds[2], left + p.clientLeft + p.clientWidth)
    }
    if (/hidden|clip|auto|scroll/.test(css.overflowY) && p.clientHeight) {
      bounds[1] = Math.max(bounds[1], top + p.clientTop)
      bounds[3] = Math.min(bounds[3], top + p.clientTop + p.clientHeight)
    }
    if (/auto|scroll/.test(css.overflowX) && p.scrollWidth > p.clientWidth + 2) {
      scrollHosts.push({ className: p.className, bounds: [left, top, right, bottom], x: p.scrollLeft, maxX: p.scrollWidth - p.clientWidth })
    }
  }
  const textBounds = rect(range)
  const lines = [...new Set([...range.getClientRects()].map(r => Math.round(r.top)))]
  const css = getComputedStyle(e)
  const textVisible = lines.length > 0 && textBounds.every((n, i) => i < 2 ? n >= bounds[i] - 1 : n <= bounds[i] + 1)
  return { target, text: e.innerText.trim(), box: rect(e), textBounds, bounds, lines, textVisible, scrollHosts, nowrap: css.whiteSpace, rootWidth: document.documentElement.scrollWidth }
}
async function show(target, [width, height]) {
  await snapshot()
  try { await page.hover(target, { label: '定位原始失败点' }) } catch {}
  await frames()
  for (let attempt = 0; attempt < 4; attempt++) {
    const current = await page.evaluate(inspect, target)
    if (!current || current.textVisible && current.textBounds[1] > 65) return current
    const [left, top, right, bottom] = current.textBounds
    if (top < 70 || bottom > height - 12) {
      await page.mouse.move(Math.round(width * .72), Math.round(height * .67), { label: '定位工作区滚动范围' })
      await page.mouse.wheel(0, Math.round((top + bottom) / 2 - height * .6), { label: '滚到目标内容' })
      await frames()
    }
    const targetState = await page.evaluate(inspect, target)
    for (const host of targetState.scrollHosts) {
      const [x1, y1, x2, y2] = host.bounds
      const l = Math.max(0, x1), r = Math.min(width, x2), t = Math.max(70, y1), b = Math.min(height, y2)
      if (r - l < 12 || b - t < 12) continue
      const dx = left < l ? left - l - 22 : right > r ? right - r + 22 : 0
      if (!dx) continue
      await page.mouse.move(Math.round((l + r) / 2), Math.round((t + b) / 2), { label: '定位表格滚动区' })
      await page.mouse.wheel(Math.round(dx), 0, { label: '横滑查看完整列内容' })
      await frames()
    }
    await idle()
  }
  return page.evaluate(inspect, target)
}
function metrics() {
  const root = document.querySelector('.purchase-contract-page')
  const card = [...root.querySelectorAll('.summary-strip .metric-cell')]
  return {
    totals: Object.fromEntries(card.map(e => [e.querySelector('.metric-label').textContent.trim(), e.querySelector('.metric-value').textContent.trim()])),
    rows: [...root.querySelectorAll('tbody tr[data-row-key]')].map(e => e.innerText.trim().replace(/\s+/g, ' ')),
    empty: root.querySelector('.ant-empty-description,.ant-table-placeholder')?.innerText.trim() ?? '',
    url: location.pathname + location.search,
  }
}
async function metricCheck(view) {
  await nav('/purchase/contracts')
  const before = await page.evaluate(metrics)
  assert(before.rows.some(row => row.includes('PC-HR36RU')))
  const form = '.purchase-contract-page form.inline-filters'
  const input = form + ' input:not(.ant-select-input)'
  const query = form + ' button[type=submit]'
  const original = await page.evaluate(input => document.querySelector(input).value, input)
  assert.equal(original, '')
  const value = 'UIQA-NO-MATCH-20261214-SCOPE'
  async function search(value, label) {
    await snapshot()
    await page.fill(input, value)
    await click(query, label)
  }
  let matched, missing, picture, matchingShot, emptyShot
  let cleared = false
  try {
    await search('PC-HR36RU', '按现有合同编号查询')
    matched = await page.evaluate(metrics)
    matchingShot = await shot('Q1207-44-matching', view)
    await search(value, '用原无匹配关键词查询')
    missing = await page.evaluate(metrics)
    picture = await shot('Q1207-44-empty', view)
    const clear = xpath('//section[contains(@class,"purchase-contract-page")]//button[@type="button" and normalize-space(.)="清空筛选"]')
    const clearPosition = await show(clear, view)
    assert(clearPosition?.textVisible, '需要滚动到空态及清空入口')
    emptyShot = await shot('Q1207-44-empty-state', view)
    await click(clear, '清空筛选并恢复列表')
    cleared = true
  } finally {
    if (!cleared) await search(original, '恢复原始搜索条件')
  }
  const restored = await page.evaluate(metrics)
  const labels = ['采购合同', '待审批', '已审批', '合同金额', '全局待办提醒']
  assert.deepEqual(Object.keys(missing.totals), labels)
  assert.equal(matched.rows.length, 1)
  assert(matched.rows[0].includes('PC-HR36RU'))
  assert.equal(matched.totals['采购合同'], '1')
  assert.notEqual(Number(matched.totals['合同金额'].replace(/[^\d.]/g, '')), 0)
  assert.equal(missing.rows.length, 0)
  assert(missing.empty.includes('没有匹配的结果'))
  for (const label of labels.slice(0, 3)) assert.equal(missing.totals[label], '0')
  assert.equal(Number(missing.totals['合同金额'].replace(/[^\d.]/g, '')), 0)
  for (const state of [before, matched, missing, restored]) assert.equal(state.totals['全局待办提醒'], '2')
  assert.deepEqual(restored, before)
  assert(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth))
  return { before, matched, missing, restored, matchingShot, emptyShot, shot: picture }
}
async function dateCheck(spec, view) {
  await nav(spec.route)
  const row = '//tr[@data-row-key][td[normalize-space(.)=' + JSON.stringify(spec.code) + ']]'
  await click(xpath(row + '//button[@type="button" and (normalize-space(.)="查看详情" or normalize-space(.)="查看")]'), '查看原业务单据')
  assert.notEqual(new URL(await page.url()).pathname, spec.route)
  const table = '//section[contains(@class,"react-workspace")]//table[thead//th[normalize-space(.)=' + JSON.stringify(spec.head) + '] and thead//th[normalize-space(.)=' + JSON.stringify(spec.title) + ']]'
  const dates = []
  const width = view[0]
  for (const [index, value] of spec.dates.entries()) {
    const cell = xpath('(' + table + '//td[contains(concat(" ", normalize-space(@class), " "), " table-cell-date ") and normalize-space(.)=' + JSON.stringify(value) + '])[1]')
    const state = await show(cell, view)
    assert(state, '找不到原日期 ' + value)
    assert.equal(state.lines.length, 1, JSON.stringify(state))
    assert.equal(state.nowrap, 'nowrap')
    assert.equal(state.text, value)
    assert(state.textVisible, JSON.stringify(state))
    assert.equal(state.rootWidth, width)
    dates.push({ ...state, shot: await shot('Q1207-45-' + spec.id + '-date-' + (index + 1), view) })
  }
  const tail = xpath('(' + table + '/tbody/tr[td[contains(@class,"table-cell-date")]])[1]/td[last()]')
  const end = await show(tail, view)
  assert(end?.textVisible, JSON.stringify(end))
  assert.equal(end.rootWidth, width)
  if (width === 390 && spec.id !== 'purchase-contracts') {
    assert(end.scrollHosts.some(host => host.x > 0), JSON.stringify(end))
  }
  return { detail: spec.code, dates, end: { ...end, shot: await shot('Q1207-45-' + spec.id + '-last-column', view) } }
}
function contrast(target) {
  const e = document.evaluate(target.slice(6), document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  function rgba(color) {
    ctx.clearRect(0, 0, 1, 1)
    ctx.fillStyle = color
    ctx.fillRect(0, 0, 1, 1)
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data
    return [r, g, b, a / 255]
  }
  const blend = (front, back) => back.map((c, i) => front[i] * front[3] + c * (1 - front[3]))
  const luminance = rgb => rgb.map(n => n / 255).reduce((y, c, i) => y + [.2126, .7152, .0722][i] * (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4), 0)
  const layers = []
  let opacity = 1
  for (let p = e; p; p = p.parentElement) {
    const css = getComputedStyle(p)
    if (css.backgroundImage !== 'none') throw new Error('目标背景含图像')
    opacity *= Number(css.opacity)
    const layer = rgba(css.backgroundColor)
    layers.push(layer)
    if (layer[3] >= .999) break
  }
  const css = getComputedStyle(e)
  const fg = rgba(css.color)
  fg[3] *= opacity
  const bg = layers.reverse().reduce((base, layer) => blend(layer, base), [255, 255, 255])
  const [a, b] = [luminance(blend(fg, bg)), luminance(bg)]
  return { name: e.innerText.trim(), selected: e.closest('button').getAttribute('aria-pressed') === 'true', foreground: css.color, background: bg.map(Math.round), opacity: fg[3], ratio: Math.round((Math.max(a, b) + .05) / (Math.min(a, b) + .05) * 100) / 100, fontSize: css.fontSize, weight: css.fontWeight }
}
async function contrastCheck(view) {
  await nav('/organization/users')
  const row = value => '//button[contains(@class,"organization-user-row")][.//small[normalize-space(.)=' + JSON.stringify(value) + ']]'
  const qc = 'qc · 品质部'
  const other = 'warehouse · 仓储部'
  const qcSelector = xpath(row(qc))
  const qcText = xpath(row(qc) + '//small')
  const otherText = xpath(row(other) + '//small')
  await show(qcText, view)
  await click(qcSelector, '查看品质部账号详情')
  const findings = []
  for (const [index, target] of [qcText, otherText].entries()) {
    const state = await show(target, view)
    await page.mouse.move(Math.round(view[0] * .86), 30, { label: '移开鼠标后读取账号文字对比度' })
    await idle()
    assert(state?.textVisible, JSON.stringify(state))
    const colors = await page.evaluate(contrast, target)
    assert.equal(colors.selected, index === 0)
    assert(colors.ratio >= 4.5, JSON.stringify(colors))
    findings.push({ ...colors, state, shot: await shot('Q1207-46-' + (index === 0 ? 'selected' : 'unselected'), view) })
  }
  return { findings }
}
await page.cdp('Page.bringToFront')
await page.reload()
await ready(page)
const build = await page.evaluate(() => [...document.scripts].map(x => x.src).find(x => x.includes('/assets/index-'))?.split('/').at(-1))
assert(build && build !== 'index-hyP83zPd.js', '8080 仍在旧构建')
console.log('8080', build)
const scenarios = [
  { id: 'Q1207-44-A03', run: metricCheck },
  ...pageCases.map(spec => ({ id: 'Q1207-45-B08-' + spec.id, run: view => dateCheck(spec, view) })),
  { id: 'Q1207-46-B06', run: contrastCheck },
]
for (const view of views) {
  await resize(view)
  for (const scenario of scenarios) {
    try {
      const data = await scenario.run(view)
      await record({ id: scenario.id, view, ok: true, ...data })
    } catch (error) {
      await record({ id: scenario.id, view, ok: false, url: await page.url(), error: String(error).slice(0, 1800) })
    }
  }
}
await page.cdp('Emulation.clearDeviceMetricsOverride')
if (results.some(result => !result.ok)) throw new Error('仍有失败点，请检查实测记录')
