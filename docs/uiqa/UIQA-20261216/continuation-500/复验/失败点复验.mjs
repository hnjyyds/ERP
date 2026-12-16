const fs = await import('node:fs/promises')
const base = '/Users/dev/Documents/新裴贸易/docs/uiqa/'
const dir = base + 'UIQA-20261216/continuation-500/复验'
const { origin, viewports, workspace, button, ready, resize, screenshot, collect, click, chooseRemote } =
  await import(base + 'UIQA-20261215/final-coverage-500/浏览器采证工具.mjs')
const task = await useTaskSpace('新裴贸易 三批验收续检')
const page = task.page('p1')
const build = 'index-BVsmUovz.js'
const dialog = '//*[@role="dialog"]'
const network = { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }
const navigate = async (route, view) => {
  await resize(page, view)
  await page.goto(origin + route)
  await ready(page, build)
  await page.snapshot({ scope: 'full_page' })
}
const input = (label) =>
  'xpath=' + dialog + '//label[starts-with(normalize-space(.),' + JSON.stringify(label) + ')]//input'
const rows = () =>
  page.evaluate(() =>
    [...document.querySelectorAll('.react-workspace tbody tr[data-row-key]')].map((e) =>
      e.getAttribute('data-row-key'),
    ),
  )
const shot = (name, view) => screenshot(page, dir, name + '-' + view[0], view)
const close = async () => {
  await page.keyboard.press('Escape')
  await page.waitForSelector('[role=dialog]', { state: 'hidden', timeout: 4000 })
  await ready(page, build)
}

{
  const route = '/sales/shipments'
  const inspect = () =>
    page.evaluate(() => {
      const d = document.querySelector('[role=dialog]')
      const e = d?.querySelector('#shipment-contract-a')
      const label = e?.closest('label')
      const frame = e?.closest('.ant-select')
      return {
        title: d?.querySelector('.ant-modal-title')?.innerText,
        required: e?.getAttribute('aria-required'),
        invalid: e?.getAttribute('aria-invalid'),
        focus: e === document.activeElement,
        feedback: label?.querySelector('.form-field-error,[role=alert]')?.innerText,
        mark: !!label?.querySelector('.form-required-mark'),
        value: frame?.innerText.trim(),
        border: frame && getComputedStyle(frame).borderColor,
        notes: [...(d?.querySelectorAll('input') || [])].find((e) =>
          e.closest('label')?.innerText.includes('出货备注'),
        )?.value,
        errors: [
          ...document.querySelectorAll('.ant-message-notice,[role=alert],.workspace-alert,.ant-alert-error'),
        ]
          .filter((x) => x.getClientRects().length)
          .map((x) => x.innerText.trim()),
      }
    })
  for (const view of viewports) {
    const r = { route, view, id: 'D04', build }
    try {
      await navigate(route, view)
      r.initial = await rows()
      await click(page, button(workspace, '生成出货明细'), '核对出货草稿初始状态', build)
      const note = 'UIQA520 未提交出货草稿 ' + view[0]
      await page.snapshot()
      await page.fill(input('出货备注'), note)
      r.before = await inspect()
      if (r.before.required !== 'true' || r.before.notes !== note || !r.before.value.includes('输入合同号'))
        throw Error('未确认必填合同 A 为空')
      r.beforeShot = await shot('shipment-contract-empty', view)
      await page.cdp('Network.enable')
      try {
        await page.cdp('Network.setBlockedURLs', { urls: [origin + '/api/*'] })
        await page.cdp('Network.emulateNetworkConditions', { ...network, offline: true })
        await click(page, button(dialog, '生成出货明细', 'submit'), '离线核对空合同校验')
        await page.waitForFunction(
          () => document.querySelector('.ant-message-notice,[role=alert],.form-field-error,.ant-alert-error'),
          undefined,
          { timeout: 4000 },
        )
        await ready(page, build)
        r.after = await inspect()
        r.afterShot = await shot('shipment-contract-after', view)
        if (r.after.title) {
          await page.snapshot({ scope: 'full_page' })
          await page.hover('#shipment-contract-a', { label: '核对合同字段错误位置' })
          r.local = await inspect()
          r.fieldShot = await shot('shipment-contract-field', view)
        }
      } finally {
        await page.cdp('Network.emulateNetworkConditions', network)
        await page.cdp('Network.setBlockedURLs', { urls: [] })
        await page.cdp('Network.disable')
      }
      if (r.after.title) {
        await page.keyboard.press('Tab')
        await ready(page, build)
        r.blur = await inspect()
        r.blurShot = await shot('contract-blur', view)
        await chooseRemote(page, '出口合同 A', 'EC-F8D7RX', build)
        r.corrected = await inspect()
        r.correctedShot = await shot('shipment-corrected', view)
        await close()
      }
      await page.reload()
      await ready(page, build)
      r.sameRows = JSON.stringify(r.initial) === JSON.stringify(await rows())
      if (
        r.sameRows &&
        r.after.errors.some((x) => /网络|失败/.test(x)) &&
        r.after.invalid !== 'true' &&
        !r.after.feedback &&
        !r.after.focus
      )
        r.result = '失败'
      if (
        r.sameRows &&
        r.after.focus &&
        r.after.mark &&
        r.after.invalid === 'true' &&
        r.after.feedback === '请选择出口合同 A' &&
        r.blur.feedback === r.after.feedback &&
        r.blur.border === r.after.border &&
        r.after.border !== r.before.border &&
        r.corrected.value.includes('EC-F8D7RX') &&
        r.corrected.invalid !== 'true' &&
        !r.corrected.feedback &&
        r.corrected.notes === note &&
        !r.after.errors.some((x) => x.includes('网络'))
      )
        r.result = '通过'
    } catch (e) {
      r.error = String(e).slice(0, 220)
      if (new URL(await page.url()).pathname === '/login') throw e
    } finally {
      await collect(dir, '出货草稿.json', r)
    }
  }
  await page.cdp('Emulation.clearDeviceMetricsOverride')
}

