import { describe, it, expect, vi, beforeEach } from 'vitest'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

vi.mock('@/shared/ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/ui')>()
  return {
    ...actual,
    Metric: ({ label, value }: { label: string; value: number | string }) => (
      <span data-testid="metric">{`${label}: ${value}`}</span>
    ),
  }
})

vi.mock('@/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api')>()
  return {
    ...actual,
    createQualityInspection: vi.fn().mockRejectedValue(new Error('stop after payload capture')),
    createQualityReinspection: vi.fn(),
    getQualityInspection: vi.fn().mockRejectedValue(new Error('unavailable')),
    getQualityInboundEligibility: vi.fn().mockResolvedValue(null),
    listAssignableUsers: vi.fn().mockResolvedValue({
      users: [
        {
          id: 'user-qc',
          username: 'qc',
          display_name: '演示 QC 专员',
          department_name: '品质部',
          avatar_type: 'preset',
          avatar_value: 'rose-signal',
        },
      ],
    }),
    listPurchaseContracts: vi.fn().mockResolvedValue({
      items: [
        {
          id: 'pc-001',
          code: 'PC-QC-001',
          supplier_id: 'supplier-001',
          supplier_name: '华东包装制品厂',
          contract_date: '2026-08-05',
          delivery_date: '2026-08-30',
        },
      ],
      total: 1,
    }),
    listQualityInspections: vi.fn().mockResolvedValue({
      items: [],
      total: 0,
      summary: {
        pending_count: 0,
        in_progress_count: 0,
        completed_count: 0,
        cancelled_count: 0,
        overdue_count: 0,
        open_issue_count: 0,
        my_action_count: 0,
      },
    }),
    resolveQualityIssue: vi.fn(),
    updateQualityInspection: vi.fn(),
  }
})

import { QualityInspectionsPage } from '@/app/pages/quality/QualityInspectionsPage'
import {
  createQualityInspection,
  createQualityReinspection,
  getQualityInboundEligibility,
  getQualityInspection,
  listAssignableUsers,
  listPurchaseContracts,
  listQualityInspections,
  resolveQualityIssue,
  type QualityInspection,
} from '@/api'

