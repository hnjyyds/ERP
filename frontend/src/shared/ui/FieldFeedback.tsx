export function RequiredMark() {
  return <span aria-hidden="true" className="form-required-mark" />
}

export function FieldFeedback({ id, error }: { id: string; error?: string }) {
  return error ? <span id={`${id}-error`} className="form-field-error" role="alert">{error}</span> : null
}
