const base = '/Users/dev/Documents/新裴贸易/docs/uiqa/'
const dir = base + 'UIQA-20261216/remaining-and-regression-500/复验'
const { origin, viewports, workspace, button, chooseRemote, click, collect, ready, resize, screenshot } =
  await import(base + 'UIQA-20261215/final-coverage-500/浏览器采证工具.mjs')
const task = await useTaskSpace('新裴贸易 三批验收续检')
const page = task.page('p1')
const build = 'index-DtquSbb1.js'
const fs = await import('node:fs/promises')
const previous = await fs.readFile(dir + '/数量复验.json', 'utf8').then(JSON.parse, () => [])
const normal = { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }
const form = '//*[@role="dialog"]'
const fieldSelector = (field, type) =>
  'xpath=' +
  form +
  '//label[starts-with(normalize-space(.),' +
  JSON.stringify(field) +
  ')]/input[@type=' +
  JSON.stringify(type) +
  ']'
async function fill(field, value) {
  await page.snapshot()
  await page.fill(fieldSelector(field, 'text'), value)
}
const inspect = (qty) =>
  page.evaluate((q) => {
    const modal = [...document.querySelectorAll('[role=dialog]')]
      .filter((m) => m.getClientRects().length)
      .at(-1)
    const quantity = document.evaluate(
      q.slice(6),
      document,
      null,
      XPathResult.FIRST_ORDERED_NODE_TYPE,
      null,
    ).singleNodeValue
    return {
      title: modal?.querySelector('.ant-modal-title')?.innerText.trim(),
      quantity: quantity && {
        value: quantity.value,
        required: quantity.required,
        missing: quantity.validity.valueMissing,
        invalid: quantity.getAttribute('aria-invalid'),
        focus: document.activeElement === quantity,
        border: getComputedStyle(quantity).borderColor,
        linked: !!document.getElementById(quantity.getAttribute('aria-describedby'))?.innerText,
        feedback: quantity.closest('label')?.querySelector('.form-field-error')?.innerText,
        mark: !!quantity.closest('label')?.querySelector('.form-required-mark'),
      },
      error: [...document.querySelectorAll('.ant-message-notice,[role=alert]')]
        .filter((x) => x.getClientRects().length)
        .map((x) => x.innerText.trim()),
      list: [...document.querySelectorAll('.react-workspace tbody tr[data-row-key]')].map((e) =>
        e.getAttribute('data-row-key'),
      ),
    }
  }, qty)
