import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { ApprovalDocument, ApprovalQuery, ReportingStatistics } from '@/api'

vi.mock('@/app/appI18n', () => ({
  t: (key: string, opts?: Record<string, unknown>) =>
    opts?.count != null ? `${key}${opts.count}` : key,
}))

vi.mock('@/api', async () => {
  const actual = await vi.importActual<typeof import('@/api')>('@/api')
  return {
    ...actual,
    listApprovalDocuments: vi.fn(),
    listReportingStatistics: vi.fn(),
  }
})

vi.mock('@/shared/entityOptions', () => ({
  fetchUserSelectOptions: vi.fn(async () => [{ value: 'sales-1', label: '测试业务员' }]),
  resolveUserSelectOption: vi.fn(async () => ({ value: 'sales-1', label: '测试业务员' })),
  fetchCustomerSelectOptions: vi.fn(async () => [{ value: 'customer-1', label: '测试客户' }]),
  resolveCustomerSelectOption: vi.fn(async () => ({ value: 'customer-1', label: '测试客户' })),
  fetchSupplierSelectOptions: vi.fn(async () => [{ value: 'supplier-1', label: '测试供应商' }]),
  resolveSupplierSelectOption: vi.fn(async () => ({ value: 'supplier-1', label: '测试供应商' })),
}))

import { listApprovalDocuments, listReportingStatistics } from '@/api'
import { ReportingPage } from '@/app/pages/reporting/ReportingPage'

const emptyStatistics: ReportingStatistics = {
  summary: {
    date_from: null,
    date_to: null,
    currency_label: 'CNY',
    export_contract_count: 0,
    export_contract_amount: '0',
    purchase_contract_count: 0,
    purchase_contract_amount: '0',
    shipment_count: 0,
    shipment_receivable_amount: '0',
    shipment_profit_amount: '0',
    settlement_count: 0,
    settlement_gross_profit: '0',
  },
  export_contract_statuses: [],
  purchase_contract_statuses: [],
  export_contract_items: [],
  purchase_contract_items: [],
  customer_shipments: [],
  sales_monthly_shipments: [],
  shipment_items: [],
}

function approvalDocument(overrides: Partial<ApprovalDocument>): ApprovalDocument {
  return {
    document_type: 'export_contract',
    document_type_label: '出口合同',
    document_id: 'export-1',
    document_no: 'EC-001',
    counterparty_name: '测试客户',
    applicant_user_id: 'sales-1',
    applicant_user_name: '测试业务员',
    business_date: '2026-08-05',
    submitted_at: '2026-08-05T08:00:00',
    approved_at: null,
    status: 'submitted',
    status_label: '待审批',
    amount: '1200.00',
    currency: 'USD',
    source_path: '/sales/contracts/export-1',
    ...overrides,
  }
}

function approvalQuery(items: ApprovalDocument[]): ApprovalQuery {
  return {
    items,
    total: items.length,
    pending_count: items.filter((item) => item.status === 'submitted').length,
    approved_count: items.filter((item) => item.status === 'approved').length,
    type_summaries: [],
  }
}

