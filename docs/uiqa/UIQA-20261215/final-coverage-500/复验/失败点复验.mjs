const fs = await import('node:fs/promises')
const batch = '/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261215/final-coverage-500'
const out = batch + '/复验'
const { origin, viewports, workspace, dialog, button, click, findRow, rowButton, ready, resize, screenshot } =
  await import(batch + '/浏览器采证工具.mjs')
const name = '新裴贸易 三批验收续检'
const entry = (await listTaskSpaces()).find(t => t.name === name)
const task = entry.ownership === 'agentDelegatedToUser' ? await takeOverTaskSpace(name) : await useTaskSpace(name)
const page = task.page('p1')
const build = 'index-Bp9L48ue.js'
const file = out + '/复验实测.json'
const cases = await fs.readFile(file, 'utf8').then(JSON.parse, () => [])
const drafts = JSON.parse(await fs.readFile(batch + '/业务草稿保存实测.json', 'utf8'))
const modal = '//*[@role="dialog"]'
const neutral = { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }
const tag = 'UIQA518 无业务写入复验'
const ids = ['receipt-payer_name', 'receipt-amount', 'receipt-bank_account']
const todoIds = ['dashboard-todo-title', 'dashboard-todo-content']

function observe(fields) {
  return [...fields].map(id => {
    const field = document.getElementById(id)
    if (!field) return null
    return { id, value: field.value, active: field === document.activeElement,
      invalid: field.getAttribute('aria-invalid') === 'true',
      feedback: document.getElementById(field.getAttribute('aria-describedby'))?.innerText.trim(),
      marked: !!field.closest('label')?.querySelector('.form-required-mark'),
      border: getComputedStyle(field).borderColor,
    }
  })
}
const fields = ids => page.evaluate(observe, ids)
const isInvalid = f => f?.invalid && !!f.feedback && f.marked
const shot = (r, label) => screenshot(page, out, r.id + '-' + r.view[0] + '-' + label, r.view)
const go = async route => { await page.goto(origin + route); await ready(page, build) }
const press = (selector, label) => click(page, selector, label, build)
async function record(code, check) {
  const row = await findRow(page, code)
  if (!row) throw new Error('列表未显示预期单据 ' + code)
  await press(rowButton(row.key), '打开当前编号的详情')
  const ok = await page.evaluate(({ code, check }) => {
    const root = document.querySelector('.react-workspace')
    return root?.querySelector('.detail-panel .panel-heading')?.innerText.includes(code) &&
      (!check || root.innerText.includes(check))
  }, { code, check })
  if (!ok) throw new Error('详情标题或正文无法核对 ' + code)
}
async function back() {
  await press(button(workspace, '返回列表'), '从详情返回原列表')
}
async function fill(q, value) {
  await page.snapshot()
  await page.fill(q, value)
}
async function close(label) {
  await press(button(modal, label), '退出当前未保存草稿')
  await page.waitForSelector(dialog, { state: 'hidden', timeout: 6000 })
}
const check = (ok, why) => { if (!ok) throw Error(why) }

async function remark(r) {
  const d = drafts.find(x => x.route === '/purchase/contracts' && x.view[0] === r.view[0] && x.result === '通过')
  check(d, '缺少原复现草稿编号')
  r.code = d.code
  r.remark = d.token
  await go('/purchase/contracts')
  await record(d.code, d.token)
  await page.reload()
  await ready(page, build)
  check(await page.evaluate(({ code, token }) => {
    const root = document.querySelector('.react-workspace').innerText
    return root.includes(code) && root.includes(token)
  }, d), '详情刷新后无法核对备注')
  r.detail = await shot(r, 'saved-remark')
  await back()
  const input = '.react-workspace input[placeholder*="备注"]'
  await page.snapshot()
  await page.focus(input)
  await page.keyboard.press('ControlOrMeta+A')
  await page.keyboard.insertText(d.token)
  await page.keyboard.press('Enter')
  await page.waitForFunction(q => new URLSearchParams(location.search).get('q') === q, d.token)
  await ready(page, build)
  r.match = await page.evaluate(() => [...document.querySelectorAll('.react-workspace tbody tr[data-row-key]')].map(row => row.cells[0].innerText.trim()))
  check(r.match.length === 1 && r.match[0] === d.code, '备注查询结果与原草稿不一致')
  r.list = await shot(r, 'filtered-list')
}

async function inquiry(r) {
  await go('/purchase/inquiries')
  await record('PI-PBCP2U', 'UIQA518 采购询价 1280')
  await press(button(workspace, '编辑询价'), '进入原草稿的编辑表单')
  await page.waitForSelector(dialog, { state: 'visible' })
  r.first = await shot(r, 'edit')
  await close('取消编辑')
  await back()
  await record('PI-KTPXTU', '已报价')
  r.message = await page.evaluate(() => [...document.querySelectorAll('.workspace-alert')].map(x => x.innerText))
  check(!r.message.some(x => x.includes('PI-PBCP2U') || x.includes('正在编辑采购询价')), '另一条详情仍保留原编辑提示')
  r.second = await shot(r, 'other-inquiry')
}

