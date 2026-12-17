import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { revealDialogFocus } from '../revealDialogFocus'

function setup(labelHeight = 86) {
  let nextFrame: FrameRequestCallback | undefined
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
    nextFrame = callback
    return 1
  })
  render(
    <div role="dialog" onFocusCapture={revealDialogFocus}>
      <form>
        <label>
          税率
          <span className="ant-input-number"><input aria-label="税率" /></span>
          <span>百分比说明</span>
        </label>
        <div className="modal-actions" style={{ position: 'sticky' }}>
          <button type="button">取消</button>
        </div>
      </form>
    </div>,
  )
  const input = screen.getByRole('textbox')
  const cancel = screen.getByRole('button')
  const form = input.closest('form')!
  const label = input.closest('label')!
  const control = input.parentElement!
  Object.defineProperty(form, 'clientHeight', { value: 500 })
  Object.defineProperty(label, 'offsetHeight', { value: labelHeight })
  form.scrollBy = vi.fn()
  control.scrollIntoView = vi.fn()
  label.scrollIntoView = vi.fn()
  control.getBoundingClientRect = () => new DOMRect(0, 328, 200, 44)
  label.getBoundingClientRect = () => new DOMRect(0, 310, 200, labelHeight)
  cancel.parentElement!.getBoundingClientRect = () => new DOMRect(0, 350, 200, 150)
  input.focus()
  return { form, label, control, cancel, frame: () => nextFrame?.(0) }
}

describe('弹窗焦点与固定底栏', () => {
  afterEach(() => vi.restoreAllMocks())

  it('按多行底栏的实际位置露出字段和说明', () => {
    const { form, label, frame } = setup()
    frame()
    expect(label.scrollIntoView).toHaveBeenCalledOnce()
    expect(form.scrollBy).toHaveBeenCalledWith({ top: 58, behavior: 'instant' })
  })

  it('标签高于可用区域时优先完整显示组合输入框', () => {
    const { form, control, frame } = setup(400)
    frame()
    expect(control.scrollIntoView).toHaveBeenCalledOnce()
    expect(form.scrollBy).toHaveBeenCalledWith({ top: 34, behavior: 'instant' })
  })

  it('进入底栏不滚动表单', () => {
    const { form, cancel, frame } = setup()
    cancel.focus()
    frame()
    expect(form.scrollBy).not.toHaveBeenCalled()
  })
})
