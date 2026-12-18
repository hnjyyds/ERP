import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

vi.mock('@/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api')>()
  return {
    ...actual,
    listAuditLogs: vi.fn(),
    exportAuditLogs: vi.fn(),
  }
})

vi.mock('@/shared/print', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/print')>()
  return { ...actual, downloadCsv: vi.fn() }
})

import { AuditLogsPage } from '@/app/pages/system/AuditLogsPage'
import { setRuntimeSettings } from '@/app/pages/appHelpers'
import { exportAuditLogs, listAuditLogs, type AuditLogItem } from '@/api'
import { downloadCsv } from '@/shared/print'

const auditFixture: AuditLogItem = {
  id: 'audit-1',
  actor_user_id: 'u-finance',
  actor_name: '财务演示',
  action: 'submit',
  resource_type: 'reimbursement',
  resource_id: 'rb-1',
  resource_no: 'RB-AUDIT-001',
  summary: '提交报销单',
  payload: null,
  created_at: '2026-11-09T08:30:00',
}

describe('AuditLogsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.history.replaceState({}, '', '/system/audit-logs')
    setRuntimeSettings({ language: 'zh-CN', timeZone: 'Asia/Shanghai' })
    vi.mocked(listAuditLogs).mockResolvedValue({ items: [auditFixture], total: 1 })
    vi.mocked(exportAuditLogs).mockResolvedValue({
      filename: 'audit-logs.csv',
      content_type: 'text/csv',
      content: '时间,操作人\n2026-11-09,财务演示',
    })
  })

  it('首次进入空账套时说明日志自动生成，无须录入', async () => {
    vi.mocked(listAuditLogs).mockResolvedValue({ items: [], total: 0 })
    render(<AuditLogsPage />)
    expect(await screen.findByText('暂无审计记录')).toBeVisible()
    expect(screen.getByText(/系统会自动记录/)).toBeVisible()
    expect(screen.queryByText(/完成首次录入/)).toBeNull()
  })

  it('刷新及历史恢复筛选日期页容量，重置清除筛选并回第一页', async () => {
    window.history.replaceState({}, '', '/system/audit-logs?keyword=RB&date_from=2026-11-01&date_to=2026-11-30&page=2&page_size=20')
    vi.mocked(listAuditLogs).mockResolvedValue({ items: [auditFixture], total: 100 })
    render(<AuditLogsPage />)
    await waitFor(() => expect(listAuditLogs).toHaveBeenLastCalledWith(expect.objectContaining({
      keyword: 'RB', limit: 20, offset: 20, created_from: expect.any(String), created_to: expect.any(String),
    })))
    expect(screen.getByPlaceholderText('输入单号关键字')).toHaveValue('RB')
    expect(screen.getByDisplayValue('2026-11-01')).toHaveValue('2026-11-01')
    act(() => {
      window.history.pushState({}, '', '/system/audit-logs?keyword=NEXT&page=3&page_size=20')
      window.dispatchEvent(new PopStateEvent('popstate'))
    })
    await waitFor(() => expect(listAuditLogs).toHaveBeenLastCalledWith(expect.objectContaining({ keyword: 'NEXT', limit: 20, offset: 40 })))
    await userEvent.click(screen.getByRole('button', { name: /重\s*置/ }))
    await waitFor(() => expect(listAuditLogs).toHaveBeenLastCalledWith(expect.objectContaining({ keyword: undefined, limit: 20, offset: 0 })))
    expect(location.search).toBe('?page_size=20')
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('renders audit records with localized module and action', async () => {
    render(<AuditLogsPage />)

    expect(await screen.findByText('提交报销单')).toBeInTheDocument()
    expect(screen.getByText('RB-AUDIT-001')).toBeInTheDocument()
    expect(screen.getByText('报销')).toBeInTheDocument()
    expect(screen.getAllByText('提交').length).toBeGreaterThan(0)
    expect(screen.getByText('财务演示')).toBeInTheDocument()
  })

  it('searches by document number keyword', async () => {
    render(<AuditLogsPage />)
    await screen.findByText('提交报销单')

    await userEvent.type(screen.getByPlaceholderText('输入单号关键字'), 'RB-AUDIT')
    await userEvent.click(screen.getByRole('button', { name: /查\s*询/ }))

    await waitFor(() => {
      expect(listAuditLogs).toHaveBeenLastCalledWith(
        expect.objectContaining({ keyword: 'RB-AUDIT', limit: 50, offset: 0 }),
      )
    })
  })

  it('列表加载失败显示独立错误态并可重试', async () => {
    vi.mocked(listAuditLogs)
      .mockReset()
      .mockRejectedValueOnce(new Error('Failed to fetch'))
      .mockRejectedValueOnce(new Error('Failed to fetch'))
      .mockResolvedValue({ items: [auditFixture], total: 1 })

    render(<AuditLogsPage />)

    expect(await screen.findByText('加载失败')).toBeTruthy()
    expect(screen.queryByText('完成首次录入后，这里会显示对应记录')).toBeNull()

    await userEvent.type(screen.getByPlaceholderText('输入单号关键字'), 'RB-AUDIT')
    await userEvent.click(screen.getByRole('button', { name: /查\s*询/ }))
    await waitFor(() => {
      expect(listAuditLogs).toHaveBeenLastCalledWith(
        expect.objectContaining({ keyword: 'RB-AUDIT' }),
      )
    })
    expect(await screen.findByText('加载失败')).toBeTruthy()

    await userEvent.click(screen.getByRole('button', { name: /重\s*试/ }))

    expect(await screen.findByText('提交报销单')).toBeTruthy()
    expect(screen.getByPlaceholderText('输入单号关键字')).toHaveValue('RB-AUDIT')
    expect(listAuditLogs).toHaveBeenLastCalledWith(
      expect.objectContaining({ keyword: 'RB-AUDIT' }),
    )
  })

  it('exports current filter result as CSV', async () => {
    render(<AuditLogsPage />)
    await screen.findByText('提交报销单')

    await userEvent.click(screen.getByRole('button', { name: '导出 CSV' }))

    await waitFor(() => {
      expect(exportAuditLogs).toHaveBeenCalledWith(expect.not.objectContaining({ limit: 50 }))
      expect(downloadCsv).toHaveBeenCalledWith('audit-logs.csv', expect.stringContaining('财务演示'))
    })
  })
})
