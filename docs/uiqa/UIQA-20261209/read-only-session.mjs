import { readDialogState, assertNoDialogBeforeOpen, normalize } from '../UIQA-20261207/continuous/safe-dialog-driver.mjs'
const readNames = new Set(['重试', '查询', '清空筛选', '水单使用明细', '银行水单汇总', '货款支付情况', '费用支付情况', '报关回单催收', '申报退税统计'])
export async function ready(page) {
  await page.waitForLoadState('networkidle', { timeout: 30000, idleMs: 250 })
  await page.waitForFunction(() => !document.getAnimations().some(a => a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming().endTime)))
  const url = new URL(await page.url())
  if (url.origin !== 'http://localhost:8080' || url.pathname === '/login') throw new Error('Expected authenticated localhost application')
}
export async function noDialog(page) {
  assertNoDialogBeforeOpen((await readDialogState(page)).dialogs)
}
export async function readButton(page, name, selector = '.react-workspace button') {
  if (!readNames.has(name)) throw new Error('Unreviewed read action: ' + name)
  await ready(page); await noDialog(page); await page.snapshot({ scope: 'full_page' })
  const candidates = await page.evaluate(({ name, selector }) => [...document.querySelectorAll(selector)].map((e, index) => ({
    index, name: (e.getAttribute('aria-label') || e.innerText).replace(/\s/g, ''),
    text: e.innerText, ariaLabel: e.getAttribute('aria-label'),
    visible: !!e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden',
    type: e.type, disabled: e.disabled, form: e.form?.getAttribute('aria-label'),
  })).filter(e => e.visible && e.name === name.replace(/\s/g, '')), { name, selector })
  if (candidates.length !== 1) throw new Error('Read action must match exactly once: ' + name)
  const c = candidates[0]
  const allowedSubmit = name === '查询' && ['财务报表筛选', '核销单筛选'].includes(c.form)
  if (c.index < 0 || c.disabled || (c.type !== 'button' && !(c.type === 'submit' && allowedSubmit))) throw new Error('Read action control rejected')
  const target = c.ariaLabel
    ? selector + '[type="' + c.type + '"][aria-label=' + JSON.stringify(c.ariaLabel) + ']'
    : 'xpath=//button[@type="' + c.type + '" and not(ancestor::*[@role="dialog"]) and normalize-space(.)=' + JSON.stringify(c.text.replace(/\s+/g, ' ').trim()) + ']'
  await page.click(target)
}
export async function menu(page) {
  await noDialog(page)
  const needed = await page.evaluate(() => innerWidth < 768 && document.querySelector('button[aria-label="业务导航"]')?.getAttribute('aria-expanded') !== 'true')
  if (needed) { await page.snapshot(); await page.click('button[aria-label="业务导航"]'); await ready(page) }
}
async function summary(page, name) {
  const allowed = ['财务经营', '财务摘要']
  if (!allowed.includes(name)) throw new Error('Unreviewed summary')
  await page.snapshot()
  const matches = await page.evaluate(name => [...document.querySelectorAll('summary')].filter(e => e.getClientRects().length && e.innerText.trim() === name).length, name)
  if (matches !== 1) throw new Error('Summary not uniquely visible')
  await page.click('xpath=//summary[normalize-space(.)=' + JSON.stringify(name) + ']'); await ready(page)
}
export async function financeHome(page) {
  await ready(page); await menu(page)
  if (!await page.evaluate(() => [...document.querySelectorAll('summary')].find(e => e.innerText.trim() === '财务经营')?.parentElement.open)) await summary(page, '财务经营')
  if (await page.evaluate(() => [...document.querySelectorAll('summary')].find(e => e.innerText.trim() === '财务摘要')?.parentElement.open)) await summary(page, '财务摘要')
  await summary(page, '财务摘要'); await page.waitForURL('http://localhost:8080/finance'); await ready(page)
}
export async function financeReports(page) {
  await financeHome(page); await menu(page)
  if (!await page.evaluate(() => [...document.querySelectorAll('summary')].find(e => e.innerText.trim() === '财务摘要')?.parentElement.open)) { await summary(page, '财务摘要'); await menu(page) }
  await page.snapshot(); await page.click('loc=href:/finance/reports'); await ready(page)
}
export async function observe(page, id, directory, records) {
  await ready(page)
  const data = await page.evaluate(() => ({
    url: location.href, viewport: [innerWidth, innerHeight], scrollY,
    documentHeight: document.documentElement.scrollHeight,
    rootOverflow: document.documentElement.scrollWidth > innerWidth,
    text: document.querySelector('.react-workspace')?.innerText,
    bundle: [...document.scripts].map(e => e.src),
    cards: [...document.querySelectorAll('.finance-module-card')].map(e => ({title:e.querySelector('strong')?.innerText,metric:e.querySelector('em')?.innerText,label:e.querySelector('.finance-module-card-metric span')?.innerText,busy:e.getAttribute('aria-busy')})),
    rows: [...document.querySelectorAll('tr[data-row-key]')].map(e => e.innerText),
  }))
  await page.screenshot({path: directory + '/screenshots/' + id + '.png'})
  records.push({id,...data})
  const fs=await import('node:fs/promises')
  await fs.writeFile(directory+'/current.json',JSON.stringify(records,null,2))
  return data
}
export async function financeTax(page) {
  await financeHome(page); await menu(page)
  if (!await page.evaluate(() => [...document.querySelectorAll('summary')].find(e => e.innerText.trim() === '财务摘要')?.parentElement.open)) { await summary(page, '财务摘要'); await menu(page) }
  await page.snapshot(); await page.click('loc=href:/finance/tax'); await ready(page)
}
