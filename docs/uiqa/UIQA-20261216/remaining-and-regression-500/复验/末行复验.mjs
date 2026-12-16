const fs = await import('node:fs/promises')
const base = '/Users/dev/Documents/新裴贸易/docs/uiqa/'
const dir = base + 'UIQA-20261216/remaining-and-regression-500/复验'
const { origin, viewports, ready, resize, screenshot, collect } = await import(
  base + 'UIQA-20261215/final-coverage-500/浏览器采证工具.mjs'
)
const build = 'index-DtquSbb1.js'
const task = await useTaskSpace('新裴贸易 三批验收续检')
const page = task.page('p1')
const targets = JSON.parse(await fs.readFile(dir + '/../逐项结果.json', 'utf8'))
const selector =
  'xpath=(//section[contains(@class,"react-workspace")]//tr[@data-row-key]//button[normalize-space(.)="查看详情"])[last()]'
const file = '末行复验.json'
const previous = await fs.readFile(dir + '/' + file, 'utf8').then(JSON.parse, () => [])

function measure(query) {
  const button = document.evaluate(
    query.slice(6),
    document,
    null,
    XPathResult.FIRST_ORDERED_NODE_TYPE,
    null,
  ).singleNodeValue
  const scroller = button.closest('.ant-table-content')
  const b = button.getBoundingClientRect()
  const row = button.closest('tr')
  const box = scroller.getBoundingClientRect()
  const x = b.left + b.width / 2
  const y = b.top + b.height / 2
  const hit = (px, py) => button.contains(document.elementFromPoint(px, py))
  const span = (n, dx, dy) => {
    let size = 0
    for (let step = 0; step < Math.floor(n); step++) {
      const offset = step + 0.5 - Math.floor(n) / 2
      if (hit(x + dx * offset, y + dy * offset)) size++
    }
    return size
  }
  return {
    code: row.cells[0].innerText.trim(),
    key: row.getAttribute('data-row-key'),
    center: hit(x, y),
    bottom: hit(x, b.bottom - 1),
    top: hit(x, b.top + 1),
    size: [b.width, b.height],
    hitSize: [span(b.width, 1, 0), span(b.height, 0, 1)],
    gap: box.bottom - b.bottom,
    position: [x, y],
    remaining: scroller.scrollWidth - scroller.clientWidth - scroller.scrollLeft,
    width: document.documentElement.scrollWidth,
    padding: getComputedStyle(scroller).paddingBottom,
  }
}

try {
  for (const { route, id, result } of targets.filter((x) => x.id === 'G02' && x.result !== '未测'))
    for (const view of viewports) {
      if (result === '通过' && view[0] !== 390) continue
      if (previous.some((x) => x.route === route && x.view[0] === view[0] && x.build === build && x.passed))
        continue
      const r = { route, id, view, build }
      const prefix = route.slice(1).replaceAll('/', '-') + '-' + view[0]
      try {
        await resize(page, view)
        await page.goto(origin + route)
        await ready(page, build)
        await page.snapshot({ scope: 'full_page' })
        await page.hover(selector, { label: '定位末行详情按钮', timeout: 4500 })
        const [w, h] = view
        for (let i = 0; i < 3; i++) {
          const m = await page.evaluate(measure, selector)
          const [x, y] = m.position
          if (y > h - 70 || y < 110) {
            await page.mouse.move(Math.round(w * 0.62), Math.round(h * 0.62), { label: '定位列表纵向滚动区' })
            await page.mouse.wheel(0, Math.round(y - h * 0.66), { label: '完整显示末行操作区域' })
          } else if (m.remaining > 1) {
            await page.mouse.move(Math.min(w - 50, Math.round(x)), Math.round(y), {
              label: '定位表格内部横滚区',
            })
            await page.mouse.wheel(Math.ceil(m.remaining) + 50, 0, { label: '横滚到最后一列' })
          } else break
          await ready(page, build)
        }
        await page.mouse.move(155, 36, { label: '移开鼠标观察稳定布局' })
        await ready(page, build)
        r.row = await page.evaluate(measure, selector)
        r.rowShot = await screenshot(page, dir, prefix + '-row', view)
        const m = r.row
        const stable = await page.evaluate(measure, selector)
        const accessible = (o) =>
          o.center &&
          o.bottom &&
          o.top &&
          o.remaining <= 1 &&
          o.width <= w &&
          (w !== 390 || Math.min(...o.hitSize) >= 44)
        if (!accessible(m) || !accessible(stable)) throw Error('操作区域未达标 ' + JSON.stringify(m))
        await page.snapshot()
        await page.click(selector, { label: '点击末行查看详情' })
        await ready(page, build)
        r.opened = await page.evaluate(
          ({ code, key }) => ({
            path: location.pathname,
            hasCode: !!code && document.querySelector('.react-workspace').innerText.includes(code),
            matchedId: location.pathname.includes(key),
          }),
          m,
        )
        r.detailShot = await screenshot(page, dir, prefix + '-opened', view)
        r.passed = r.opened.path !== route && (r.opened.hasCode || r.opened.matchedId)
      } catch (e) {
        if (new URL(await page.url()).pathname === '/login') throw e
        r.error = String(e).slice(0, 450)
      }
      r.result = r.passed ? '通过' : '待复核'
      await collect(dir, file, r)
    }
} finally {
  await page.cdp('Emulation.clearDeviceMetricsOverride')
}
