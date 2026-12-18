import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { message } from 'antd'
import { useState } from 'react'

vi.mock('@/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api')>()
  return {
    ...actual,
    approveInboundOrder: vi.fn().mockRejectedValue(new Error('stop after payload capture')),
    cancelInboundOrder: vi.fn().mockRejectedValue(new Error('stop after payload capture')),
    generateInboundOrderFromPlan: vi.fn().mockRejectedValue(new Error('stop after payload capture')),
    submitInboundOrder: vi.fn().mockRejectedValue(new Error('stop after payload capture')),
    listAssignableUsers: vi.fn().mockResolvedValue({
      users: [
        {
          id: 'user-manager',
          username: 'business_manager',
          display_name: '演示业务主管',
          department_name: '业务部',
          avatar_type: 'preset',
          avatar_value: 'blue-orbit',
        },
      ],
    }),
    listInboundOrders: vi.fn().mockResolvedValue({
      items: [
        {
          id: 'inbound-order-1',
          code: 'IO-TEST-001',
          plan_id: 'inbound-plan-1',
          purchase_contract_id: 'purchase-contract-1',
          purchase_contract_no: 'PC-TEST-001',
          supplier_id: 'supplier-1',
          supplier_name: '测试供应商',
          inbound_type: 'purchase',
          inbound_mode: 'pending_inspection',
          inbound_at: '2026-08-30',
          warehouse_id: 'wh-ningbo',
          warehouse_name: '宁波总仓',
          location_id: 'loc-a-01',
          location_name: 'A-01',
          operator_name: '仓库主管',
          status: 'draft',
          submitted_at: null,
          approved_at: null,
          reviewer_id: null,
          reviewer_name: null,
          owner_user_id: 'user-warehouse',
          lines: [],
        },
      ],
      total: 1,
      summary: { draft_count: 1, submitted_count: 0, approved_count: 0 },
    }),
    listInboundPlans: vi.fn().mockResolvedValue({ items: [], total: 0 }),
    listInventoryBalances: vi.fn().mockResolvedValue({
      items: [],
      total: 0,
      summary: { available_quantity: '12.50', pending_inspection_quantity: '3.00' },
    }),
    listInventoryLedgers: vi.fn().mockResolvedValue({ items: [], total: 0 }),
    listPurchaseContracts: vi.fn().mockResolvedValue({
      items: [
        {
          id: 'purchase-contract-1',
          code: 'PC-TEST-001',
          supplier_id: 'supplier-1',
          supplier_name: '测试供应商',
          contract_date: '2026-08-01',
          delivery_date: '2026-08-30',
        },
      ],
      total: 1,
    }),
  }
})

import { InboundOrdersPage } from '@/app/pages/warehouse/InboundOrdersPage'
import {
  approveInboundOrder,
  cancelInboundOrder,
  generateInboundOrderFromPlan,
  listAssignableUsers,
  listInboundOrders,
  listInboundPlans,
  listInventoryBalances,
  listInventoryLedgers,
  type InventoryBalanceList,
  listPurchaseContracts,
  submitInboundOrder,
  type CurrentUser,
  type InboundOrder,
} from '@/api'
import { setRuntimeSettings } from '@/app/pages/appHelpers'
import { ApiError } from '@/shared/errors'