describe('ReportingPage', () => {
  const onNavigate = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(listApprovalDocuments).mockResolvedValue(approvalQuery([]))
    vi.mocked(listReportingStatistics).mockResolvedValue(emptyStatistics)
  })

  it('renders without crashing', () => {
    const { container } = render(<ReportingPage onNavigate={onNavigate} />)
    expect(container).toBeTruthy()
  })

  it('renders summary strip', () => {
    render(<ReportingPage onNavigate={onNavigate} />)
    expect(screen.getByLabelText('reporting.pageAria')).toBeTruthy()
  })

  it('renders approval document query panel', () => {
    render(<ReportingPage onNavigate={onNavigate} />)
    expect(screen.getByText('reporting.panel.approvalListTitle')).toBeTruthy()
  })

  it('shows filtered empty state for the default pending status and can clear filters', async () => {
    const user = userEvent.setup()
    await act(async () => {
      render(<ReportingPage onNavigate={onNavigate} />)
    })

    expect(screen.getAllByText('common.empty.noMatchTitle').length).toBeGreaterThan(0)
    expect(screen.getAllByText('common.empty.noMatchDescription').length).toBeGreaterThan(0)

    await user.click(screen.getAllByText('common.empty.clearFilters')[0])

    expect(listApprovalDocuments).toHaveBeenLastCalledWith({})
  })

  it('列表加载失败显示独立错误态并可重试', async () => {
    const user = userEvent.setup()
    vi.mocked(listApprovalDocuments)
      .mockReset()
      .mockRejectedValueOnce(new Error('Failed to fetch'))
      .mockRejectedValueOnce(new Error('Failed to fetch'))
      .mockResolvedValue(approvalQuery([approvalDocument({})]))

    render(<ReportingPage onNavigate={onNavigate} />)

    const panel = screen
      .getByText('reporting.panel.approvalListTitle')
      .closest('section') as HTMLElement
    expect((await within(panel).findAllByText('common.empty.loadFailedTitle')).length).toBeGreaterThan(0)
    expect(within(panel).queryByText('common.empty.noDataDescription')).toBeNull()

    await user.click(screen.getByRole('combobox', { name: 'reporting.field.applicant' }))
    await user.click(await screen.findByText('测试业务员'))
    await user.click(screen.getByRole('button', { name: 'reporting.action.search' }))
    await waitFor(() => {
      expect(listApprovalDocuments).toHaveBeenLastCalledWith(
        expect.objectContaining({ applicant_user_id: 'sales-1' }),
      )
    })
    expect((await within(panel).findAllByText('common.empty.loadFailedTitle')).length).toBeGreaterThan(0)

    await user.click(within(panel).getAllByRole('button', { name: 'common.empty.retry' })[0])

    expect(await screen.findByText('EC-001')).toBeTruthy()
    expect(screen.getByRole('combobox', { name: 'reporting.field.applicant' }).closest('.ant-select')).toHaveTextContent('测试业务员')
  })

  it('按客户名称选择实际ID；读取失败常驻旧结果说明，重试保留条件，重置清空', async () => {
    const user = userEvent.setup()
    const populated = { ...emptyStatistics, customer_shipments: [{ customer_id: 'customer-1', customer_name: '测试客户旧结果', currency: 'USD', shipment_count: 1, receivable_amount: '20', profit_amount: '5', source_path: '/sales/shipments?customer_id=customer-1' }] }
    vi.mocked(listReportingStatistics).mockResolvedValueOnce(populated).mockRejectedValueOnce(new Error('Failed to fetch')).mockResolvedValue(emptyStatistics)
    render(<ReportingPage onNavigate={onNavigate} />)
    await screen.findByText('测试客户旧结果')
    await user.click(screen.getByRole('combobox', { name: 'reporting.statistics.filter.customer' }))
    await user.click(await screen.findByText('测试客户', { exact: true }))
    await user.click(screen.getByRole('button', { name: 'reporting.statistics.action.search' }))
    expect(await screen.findByText('common.empty.staleDescription')).toBeTruthy()
    expect(screen.getByText('测试客户旧结果')).toBeTruthy()
    const retry = screen.getByText('common.empty.staleDescription').closest('[role="alert"]') as HTMLElement
    await user.click(within(retry).getByRole('button', { name: 'common.empty.retry' }))
    await waitFor(() => expect(listReportingStatistics).toHaveBeenLastCalledWith(expect.objectContaining({ customer_id: 'customer-1' })))
    await waitFor(() => expect(screen.queryByText('common.empty.staleDescription')).toBeNull())
    await user.click(screen.getByRole('button', { name: 'reporting.statistics.action.reset' }))
    expect(listReportingStatistics).toHaveBeenLastCalledWith()
    expect(screen.getByRole('combobox', { name: 'reporting.statistics.filter.customer' }).closest('.ant-select')).not.toHaveTextContent('测试客户')
  })

  it('明确说明多币种汇总未折算，不让无前缀金额被误当作同一币种', async () => {
    vi.mocked(listReportingStatistics).mockResolvedValue({
      ...emptyStatistics,
      summary: { ...emptyStatistics.summary, currency_label: '多币种', export_contract_amount: '562.50', purchase_contract_amount: '250.00' },
    })
    render(<ReportingPage onNavigate={onNavigate} />)
    expect(await screen.findByText('reporting.statistics.mixedCurrencyNotice')).toBeTruthy()
  })

  it('opens pending documents for approval and approved documents for details', async () => {
    const user = userEvent.setup()
    vi.mocked(listApprovalDocuments).mockResolvedValue(
      approvalQuery([
        approvalDocument({}),
        approvalDocument({
          document_type: 'purchase_contract',
          document_type_label: '采购合同',
          document_id: 'purchase-1',
          document_no: 'PC-001',
          status: 'approved',
          status_label: '已审批',
          source_path: '/purchase/contracts/purchase-1',
          approved_at: '2026-08-05T09:00:00',
        }),
      ]),
    )

    await act(async () => {
      render(<ReportingPage onNavigate={onNavigate} />)
    })

    await user.click(await screen.findByRole('button', { name: /reporting.action.goApprove/ }))
    expect(onNavigate).toHaveBeenLastCalledWith('/sales/contracts/export-1')

    await user.click(screen.getByRole('button', { name: /reporting.action.viewDetail/ }))
    expect(onNavigate).toHaveBeenLastCalledWith('/purchase/contracts/purchase-1')
  })

  it('does not navigate when the document type is unsupported', async () => {
    vi.mocked(listApprovalDocuments).mockResolvedValue(
      approvalQuery([
        approvalDocument({
          document_type: 'unsupported_document',
          document_type_label: '未知单据',
          document_id: 'unknown-1',
          document_no: 'UNKNOWN-001',
          source_path: '/unsupported/unknown-1',
        }),
      ]),
    )

    render(<ReportingPage onNavigate={onNavigate} />)

    expect(await screen.findByText('reporting.table.unsupported')).toBeTruthy()
    expect(onNavigate).not.toHaveBeenCalled()
  })
})