{
  const route = '/finance/misc'
  const cases = JSON.parse(await fs.readFile(dir + '/原列表样本.json', 'utf8'))
  const item = cases.find((r) => r.route === route).views[0].keyRows[0]
  const shipment = cases.find((r) => r.route === '/sales/shipments').views[0].keyRows[0].cells[0]
  async function inspect() {
    return page.evaluate(() => {
      const form = document.querySelector('.finance-misc-allocation-panel form')
      const label = [...form.querySelectorAll('label')].find((e) => e.innerText.trim() === '项目编码')
      const project = label?.querySelector('input')
      const text = (id) =>
        form.querySelector(id)?.closest('.ant-select')?.querySelector('.ant-select-content')?.innerText.trim()
      return {
        code: project?.value,
        locked: project?.readOnly,
        shipment: text('#misc-shipment'),
        user: text('#misc-salesperson'),
        hasInternal:
          [...form.querySelectorAll('input')].some((e) => /^[a-f0-9]{8}-[a-f0-9-]{27}$/i.test(e.value)) ||
          /项目标识|出运单标识|业务员标识/.test(form.innerText),
        disabled: form.querySelector('button[type=submit]')?.disabled,
      }
    })
  }
  async function clear(id) {
    const host =
      'xpath=//input[@id="' +
      id +
      '"]/ancestor::div[contains(concat(" ",normalize-space(@class)," ")," ant-select ")][1]'
    await page.snapshot({ scope: 'full_page' })
    await page.hover(host, { label: '显示当前选择的清空入口' })
    await click(
      page,
      host + '//*[contains(concat(" ",normalize-space(@class)," ")," ant-select-clear ")]',
      '清空当前关联值',
      build,
    )
  }
  try {
    for (const view of viewports) {
      const r = { route, view, build, id: 'D02', result: '未测' }
      try {
        await navigate(route, view)
        const before = await rows()
        await click(
          page,
          'xpath=(//tr[@data-row-key=' + JSON.stringify(item.key) + ']/td[1])[1]',
          '进入已标识的测试杂费项目',
          build,
        )
        r.start = await inspect()
        r.startShot = await shot('misc-initial', view)
        await chooseRemote(page, '出运单号', shipment, build, '#misc-shipment')
        await chooseRemote(page, '业务员姓名', '演示业务主管', build, '#misc-salesperson')
        r.selected = await inspect()
        r.selectedShot = await shot('misc-selected', view)
        await chooseRemote(page, '业务员姓名', '系统管理员', build, '#misc-salesperson')
        r.switched = await inspect()
        r.switchedShot = await shot('misc-switched', view)
        await clear('misc-salesperson')
        await clear('misc-shipment')
        r.cleared = await inspect()
        r.clearShot = await shot('misc-cleared', view)
        await click(page, '.react-workspace button.finance-back-button', '返回杂费项目列表', build)
        r.same = JSON.stringify(before) === JSON.stringify(await rows())
        if (
          r.same &&
          [r.start, r.selected, r.switched, r.cleared].every(
            (v) => v.locked && v.code === item.cells[0] && !v.hasInternal,
          ) &&
          r.start.disabled &&
          r.selected.shipment === shipment &&
          r.selected.user === '演示业务主管' &&
          r.switched.user === '系统管理员' &&
          r.switched.shipment === shipment &&
          r.cleared.disabled &&
          r.cleared.shipment === r.start.shipment &&
          r.cleared.user === r.start.user
        )
          r.result = '通过'
      } catch (e) {
        r.error = String(e).slice(0, 280)
        if (new URL(await page.url()).pathname === '/login') throw e
      } finally {
        await collect(dir, '杂费关联.json', r)
      }
    }
  } finally {
    await page.cdp('Emulation.clearDeviceMetricsOverride')
  }
}