describe('InboundOrdersPage', () => {
  const onNavigate = vi.fn()
  const currentUser: CurrentUser = {
    id: 'user-warehouse',
    username: 'warehouse',
    display_name: '仓库主管',
    department_name: '仓储部',
    avatar_type: 'preset',
    avatar_value: 'blue-orbit',
    roles: ['warehouse'],
    permissions: ['warehouse:inbound_plan:view'],
  }

  beforeEach(() => {
    vi.clearAllMocks()
    window.history.replaceState({}, '', '/warehouse/inbound-orders')
    vi.mocked(listInboundPlans).mockResolvedValue({
      items: [],
      total: 0,
      summary: { planned_count: 0, scheduled_count: 0, total_quantity: '0', type_count: 0 },
    })
  })

  it('只有入库查看和审批权时仍可加载单据，不请求计划', async () => {
    const reviewer = {
      ...currentUser,
      permissions: ['warehouse:inbound_order:view', 'warehouse:inbound_order:approve'],
    }
    render(<InboundOrdersPage currentUser={reviewer} detailId={null} onNavigate={onNavigate} />)
    expect(await screen.findByText('IO-TEST-001')).toBeInTheDocument()
    expect(listInboundPlans).not.toHaveBeenCalled()
  })

  it('renders without crashing', () => {
    const { container } = render(
      <InboundOrdersPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />,
    )
    expect(container).toBeTruthy()
  })

  it('renders summary strip with inbound order metrics', () => {
    render(<InboundOrdersPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)
    expect(screen.getByLabelText('货物入库概览')).toBeTruthy()
  })

  it('renders search panel title', () => {
    render(<InboundOrdersPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)
    // "入库单" appears in metric label, panel title, and table header
    expect(screen.getAllByText('入库单').length).toBeGreaterThan(0)
  })

  it('renders business-facing filter controls', async () => {
    render(<InboundOrdersPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)
    expect(screen.getByPlaceholderText('入库单 / 采购合同 / 商品')).toBeTruthy()
    const supplierSelect = screen.getByRole('combobox', { name: '供应商筛选' })
    const contractSelect = screen.getByRole('combobox', { name: '采购合同筛选' })
    expect(supplierSelect.closest('label')).toHaveClass('entity-search-filter')
    expect(contractSelect.closest('label')).toHaveClass('entity-search-filter')
    expect(supplierSelect.closest('.ant-select')?.textContent).toContain('输入供应商编号或名称')
    expect(contractSelect.closest('.ant-select')?.textContent).toContain('输入合同号或供应商')
    expect(screen.queryByPlaceholderText('supplier-id')).toBeNull()
    expect(screen.queryByPlaceholderText('purchase-contract-id')).toBeNull()
    await waitFor(() => expect(listPurchaseContracts).toHaveBeenCalled())
  })

  it('submits selected supplier and purchase contract ids to the existing query', async () => {
    const user = userEvent.setup()
    render(<InboundOrdersPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)

    await waitFor(() => expect(listPurchaseContracts).toHaveBeenCalled())
    await user.click(screen.getByRole('combobox', { name: '供应商筛选' }))
    const supplierOption = (await screen.findAllByText('测试供应商')).find((element) =>
      element.classList.contains('remote-select-option-title'),
    )
    expect(supplierOption).toBeTruthy()
    await user.click(supplierOption!)

    await waitFor(() => {
      expect(listPurchaseContracts).toHaveBeenCalledWith({
        q: undefined,
        approval_status: 'approved',
        supplier_id: 'supplier-1',
      })
    })

    await user.click(screen.getByRole('combobox', { name: '采购合同筛选' }))
    const contractOption = (await screen.findAllByText('PC-TEST-001')).find((element) =>
      element.classList.contains('remote-select-option-title'),
    )
    expect(contractOption).toBeTruthy()
    await user.click(contractOption!)
    await user.click(screen.getByRole('button', { name: '查询' }))

    await waitFor(() => {
      expect(listInboundOrders).toHaveBeenLastCalledWith(
        expect.objectContaining({
          supplier_id: 'supplier-1',
          purchase_contract_id: 'purchase-contract-1',
        }),
      )
    })
  })

  const balances = (available: string, pending: string): InventoryBalanceList => {
    const summary = { available_quantity: available, pending_inspection_quantity: pending }
    const items = Number(available) + Number(pending) > 0 ? [{
      ...summary, id: 'bl-1', warehouse_id: 'wh', warehouse_name: '测试仓库',
      location_id: 'loc', location_name: '货架', product_id: 'product',
      product_code: 'P-1', product_name: '测试商品', locked_quantity: '0', unit: 'pcs',
    }] : []
    return { summary, items, total: items.length }
  }

  it('库存行、可用及待检数同一响应更新，查无结果为零，清空查全部', async () => {
    vi.mocked(listInventoryBalances)
      .mockResolvedValueOnce(balances('59', '8'))
      .mockResolvedValueOnce(balances('0', '0'))
      .mockResolvedValueOnce(balances('59', '8'))
    render(<InboundOrdersPage currentUser={currentUser} detailId="inbound-order-1" onNavigate={onNavigate} />)
    const strip = within(screen.getByLabelText('货物入库概览'))
    expect(await strip.findByText('59.00')).toBeVisible()
    expect(strip.getByText('8.00')).toBeVisible()
    const input = await screen.findByLabelText('库存搜索')
    fireEvent.change(input, { target: { value: '  missing  ' } })
    await userEvent.click(screen.getByRole('button', { name: '查库存' }))
    expect(await screen.findByText('暂无库存余额')).toBeVisible()
    expect(strip.getAllByText('0.00')).toHaveLength(2)
    expect(vi.mocked(listInventoryBalances)).toHaveBeenLastCalledWith({ q: 'missing' })
    expect(listInventoryLedgers).toHaveBeenLastCalledWith({ q: 'missing', source_id: 'inbound-order-1' })
    await userEvent.clear(input)
    await userEvent.click(screen.getByRole('button', { name: '查库存' }))
    expect(await strip.findByText('59.00')).toBeVisible()
    expect(strip.getByText('8.00')).toBeVisible()
    expect(screen.getByText('59 pcs')).toBeVisible()
    expect(listInventoryBalances).toHaveBeenLastCalledWith({ q: undefined })
    expect(listInventoryBalances).toHaveBeenCalledTimes(3)
  })

  it('流水查询失败时不发布半次库存结果，按原关键词重试', async () => {
    vi.mocked(listInventoryBalances)
      .mockResolvedValueOnce(balances('59', '0'))
      .mockResolvedValueOnce(balances('0', '0'))
      .mockResolvedValueOnce(balances('0', '0'))
    vi.mocked(listInventoryLedgers)
      .mockResolvedValueOnce({ items: [], total: 0 })
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
    render(<InboundOrdersPage currentUser={currentUser} detailId="inbound-order-1" onNavigate={onNavigate} />)
    expect(await screen.findByText('59 pcs')).toBeVisible()
    fireEvent.change(screen.getByLabelText('库存搜索'), { target: { value: 'no-stock' } })
    await userEvent.click(screen.getByRole('button', { name: '查库存' }))
    expect(await screen.findByText('库存快照加载失败')).toBeVisible()
    expect(screen.getByText('59.00')).toBeVisible()
    expect(screen.getByText('59 pcs')).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: /重\s*试/ }))
    expect(await screen.findByText('暂无库存余额')).toBeVisible()
    expect(listInventoryBalances).toHaveBeenLastCalledWith({ q: 'no-stock' })
    expect(screen.queryByText('59.00')).toBeNull()
    expect(screen.queryByText('库存快照加载失败')).toBeNull()
  })

  it('连续查询时慢响应不会覆盖新库存', async () => {
    let finish!: (data: InventoryBalanceList) => void
    vi.mocked(listInventoryBalances)
      .mockResolvedValueOnce(balances('59', '0'))
      .mockImplementationOnce(() => new Promise((resolve) => { finish = resolve }))
      .mockResolvedValueOnce(balances('6', '4'))
    render(<InboundOrdersPage currentUser={currentUser} detailId="inbound-order-1" onNavigate={onNavigate} />)
    await screen.findByText('59 pcs')
    const input = screen.getByLabelText('库存搜索')
    for (const term of ['slow', 'latest']) {
      fireEvent.change(input, { target: { value: term } })
      fireEvent.submit(input.closest('form')!)
    }
    expect(await screen.findByText('6 pcs')).toBeVisible()
    await act(async () => finish(balances('0', '0')))
    expect(screen.getByText('6.00')).toBeVisible()
    expect(screen.getByText('4.00')).toBeVisible()
    expect(screen.getByText('6 pcs')).toBeVisible()
  })

  it('单据关键词只筛选列表，不改变库存统计和详情库存查询', async () => {
    const user = userEvent.setup()
    render(<InboundOrdersPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)

    await waitFor(() => expect(listInboundOrders).toHaveBeenCalled())
    const searchInput = screen.getByPlaceholderText('入库单 / 采购合同 / 商品')
    await user.type(searchInput, 'IO-TEST-001')
    await user.click(screen.getByRole('button', { name: '查询' }))

    await waitFor(() => {
      expect(listInboundOrders).toHaveBeenLastCalledWith(
        expect.objectContaining({ q: 'IO-TEST-001' }),
      )
    })
    expect(vi.mocked(listInventoryBalances).mock.calls.map(([args]) => args?.q)).not.toContain(
      'IO-TEST-001',
    )
    expect(screen.getByText('12.50')).toBeTruthy()
  })

  it('进入详情时保留当前筛选查询串', async () => {
    const user = userEvent.setup()
    window.history.replaceState({}, '', '/warehouse/inbound-orders?q=IO-TEST-001&status=draft')
    render(<InboundOrdersPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)

    await user.click(await screen.findByText('IO-TEST-001'))
    expect(onNavigate).toHaveBeenCalledWith(
      '/warehouse/inbound-orders/inbound-order-1?q=IO-TEST-001&status=draft',
    )
  })

  it('opens modal when 生成/审批入库单 button is clicked', async () => {
    const user = userEvent.setup()
    render(<InboundOrdersPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)
    const openButton = screen.getByText('生成/审批入库单')
    await user.click(openButton)
    expect(screen.getByText('入库单生成和审批')).toBeTruthy()
  })

  it('selects an inbound plan by purchase order number and submits the linked plan id', async () => {
    vi.mocked(listInboundPlans).mockResolvedValue({
      items: [
        {
          id: 'inbound-plan-2',
          code: 'IP-TEST-002',
          purchase_contract_id: 'purchase-contract-2',
          purchase_contract_no: 'PC-TEST-002',
          supplier_id: 'supplier-2',
          supplier_name: '第二供应商',
          inbound_type: 'purchase',
          planned_date: '2026-09-05',
          status: 'scheduled',
          warehouse_id: 'wh-company',
          warehouse_name: '公司仓库',
          location_id: 'loc-b-01',
          location_name: 'B-01',
          operator_name: '仓库主管',
          owner_user_id: 'user-warehouse',
          lines: [],
        },
      ],
      total: 1,
      summary: { planned_count: 0, scheduled_count: 1, total_quantity: '0', type_count: 1 },
    })
    const user = userEvent.setup()
    render(<InboundOrdersPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)

    await waitFor(() => expect(screen.getByText('IO-TEST-001')).toBeTruthy())
    await user.click(screen.getByText('生成/审批入库单'))

    const modal = within(screen.getByRole('dialog'))
    expect(modal.getByPlaceholderText('系统自动生成')).toHaveAttribute('readonly')
    const purchaseOrderSelect = modal.getByRole('combobox', { name: '采购订单号' })
    expect(purchaseOrderSelect.closest('.ant-select')?.textContent).toContain('PC-TEST-001')

    await user.click(purchaseOrderSelect)
    expect(await screen.findByText('第二供应商 · 入库计划 IP-TEST-002 · 已排库位')).toBeTruthy()
    await user.click(screen.getByText('PC-TEST-002'))

    expect(purchaseOrderSelect.closest('.ant-select')?.textContent).toContain('PC-TEST-002')
    expect(modal.getByLabelText('入库日期')).toHaveValue('2026-09-05')
    const operator = modal.getByRole('textbox', { name: '经办人' })
    await user.clear(operator)
    await user.click(modal.getByRole('button', { name: '生成入库单' }))
    await user.tab()
    expect(operator).toHaveAttribute('aria-invalid', 'true')
    expect(operator).toHaveAccessibleDescription(/经办人/)
    expect(generateInboundOrderFromPlan).not.toHaveBeenCalled()
    await user.type(operator, '仓库主管')
    expect(operator).toHaveAttribute('aria-invalid', 'false')
    await user.click(modal.getByRole('button', { name: '生成入库单' }))

    await waitFor(() => {
      expect(generateInboundOrderFromPlan).toHaveBeenCalledWith(
        expect.objectContaining({ plan_id: 'inbound-plan-2' }),
      )
    })
    expect(vi.mocked(generateInboundOrderFromPlan).mock.calls[0][0]).not.toHaveProperty('code')
  })

  it('shows selected dropdown values and hides internal warehouse and location ids', async () => {
    const user = userEvent.setup()
    render(<InboundOrdersPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)

    await waitFor(() => expect(screen.getByText('IO-TEST-001')).toBeTruthy())
    await user.click(screen.getByText('生成/审批入库单'))

    const modal = within(screen.getByRole('dialog'))
    const modeSelect = modal.getByRole('combobox', { name: /入库模式/ })
    expect(modeSelect.closest('.ant-select')?.textContent).toContain('待检入库')
    await user.click(modeSelect)
    await user.click(await screen.findByText('正式入库'))
    expect(modeSelect.closest('.ant-select')?.textContent).toContain('正式入库')

    const warehouseSelect = modal.getByRole('combobox', { name: /仓库/ })
    expect(warehouseSelect.closest('.ant-select')?.textContent).toContain('宁波总仓')
    await user.click(warehouseSelect)
    await user.click(await screen.findByText('工厂'))
    expect(warehouseSelect.closest('.ant-select')?.textContent).toContain('工厂')
    expect(modal.getByRole('textbox', { name: '库位' })).toHaveValue('')
    expect(modal.queryByRole('textbox', { name: '仓库 ID' })).toBeNull()
    expect(modal.queryByRole('textbox', { name: '库位 ID' })).toBeNull()
    await user.clear(modal.getByRole('textbox', { name: '库位' }))
    await user.type(modal.getByRole('textbox', { name: '库位' }), 'B-02')
    expect(modal.getByRole('textbox', { name: '库位' })).toHaveValue('B-02')
    await user.click(warehouseSelect.closest('.ant-select')!.querySelector('.ant-select-clear')!)
    expect(warehouseSelect.closest('.ant-select')?.textContent).not.toContain('工厂')
    expect(modal.getByRole('textbox', { name: '库位' })).toHaveValue('')
    expect(modal.getByRole('button', { name: '生成入库单' })).toBeDisabled()
  })

  it('selects an active employee and submits the linked reviewer id', async () => {
    const user = userEvent.setup()
    render(<InboundOrdersPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)

    await waitFor(() => expect(screen.getByText('IO-TEST-001')).toBeTruthy())
    await user.click(screen.getByText('生成/审批入库单'))
    await waitFor(() => expect(listAssignableUsers).toHaveBeenCalledTimes(1))

    const reviewerSelect = screen.getByRole('combobox', { name: '审批人' })
    expect(screen.queryByRole('textbox', { name: '审批人' })).toBeNull()
    await user.click(reviewerSelect)
    await user.click(await screen.findByText('演示业务主管 / business_manager / 业务部'))

    await user.click(screen.getByRole('button', { name: '提交审批' }))

    await waitFor(() => {
      expect(submitInboundOrder).toHaveBeenCalledWith(
        'inbound-order-1',
        {
          reviewer_id: 'user-manager',
        },
      )
    })
  })

  it('renders without detail view when no detailId', () => {
    render(<InboundOrdersPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)
    expect(screen.queryByText('明细和库存')).toBeFalsy()
  })

  it('从 URL 恢复搜索、状态与页码，并按 offset 请求', async () => {
    window.history.replaceState({}, '', '/warehouse/inbound-orders?q=IO&status=approved&page=2')
    render(<InboundOrdersPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)

    await waitFor(() => {
      expect(listInboundOrders).toHaveBeenCalledWith(
        expect.objectContaining({ q: 'IO', status: 'approved', limit: 50, offset: 50 }),
      )
    })
    expect(screen.getByPlaceholderText('入库单 / 采购合同 / 商品')).toHaveValue('IO')
    expect(screen.getByLabelText(/单据状态/).closest('.ant-select')?.textContent).toContain('已审批')
  })

  it('提交筛选时写入 URL 并回到第一页', async () => {
    window.history.replaceState({}, '', '/warehouse/inbound-orders?page=3')
    const user = userEvent.setup()
    render(<InboundOrdersPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)

    await waitFor(() => {
      expect(listInboundOrders).toHaveBeenCalledWith(expect.objectContaining({ offset: 100 }))
    })

    await user.type(screen.getByPlaceholderText('入库单 / 采购合同 / 商品'), 'IO-2')
    await user.click(screen.getByLabelText(/单据状态/))
    const approvedOptions = await screen.findAllByText('已审批')
    await user.click(
      approvedOptions.find((element) =>
        element.classList.contains('ant-select-item-option-content'),
      )!,
    )
    await user.click(screen.getByRole('button', { name: '查询' }))

    await waitFor(() => {
      expect(listInboundOrders).toHaveBeenLastCalledWith(
        expect.objectContaining({
          q: 'IO-2',
          status: 'approved',
          limit: 50,
          offset: 0,
        }),
      )
    })
    const query = new URLSearchParams(window.location.search)
    expect(query.get('q')).toBe('IO-2')
    expect(query.get('status')).toBe('approved')
    expect(query.get('page')).toBeNull()
  })

  it('浏览器后退时按 URL 恢复筛选与页码', async () => {
    window.history.replaceState({}, '', '/warehouse/inbound-orders?q=A&status=draft&page=1')
    render(<InboundOrdersPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)

    await waitFor(() => {
      expect(listInboundOrders).toHaveBeenCalledWith(
        expect.objectContaining({ q: 'A', status: 'draft', offset: 0 }),
      )
    })

    window.history.pushState({}, '', '/warehouse/inbound-orders?q=B&status=approved&page=2')
    window.dispatchEvent(new PopStateEvent('popstate'))

    await waitFor(() => {
      expect(listInboundOrders).toHaveBeenLastCalledWith(
        expect.objectContaining({ q: 'B', status: 'approved', limit: 50, offset: 50 }),
      )
    })
    await waitFor(() => {
      expect(screen.getByPlaceholderText('入库单 / 采购合同 / 商品')).toHaveValue('B')
    })
    expect(screen.getByLabelText(/单据状态/).closest('.ant-select')?.textContent).toContain('已审批')
  })

  it('翻到第 2 页时顶部指标数值不变', async () => {
    const baseOrder: InboundOrder = {
      id: 'inbound-order-1',
      code: 'IO-TEST-001',
      plan_id: 'inbound-plan-1',
      purchase_contract_id: 'purchase-contract-1',
      purchase_contract_no: 'PC-TEST-001',
      supplier_id: 'supplier-1',
      supplier_name: '测试供应商',
      inbound_type: 'purchase',
      inbound_mode: 'pending_inspection',
      inbound_at: '2026-08-30',
      warehouse_id: 'wh-ningbo',
      warehouse_name: '宁波总仓',
      location_id: 'loc-a-01',
      location_name: 'A-01',
      operator_name: '仓库主管',
      status: 'draft',
      submitted_at: null,
      approved_at: null,
      reviewer_id: null,
      reviewer_name: null,
      owner_user_id: 'user-warehouse',
      lines: [],
    }
    const summary = { draft_count: 7, submitted_count: 5, approved_count: 9 }
    vi.mocked(listInboundOrders).mockImplementation(async (filters) => ({
      items:
        (filters?.offset ?? 0) === 0
          ? [baseOrder]
          : [
              { ...baseOrder, id: 'inbound-order-2', code: 'IO-TEST-002', status: 'approved' },
              { ...baseOrder, id: 'inbound-order-3', code: 'IO-TEST-003', status: 'approved' },
            ],
      total: 120,
      summary,
    }))

    render(<InboundOrdersPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)

    await waitFor(() => expect(listInboundOrders).toHaveBeenCalledWith(expect.objectContaining({ offset: 0 })))

    const strip = screen.getByLabelText('货物入库概览')
    const labels = ['入库单', '草稿', '待审批', '已审批', '可用库存（库存查询）', '待检库存（库存查询）']
    const readMetrics = () =>
      labels.map(
        (label) =>
          within(strip).getByText(label).closest('.metric-cell')?.querySelector('.metric-value')
            ?.textContent,
      )

    await waitFor(() => {
      expect(readMetrics()).toEqual(['120', '7', '5', '9', '12.50', '3.00'])
    })
    const before = readMetrics()

    await userEvent.setup().click(screen.getByTitle('2'))

    await waitFor(() => {
      expect(listInboundOrders).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 50 }))
    })
    expect(await screen.findByText('IO-TEST-002')).toBeInTheDocument()
    expect(readMetrics()).toEqual(before)
  })

  const inboundOrderFixture = (overrides: Partial<InboundOrder> = {}): InboundOrder => ({
    id: 'inbound-order-1',
    code: 'IO-TEST-001',
    plan_id: 'inbound-plan-1',
    purchase_contract_id: 'purchase-contract-1',
    purchase_contract_no: 'PC-TEST-001',
    supplier_id: 'supplier-1',
    supplier_name: '测试供应商',
    inbound_type: 'purchase',
    inbound_mode: 'pending_inspection',
    inbound_at: '2026-08-30',
    warehouse_id: 'wh-ningbo',
    warehouse_name: '宁波总仓',
    location_id: 'loc-a-01',
    location_name: 'A-01',
    operator_name: '仓库主管',
    status: 'draft',
    submitted_at: null,
    approved_at: null,
    reviewer_id: null,
    reviewer_name: null,
    owner_user_id: 'user-warehouse',
    lines: [],
    ...overrides,
  })

  const mockOrderList = (order: InboundOrder) => {
    vi.mocked(listInboundOrders).mockResolvedValue({
      items: [order],
      total: 1,
      summary: { draft_count: 0, submitted_count: 0, approved_count: 0 },
    })
  }

  const mockInboundPlans = () => {
    vi.mocked(listInboundPlans).mockResolvedValue({
      items: [
        {
          id: 'inbound-plan-1',
          code: 'IP-TEST-001',
          purchase_contract_id: 'purchase-contract-1',
          purchase_contract_no: 'PC-TEST-001',
          supplier_id: 'supplier-1',
          supplier_name: '测试供应商',
          inbound_type: 'purchase',
          planned_date: '2026-08-30',
          status: 'scheduled',
          warehouse_id: 'wh-company',
          warehouse_name: '公司仓库',
          location_id: 'loc-b-01',
          location_name: 'B-01',
          operator_name: '仓库主管',
          owner_user_id: 'user-warehouse',
          lines: [],
        },
      ],
      total: 1,
      summary: { planned_count: 0, scheduled_count: 1, total_quantity: '0', type_count: 1 },
    })
  }

  it('关闭后重新打开弹窗时表单回到当前订单的值', async () => {
    const user = userEvent.setup()
    mockOrderList(inboundOrderFixture())
    render(<InboundOrdersPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)

    await waitFor(() => expect(screen.getByText('IO-TEST-001')).toBeTruthy())
    await user.click(screen.getByText('生成/审批入库单'))

    const modal = within(screen.getByRole('dialog'))
    const dateInput = modal.getByLabelText('入库日期')
    const locationInput = modal.getByLabelText('库位')
    expect(dateInput).toHaveValue('2026-08-30')
    expect(locationInput).toHaveValue('A-01')

    fireEvent.change(dateInput, { target: { value: '2026-09-09' } })
    fireEvent.change(locationInput, { target: { value: 'B-02' } })
    expect(locationInput).toHaveValue('B-02')

    await user.click(modal.getAllByLabelText('Close')[0])
    await user.click(screen.getByText('生成/审批入库单'))

    expect(modal.getByLabelText('入库日期')).toHaveValue('2026-08-30')
    expect(modal.getByLabelText('库位')).toHaveValue('A-01')
  })

  it('生成入库单失败时保留弹窗内已填写的库位与经办人', async () => {
    const user = userEvent.setup()
    mockOrderList(inboundOrderFixture())
    vi.mocked(listInboundPlans).mockResolvedValue({
      items: [
        {
          id: 'inbound-plan-1',
          code: 'IP-TEST-001',
          purchase_contract_id: 'purchase-contract-1',
          purchase_contract_no: 'PC-TEST-001',
          supplier_id: 'supplier-1',
          supplier_name: '测试供应商',
          inbound_type: 'purchase',
          planned_date: '2026-08-30',
          status: 'scheduled',
          warehouse_id: 'wh-company',
          warehouse_name: '公司仓库',
          location_id: 'loc-b-01',
          location_name: 'B-01',
          operator_name: '仓库主管',
          owner_user_id: 'user-warehouse',
          lines: [],
        },
      ],
      total: 1,
      summary: { planned_count: 0, scheduled_count: 1, total_quantity: '0', type_count: 1 },
    })
    render(<InboundOrdersPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)

    await waitFor(() => expect(screen.getByText('IO-TEST-001')).toBeTruthy())
    await user.click(screen.getByText('生成/审批入库单'))

    const modal = within(screen.getByRole('dialog'))
    fireEvent.change(modal.getByLabelText('库位'), { target: { value: 'C-03' } })
    fireEvent.change(modal.getByLabelText('经办人'), { target: { value: '张三' } })

    await user.click(modal.getByRole('button', { name: '生成入库单' }))

    await waitFor(() => expect(generateInboundOrderFromPlan).toHaveBeenCalledTimes(1))
    expect(modal.getByLabelText('库位')).toHaveValue('C-03')
    expect(modal.getByLabelText('经办人')).toHaveValue('张三')
  })

  it('作废入库单必须先填原因，填写后才提交', async () => {
    const user = userEvent.setup()
    mockOrderList(inboundOrderFixture())
    render(
      <InboundOrdersPage currentUser={currentUser} detailId="inbound-order-1" onNavigate={onNavigate} />,
    )

    await user.click(await screen.findByRole('button', { name: '作废入库单' }))

    const dialog = within(await screen.findByRole('dialog'))
    await user.click(dialog.getByRole('button', { name: '作废入库单' }))
    expect(screen.getByText('请填写作废原因')).toBeTruthy()
    expect(cancelInboundOrder).not.toHaveBeenCalled()

    fireEvent.change(dialog.getByRole('textbox'), { target: { value: '供应商延期' } })
    await user.click(dialog.getByRole('button', { name: '作废入库单' }))

    await waitFor(() => {
      expect(cancelInboundOrder).toHaveBeenCalledWith('inbound-order-1', { reason: '供应商延期' })
    })
  })

  it('待审批单的审批人不是当前用户时审批按钮禁用并提示等待', async () => {
    const user = userEvent.setup()
    mockOrderList(
      inboundOrderFixture({
        status: 'submitted',
        reviewer_id: 'user-manager',
        reviewer_name: '演示业务主管',
      }),
    )
    render(<InboundOrdersPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)

    await waitFor(() => expect(screen.getByText('IO-TEST-001')).toBeTruthy())
    await user.click(screen.getByText('生成/审批入库单'))

    expect(screen.getByRole('button', { name: '审批入库' })).toBeDisabled()
    expect(screen.getByText('等待 演示业务主管 审批')).toBeTruthy()
  })

  it('当前用户是指定审批人时可提交审批并带上审批日期', async () => {
    const user = userEvent.setup()
    mockOrderList(
      inboundOrderFixture({
        status: 'submitted',
        reviewer_id: 'user-warehouse',
        reviewer_name: '仓库主管',
      }),
    )
    render(<InboundOrdersPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)

    await waitFor(() => expect(screen.getByText('IO-TEST-001')).toBeTruthy())
    await user.click(screen.getByText('生成/审批入库单'))

    const approveButton = screen.getByRole('button', { name: '审批入库' })
    expect(approveButton).toBeEnabled()
    await user.click(approveButton)

    await waitFor(() => {
      expect(approveInboundOrder).toHaveBeenCalledWith('inbound-order-1', {
        approved_at: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      })
    })
  })

  afterEach(() => {
    message.destroy()
    setRuntimeSettings({ language: 'zh-CN', timeZone: 'Asia/Shanghai' })
  })

  it('已挂载的列表在切换语言后更新标题、表头与日期', async () => {
    mockOrderList(inboundOrderFixture({ inbound_at: '2026-08-30T18:00:00Z' }))
    let switchLanguage = () => {}

    function Harness() {
      const [, setTick] = useState(0)
      switchLanguage = () => {
        setRuntimeSettings({ language: 'en-US', timeZone: 'UTC' })
        setTick((tick) => tick + 1)
      }
      return (
        <InboundOrdersPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />
      )
    }

    render(<Harness />)

    expect(await screen.findByRole('heading', { level: 2, name: '入库单' })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: '入库日' })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: '供应商' })).toBeInTheDocument()
    expect(await screen.findByText('2026-08-31')).toBeInTheDocument()

    await act(async () => {
      await Promise.resolve()
    })
    act(() => switchLanguage())

    expect(screen.getByRole('heading', { level: 2, name: 'Inbound orders' })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Inbound date' })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Supplier' })).toBeInTheDocument()
    expect(screen.getByText('2026-08-30')).toBeInTheDocument()
    expect(screen.queryByText('2026-08-31')).not.toBeInTheDocument()
  })

  it.each(['0', '-3', 'abc', '1.5'])(
    'page=%s 不是正整数时回退到第一页并按 offset 0 请求',
    async (value) => {
      window.history.replaceState({}, '', `/warehouse/inbound-orders?page=${value}`)
      render(<InboundOrdersPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)

      await waitFor(() => {
        expect(listInboundOrders).toHaveBeenCalledWith(
          expect.objectContaining({ limit: 50, offset: 0 }),
        )
      })
    },
  )

  it('列表加载失败时提示错误并结束加载态', async () => {
    vi.mocked(listInboundOrders).mockRejectedValueOnce(
      new ApiError('入库单加载失败（测试）', 'SERVER_ERROR', 'boom'),
    )
    render(<InboundOrdersPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)

    expect(await screen.findByText('入库单加载失败（测试）')).toBeInTheDocument()
  })

  it('列表加载失败显示独立错误态并可重试且保留筛选', async () => {
    window.history.replaceState({}, '', '/warehouse/inbound-orders?q=IO-9')
    vi.mocked(listInboundOrders)
      .mockRejectedValueOnce(new Error('Failed to fetch'))
      .mockResolvedValue({
        items: [inboundOrderFixture()],
        total: 1,
        summary: { draft_count: 0, submitted_count: 0, approved_count: 0 },
      })
    const user = userEvent.setup()
    await act(async () => {
      render(<InboundOrdersPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)
    })

    expect(await screen.findByText('加载失败')).toBeInTheDocument()
    expect(screen.queryByText('完成首次录入后，这里会显示对应记录')).not.toBeInTheDocument()
    expect(screen.getByPlaceholderText('入库单 / 采购合同 / 商品')).toHaveValue('IO-9')

    await user.click(screen.getByRole('button', { name: /重\s*试/ }))

    expect(await screen.findByText('IO-TEST-001')).toBeInTheDocument()
    expect(listInboundOrders).toHaveBeenLastCalledWith(expect.objectContaining({ q: 'IO-9' }))
  })

  it('翻页写入 URL，回到第一页时移除 page 参数', async () => {
    vi.mocked(listInboundOrders).mockResolvedValue({
      items: [inboundOrderFixture()],
      total: 120,
      summary: { draft_count: 1, submitted_count: 0, approved_count: 0 },
    })
    const user = userEvent.setup()
    render(<InboundOrdersPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)

    await waitFor(() => expect(listInboundOrders).toHaveBeenCalled())

    await user.click(await screen.findByTitle('2'))
    await waitFor(() => {
      expect(new URLSearchParams(window.location.search).get('page')).toBe('2')
    })
    expect(listInboundOrders).toHaveBeenLastCalledWith(
      expect.objectContaining({ limit: 50, offset: 50 }),
    )

    await user.click(screen.getByTitle('1'))
    await waitFor(() => {
      expect(new URLSearchParams(window.location.search).get('page')).toBeNull()
    })
    expect(listInboundOrders).toHaveBeenLastCalledWith(
      expect.objectContaining({ limit: 50, offset: 0 }),
    )
  })

  it('生成提交中只锁定生成按钮，同屏的提交审批与审批按钮不受影响', async () => {
    const user = userEvent.setup()
    mockOrderList(inboundOrderFixture())
    mockInboundPlans()
    let rejectGenerate!: (caught: unknown) => void
    vi.mocked(generateInboundOrderFromPlan).mockImplementationOnce(
      () =>
        new Promise<InboundOrder>((_resolve, reject) => {
          rejectGenerate = reject
        }),
    )
    render(<InboundOrdersPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)

    await waitFor(() => expect(screen.getByText('IO-TEST-001')).toBeTruthy())
    await user.click(screen.getByText('生成/审批入库单'))

    const modal = within(screen.getByRole('dialog'))
    const generateButton = modal.getByRole('button', { name: /生成入库单/ })
    await user.click(generateButton)
    await waitFor(() => expect(generateInboundOrderFromPlan).toHaveBeenCalledTimes(1))

    expect(generateButton.className).toContain('ant-btn-loading')
    expect(modal.getByRole('button', { name: /提交审批/ }).className).not.toContain(
      'ant-btn-loading',
    )
    expect(modal.getByRole('button', { name: /审批入库/ }).className).not.toContain(
      'ant-btn-loading',
    )

    await act(async () => {
      rejectGenerate(new ApiError('生成入库单失败（独立性测试）', 'SERVER_ERROR', 'boom'))
    })

    await waitFor(() =>
      expect(modal.getByRole('button', { name: /生成入库单/ }).className).not.toContain(
        'ant-btn-loading',
      ),
    )
  })

  it('生成失败时提示错误、保持弹窗并恢复生成按钮', async () => {
    const user = userEvent.setup()
    mockOrderList(inboundOrderFixture())
    mockInboundPlans()
    vi.mocked(generateInboundOrderFromPlan).mockRejectedValueOnce(
      new ApiError('入库单生成失败（测试）', 'SERVER_ERROR', 'boom'),
    )
    render(<InboundOrdersPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)

    await waitFor(() => expect(screen.getByText('IO-TEST-001')).toBeTruthy())
    await user.click(screen.getByText('生成/审批入库单'))

    const modal = within(screen.getByRole('dialog'))
    const generateButton = modal.getByRole('button', { name: /生成入库单/ })
    await user.click(generateButton)

    expect(await screen.findByText('入库单生成失败（测试）')).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    await waitFor(() => expect(generateButton.className).not.toContain('ant-btn-loading'))
  })

  it('提交审批的提交态与错误提示独立于生成表单', async () => {
    const user = userEvent.setup()
    mockOrderList(inboundOrderFixture())
    mockInboundPlans()
    let rejectSubmit!: (caught: unknown) => void
    vi.mocked(submitInboundOrder).mockImplementationOnce(
      () =>
        new Promise<InboundOrder>((_resolve, reject) => {
          rejectSubmit = reject
        }),
    )
    render(<InboundOrdersPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)

    await waitFor(() => expect(screen.getByText('IO-TEST-001')).toBeTruthy())
    await user.click(screen.getByText('生成/审批入库单'))
    await waitFor(() => expect(listAssignableUsers).toHaveBeenCalled())

    const modal = within(screen.getByRole('dialog'))
    await user.click(modal.getByRole('combobox', { name: '审批人' }))
    await user.click(await screen.findByText('演示业务主管 / business_manager / 业务部'))

    const submitButton = modal.getByRole('button', { name: /提交审批/ })
    await user.click(submitButton)
    await waitFor(() => expect(submitInboundOrder).toHaveBeenCalledTimes(1))

    expect(submitButton.className).toContain('ant-btn-loading')
    expect(modal.getByRole('button', { name: /生成入库单/ }).className).not.toContain(
      'ant-btn-loading',
    )

    await act(async () => {
      rejectSubmit(new ApiError('入库单提交失败（测试）', 'SERVER_ERROR', 'boom'))
    })

    expect(await screen.findByText('入库单提交失败（测试）')).toBeInTheDocument()
    await waitFor(() => expect(submitButton.className).not.toContain('ant-btn-loading'))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })
})
