// Audit helper for subsequent UI work. Importing this module performs no browser action.
const cancelNames = new Map([
  ['新增日程', '取消'], ['发布公告', '取消'], ['新增待办', '取消'],
  ['管理快捷入口', '关闭'], ['编辑日程', '取消'], ['核销单领用', '取消'],
  ['日程详情', '关闭'], ['改派', '取消'],
  ['确认完成该待办？', '取消'], ['确认取消该待办？', '取消'],
])
export const normalize = (value) => String(value ?? '').replace(/\s/g, '')
export function allDialogsClosed(dialogs) {
  return !dialogs.some((dialog) => dialog.visible)
}
export function assertNoDialogBeforeOpen(dialogs) {
  if (!allDialogsClosed(dialogs)) throw new Error('Refusing to open: a visible dialog still exists')
}
export function selectSafeClose(dialogs, buttons, mode = 'cancel') {
  const visible = dialogs.filter((dialog) => dialog.visible)
  if (visible.length !== 1) throw new Error('Expected exactly one visible dialog')
  const dialog = visible[0]
  if (!cancelNames.has(dialog.title)) throw new Error('Unreviewed dialog: ' + dialog.title)
  const expected = mode === 'x' ? 'Close' : cancelNames.get(dialog.title)
  const matches = buttons.filter((button) => button.visible && button.dialogIndex === dialog.index &&
    normalize(mode === 'x' ? button.ariaLabel : button.text) === normalize(expected))
  if (matches.length !== 1) throw new Error('Expected one explicit safe close button: ' + expected)
  const button = matches[0]
  if (!Number.isInteger(button.index) || button.index < 0) throw new Error('Negative or invalid selector index rejected')
  if (button.type !== 'button' || button.disabled) throw new Error('Submit, reset, or disabled button rejected')
  return button
}
export async function readDialogState(page) {
  return page.evaluate(() => {
    const visible = (element) => Boolean(element.getClientRects().length) &&
      getComputedStyle(element).visibility !== 'hidden' && getComputedStyle(element).display !== 'none'
    const nodes = [...document.querySelectorAll('[role="dialog"]')]
    return {
      dialogs: nodes.map((element, index) => ({ index, visible: visible(element),
        title: element.querySelector('.ant-modal-title')?.textContent.trim() ?? '' })),
      buttons: [...document.querySelectorAll('[role="dialog"] button')].map((element, index) => ({
        index, dialogIndex: nodes.indexOf(element.closest('[role="dialog"]')), visible: visible(element),
        text: element.innerText, ariaLabel: element.getAttribute('aria-label'),
        type: element.type, disabled: element.disabled,
      })),
    }
  })
}
export async function waitForEveryDialogClosed(page) {
  await page.waitForFunction(() => [...document.querySelectorAll('[role="dialog"]')].every((element) =>
    !element.getClientRects().length || getComputedStyle(element).visibility === 'hidden' || getComputedStyle(element).display === 'none'))
}
export async function closeKnownDraft(page, mode = 'cancel') {
  await page.waitForLoadState('networkidle', { timeout: 30000, idleMs: 250 })
  await page.waitForFunction(() => !document.getAnimations().some(a => a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming().endTime)))
  await page.snapshot()
  const state = await readDialogState(page)
  const target = selectSafeClose(state.dialogs, state.buttons, mode)
  // Never use an ordinal fallback for a cancellation. The final selector also
  // excludes submit buttons, even if the DOM changes after the checks above.
  const selector = mode === 'x'
    ? '[role="dialog"] button[type="button"][aria-label="Close"]'
    : 'xpath=//*[@role="dialog"]//button[@type="button" and normalize-space(.)=' + JSON.stringify(target.text.replace(/\s+/g, ' ').trim()) + ']'
  await page.click(selector)
  await waitForEveryDialogClosed(page)
}

const draftOpeners = new Map([
  ['新增日程', { path: '/', selector: '.dashboard-panel-heading button' }],
  ['发布公告', { path: '/', selector: '.dashboard-panel-heading button' }],
  ['管理快捷入口', { path: '/', selector: '.dashboard-panel-heading button' }],
  ['新增待办', { path: '/', selector: '.dashboard-panel-heading button' }],
  ['领用核销单', { path: '/finance/tax', title: '核销单领用', selector: 'form[aria-label="核销单筛选"] button' }],
])
export async function openKnownDraft(page, name) {
  const rule = draftOpeners.get(name)
  if (!rule) throw new Error('Unreviewed draft opener')
  await page.waitForLoadState('networkidle', { timeout: 30000, idleMs: 250 })
  await page.waitForFunction(() => !document.getAnimations().some(a => a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming().endTime)))
  await page.snapshot({ scope: 'full_page' })
  const state = await readDialogState(page)
  assertNoDialogBeforeOpen(state.dialogs)
  const match = await page.evaluate(({ rule, name }) => {
    if (location.origin !== 'http://localhost:8080' || location.pathname !== rule.path) throw new Error('Wrong opener route')
    return [...document.querySelectorAll(rule.selector)].map((element, index) => ({
      index, label: (element.getAttribute('aria-label') || element.innerText).replace(/\s/g, ''),
      ariaLabel: element.getAttribute('aria-label'), text: element.innerText,
      visible: Boolean(element.getClientRects().length) && getComputedStyle(element).visibility !== 'hidden',
      type: element.type, disabled: element.disabled, inDialog: Boolean(element.closest('[role="dialog"]')),
    })).filter((element) => element.visible && element.label === name.replace(/\s/g, ''))
  }, { rule, name })
  if (match.length !== 1 || match[0].index < 0 || match[0].type !== 'button' || match[0].disabled || match[0].inDialog) {
    throw new Error('Draft opener is not a unique, enabled, non-submit page button')
  }
  const target = match[0]
  const selector = target.ariaLabel
    ? rule.selector + '[type="button"][aria-label=' + JSON.stringify(target.ariaLabel) + ']'
    : 'xpath=//button[@type="button" and not(ancestor::*[@role="dialog"]) and normalize-space(.)=' + JSON.stringify(target.text.replace(/\s+/g, ' ').trim()) + ']'
  await page.click(selector)
  await page.waitForFunction((title) => {
    const visible = [...document.querySelectorAll('[role="dialog"]')].filter((element) =>
      element.getClientRects().length && getComputedStyle(element).visibility !== 'hidden')
    return visible.length === 1 && visible[0].querySelector('.ant-modal-title')?.textContent.trim() === title
  }, rule.title ?? name)
}
