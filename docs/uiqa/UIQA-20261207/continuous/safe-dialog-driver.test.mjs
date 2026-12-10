import assert from 'node:assert/strict'
import { allDialogsClosed, assertNoDialogBeforeOpen, selectSafeClose } from './safe-dialog-driver.mjs'
const dialogs = [{ index: 0, title: '旧弹窗', visible: false }, { index: 1, title: '管理快捷入口', visible: true }]
const add = { index: 8, dialogIndex: 1, visible: true, text: '添加快捷入口', type: 'submit', disabled: false }
assert.throws(() => selectSafeClose(dialogs, [add]), /safe close/)
assert.throws(() => selectSafeClose(dialogs, [{ ...add, text: '关闭' }]), /Submit/)
assert.throws(() => selectSafeClose(dialogs, [{ ...add, index: -1, text: '关闭', type: 'button' }]), /Negative/)
assert.equal(allDialogsClosed(dialogs), false)
assert.throws(() => assertNoDialogBeforeOpen(dialogs), /visible dialog/)
assert.equal(allDialogsClosed(dialogs.map((dialog) => ({ ...dialog, visible: false }))), true)
assert.equal(selectSafeClose(dialogs, [add, { ...add, index: 7, text: '关 闭', type: 'button' }]).index, 7)
assert.throws(() => selectSafeClose([{ index: 1, title: '未知业务弹窗', visible: true }], [{ ...add, text: '关闭', type: 'button' }]), /Unreviewed/)
console.log('8 safety assertions passed; no browser action or business API was called.')
const { closeKnownDraft } = await import('./safe-dialog-driver.mjs')
const clicks = []
const fakePage = {
  snapshot: async () => '', waitForLoadState: async () => {}, waitForFunction: async () => {},
  evaluate: async () => ({ dialogs, buttons: [add, { ...add, index: 7, text: '关闭', type: 'button' }] }),
  click: async (selector) => clicks.push(selector),
}
await closeKnownDraft(fakePage)
assert.equal(clicks[0], 'xpath=//*[@role="dialog"]//button[@type="button" and normalize-space(.)="关闭"]')
assert.equal(clicks[0].includes('nth='), false)
console.log('Cancellation selector excludes submit buttons and positional fallback.')