describe('QualityInspectionsPage', () => {
  const onNavigate = vi.fn()
  const currentUser = {
    id: 'user-current',
    username: 'current-qc',
    display_name: '当前 QC',
    department_name: '品质部',
    avatar_type: 'preset' as const,
    avatar_value: 'rose-signal',
    roles: ['QC 专员'],
    permissions: ['quality:inspection:edit'],
  }

  beforeEach(() => {
    vi.clearAllMocks()
    window.history.replaceState({}, '', '/quality/inspections')
  })

  function metricTexts() {
    return screen.getAllByTestId('metric').map((element) => element.textContent)
  }

  it('renders without crashing', () => {
    const { container } = render(
      <QualityInspectionsPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />,
    )
    expect(container).toBeTruthy()
  })

  it('renders summary strip with QC metrics', () => {
    render(
      <QualityInspectionsPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />,
    )
    expect(screen.getByLabelText('QC 任务概览')).toBeTruthy()
  })

  it('renders search panel title', () => {
    render(
      <QualityInspectionsPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />,
    )
    expect(screen.getByText('QC 任务列表')).toBeTruthy()
  })

  it('空列表提示手动创建，且可从空状态直接打开新增弹窗', async () => {
    const user = userEvent.setup()
    await act(async () => {
      render(
        <QualityInspectionsPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />,
      )
    })

    expect(
      await screen.findByText('审批采购合同后请在此创建 QC 任务，或点击“新增 QC 单”手动创建'),
    ).toBeTruthy()

    await waitFor(() => {
      expect(window.getComputedStyle(screen.getByRole('button', { name: '去新增 QC 单' })).pointerEvents)
        .not.toBe('none')
    })
    await user.click(screen.getByRole('button', { name: '去新增 QC 单' }))
    expect(await screen.findByText('建立 QC 任务')).toBeTruthy()
  })

  it('renders filter inputs', async () => {
    const user = userEvent.setup()
    render(
      <QualityInspectionsPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />,
    )
    expect(screen.getByPlaceholderText('QC 单号 / 合同 / 供应商')).toBeTruthy()
    expect(screen.queryByRole('combobox', { name: '供应商筛选' })).toBeNull()
    await user.click(screen.getByRole('button', { name: /更多筛选/ }))
    const supplierSelect = screen.getByRole('combobox', { name: '供应商筛选' })
    const contractSelect = screen.getByRole('combobox', { name: '采购合同筛选' })
    expect(supplierSelect.closest('label')).toHaveClass('entity-search-filter')
    expect(contractSelect.closest('label')).toHaveClass('entity-search-filter')
    expect(listPurchaseContracts).toHaveBeenCalledWith(
      expect.objectContaining({ approval_status: 'approved' }),
    )
    expect(screen.getByRole('button', { name: '重置筛选' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '刷新列表' })).toBeTruthy()
  })

  it('refreshes with current filters and resets to the full task list', async () => {
    const user = userEvent.setup()
    render(
      <QualityInspectionsPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />,
    )
    await waitFor(() => expect(listQualityInspections).toHaveBeenCalled())

    const searchInput = screen.getByPlaceholderText('QC 单号 / 合同 / 供应商')
    await user.type(searchInput, 'QC-TEST')
    await user.click(screen.getByRole('button', { name: '刷新列表' }))
    await waitFor(() => {
      expect(listQualityInspections).toHaveBeenLastCalledWith(
        expect.objectContaining({ q: 'QC-TEST' }),
      )
    })

    await user.click(screen.getByRole('button', { name: '重置筛选' }))
    expect(searchInput).toHaveValue('')
    await waitFor(() => {
      expect(listQualityInspections).toHaveBeenLastCalledWith(
        expect.objectContaining({
          q: undefined,
          status: undefined,
          result: undefined,
          supplier_id: undefined,
          purchase_contract_id: undefined,
          inspector_user_id: undefined,
          limit: 50,
          offset: 0,
        }),
      )
    })
  })

  it('opens a task-only modal without inspection result fields', async () => {
    const user = userEvent.setup()
    render(
      <QualityInspectionsPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />,
    )
    const addButton = screen.getByText('新增 QC 单')
    await user.click(addButton)
    const modal = screen.getByText('建立 QC 任务').closest<HTMLElement>('.ant-modal')
    expect(modal).toBeTruthy()
    expect(modal!.querySelector('#quality-scheduled-at')).toBeTruthy()
    expect(within(modal!).queryByText('查验结果')).toBeNull()
    expect(within(modal!).queryByText('查验明细')).toBeNull()
  })

  it('creates a scheduled pending task for the selected employee without a result', async () => {
    const user = userEvent.setup()
    render(
      <QualityInspectionsPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />,
    )

    await user.click(screen.getByText('新增 QC 单'))
    await waitFor(() => expect(listAssignableUsers).toHaveBeenCalledTimes(1))

    const contractSelect = screen.getByRole('combobox', { name: '采购合同' })
    await user.click(contractSelect)
    await user.click(await screen.findByText('PC-QC-001 / 华东包装制品厂'))
    expect(listPurchaseContracts).toHaveBeenCalledWith(
      expect.objectContaining({ approval_status: 'approved' }),
    )

    const inspectorSelect = screen.getByRole('combobox', { name: '负责人' })
    expect(screen.queryByRole('textbox', { name: '负责人' })).toBeNull()
    await user.click(inspectorSelect)
    await user.click(await screen.findByText('演示 QC 专员 / qc / 品质部'))

    const scheduledAtInput = document.querySelector<HTMLInputElement>('#quality-scheduled-at')
    expect(scheduledAtInput).toBeTruthy()
    fireEvent.input(scheduledAtInput!, {
      target: { value: '2026-08-26T09:00' },
    })

    const submitButton = screen.getByRole('button', { name: '创建 QC 任务' })
    expect(submitButton.closest('.ant-modal-footer')).toBeTruthy()
    const form = document.querySelector<HTMLFormElement>('#quality-task-form')
    expect(form).toBeTruthy()
    fireEvent.submit(form!)

    await waitFor(() => {
      expect(createQualityInspection).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'pending',
          scheduled_at: '2026-08-26T09:00',
          inspector_id: 'user-qc',
          inspector_name: '演示 QC 专员',
          inspected_at: null,
          result: null,
          lines: [],
          issues: [],
        }),
      )
    })
  })

  it('lists the missing required fields and does not submit an incomplete inspection', async () => {
    const user = userEvent.setup()
    render(
      <QualityInspectionsPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />,
    )

    await user.click(screen.getByText('新增 QC 单'))
    const submitButton = screen.getByRole('button', { name: '创建 QC 任务' })
    expect(submitButton.closest('.ant-modal-footer')).toBeTruthy()
    const form = document.querySelector<HTMLFormElement>('#quality-task-form')
    expect(form).toBeTruthy()
    fireEvent.submit(form!)

    expect(await screen.findByText('请完善以下 1 项信息')).toBeTruthy()
    expect(screen.getByText('采购合同：请选择采购合同')).toBeTruthy()
    expect(screen.getByRole('combobox', { name: '采购合同' }).getAttribute('aria-invalid')).toBe(
      'true',
    )
    expect(screen.getByText('采购合同', { selector: '.form-field-label' }).textContent).toContain(
      '*',
    )
    expect(createQualityInspection).not.toHaveBeenCalled()
  })

  it('renders without detail view when no detailId', () => {
    render(
      <QualityInspectionsPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />,
    )
    expect(screen.queryByText('QC 查验明细和入库判定')).toBeFalsy()
  })

  it('closes an exception before creating a reinspection task', async () => {
    const user = userEvent.setup()
    const failedInspection = {
      id: 'qc-failed-001',
      code: 'QC-FAILED-001',
      purchase_contract_id: 'pc-001',
      purchase_contract_no: 'PC-QC-001',
      supplier_id: 'supplier-001',
      supplier_name: '华东包装制品厂',
      status: 'completed' as const,
      scheduled_at: '2026-08-20T09:00:00',
      inspected_at: '2026-08-20',
      result: 'failed',
      inspector_id: 'user-qc',
      inspector_name: '演示 QC 专员',
      qc_user_id: 'user-qc',
      qc_user_name: '演示 QC 专员',
      issue_summary: null,
      attachment_group_id: null,
      owner_user_id: 'user-current',
      lines: [],
      issues: [
        {
          id: 'issue-001',
          inspection_id: 'qc-failed-001',
          line_id: null,
          issue_type: '包装破损',
          severity: 'major',
          description: '包装破损 10 件',
          corrective_action: '重新包装',
          status: 'open',
          attachment_group_id: null,
          attachments: [],
        },
      ],
      attachments: [],
      events: [],
    }
    const resolvedInspection = {
      ...failedInspection,
      issues: [
        {
          ...failedInspection.issues[0],
          status: 'resolved',
          resolution_note: '供应商已重新包装',
        },
      ],
    }
    vi.mocked(listQualityInspections).mockResolvedValueOnce({
      items: [failedInspection],
      total: 1,
      summary: {
        pending_count: 0,
        in_progress_count: 0,
        completed_count: 1,
        cancelled_count: 0,
        overdue_count: 0,
        open_issue_count: 1,
        my_action_count: 0,
      },
    })
    vi.mocked(resolveQualityIssue).mockResolvedValueOnce(resolvedInspection)
    vi.mocked(getQualityInboundEligibility).mockResolvedValueOnce({
      purchase_contract_id: failedInspection.purchase_contract_id,
      eligible: false,
      latest_inspection_id: failedInspection.id,
      latest_status: 'completed',
      latest_result: 'failed',
      inspected_at: failedInspection.inspected_at,
      reason: '最近一次 QC 未通过',
    })
    vi.mocked(createQualityReinspection).mockResolvedValueOnce({
      ...resolvedInspection,
      id: 'qc-recheck-001',
      code: 'QC-RECHECK-001',
      status: 'pending',
      inspected_at: null,
      result: null,
      issues: [],
      parent_inspection_id: failedInspection.id,
      reinspection_no: 1,
    })
    render(
      <QualityInspectionsPage
        currentUser={currentUser}
        detailId={failedInspection.id}
        onNavigate={onNavigate}
      />,
    )

    await user.click(await screen.findByRole('button', { name: '关闭异常' }))
    await user.type(screen.getByRole('textbox', { name: '关闭说明' }), '供应商已重新包装')
    await user.click(screen.getByRole('button', { name: '确认关闭异常' }))
    await waitFor(() => {
      expect(resolveQualityIssue).toHaveBeenCalledWith(
        failedInspection.id,
        'issue-001',
        expect.objectContaining({ resolution_note: '供应商已重新包装' }),
      )
    })

    const reinspectionButton = await screen.findByRole('button', { name: '发起复检' })
    expect(reinspectionButton).not.toBeDisabled()
    await user.click(reinspectionButton)
    await user.click(screen.getByRole('button', { name: '创建复检任务' }))
    await waitFor(() => {
      expect(createQualityReinspection).toHaveBeenCalledWith(
        failedInspection.id,
        expect.objectContaining({ inspector_id: 'user-qc' }),
      )
    })
  })

  const older = {
    id: 'old-id', code: 'QC-OLD', purchase_contract_id: 'contract', purchase_contract_no: 'PC-21',
    status: 'completed', result: 'passed', lines: [], issues: [], events: [], attachments: [],
    scheduled_at: '2026-11-13T09:00:00', inspected_at: '2026-11-13', inspector_name: '测试人员',
  } as unknown as QualityInspection
  const latest: QualityInspection = {
    ...older, id: 'new-id', code: 'QC-NEW', status: 'pending', result: null, inspected_at: null,
  }
  const pendingDecision = {
    purchase_contract_id: 'contract', latest_inspection_id: 'new-id', eligible: false,
    latest_status: 'pending' as const, latest_result: null, inspected_at: null, reason: '最新 QC 任务尚未完成',
  }
  function mockPage(items: QualityInspection[]) {
    vi.mocked(listQualityInspections).mockResolvedValueOnce({
      items, total: items.length,
      summary: {
        pending_count: 1, in_progress_count: 0, completed_count: 1, cancelled_count: 0,
        overdue_count: 0, open_issue_count: 0, my_action_count: 0,
      },
    })
  }

  it('分开显示已完成的当前任务和待查验的同合同最新任务，保留本人列表返回地址', async () => {
    window.history.replaceState({}, '', '/quality/inspections/old-id?returnTo=%2Fquality%2Ftasks%3Fpage%3D2')
    mockPage([latest, older])
    vi.mocked(getQualityInboundEligibility).mockResolvedValueOnce(pendingDecision)
    render(<QualityInspectionsPage detailId={older.id} currentUser={currentUser} onNavigate={onNavigate} />)
    const current = await screen.findByText('当前任务 · QC-OLD')
    expect(screen.queryAllByTestId('metric')).toHaveLength(0)
    expect(current.parentElement).toHaveTextContent('任务状态：已完成 / 查验结果：通过')
    expect(current.parentElement).not.toHaveTextContent('尚未完成')
    const other = await screen.findByText('同合同最新任务 · QC-NEW · 待查验')
    expect(other.parentElement).toHaveTextContent('最新 QC 任务尚未完成')
    expect(other.parentElement).not.toHaveTextContent('已完成 / 查验结果：通过')
    expect(getQualityInspection).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: '查看最新任务' }))
    expect(onNavigate).toHaveBeenCalledWith('/quality/inspections/new-id?returnTo=%2Fquality%2Ftasks%3Fpage%3D2')
  })

  it('最新任务不在列表时按 ID 补查，切换到最新任务后不再出现重复入口', async () => {
    mockPage([older])
    vi.mocked(getQualityInboundEligibility).mockResolvedValueOnce(pendingDecision).mockResolvedValueOnce(pendingDecision)
    vi.mocked(getQualityInspection).mockResolvedValueOnce(latest).mockResolvedValueOnce(latest)
    const show = (detailId: string) => (
      <QualityInspectionsPage detailId={detailId} currentUser={currentUser} onNavigate={onNavigate} />
    )
    const { rerender } = render(show(older.id))
    expect(await screen.findByText('同合同最新任务 · QC-NEW · 待查验')).toBeVisible()
    expect(getQualityInspection).toHaveBeenCalledWith(latest.id)
    rerender(show(latest.id))
    expect(await screen.findByText('当前任务 · QC-NEW')).toBeVisible()
    expect(await screen.findByText(pendingDecision.reason)).toBeVisible()
    expect(screen.queryByText('查看最新任务')).toBeNull()
    expect(onNavigate).not.toHaveBeenCalled()
  })

  it('最新任务不可见时保留当前单，隐藏内部标识和不可用跳转', async () => {
    mockPage([older])
    vi.mocked(getQualityInboundEligibility).mockResolvedValueOnce(pendingDecision)
    render(<QualityInspectionsPage detailId={older.id} currentUser={currentUser} onNavigate={onNavigate} />)
    expect(await screen.findByText(/暂时无法读取最新任务的单号/)).toBeVisible()
    expect(screen.getByText('当前任务 · QC-OLD')).toBeVisible()
    expect(document.body).not.toHaveTextContent(latest.id)
    expect(screen.queryByText('查看最新任务')).toBeNull()
  })

  it('切换合同后旧判定晚到，不能覆盖当前合同或显示错误的最新任务', async () => {
    const second = {
      ...latest, id: 'next-id', code: 'QC-NEXT', purchase_contract_id: 'pc-two', purchase_contract_no: 'PC-22',
    }
    mockPage([older, latest, second])
    let finish!: (result: typeof pendingDecision) => void
    vi.mocked(getQualityInboundEligibility)
      .mockImplementationOnce(() => new Promise((resolve) => { finish = resolve }))
      .mockResolvedValueOnce({
        ...pendingDecision, purchase_contract_id: 'pc-two', latest_inspection_id: second.id,
      })
    const show = (id: string) => (
      <QualityInspectionsPage detailId={id} currentUser={currentUser} onNavigate={onNavigate} />
    )
    const { rerender } = render(show(older.id))
    await waitFor(() => expect(getQualityInboundEligibility).toHaveBeenCalledWith('contract'))
    rerender(show(second.id))
    expect(await screen.findByText('合同 PC-22 的入库判定')).toBeVisible()
    await act(async () => { finish(pendingDecision) })
    expect(screen.getByText('当前任务 · QC-NEXT')).toBeVisible()
    expect(screen.queryByText(/同合同最新任务/)).toBeNull()
    expect(screen.queryByText('查看最新任务')).toBeNull()
  })

  it('入库判定失败不以当前任务通过推断合同已经放行', async () => {
    mockPage([older])
    vi.mocked(getQualityInboundEligibility).mockRejectedValueOnce(new Error('offline'))
    render(<QualityInspectionsPage detailId={older.id} currentUser={currentUser} onNavigate={onNavigate} />)
    expect(await screen.findByText('入库判定加载失败')).toBeVisible()
    expect(screen.getByText('当前任务 · QC-OLD')).toBeVisible()
    expect(document.querySelector('.quality-eligibility.eligible')).toBeNull()
  })

  it('does not offer reinspection from a stale failed task', async () => {
    const staleInspection = {
      id: 'qc-failed-old',
      code: 'QC-FAILED-OLD',
      purchase_contract_id: 'pc-001',
      purchase_contract_no: 'PC-QC-001',
      supplier_id: 'supplier-001',
      supplier_name: '华东包装制品厂',
      status: 'completed' as const,
      scheduled_at: '2026-08-20T09:00:00',
      inspected_at: '2026-08-20',
      result: 'failed',
      inspector_id: 'user-qc',
      inspector_name: '演示 QC 专员',
      qc_user_id: 'user-qc',
      qc_user_name: '演示 QC 专员',
      issue_summary: null,
      attachment_group_id: null,
      owner_user_id: 'user-current',
      lines: [],
      issues: [
        {
          id: 'issue-old',
          inspection_id: 'qc-failed-old',
          line_id: null,
          issue_type: '包装破损',
          severity: 'major',
          description: '已整改',
          corrective_action: '重新包装',
          status: 'resolved',
          attachment_group_id: null,
          attachments: [],
        },
      ],
      attachments: [],
      events: [],
    }
    vi.mocked(listQualityInspections).mockResolvedValueOnce({
      items: [staleInspection],
      total: 1,
      summary: {
        pending_count: 0,
        in_progress_count: 0,
        completed_count: 1,
        cancelled_count: 0,
        overdue_count: 0,
        open_issue_count: 0,
        my_action_count: 0,
      },
    })
    vi.mocked(getQualityInboundEligibility).mockResolvedValueOnce({
      purchase_contract_id: staleInspection.purchase_contract_id,
      eligible: true,
      latest_inspection_id: 'qc-recheck-new',
      latest_status: 'completed',
      latest_result: 'passed',
      inspected_at: '2026-08-22',
      reason: 'QC 已通过',
    })

    render(
      <QualityInspectionsPage
        currentUser={currentUser}
        detailId={staleInspection.id}
        onNavigate={onNavigate}
      />,
    )

    expect(await screen.findByText('该任务不是合同最新 QC，不能重复发起复检')).toBeTruthy()
    expect(screen.queryByRole('button', { name: '发起复检' })).toBeNull()
  })

  it('从 URL 恢复筛选条件与页码并据此请求列表', async () => {
    vi.mocked(listQualityInspections).mockResolvedValueOnce({
      items: [
        {
          id: 'qc-url-001',
          code: 'QC-URL-001',
          purchase_contract_id: 'pc-001',
          purchase_contract_no: 'PC-QC-001',
          supplier_id: 'supplier-001',
          supplier_name: '华东包装制品厂',
          status: 'pending',
          scheduled_at: '2026-08-25T09:00:00',
          inspected_at: null,
          result: null,
          inspector_id: 'user-qc',
          inspector_name: '演示 QC 专员',
          qc_user_id: 'user-qc',
          qc_user_name: '演示 QC 专员',
          issue_summary: null,
          attachment_group_id: null,
          lines: [],
          issues: [],
        } as unknown as QualityInspection,
      ],
      total: 120,
      summary: {
        pending_count: 1,
        in_progress_count: 0,
        completed_count: 0,
        cancelled_count: 0,
        overdue_count: 0,
        open_issue_count: 0,
        my_action_count: 0,
      },
    })
    window.history.replaceState(
      {},
      '',
      '/quality/inspections?q=QC-URL&status=pending&result=failed&supplier=supplier-001&contract=pc-001&assignee=mine&page=2',
    )

    render(
      <QualityInspectionsPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />,
    )

    await waitFor(() =>
      expect(listQualityInspections).toHaveBeenCalledWith({
        q: 'QC-URL',
        status: 'pending',
        result: 'failed',
        supplier_id: 'supplier-001',
        purchase_contract_id: 'pc-001',
        inspector_user_id: 'user-current',
        limit: 50,
        offset: 50,
      }),
    )
    expect(screen.getByPlaceholderText('QC 单号 / 合同 / 供应商')).toHaveValue('QC-URL')
  })

  it('提交筛选时写入 URL，重置筛选时清除 URL', async () => {
    const user = userEvent.setup()
    render(
      <QualityInspectionsPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />,
    )
    await waitFor(() => expect(listQualityInspections).toHaveBeenCalled())

    const searchInput = screen.getByPlaceholderText('QC 单号 / 合同 / 供应商')
    await user.type(searchInput, 'QC-URL')
    await user.click(screen.getByRole('button', { name: '查询' }))

    await waitFor(() => {
      expect(new URLSearchParams(window.location.search).get('q')).toBe('QC-URL')
    })
    expect(listQualityInspections).toHaveBeenLastCalledWith(
      expect.objectContaining({ q: 'QC-URL', limit: 50, offset: 0 }),
    )

    await user.click(screen.getByRole('button', { name: '重置筛选' }))

    await waitFor(() => {
      expect(new URLSearchParams(window.location.search).get('q')).toBeNull()
    })
    expect(searchInput).toHaveValue('')
  })

  it('关闭后重新打开新增弹窗会重置已填写内容', async () => {
    const user = userEvent.setup()
    render(
      <QualityInspectionsPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />,
    )

    await user.click(screen.getByText('新增 QC 单'))
    await waitFor(() => expect(listAssignableUsers).toHaveBeenCalled())
    const modal = screen.getByText('建立 QC 任务').closest<HTMLElement>('.ant-modal')!
    const contractSelect = within(modal).getByRole('combobox', { name: '采购合同' })
    await user.click(contractSelect)
    await user.click(await screen.findByText('PC-QC-001 / 华东包装制品厂'))
    await user.type(modal.querySelector<HTMLTextAreaElement>('#quality-task-note')!, '第一次填写')
    expect(within(modal).getByTitle('PC-QC-001 / 华东包装制品厂')).toBeTruthy()

    await user.click(modal.querySelector('.ant-modal-close') as HTMLElement)

    await user.click(screen.getByText('新增 QC 单'))
    const reopened = screen.getByText('建立 QC 任务').closest<HTMLElement>('.ant-modal')!
    expect(within(reopened).queryByTitle('PC-QC-001 / 华东包装制品厂')).toBeNull()
    expect(reopened.querySelector<HTMLTextAreaElement>('#quality-task-note')).toHaveValue('')
  })

  it('创建失败时保留已填写内容并保持弹窗打开', async () => {
    const user = userEvent.setup()
    render(
      <QualityInspectionsPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />,
    )

    await user.click(screen.getByText('新增 QC 单'))
    await waitFor(() => expect(listAssignableUsers).toHaveBeenCalled())
    const modal = screen.getByText('建立 QC 任务').closest<HTMLElement>('.ant-modal')!
    await user.click(within(modal).getByRole('combobox', { name: '采购合同' }))
    await user.click(await screen.findByText('PC-QC-001 / 华东包装制品厂'))
    await user.type(modal.querySelector<HTMLTextAreaElement>('#quality-task-note')!, '失败也要保留')

    fireEvent.submit(modal.querySelector<HTMLFormElement>('#quality-task-form')!)

    await waitFor(() => expect(createQualityInspection).toHaveBeenCalled())
    expect(screen.getByText('建立 QC 任务')).toBeTruthy()
    expect(within(modal).getByTitle('PC-QC-001 / 华东包装制品厂')).toBeTruthy()
    expect(modal.querySelector<HTMLTextAreaElement>('#quality-task-note')).toHaveValue(
      '失败也要保留',
    )
  })

  it('存在未关闭异常时复检按钮不可用并提示先关闭异常', async () => {
    const failedInspection = {
      id: 'qc-open-issue',
      code: 'QC-OPEN-ISSUE',
      purchase_contract_id: 'pc-001',
      purchase_contract_no: 'PC-QC-001',
      supplier_id: 'supplier-001',
      supplier_name: '华东包装制品厂',
      status: 'completed' as const,
      scheduled_at: '2026-08-20T09:00:00',
      inspected_at: '2026-08-20',
      result: 'failed',
      inspector_id: 'user-qc',
      inspector_name: '演示 QC 专员',
      qc_user_id: 'user-qc',
      qc_user_name: '演示 QC 专员',
      issue_summary: null,
      attachment_group_id: null,
      owner_user_id: 'user-current',
      lines: [],
      issues: [
        {
          id: 'issue-open',
          inspection_id: 'qc-open-issue',
          line_id: null,
          issue_type: '包装破损',
          severity: 'major',
          description: '包装破损 10 件',
          corrective_action: '重新包装',
          status: 'open',
          attachment_group_id: null,
          attachments: [],
        },
      ],
      attachments: [],
      events: [],
    }
    vi.mocked(listQualityInspections).mockResolvedValueOnce({
      items: [failedInspection],
      total: 1,
      summary: {
        pending_count: 0,
        in_progress_count: 0,
        completed_count: 1,
        cancelled_count: 0,
        overdue_count: 0,
        open_issue_count: 1,
        my_action_count: 0,
      },
    })
    vi.mocked(getQualityInboundEligibility).mockResolvedValueOnce({
      purchase_contract_id: failedInspection.purchase_contract_id,
      eligible: false,
      latest_inspection_id: failedInspection.id,
      latest_status: 'completed',
      latest_result: 'failed',
      inspected_at: failedInspection.inspected_at,
      reason: '最近一次 QC 未通过',
    })

    render(
      <QualityInspectionsPage
        currentUser={currentUser}
        detailId={failedInspection.id}
        onNavigate={onNavigate}
      />,
    )

    const reinspectionButton = await screen.findByRole('button', { name: '发起复检' })
    expect(reinspectionButton).toBeDisabled()
    expect(screen.getByText('关闭全部异常后才能发起复检')).toBeTruthy()
  })

  it('按服务端分页请求且翻页后汇总指标不变', async () => {
    vi.mocked(listQualityInspections).mockResolvedValue({
      items: [
        {
          id: 'qc-page-001',
          code: 'QC-PAGE-001',
          purchase_contract_id: 'pc-001',
          purchase_contract_no: 'PC-QC-001',
          supplier_id: 'supplier-001',
          supplier_name: '华东包装制品厂',
          status: 'pending',
          scheduled_at: '2026-08-25T09:00:00',
          inspected_at: null,
          result: null,
          inspector_id: 'user-qc',
          inspector_name: '演示 QC 专员',
          qc_user_id: 'user-qc',
          qc_user_name: '演示 QC 专员',
          issue_summary: null,
          attachment_group_id: null,
          lines: [],
          issues: [],
          created_at: '2026-08-20T00:00:00Z',
          updated_at: '2026-08-20T00:00:00Z',
        } as unknown as QualityInspection,
      ],
      total: 120,
      summary: {
        pending_count: 7,
        in_progress_count: 3,
        completed_count: 100,
        cancelled_count: 2,
        overdue_count: 4,
        open_issue_count: 6,
        my_action_count: 0,
      },
    })
    const user = userEvent.setup()
    render(
      <QualityInspectionsPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />,
    )

    await waitFor(() =>
      expect(listQualityInspections).toHaveBeenCalledWith(
        expect.objectContaining({ limit: 50, offset: 0 }),
      ),
    )
    await waitFor(() => {
      const metrics = metricTexts()
      expect(metrics).toHaveLength(5)
      for (const value of [7, 3, 4, 6]) {
        expect(metrics.some((text) => text?.endsWith(`: ${value}`))).toBe(true)
      }
    })
    const before = metricTexts()

    await user.click(await screen.findByTitle('2'))

    await waitFor(() =>
      expect(listQualityInspections).toHaveBeenLastCalledWith(
        expect.objectContaining({ limit: 50, offset: 50 }),
      ),
    )
    expect(metricTexts()).toEqual(before)
  })

  it('列表加载失败显示独立错误态并可重试', async () => {
    const user = userEvent.setup()
    vi.mocked(listQualityInspections)
      .mockReset()
      .mockRejectedValueOnce(new Error('Failed to fetch'))
      .mockResolvedValue({
        items: [
          {
            id: 'qc-retry-001',
            code: 'QC-RETRY-001',
            purchase_contract_id: 'pc-001',
            purchase_contract_no: 'PC-QC-001',
            supplier_id: 'supplier-001',
            supplier_name: '华东包装制品厂',
            status: 'pending',
            scheduled_at: '2026-08-25T09:00:00',
            inspected_at: null,
            result: null,
            inspector_id: 'user-qc',
            inspector_name: '演示 QC 专员',
            qc_user_id: 'user-qc',
            qc_user_name: '演示 QC 专员',
            issue_summary: null,
            attachment_group_id: null,
            lines: [],
            issues: [],
          } as unknown as QualityInspection,
        ],
        total: 1,
        summary: {
          pending_count: 1,
          in_progress_count: 0,
          completed_count: 0,
          cancelled_count: 0,
          overdue_count: 0,
          open_issue_count: 0,
          my_action_count: 0,
        },
      })

    await act(async () => {
      render(
        <QualityInspectionsPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />,
      )
    })

    expect(await screen.findByText('加载失败')).toBeTruthy()
    expect(
      screen.queryByText('审批采购合同后请在此创建 QC 任务，或点击“新增 QC 单”手动创建'),
    ).toBeNull()

    await waitFor(() => {
      expect(window.getComputedStyle(screen.getByRole('button', { name: /重\s*试/ })).pointerEvents)
        .not.toBe('none')
    })
    await user.click(screen.getByRole('button', { name: /重\s*试/ }))
    expect(await screen.findByText('QC-RETRY-001')).toBeTruthy()
  })
})
