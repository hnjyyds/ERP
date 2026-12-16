/** Ant restores focus before the page has finished unlocking its scroll position. */
export function restoreModalFocus(trigger?: HTMLButtonElement | null) {
  requestAnimationFrame(() => {
    const button = trigger ?? document.activeElement
    if (!(button instanceof HTMLButtonElement) || !button.isConnected || button.disabled) return
    if (trigger) button.focus({ preventScroll: true })
    const rect = button.getBoundingClientRect()
    const center = document.elementFromPoint?.(rect.left + rect.width / 2, rect.top + rect.height / 2)
    if (rect.top < 0 || rect.bottom > window.innerHeight || !button.contains(center ?? null)) {
      button.scrollIntoView?.({ block: 'center', inline: 'nearest', behavior: 'instant' })
    }
  })
}
