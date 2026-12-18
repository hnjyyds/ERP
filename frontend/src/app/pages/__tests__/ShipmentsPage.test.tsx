import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as api from '@/api'
import type { ShipmentPlan } from '@/api'
import { ShipmentsPage } from '@/app/pages/sales/ShipmentsPage'

const shipment = {
  id: 's-1',
  code: 'S-001',
  approval_status: 'submitted',
  customer_name: '客户A',
  shipment_date: '2026-08-01',
  planned_ship_date: '2026-08-05',
  finance_overview: {
    receivable_amount: '100.00',
    profit_amount: '20.00',
    profit_rate: '20',
    currency: 'USD',
  },
  contract_progresses: [],
} as unknown as ShipmentPlan

const detailShipment = {
  ...shipment,
  reviewer_id: 'u-other',
  reviewer_name: '张三',
  shipping_method: 'sea',
  port_of_loading: 'Ningbo',
  port_of_destination: 'Hamburg',
  vessel_name: null,
  container_no: null,
  booking_no: null,
  document_owner_name: null,
  currency: 'USD',
  finance_overview: {
    receivable_amount: '100.00',
    payable_amount: '40.00',
    profit_amount: '60.00',
    profit_rate: '60',
    currency: 'USD',
  },
  reminder: {
    shipment_id: 's-1',
    reminder_date: '2026-08-10',
    shipment_no: 'S-001',
    status: 'pending',
    message: '当前提醒内容',
  },
  lines: [],
} as unknown as ShipmentPlan

const emptySummary = {
  submitted_count: 0,
  approved_count: 0,
  receivable_amount: '0',
  profit_amount: '0',
  currency: 'USD',
}

function metricValue(label: string): string | null | undefined {
  const cell = Array.from(document.querySelectorAll('.metric-cell')).find(
    (node) => node.querySelector('.metric-label')?.textContent === label,
  )
  return cell?.querySelector('.metric-value')?.textContent
}