for (const [route, label, field] of [
  ['/sales/quotations', '新增出口报价', '数量'],
  ['/purchase/inquiries', '新增采购询价', '询价数量'],
  ['/sample/records', '新增样品', '收样数量'],
  ['/sample/requests', '新增打样单', '明细数量'],
  ['/sample/deliveries', '新增寄样单', '寄样数量'],
])
  for (const view of viewports) {
    if (
      previous.some(
        (r) => r.build === build && r.route === route && r.view[0] === view[0] && r.result === '通过',
      )
    )
      continue
    const r = { route, id: 'D04', view, build, result: '未测' }
    const qty = fieldSelector(field, 'number')
    const prefix = route.slice(1).replaceAll('/', '-') + '-required-qty-' + view[0]
    try {
      await resize(page, view)
      await page.goto(origin + route)
      await ready(page, build)
      const before = await inspect(qty)
      const path = origin + '/api/v1' + route
      if (
        !(await page.evaluate(
          (path) => performance.getEntriesByType('resource').some((e) => e.name.split('?')[0] === path),
          path,
        ))
      )
        throw Error('无法从当前页面确认隔离对应业务接口')
      await click(page, button(workspace, label), '打开新的验收草稿', build)
      if (route === '/sales/quotations') {
        await chooseRemote(
          page,
          '客户',
          'UIQA517-C-01',
          build,
          'xpath=' + form + '//label[starts-with(normalize-space(.),"选择客户")]//input[@role="combobox"]',
        )
        await chooseRemote(page, '商品', 'UIQA517-P-' + view[0], build)
      } else if (route === '/purchase/inquiries') {
        await chooseRemote(page, '商品', 'UIQA517-P-' + view[0], build)
      } else if (route === '/sample/records') {
        await chooseRemote(page, '产品', 'QA261112-P01', build)
      } else if (route === '/sample/requests') {
        await chooseRemote(page, '关联报价', 'QT-A33KVZ', build)
        await fill('明细产品名称', 'UIQA519 临时校验明细')
      } else {
        await chooseRemote(page, '客户', 'QA261112 测试客户', build)
        await chooseRemote(page, '样品登记', 'SM-D45XDB', build)
        await fill('收件人', 'UIQA519 临时校验')
        await fill('收件地址', 'UIQA519 合成测试地址')
      }
      await page.snapshot()
      await page.fill(qty, '')
      // Some Chromium number fields can retain a character during a simulated clear.
      if ((await inspect(qty)).quantity?.value !== '') {
        await page.focus(qty)
        await page.keyboard.press('ControlOrMeta+A')
        await page.keyboard.press('Backspace')
      }
      await page.keyboard.press('Tab')
      r.before = await inspect(qty)
      const qtyState = r.before.quantity
      if (r.before.title !== label || qtyState?.value !== '') throw Error('未确认指定草稿及空的正数数量字段')
      r.beforeShot = await screenshot(page, dir, prefix + '-before', view)
      await page.cdp('Network.enable')
      try {
        await page.cdp('Network.setBlockedURLs', { urls: [path] })
        await page.cdp('Network.emulateNetworkConditions', { ...normal, offline: true })
        await click(page, button(form, label, 'submit'), '在离线且隔离请求时检查空数量')
        await page.waitForFunction(
          () =>
            document.activeElement?.matches('input[type=number][aria-invalid=true]') &&
            !!document.activeElement.closest('label')?.querySelector('.form-field-error'),
          undefined,
          { timeout: 4200 },
        )
        await ready(page, build)
        r.after = await inspect(qty)
        r.afterShot = await screenshot(page, dir, prefix + '-invalid', view)
        await page.keyboard.press('Tab')
        await ready(page, build)
        r.blurred = await inspect(qty)
        await page.snapshot()
        await page.fill(qty, '2')
        await ready(page, build)
        r.corrected = await inspect(qty)
        r.correctedShot = await screenshot(page, dir, prefix + '-corrected', view)
      } finally {
        await page.cdp('Network.emulateNetworkConditions', normal)
        await page.cdp('Network.setBlockedURLs', { urls: [] })
        await page.cdp('Network.disable')
      }
      const invalid = (q) =>
        q?.required && q.missing && q.feedback && q.linked && q.invalid === 'true' && q.mark
      const q = r.after.quantity
      const cleared = r.corrected.quantity
      await page.reload()
      await ready(page, build)
      const after = await inspect(qty)
      r.sameRows = JSON.stringify(before.list) === JSON.stringify(after.list)
      if (
        invalid(q) &&
        q.focus &&
        invalid(r.blurred.quantity) &&
        !r.blurred.quantity.focus &&
        q.border === r.blurred.quantity.border &&
        cleared.value === '2' &&
        !cleared.feedback &&
        cleared.invalid !== 'true' &&
        cleared.border !== q.border &&
        r.sameRows &&
        !r.after.error.some((msg) => /网络|失败/.test(msg))
      )
        r.result = '通过'
    } catch (e) {
      r.error = String(e).slice(0, 230)
      if (new URL(await page.url()).pathname === '/login') throw e
    } finally {
      await collect(dir, '数量复验.json', r)
      console.log(route, view[0], r.result, r.error || '')
    }
  }
await page.cdp('Emulation.clearDeviceMetricsOverride')
