export function invalidFieldProps(id: string, error: string | undefined) {
  return {
    id,
    'aria-invalid': Boolean(error),
    'aria-describedby': error ? `${id}-error` : undefined,
  }
}

export function focusFormField(id: string) {
  window.requestAnimationFrame(() => document.getElementById(id)?.focus())
}
