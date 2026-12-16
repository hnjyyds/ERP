import fs from 'node:fs/promises'

export const origin = 'http://localhost:8080'
export const viewports = [[1440, 900], [1280, 720], [390, 844]]
export const workspace = '//*[contains(concat(" ",normalize-space(@class)," ")," react-workspace ")]'
export const dialog = '[role="dialog"]'

export function button(scope, label, type = 'button') {
  return 'xpath=' + scope + '//button[@type=' + JSON.stringify(type) +
    ' and (translate(normalize-space(.)," ","")=' + JSON.stringify(label.replaceAll(' ', '')) +
    ' or @aria-label=' + JSON.stringify(label) + ')]'
}

export function rowButton(key, label = '查看详情') {
  return button('//tr[@data-row-key=' + JSON.stringify(key) + ']', label)
}

export async function ready(page, bundle) {
  await page.waitForLoadState('networkidle', { timeout: 25000, idleMs: 180 })
  if (new URL(await page.url()).origin !== origin || new URL(await page.url()).pathname === '/login') {
    throw new Error('需要在获授权的 localhost:8080 登录页面继续')
  }
  await page.waitForFunction(() => Boolean(document.querySelector('.react-workspace')))
  await page.waitForFunction(() => !document.getAnimations().some(a =>
    a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming().endTime)
  ), undefined, { timeout: 6500 })
  if (bundle) {
    const actual = await page.evaluate(() =>
      [...document.scripts].map(x => x.src).find(s => s.includes('/assets/index-'))?.split('/').at(-1)
    )
    if (actual !== bundle) throw new Error('构建变更，需单独记录本轮证据')
  }
}

export async function resize(page, [width, height]) {
  await page.cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
  await page.waitForFunction(([w, h]) => innerWidth === w && innerHeight === h, [width, height])
}

export async function click(page, selector, label, bundle) {
  await page.snapshot()
  await page.click(selector, { label })
  if (bundle) await ready(page, bundle)
}

export async function screenshot(page, folder, name, expected) {
  const layout = () => page.evaluate(() => ({ url: location.href, width: innerWidth, height: innerHeight }))
  const before = await layout()
  if (new URL(before.url).origin !== origin || before.width !== expected[0] || before.height !== expected[1]) {
    throw new Error('截图来源或视口与验收记录不符')
  }
  const result = await page.cdp('Page.captureScreenshot', {
    format: 'png', fromSurface: true, captureBeyondViewport: false,
  })
  const png = Buffer.from(result.data, 'base64')
  const ratio = png.readUInt32BE(16) / before.width
  if (!([1, 2].includes(ratio)) || png.readUInt32BE(20) !== before.height * ratio ||
      JSON.stringify(await layout()) !== JSON.stringify(before)) {
    throw new Error('截图的 PNG 尺寸与 CSS 视口不符')
  }
  const file = 'screenshots/' + name + '.png'
  await fs.writeFile(folder + '/' + file, png)
  return file
}

export async function findRow(page, code) {
  return page.evaluate(value => {
    const hits = [...document.querySelectorAll('.react-workspace tbody tr[data-row-key]')]
      .filter(row => row.getClientRects().length && [...row.cells].some(c => c.innerText.trim() === value))
    if (hits.length !== 1) return null
    return { key: hits[0].getAttribute('data-row-key'), cells: [...hits[0].cells].map(c => c.innerText.trim()) }
  }, code)
}

export async function openRecord(page, rowCode, bundle) {
  const row = await findRow(page, rowCode)
  if (!row) throw new Error('列表没有唯一匹配的测试编号 ' + rowCode)
  await click(page, rowButton(row.key), '按已确认的测试编号进入详情', bundle)
  if (!(await page.evaluate(code => document.querySelector('.react-workspace')?.innerText.includes(code), rowCode))) {
    throw new Error('详情没有显示该测试编号')
  }
  return row
}

export async function chooseRemote(page, label, code, bundle, alternative) {
  const field = alternative || dialog + ' input[role=combobox][aria-label=' + JSON.stringify(label) + ']'
  try{await click(page, field, '展开草稿业务关联选择')}
  catch{
    await page.snapshot();await page.focus(field);
    await page.keyboard.press('ArrowDown')
  }
  await page.snapshot();await page.focus(field)
  await page.keyboard.press('ControlOrMeta+A');await page.keyboard.insertText(code)
  const option = 'xpath=//*[contains(concat(" ",normalize-space(@class)," ")," ant-select-dropdown ") and not(contains(@class,"ant-select-dropdown-hidden"))]//*[contains(concat(" ",normalize-space(@class)," ")," ant-select-item-option ") and contains(normalize-space(.),' + JSON.stringify(code) + ')]'
  await page.waitForSelector(option, { state: 'visible', timeout: 6500 })
  await click(page, option, '选择已标识测试关联档案', bundle)
}

export async function journal(folder, item) {
  await fs.appendFile(folder + '/业务变更与保存尝试.jsonl', JSON.stringify(item) + '\n')
}

export async function collect(folder, file, record) {
  const path = folder + '/' + file
  const data = await fs.readFile(path, 'utf8').then(JSON.parse, () => [])
  const index = data.findIndex(r => r.route === record.route && r.id === record.id && r.view[0] === record.view[0])
  if (index < 0) data.push(record)
  else data[index] = record
  await fs.writeFile(path, JSON.stringify(data, null, 2) + '\n')
  await fs.appendFile(folder+'/采证进度.log', JSON.stringify({
    step: record.id, route: record.route, view: record.view, result: record.result, error: record.error,
  })+'\n')
  console.log(record.route, record.id, record.view[0], record.result, record.error || '')
}
