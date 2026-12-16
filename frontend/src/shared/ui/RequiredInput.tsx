import { Input, type InputProps } from 'antd'
import { useId, useState } from 'react'

import { FieldFeedback } from './FieldFeedback'

/** Keep the browser's submission guard and make its error available after blur. */
export function ValidatedInput({
  id,
  className,
  onInvalid,
  onChange,
  onInput,
  'aria-describedby': description,
  ...props
}: InputProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const [error, setError] = useState('')
  const describedBy = [description, error && `${inputId}-native-error`].filter(Boolean).join(' ')

  return (
    <>
      <Input
        {...props}
        id={inputId}
        className={className ? `validated-native-input ${className}` : 'validated-native-input'}
        aria-invalid={error ? true : props['aria-invalid']}
        aria-describedby={describedBy || undefined}
        onInvalid={(event) => {
          const input = event.currentTarget
          setError(input.validationMessage)
          onInvalid?.(event)
          // Keep the browser's validation guard, but don't cover the inline quantity error.
          if (input.type === 'number' && input.required && !event.defaultPrevented) {
            event.preventDefault()
            if (!input.form || input.form.querySelector(':invalid') === input) {
              input.focus({ preventScroll: true })
              input.scrollIntoView?.({ block: 'center', inline: 'nearest' })
            }
          }
        }}
        onChange={(event) => {
          if (error) setError(event.currentTarget.validationMessage)
          onChange?.(event)
        }}
        onInput={onInput ? (event) => {
          onInput(event)
          if (error) setError(event.currentTarget.validationMessage)
        } : undefined}
      />
      <FieldFeedback id={`${inputId}-native`} error={error} />
    </>
  )
}

export function RequiredInput(props: InputProps) {
  return <ValidatedInput {...props} required />
}
