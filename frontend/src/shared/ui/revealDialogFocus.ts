import type { FocusEvent } from 'react'

const gap = 12

// Ant's focus trap can move focus with preventScroll, even across nested scroll areas.
export function revealDialogFocus({ target }: FocusEvent<HTMLElement>) {
  if (!target.closest('[role="dialog"]') || target.tabIndex < 0 || !target.matches(':focus-visible')) return
  requestAnimationFrame(() => {
    if (document.activeElement !== target) return
    const control =
      target.closest('.ant-select, .ant-input-number, .ant-picker, .ant-input-affix-wrapper') ?? target
    const form = target.closest('form')
    const actions = form?.querySelector(':scope > .modal-actions')
    const sticky = actions && !actions.contains(target) && getComputedStyle(actions).position === 'sticky'

    // Include the field's hint if the complete label fits above even a multi-row footer.
    const label = control.closest('label')
    const field =
      sticky && form && label && label.offsetHeight > 0 &&
      label.offsetHeight + 2 * gap <= form.clientHeight - actions.getBoundingClientRect().height
        ? label
        : control
    field.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
    if (!sticky || !form) return

    // Native scrolling treats the area behind a sticky footer as visible.
    const bottom = Math.max(field.getBoundingClientRect().bottom, control.getBoundingClientRect().bottom)
    const overlap = bottom + gap - actions.getBoundingClientRect().top
    if (overlap > 0) form.scrollBy({ top: Math.ceil(overlap), behavior: 'instant' })
  })
}