{
  function focus() {
    const e = document.activeElement,
      b = e.getBoundingClientRect()
    const x = b.left + b.width / 2,
      y = b.top + b.height / 2
    const ancestors = []
    for (let p = e; p; p = p.parentElement) {
      if (p.scrollHeight > p.clientHeight + 1) ancestors.push([p.tagName, p.className, p.scrollTop])
    }
    return {
      name: e.getAttribute('aria-label') || e.innerText.trim().replace(/\s/g, '').slice(0, 20),
      tag: e.tagName,
      box: [b.left, b.top, b.right, b.bottom],
      scroll: scrollY,
      inside: !!e.closest('[role=dialog]'),
      hit: e.contains(document.elementFromPoint(x, y)),
      ancestors,
      modal: [...document.querySelectorAll('[role=dialog],.ant-modal-mask')].some(
        (m) => m.getClientRects().length && getComputedStyle(m).visibility !== 'hidden',
      ),
    }
  }
  async function stable() {
    await ready(page, build)
    await page.waitForFunction(
      async () => {
        const a = document.activeElement
        const info = () => {
          const b = a.getBoundingClientRect()
          return [b.x, b.y, b.width, b.height, scrollY].join(',')
        }
        const start = info()
        for (let i = 0; i < 12; i++) {
          await new Promise(requestAnimationFrame)
          if (a !== document.activeElement || info() !== start) return false
        }
        return true
      },
      undefined,
      { timeout: 5500 },
    )
    return page.evaluate(focus)
  }
  try {
    for (const view of viewports)
      for (const [route, name] of [
        ['/', '新增日程'],
        ['/organization/users', '新增用户'],
        ['/warehouse/stocktakes', '新建盘点单'],
      ]) {
        const prefix = route === '/' ? 'dashboard' : route.split('/').at(-1)
        const r = { route, view, build, id: 'G03', result: '未测' }
        try {
          await navigate(route, view)
          await page.focus(button(workspace, name))
          r.origin = await stable()
          if (!r.origin.hit || r.origin.name !== name) throw Error('初始焦点不在已核对的可见入口')
          r.originShot = await shot(prefix + '-focus-before', view)
          await page.keyboard.press('Enter')
          await page.waitForSelector('[role=dialog] .ant-modal-title', { state: 'visible' })
          await stable()
          await page.keyboard.press('Tab')
          r.forward = await stable()
          if (r.forward.name !== 'Close') {
            await page.keyboard.press('Shift+Tab')
            r.forward = await stable()
          }
          if (r.forward.name !== 'Close') {
            await page.snapshot()
            await page.focus('[role=dialog] button[aria-label=Close]')
            r.forward = await stable()
          }
          if (r.forward.name !== 'Close') throw Error('关闭按钮未取得键盘焦点')
          await page.keyboard.press('Shift+Tab')
          r.reverse = await stable()
          r.reverseShot = await shot(prefix + '-focus-reverse', view)
          await page.keyboard.press('Escape')
          await page.waitForSelector('[role=dialog]', { state: 'hidden', timeout: 4200 })
          r.back = await stable()
          r.backShot = await shot(prefix + '-focus-back', view)
          r.final = await stable()
          if (r.final.name === name && !r.final.modal && !r.back.hit && !r.final.hit && r.final.box[1] < 0)
            r.result = '退出后焦点被遮挡'
          else if (r.reverse.inside && !r.reverse.hit && r.reverse.box[1] > 844)
            r.result = '弹窗内焦点在视口下方'
          else if (
            r.final.name === name &&
            r.final.hit &&
            r.reverse.hit &&
            r.reverse.inside &&
            r.forward.hit &&
            !r.final.modal &&
            r.reverse.box[3] <= view[1]
          )
            r.result = '通过'
        } catch (e) {
          r.error = String(e).slice(0, 180)
          if (new URL(await page.url()).pathname === '/login') throw e
        } finally {
          await collect(dir, '焦点复核.json', r)
        }
      }
    await navigate('/', [1440, 900])
  } finally {
    await page.cdp('Emulation.clearDeviceMetricsOverride')
  }
}

