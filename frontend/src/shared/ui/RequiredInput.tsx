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
          setError(event.currentTarget.validationMessage)
          onInvalid?.(event)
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
