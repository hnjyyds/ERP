import { expect, it } from 'vitest'
import { formatOrganizationDateTime } from '../organization/organizationHelpers'
import { getRuntimeSettings, setRuntimeSettings } from '../helpers/runtimeSettings'

it('按系统设置解释无时区的 UTC 时间，并保留显式时区', () => {
  const previous = getRuntimeSettings()
  try {
    setRuntimeSettings({ language: 'zh-CN', timeZone: 'Asia/Shanghai' })
    expect(formatOrganizationDateTime('2026-12-18T10:37:42')).toBe('2026-12-18 18:37')
    expect(formatOrganizationDateTime('2026-12-18T18:37:42+08:00')).toBe('2026-12-18 18:37')
    setRuntimeSettings({ language: 'en-US', timeZone: 'UTC' })
    expect(formatOrganizationDateTime('2026-12-18T10:37:42Z')).toBe('2026-12-18 10:37')
    expect(formatOrganizationDateTime(null)).toBe('-')
  } finally {
    setRuntimeSettings(previous)
  }
})