async function receipt(r) {
  await go('/finance/receipts')
  const list = () => page.evaluate(() => [...document.querySelectorAll('.finance-receipt-list-panel tr[data-row-key]')].map(x => x.getAttribute('data-row-key')))
  r.before = await list()
  const endpoint = await page.evaluate(() => performance.getEntriesByType('resource').map(e => new URL(e.name))
    .find(u => u.origin === location.origin && u.pathname === '/api/v1/finance/receipts')?.pathname)
  check(endpoint, '未在当前水单列表观察到准确接口地址')
  await press(button(workspace, '水单录入'), '打开水单录入表单')
  await fill(dialog + ' textarea', tag)
  check((await fields(ids)).every(x => x?.value === ''), '水单必填字段并非全部为空')
  const save = button(modal, '保存水单', 'submit')
  await press(save, '触发水单空字段验证')
  r.required = await fields(ids)
  check(r.required.every(isInvalid) && r.required[0].active, '空字段错误或首个错误的焦点不符合预期')
  r.initial = await shot(r, 'required')
  await fill('#' + ids[0], tag + '付款人')
  await page.focus('#' + ids[1])
  r.partial = await fields(ids)
  check(!r.partial[0].invalid && !r.partial[0].feedback && r.partial.slice(1).every(isInvalid)
    && r.partial[1].border === r.required[1].border, '修正一项后其他字段未保留错误')
  r.fixedOne = await shot(r, 'other-errors')
  await fill('#' + ids[1], '1.00')
  await fill('#' + ids[2], tag + '测试银行编号')
  check((await fields(ids)).every(x => !x.invalid), '补齐字段后未正确清除错误')
  await page.cdp('Network.enable')
  try {
    await page.cdp('Network.setBlockedURLs', { urls: [origin + endpoint] })
    await page.cdp('Network.emulateNetworkConditions', { ...neutral, offline: true })
    await click(page, save, '在离线和接口阻断下测试保存')
    await page.waitForFunction(() => [...document.querySelectorAll('[role=dialog] [role=alert]')]
      .some(x => x.getClientRects().length && /失败|网络/.test(x.innerText)), undefined, { timeout: 6000 })
    r.afterFailure = await fields(ids)
    r.note = await page.evaluate(() => document.querySelector('[role=dialog] textarea')?.value)
    check(r.note === tag && r.afterFailure[0]?.value === tag + '付款人' &&
      r.afterFailure[1]?.value === '1.00' && r.afterFailure[2]?.value === tag + '测试银行编号', '受控失败后未保留原草稿')
    r.failure = await shot(r, 'save-error')
  } finally {
    await page.cdp('Network.emulateNetworkConditions', neutral)
    await page.cdp('Network.setBlockedURLs', { urls: [] })
    await page.cdp('Network.disable')
  }
  await close('取消')
  await page.reload()
  await ready(page, build)
  r.noCreated = JSON.stringify(await list()) === JSON.stringify(r.before)
  check(r.noCreated, '水单列表与本次受控失败前不一致')
}

async function todo(r) {
  await go('/')
  await press(button(workspace, '新增待办'), '打开待办草稿')
  check((await fields(todoIds)).every(x => x?.value === ''), '标题及内容的初始状态并非为空')
  await press(button(modal, '新增待办', 'submit'), '触发标题及内容的必填校验')
  r.required = await fields(todoIds)
  check(r.required.every(isInvalid) && r.required[0].active, '未就地标记两个空字段或未定位标题')
  r.initial = await shot(r, 'required')
  await fill('#' + todoIds[0], tag)
  await page.focus('#' + todoIds[1])
  r.partial = await fields(todoIds)
  check(!r.partial[0].invalid && !r.partial[0].feedback && isInvalid(r.partial[1]) &&
    r.partial[1].border === r.required[1].border, '引导未留在仍为空的内容字段')
  r.fixedOne = await shot(r, 'content-retained')
  await fill('#' + todoIds[1], tag)
  check((await fields(todoIds)).every(x => !x.invalid && !x.feedback), '补齐后未正确解除错误')
  await close('取消')
}

for (const [id, action] of Object.entries({ 'Q1207-77': remark, 'Q1207-76': inquiry, 'Q1207-71': receipt, 'Q1207-73': todo })) {
  for (const view of viewports) {
    const prior = cases.findIndex(r => r.id === id && r.view[0] === view[0])
    if (cases[prior]?.passed && cases[prior].build === build) continue
    const r = { id, view, build, passed: false }
    try {
      await resize(page, view)
      await action(r)
      r.passed = true
    } catch (e) {
      r.error = String(e).slice(0, 340)
      if (new URL(await page.url()).pathname === '/login') throw e
    } finally {
      if (prior < 0) cases.push(r)
      else cases[prior] = r
      await fs.writeFile(file, JSON.stringify(cases, null, 2) + '\n')
      console.log(r.id, view[0], r.passed, r.error ?? '')
    }
  }
}
await page.cdp('Emulation.clearDeviceMetricsOverride')
