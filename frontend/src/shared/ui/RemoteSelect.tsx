import { Button, Select, Tag as _Tag } from 'antd'
import { useCallback, useEffect, useRef, useState } from 'react'

import { t } from '@/app/appI18n'
import { resolveErrorMessage } from '@/shared/errors'

export type RemoteSelectOption = {
  label: string
  value: string
  description?: string
  unit?: string
  specification?: string
  model?: string
}

type RemoteSelectProps = {
  allowClear?: boolean
  ariaDescribedBy?: string
  ariaInvalid?: boolean
  ariaLabel?: string
  disabled?: boolean
  fetchOptions: (query: string) => Promise<RemoteSelectOption[]>
  id?: string
  /** 编辑旧单时回填已选值，避免停用数据搜不到时只显示 ID。 */
  initialOption?: RemoteSelectOption
  /** 按 ID 回显 URL 中的已选值，避免首批候选未包含该值时显示内部 ID。 */
  resolveOption?: (value: string) => Promise<RemoteSelectOption | null>
  onChange?: (value: string, option: RemoteSelectOption | null) => void
  placeholder?: string
  required?: boolean
  status?: 'error' | 'warning'
  value?: string | null
}

export function RemoteSelect({
  allowClear = true,
  ariaDescribedBy,
  ariaInvalid,
  ariaLabel,
  disabled,
  fetchOptions,
  id,
  initialOption,
  resolveOption,
  onChange,
  placeholder = t('common.remoteSelect.placeholder'),
  required,
  status,
  value,
}: RemoteSelectProps) {
  const [options, setOptions] = useState<RemoteSelectOption[]>([])
  const [loading, setLoading] = useState(false)
  const [searching, setSearching] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [resolvedOption, setResolvedOption] = useState<RemoteSelectOption | null>(null)
  const mountedRef = useRef(false)
  const requestIdRef = useRef(0)
  const queryRef = useRef('')

  const loadOptions = useCallback(
    async (query: string) => {
      const requestId = ++requestIdRef.current
      queryRef.current = query
      setSearching(Boolean(query.trim()))
      setLoading(true)
      setLoadError(null)
      try {
        const items = await fetchOptions(query)
        if (!mountedRef.current || requestId !== requestIdRef.current) return
        setOptions(items)
      } catch (caught) {
        if (mountedRef.current && requestId === requestIdRef.current) {
          setLoadError(resolveErrorMessage(caught, t('common.empty.loadFailedTitle')))
        }
      } finally {
        if (mountedRef.current && requestId === requestIdRef.current) setLoading(false)
      }
    },
    [fetchOptions],
  )

  useEffect(() => {
    mountedRef.current = true
    void loadOptions('')
    return () => {
      mountedRef.current = false
      requestIdRef.current += 1
    }
  }, [loadOptions])

  useEffect(() => {
    if (!value || !resolveOption) return
    let cancelled = false
    void resolveOption(value)
      .then((option) => { if (!cancelled) setResolvedOption(option) })
      .catch(() => { if (!cancelled) setResolvedOption(null) })
    return () => { cancelled = true }
  }, [value, resolveOption])

  const baseOptions =
    initialOption && !options.some((option) => option.value === initialOption.value)
      ? [initialOption, ...options]
      : options
  const resolvedOptions =
    resolvedOption && resolvedOption.value === value && !baseOptions.some((option) => option.value === value)
      ? [resolvedOption, ...baseOptions]
      : baseOptions

  return (
    <Select
      allowClear={allowClear}
      aria-describedby={ariaDescribedBy}
      aria-invalid={ariaInvalid}
      aria-label={ariaLabel}
      aria-required={required}
      disabled={disabled}
      filterOption={false}
      id={id}
      loading={loading}
      labelRender={(selected) =>
        resolvedOptions.find((option) => option.value === selected.value)?.label ?? selected.label ?? selected.value
      }
      notFoundContent={
        loading ? t('common.remoteSelect.searching') : loadError ? (
          <div role="alert">
            <p>{loadError}</p>
            <Button
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => void loadOptions(queryRef.current)}
            >
              {t('common.empty.retry')}
            </Button>
          </div>
        ) : t('common.remoteSelect.noResults')
      }
      onChange={(nextValue, option) => {
        const raw = Array.isArray(option) ? option[0] : option
        const rawOption = raw as RemoteSelectOption & { data?: RemoteSelectOption } | null | undefined
        onChange?.(nextValue ?? '', rawOption?.data ?? rawOption ?? null)
      }}
      onSearch={(query) => void loadOptions(query)}
      optionLabelProp="label"
      optionRender={(option) => {
        const item = option.data as RemoteSelectOption
        return (
          <div className="remote-select-option">
            <span className="remote-select-option-title">{item.label}</span>
            {item.description ? (
              <span className="remote-select-option-desc">{item.description}</span>
            ) : null}
          </div>
        )
      }}
      // An off-page selection still needs its label, but must not appear as a false search hit.
      options={loading || loadError ? [] : searching ? options : resolvedOptions}
      placeholder={placeholder}
      showSearch
      status={status}
      style={{ width: '100%', minWidth: 0 }}
      value={value || undefined}
    />
  )
}