{
  const route = '/organization/users'
  function inventory() {
    const t = document.querySelector('.organization-toolbar')
    const search = t.querySelector('.organization-search'),
      add = t.querySelector('.inline-submit')
    const rect = (e) => {
      const b = e.getBoundingClientRect()
      return [b.x, b.y, b.width, b.height].map((k) => Math.round(k * 10) / 10)
    }
    const data = (e) => {
      const box = rect(e),
        [x, y, w, h] = box
      const icon = e.querySelector('svg')
      const range = document.createRange()
      const texts = [...e.childNodes].filter((t) => t.nodeType === 3 && t.textContent.trim())
      const lines = texts.flatMap((t) => {
        range.selectNodeContents(t)
        return [...range.getClientRects()]
          .filter((r) => r.width > 0)
          .map((r) => [r.left, r.top, r.width, r.height])
      })
      return {
        label: e.innerText || e.querySelector('input')?.placeholder,
        box,
        icon: icon && rect(icon),
        lines,
        center: e.contains(document.elementFromPoint(x + w / 2, y + h / 2)),
        inner: e.querySelector('input') && rect(e.querySelector('input')),
      }
    }
    return { search: data(search), add: data(add), value: search.querySelector('input').value }
  }
  try {
    for (const view of viewports) {
      const r = { route, build, id: 'B01', view, result: '未测' }
      try {
        await navigate(route, view)
        const q = '.organization-search input'
        await page.hover(q, { label: '定位组织用户工具栏' })
        await ready(page, build)
        r.start = await page.evaluate(inventory)
        r.startShot = await shot('organization-toolbar-default', view)
        await page.snapshot()
        await page.fill(q, '演示')
        await ready(page, build)
        r.filled = await page.evaluate(inventory)
        r.filledShot = await shot('organization-toolbar-filled', view)
        await page.fill(q, '')
        await ready(page, build)
        r.restored = await page.evaluate(inventory)
        const issue = (sample) =>
          sample.search.center &&
          sample.add.center &&
          Math.abs(sample.search.box[1] - sample.add.box[1]) > 1 &&
          Math.abs(sample.search.box[3] - sample.add.box[3]) > 1
        if (
          [r.start, r.filled, r.restored].every(issue) &&
          r.filled.value === '演示' &&
          r.restored.value === ''
        )
          r.result = '失败'
        const aligned = (o) =>
          o.search.center &&
          o.add.center &&
          Math.abs(o.search.box[1] - o.add.box[1]) <= 1 &&
          Math.abs(o.search.box[3] - o.add.box[3]) <= 1 &&
          o.add.lines.length === 1
        if (
          [r.start, r.filled, r.restored].every(aligned) &&
          r.filled.value === '演示' &&
          r.restored.value === ''
        )
          r.result = '通过'
      } catch (error) {
        r.error = String(error).slice(0, 200)
        if (new URL(await page.url()).pathname === '/login') throw error
      } finally {
        await collect(dir, '组织工具栏.json', r)
      }
    }
  } finally {
    await page.cdp('Emulation.clearDeviceMetricsOverride')
  }
}

