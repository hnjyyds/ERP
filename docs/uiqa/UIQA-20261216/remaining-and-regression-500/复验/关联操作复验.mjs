const base = '/Users/dev/Documents/新裴贸易/docs/uiqa/'
const dir = base + 'UIQA-20261216/remaining-and-regression-500/复验'
const { origin, workspace, button, ready, resize, screenshot, collect, click, openRecord } = await import(
  base + 'UIQA-20261215/final-coverage-500/浏览器采证工具.mjs'
)
const task = await useTaskSpace('新裴贸易 三批验收续检')
const page = task.page('p1')
const view = [390, 844]
const build = 'index-DtquSbb1.js'
const dialog = '//*[@role="dialog"]'
const input = (label) =>
  'xpath=' + dialog + '//label[starts-with(normalize-space(.),' + JSON.stringify(label) + ')]/input'
const network = { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }
try {
  await resize(page, view)
  for (const [route, opener, field, submit] of [
    ['/sample/records', '新增样品', '收样数量', '按当前表单导入'],
    ['/sample/deliveries', '编辑草稿', '寄样数量', '保存草稿编辑'],
    ['/sample/requests', '新增打样单', '明细数量', '新增打样单'],
  ]) {
    await page.goto(origin + route)
    await ready(page, build)
    if (route === '/sample/deliveries') await openRecord(page, 'SD-RXMWY5', build)
    await click(page, button(workspace, opener), '进入目标验收表单', build)
    const qty = input(field)
    const read = () =>
      page.evaluate((q) => {
        const e = document.evaluate(
          q.slice(6),
          document,
          null,
          XPathResult.FIRST_ORDERED_NODE_TYPE,
          null,
        ).singleNodeValue
        return {
          value: e.value,
          required: e.required,
          invalid: e.getAttribute('aria-invalid'),
          focus: document.activeElement === e,
          feedback: e.closest('label').querySelector('.form-field-error')?.innerText,
          mark: !!e.closest('label').querySelector('.form-required-mark'),
        }
      }, qty)
    const r = { route, build, view, id: submit }
    const prefix = route.split('/').at(-1) + '-extra'
    await page.snapshot()
    if (route === '/sample/requests') await page.fill(input('明细产品名称'), 'UIQA519 仅作校验')
    await page.focus(qty)
    await page.keyboard.press('ControlOrMeta+A')
    await page.keyboard.press('Backspace')
    await page.keyboard.press('Tab')
    r.start = await read()
    if (!r.start.required || r.start.value !== '') throw Error('预期空数量字段未就绪')
    await page.cdp('Network.enable')
    try {
      await page.cdp('Network.setBlockedURLs', { urls: [origin + '/api/*'] })
      await page.cdp('Network.emulateNetworkConditions', { ...network, offline: true })
      await click(
        page,
        button(dialog, submit, route === '/sample/records' ? 'button' : 'submit'),
        '触发空数量校验',
      )
      await ready(page, build)
      r.invalid = await read()
      r.invalidShot = await screenshot(page, dir, prefix + '-invalid', view)
      if (!r.invalid.focus || !r.invalid.feedback || r.invalid.invalid !== 'true')
        throw Error('错误定位不完整')
      if (route === '/sample/requests') {
        await page.snapshot()
        await page.fill(input('明细产品名称'), '')
        r.cleared = await read()
        if (r.cleared.required || r.cleared.mark || r.cleared.feedback) throw Error('清空明细后校验残留')
        r.clearShot = await screenshot(page, dir, prefix + '-clear', view)
      }
    } finally {
      await page.cdp('Network.emulateNetworkConditions', network)
      await page.cdp('Network.setBlockedURLs', { urls: [] })
      await page.cdp('Network.disable')
    }
    await page.keyboard.press('Escape')
    await page.waitForSelector('[role=dialog]', { state: 'hidden', timeout: 5000 })
    r.result = '通过'
    await collect(dir, '关联操作复验.json', r)
  }
  await page.goto(origin + '/')
  await ready(page, build)
} finally {
  await page.cdp('Emulation.clearDeviceMetricsOverride')
}