describe('ShipmentsPage', () => {
  const onNavigate = vi.fn()
  const currentUser = {
    id: 'u-admin',
    username: 'admin',
    display_name: '管理员',
    department_name: '管理部',
    avatar_type: 'preset' as const,
    avatar_value: 'blue',
    roles: ['admin'],
    permissions: ['system:super_admin'],
  }

  beforeEach(() => {
    vi.clearAllMocks()
    window.history.replaceState({}, '', '/')
    vi.spyOn(api, 'listShipmentReminders').mockResolvedValue({ items: [], total: 0 })
  })

  it('renders without crashing', () => {
    const { container } = render(
      <ShipmentsPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />,
    )
    expect(container).toBeTruthy()
  })

  it('renders shipment list panel', () => {
    render(<ShipmentsPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)
    expect(screen.getByText('出货计划列表')).toBeTruthy()
  })

  it('把查询与生成按钮放在独立操作组内右对齐', () => {
    const { container } = render(
      <ShipmentsPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />,
    )

    const actions = container.querySelector('.inline-filters > .filter-actions')
    expect(actions).toBeTruthy()
    expect(within(actions as HTMLElement).getByRole('button', { name: '查询' })).toBeTruthy()
    expect(
      within(actions as HTMLElement).getByRole('button', { name: '生成出货明细' }),
    ).toBeTruthy()
  })

  it('uses business-readable selectors for shipment contracts', () => {
    render(<ShipmentsPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)

    fireEvent.click(screen.getByRole('button', { name: '生成出货明细' }))

    expect(screen.getByLabelText('出口合同 A')).toHaveAttribute('role', 'combobox')
    expect(screen.getByLabelText('出口合同 B（可选）')).toHaveAttribute('role', 'combobox')
    expect(screen.queryByLabelText('合同标识 A')).not.toBeInTheDocument()
  })

  it('生成出货明细前拦截空合同并将焦点移到合同 A', async () => {
    const generate = vi.spyOn(api, 'generateShipmentFromContracts')
    render(<ShipmentsPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)
    fireEvent.click(screen.getByRole('button', { name: '生成出货明细' }))
    const dialog = within(await screen.findByRole('dialog'))
    fireEvent.click(dialog.getByRole('button', { name: '生成出货明细' }))
    const contract = dialog.getByRole('combobox', { name: '出口合同 A' })
    expect(contract).toHaveAttribute('aria-invalid', 'true')
    expect(contract).toHaveAccessibleDescription('请选择出口合同 A')
    await waitFor(() => expect(contract).toHaveFocus())
    expect(generate).not.toHaveBeenCalled()
  })

  it('列表加载失败显示错误态并可重试', async () => {
    const user = userEvent.setup()
    const listSpy = vi
      .spyOn(api, 'listShipments')
      .mockRejectedValueOnce(new Error('Failed to fetch'))
      .mockResolvedValue({ items: [shipment], total: 1, summary: emptySummary })

    render(<ShipmentsPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)

    expect(await screen.findByText('加载失败')).toBeTruthy()
    expect(screen.queryByText('完成首次录入后，这里会显示对应记录')).toBeNull()

    await user.click(screen.getByRole('button', { name: /重\s*试/ }))
    await waitFor(() => expect(listSpy).toHaveBeenCalledTimes(2))
    expect(await screen.findByText('S-001')).toBeTruthy()
  })

  it('已有结果时查询失败会持续说明旧数据并允许按当前条件重试', async () => {
    const user = userEvent.setup()
    const listSpy = vi.spyOn(api, 'listShipments').mockResolvedValue({
      items: [shipment], total: 1, summary: emptySummary,
    })
    render(<ShipmentsPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)
    expect(await screen.findByText('S-001')).toBeTruthy()
    listSpy.mockRejectedValueOnce(new Error('Failed to fetch'))
    await user.type(screen.getByPlaceholderText('出货单 / 客户 / 合同 / 港口'), 'NEW')
    await user.click(screen.getByRole('button', { name: '查询' }))
    expect(await screen.findByText(/以下列表与统计仍为上次成功结果/)).toBeTruthy()
    expect(screen.getByText('S-001')).toBeTruthy()
    listSpy.mockResolvedValue({ items: [], total: 0, summary: emptySummary })
    await user.click(screen.getByRole('button', { name: /重\s*试/ }))
    await waitFor(() => expect(screen.queryByText(/以下列表与统计仍为上次成功结果/)).toBeNull())
    expect(listSpy).toHaveBeenLastCalledWith(expect.objectContaining({ q: 'NEW' }))
    expect(screen.queryByText('S-001')).toBeNull()
  })

  it('按服务端分页请求且在翻页时保持后端汇总指标不变', async () => {
    const listSpy = vi.spyOn(api, 'listShipments').mockResolvedValue({
      items: [shipment],
      total: 120,
      summary: {
        submitted_count: 3,
        approved_count: 2,
        receivable_amount: '300.00',
        profit_amount: '60.00',
        currency: 'USD',
      },
    })

    render(
      <ShipmentsPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />,
    )

    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledWith(expect.objectContaining({ limit: 50, offset: 0 }))
    })
    await waitFor(() => expect(metricValue('待审批')).toBe('3'))
    expect(metricValue('已审批')).toBe('2')

    await userEvent.click(await screen.findByTitle('2'))

    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledWith(expect.objectContaining({ limit: 50, offset: 50 }))
    })
    await waitFor(() => expect(metricValue('待审批')).toBe('3'))
    expect(metricValue('已审批')).toBe('2')
  })

  it('按 URL 恢复筛选条件与页码', async () => {
    window.history.replaceState(
      {},
      '',
      '/sales/shipments?q=S-1&status=submitted&customer=c-1&contract=ec-1&page=2',
    )
    const listSpy = vi.spyOn(api, 'listShipments').mockResolvedValue({
      items: [shipment],
      total: 120,
      summary: emptySummary,
    })

    render(<ShipmentsPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)

    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          q: 'S-1',
          approval_status: 'submitted',
          customer_id: 'c-1',
          contract_no: 'ec-1',
          limit: 50,
          offset: 50,
        }),
      )
    })
  })

  it('翻到空页时回退上一页并清掉 URL 页码', async () => {
    const listSpy = vi
      .spyOn(api, 'listShipments')
      .mockResolvedValueOnce({ items: [shipment], total: 120, summary: emptySummary })
      .mockResolvedValueOnce({ items: [], total: 120, summary: emptySummary })
      .mockResolvedValue({ items: [shipment], total: 120, summary: emptySummary })

    render(<ShipmentsPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)
    await waitFor(() => expect(listSpy).toHaveBeenCalledTimes(1))

    await userEvent.click(await screen.findByTitle('2'))

    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledWith(expect.objectContaining({ offset: 50 }))
    })
    await waitFor(() => {
      expect(listSpy).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 0 }))
    })
    expect(window.location.search).not.toContain('page=')
  })

  it('详情分别展示本次计划和各来源合同的计划出运日', async () => {
    const lines = ['2026-07-30', '2026-08-12'].map((date, index) => ({
      id: `line-${index}`,
      contract_id: `c-${index}`,
      contract_no: `EC-${index}`,
      contract_line_id: `cl-${index}`,
      shipment_id: 's-1',
      product_id: null,
      product_code: null,
      product_name: '围巾',
      specification: null,
      model: null,
      quantity: '1',
      unit: 'pcs',
      unit_price: '50',
      amount: '50',
      planned_ship_date: date,
    }))
    vi.spyOn(api, 'listShipments').mockResolvedValue({
      items: [{ ...detailShipment, lines }],
      total: 1,
      summary: emptySummary,
    })
    render(<ShipmentsPage currentUser={currentUser} detailId="s-1" onNavigate={onNavigate} />)

    const plan = await screen.findByText('本次计划出运日')
    expect(plan.nextElementSibling).toHaveTextContent('2026-08-05')
    expect(screen.getAllByText('合同计划出运日').length).toBeGreaterThan(0)
    for (const line of lines) {
      expect(screen.getByText(line.contract_no).closest('tr')).toHaveTextContent(
        line.planned_ship_date,
      )
    }
  })

  it('详情页展示当前提醒与提醒列表', async () => {
    vi.spyOn(api, 'listShipments').mockResolvedValue({
      items: [detailShipment],
      total: 1,
      summary: emptySummary,
    })
    vi.spyOn(api, 'listShipmentReminders').mockResolvedValue({
      items: [
        {
          shipment_id: 's-1',
          reminder_date: '2026-08-12',
          shipment_no: 'S-001',
          status: 'done',
          message: '列表提醒内容',
        },
      ],
      total: 1,
    })

    render(<ShipmentsPage currentUser={currentUser} detailId="s-1" onNavigate={onNavigate} />)

    expect(await screen.findByText('列表提醒内容')).toBeTruthy()
    expect(screen.getAllByText('当前提醒内容').length).toBeGreaterThan(0)
    expect(screen.getByText('出货提醒列表')).toBeTruthy()
  })

  it('非指定审批人不可审批并提示等待指定人', async () => {
    vi.spyOn(api, 'listShipments').mockResolvedValue({
      items: [detailShipment],
      total: 1,
      summary: emptySummary,
    })

    render(
      <ShipmentsPage
        currentUser={{ ...currentUser, id: 'u-sales', permissions: ['sales:shipment:approve'] }}
        detailId="s-1"
        onNavigate={onNavigate}
      />,
    )

    const approveButton = await screen.findByRole('button', { name: '审批通过' })
    expect(approveButton).toBeDisabled()
    expect(screen.getByText('等待 张三 审批')).toBeTruthy()
  })

  it('指定审批人审批通过后刷新并提示', async () => {
    vi.spyOn(api, 'listShipments').mockResolvedValue({
      items: [{ ...detailShipment, reviewer_id: 'u-sales', reviewer_name: '销售A' }],
      total: 1,
      summary: emptySummary,
    })
    const approveSpy = vi.spyOn(api, 'approveShipment').mockResolvedValue({
      ...detailShipment,
      approval_status: 'approved',
    })

    render(
      <ShipmentsPage
        currentUser={{ ...currentUser, id: 'u-sales', permissions: ['sales:shipment:approve'] }}
        detailId="s-1"
        onNavigate={onNavigate}
      />,
    )

    const approveButton = await screen.findByRole('button', { name: '审批通过' })
    expect(approveButton).toBeEnabled()

    await userEvent.click(approveButton)

    await waitFor(() => expect(approveSpy).toHaveBeenCalledTimes(1))
    expect(approveSpy.mock.calls[0][0]).toBe('s-1')
    expect(approveSpy.mock.calls[0][1]).toMatchObject({ reviewer_name: '销售A' })
    expect(await screen.findByText('已审批出货明细 S-001')).toBeTruthy()
  })

  it('提交人可在已提交状态撤回并刷新', async () => {
    vi.spyOn(api, 'listShipments').mockResolvedValue({
      items: [{ ...detailShipment, owner_user_id: 'u-sales' }],
      total: 1,
      summary: emptySummary,
    })
    const withdrawSpy = vi.spyOn(api, 'withdrawShipment').mockResolvedValue({
      ...detailShipment,
      owner_user_id: 'u-sales',
      approval_status: 'draft',
      submitted_at: null,
      reviewer_id: null,
      reviewer_name: null,
    })

    render(
      <ShipmentsPage
        currentUser={{ ...currentUser, id: 'u-sales', permissions: ['sales:shipment:edit'] }}
        detailId="s-1"
        onNavigate={onNavigate}
      />,
    )

    const withdrawButton = await screen.findByRole('button', { name: /撤\s*回/ })
    expect(withdrawButton).toBeEnabled()

    await userEvent.click(withdrawButton)

    await waitFor(() => expect(withdrawSpy).toHaveBeenCalledWith('s-1'))
    expect(await screen.findByText('已撤回出货明细 S-001')).toBeTruthy()
  })

  it('非提交人且非管理员不能撤回', async () => {
    vi.spyOn(api, 'listShipments').mockResolvedValue({
      items: [{ ...detailShipment, owner_user_id: 'u-owner' }],
      total: 1,
      summary: emptySummary,
    })

    render(
      <ShipmentsPage
        currentUser={{ ...currentUser, id: 'u-sales', permissions: ['sales:shipment:edit'] }}
        detailId="s-1"
        onNavigate={onNavigate}
      />,
    )

    expect(await screen.findByRole('button', { name: /撤\s*回/ })).toBeDisabled()
  })

  it('草稿状态不展示撤回入口', async () => {
    vi.spyOn(api, 'listShipments').mockResolvedValue({
      items: [
        {
          ...detailShipment,
          owner_user_id: 'u-sales',
          approval_status: 'draft',
          reviewer_id: null,
          reviewer_name: null,
        },
      ],
      total: 1,
      summary: emptySummary,
    })

    render(
      <ShipmentsPage
        currentUser={{ ...currentUser, id: 'u-sales', permissions: ['sales:shipment:edit'] }}
        detailId="s-1"
        onNavigate={onNavigate}
      />,
    )

    expect(await screen.findByText('收付款和利润概览')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /撤\s*回/ })).not.toBeInTheDocument()
  })

  it('指定审批人驳回并记录原因后刷新', async () => {
    vi.spyOn(api, 'listShipments').mockResolvedValue({
      items: [{ ...detailShipment, reviewer_id: 'u-sales', reviewer_name: '销售A' }],
      total: 1,
      summary: emptySummary,
    })
    const rejectSpy = vi.spyOn(api, 'rejectShipment').mockResolvedValue({
      ...detailShipment,
      reviewer_id: 'u-sales',
      reviewer_name: '销售A',
      approval_status: 'rejected',
      rejected_at: '2026-08-19',
      rejection_reason: '单证信息有误',
    })

    render(
      <ShipmentsPage
        currentUser={{ ...currentUser, id: 'u-sales', permissions: ['sales:shipment:approve'] }}
        detailId="s-1"
        onNavigate={onNavigate}
      />,
    )

    const rejectButton = await screen.findByRole('button', { name: /驳\s*回/ })
    expect(rejectButton).toBeEnabled()

    await userEvent.click(rejectButton)
    await userEvent.type(await screen.findByLabelText(/驳回原因/), '单证信息有误')
    await userEvent.click(screen.getByRole('button', { name: '确认驳回' }))

    await waitFor(() => expect(rejectSpy).toHaveBeenCalledTimes(1))
    expect(rejectSpy.mock.calls[0][0]).toBe('s-1')
    expect(rejectSpy.mock.calls[0][1]).toMatchObject({
      rejection_reason: '单证信息有误',
      rejected_at: expect.any(String),
    })
    expect(await screen.findByText('已驳回出货明细 S-001')).toBeTruthy()
    expect(await screen.findByText('单证信息有误')).toBeTruthy()
  })

  it('驳回弹窗要求填写原因后才可确认', async () => {
    vi.spyOn(api, 'listShipments').mockResolvedValue({
      items: [{ ...detailShipment, reviewer_id: 'u-sales', reviewer_name: '销售A' }],
      total: 1,
      summary: emptySummary,
    })

    render(
      <ShipmentsPage
        currentUser={{ ...currentUser, id: 'u-sales', permissions: ['sales:shipment:approve'] }}
        detailId="s-1"
        onNavigate={onNavigate}
      />,
    )

    await userEvent.click(await screen.findByRole('button', { name: /驳\s*回/ }))
    expect(await screen.findByRole('button', { name: '确认驳回' })).toBeDisabled()
  })

  it('非指定审批人不可驳回', async () => {
    vi.spyOn(api, 'listShipments').mockResolvedValue({
      items: [{ ...detailShipment, reviewer_id: 'u-owner' }],
      total: 1,
      summary: emptySummary,
    })

    render(
      <ShipmentsPage
        currentUser={{ ...currentUser, id: 'u-sales', permissions: ['sales:shipment:approve'] }}
        detailId="s-1"
        onNavigate={onNavigate}
      />,
    )

    expect(await screen.findByRole('button', { name: /驳\s*回/ })).toBeDisabled()
  })

  it('已驳回明细展示原因与重新同步入口，点击后回到草稿', async () => {
    const rejectedShipment = {
      ...detailShipment,
      owner_user_id: 'u-sales',
      approval_status: 'rejected',
      rejected_at: '2026-08-19',
      rejection_reason: '请同步最新合同价',
      submitted_at: null,
      reviewer_id: null,
      reviewer_name: null,
    }
    vi.spyOn(api, 'listShipments').mockResolvedValue({
      items: [rejectedShipment],
      total: 1,
      summary: emptySummary,
    })
    const resyncSpy = vi.spyOn(api, 'resyncShipmentFromContracts').mockResolvedValue({
      ...rejectedShipment,
      approval_status: 'draft',
      finance_overview: { ...rejectedShipment.finance_overview, receivable_amount: '600.00' },
    })

    render(
      <ShipmentsPage
        currentUser={{ ...currentUser, id: 'u-sales', permissions: ['sales:shipment:edit'] }}
        detailId="s-1"
        onNavigate={onNavigate}
      />,
    )

    expect(await screen.findByText('请同步最新合同价')).toBeTruthy()
    const resyncButton = await screen.findByRole('button', { name: '从合同重新同步' })
    await userEvent.click(resyncButton)

    await waitFor(() => expect(resyncSpy).toHaveBeenCalledWith('s-1'))
    expect(await screen.findByText('已从合同重新同步出货明细 S-001')).toBeTruthy()
  })
})