{
  const sources = JSON.parse(await fs.readFile(dir + '/原列表样本.json', 'utf8'))
  const targets = ['receipts', 'payments', 'fees', 'tax', 'misc', 'settlement']
  const capture = (selector) =>
    page.evaluate((s) => {
      const q = document.evaluate(
        s.slice(6),
        document,
        null,
        XPathResult.FIRST_ORDERED_NODE_TYPE,
        null,
      ).singleNodeValue
      const first = document.querySelector('.react-workspace .ant-table-wrapper')
      return {
        path: location.pathname + location.search,
        query: q?.value,
        list: [...(first?.querySelectorAll('tbody tr[data-row-key]') || [])].map((row) => ({
          key: row.getAttribute('data-row-key'),
          text: row.innerText,
        })),
        pager: first?.querySelector('.ant-pagination')?.innerText,
      }
    }, selector)
  for (const module of targets)
    for (const view of viewports)
      for (const refresh of view[0] === 1440 ? [false, true] : [false]) {
        const step = refresh ? module + '-refresh' : module
        const route = '/finance/' + module
        const r = { route, build, view, id: 'F05', result: '未测' }
        const first = sources.find((x) => x.route === route).views.find((v) => v.view[0] === view[0])
        const q = first.forms[0].widgets[0]
        const code = first.keyRows[0].cells[0]
        try {
          if (q.kind !== 'text' || !q.owner.includes('搜索') || !code) throw Error('未识别该页筛选')
          await navigate(route, view)
          await page.focus(q.q)
          await page.keyboard.press('ControlOrMeta+A')
          await page.keyboard.insertText(code)
          await page.keyboard.press('Enter')
          await ready(page, build)
          r.source = await capture(q.q)
          if (r.source.query !== code || r.source.list.length !== 1 || !r.source.list[0].text.includes(code))
            throw Error('未唯一定位原业务记录')
          r.sourceShot = await shot(step + '-flow-source', view)
          const key = r.source.list[0].key
          const cell =
            'xpath=(//tr[@data-row-key=' +
            JSON.stringify(key) +
            ']/td[1][normalize-space(.)=' +
            JSON.stringify(code) +
            '])[1]'
          await click(page, cell, '从命中的财务行进入详情', build)
          if (refresh) {
            await page.reload()
            await ready(page, build)
          }
          r.detail = await page.evaluate(
            ({ code, key, route }) => {
              const root = document.querySelector('.react-workspace')
              return {
                path: location.pathname,
                matched: location.pathname === route + '/' + key,
                number: root.innerText.includes(code),
                summary: root.innerText.slice(0, 280),
                back: root.querySelector('button.finance-back-button')?.innerText,
              }
            },
            { code, key, route },
          )
          if (!r.detail.matched || !r.detail.back) throw Error('待确认详情身份及返回入口')
          r.detailShot = await shot(step + '-flow-detail', view)
          await click(page, '.react-workspace button.finance-back-button', '沿详情返回原筛选列表', build)
          r.back = await capture(q.q)
          r.backShot = await shot(step + '-flow-back', view)
          if (
            r.back.path === r.source.path &&
            r.back.query === code &&
            JSON.stringify(r.back.list) === JSON.stringify(r.source.list) &&
            r.back.pager === r.source.pager
          )
            r.result = '通过'
          else if (r.back.query === '' && r.back.path.split('?')[0] === route) r.result = '失败'
        } catch (e) {
          r.error = String(e).slice(0, 200)
          if (new URL(await page.url()).pathname === '/login') throw e
        } finally {
          await collect(dir, refresh ? '详情刷新返回.json' : '财务返回.json', r)
        }
      }
  await page.cdp('Emulation.clearDeviceMetricsOverride')
}
