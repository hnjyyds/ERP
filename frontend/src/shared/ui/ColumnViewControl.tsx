/* eslint-disable react-refresh/only-export-components -- this module exports a hook that returns a memoized control */
import { Button, Dropdown, Menu, Tooltip, type MenuProps } from 'antd'
import { Columns3 } from 'lucide-react'
import { useCallback, useMemo, useRef, useState } from 'react'

import { t } from '@/app/appI18n'

const STORAGE_PREFIX = 'xinpei_view_columns:'

export type ColumnOption = {
  key: string
  title: string
  // 必选列不可隐藏（如主键/编号），避免空表头。
  required?: boolean
}

function readStored(viewKey: string): string[] | null {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + viewKey)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as string[]) : null
  } catch {
    return null
  }
}

function writeStored(viewKey: string, hidden: string[]): void {
  try {
    localStorage.setItem(STORAGE_PREFIX + viewKey, JSON.stringify(hidden))
  } catch {
    // 存储不可用时退化为内存态，不阻断使用。
  }
}

/**
 * 多视图列配置：按 viewKey 持久化隐藏列集合到 localStorage，
 * 返回当前可见列 key、判断函数与配置控件渲染器。
 */
export function useColumnView(viewKey: string, options: ColumnOption[]) {
  const [hidden, setHidden] = useState<string[]>(() => readStored(viewKey) ?? [])

  const isVisible = useCallback(
    (key: string) => !hidden.includes(key),
    [hidden],
  )

  const toggle = useCallback(
    (key: string, checked: boolean) => {
      setHidden((current) => {
        const next = checked
          ? current.filter((item) => item !== key)
          : current.includes(key)
            ? current
            : [...current, key]
        writeStored(viewKey, next)
        return next
      })
    },
    [viewKey],
  )

  const reset = useCallback(() => {
    setHidden([])
    writeStored(viewKey, [])
  }, [viewKey])

  const control = useMemo(
    () => (
      <ColumnViewControl options={options} isVisible={isVisible} onToggle={toggle} onReset={reset} />
    ),
    [options, isVisible, toggle, reset],
  )

  return { isVisible, control, hidden }
}

type ControlProps = {
  options: ColumnOption[]
  isVisible: (key: string) => boolean
  onToggle: (key: string, checked: boolean) => void
  onReset: () => void
}

function ColumnViewControl({ options, isVisible, onToggle, onReset }: ControlProps) {
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const menuItems: MenuProps['items'] = [
    ...options.map((option) => ({
      key: option.key,
      label: (
        <span
          role="button"
          tabIndex={option.required ? -1 : 0}
          style={{ cursor: option.required ? 'not-allowed' : 'pointer', opacity: option.required ? 0.5 : 1 }}
          onClick={(e) => {
            if (!option.required) {
              e.stopPropagation()
              onToggle(option.key, !isVisible(option.key))
            }
          }}
          onKeyDown={(event) => {
            if (!option.required && (event.key === 'Enter' || event.key === ' ')) {
              event.preventDefault()
              event.stopPropagation()
              onToggle(option.key, !isVisible(option.key))
            }
          }}
        >
          {option.title}
        </span>
      ),
      icon: isVisible(option.key) ? <span style={{ width: 14, display: 'inline-block' }}>✓</span> : <span style={{ width: 14 }} />,
      disabled: option.required,
    })),
    { type: 'divider' },
    {
      key: '__reset__',
      label: t('common.columnView.reset'),
      onClick: () => onReset(),
    },
  ]

  return (
    <Tooltip title={t('common.columnView.settings')}>
      <Dropdown
        open={open}
        onOpenChange={setOpen}
        dropdownRender={() => (
          <Menu
            selectable={false}
            items={menuItems}
            onKeyDown={(event) => {
              if (event.key !== 'Escape') return
              event.preventDefault()
              event.stopPropagation()
              setOpen(false)
              requestAnimationFrame(() => triggerRef.current?.focus())
            }}
          />
        )}
        trigger={['click']}
      >
        <Button
          ref={triggerRef}
          aria-label={t('common.columnView.settings')}
          className="toolbar-icon-button"
          icon={<Columns3 size={16} />}
        />
      </Dropdown>
    </Tooltip>
  )
}
