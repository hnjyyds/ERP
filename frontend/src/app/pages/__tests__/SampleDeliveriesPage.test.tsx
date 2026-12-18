import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as api from '@/api'
import type { SampleDelivery } from '@/api'
import { SampleDeliveriesPage } from '@/app/pages/sample/SampleDeliveriesPage'
import { sampleDeliveryPath } from '@/app/routes'

vi.mock('@/shared/print', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/print')>()
  return { ...actual, downloadCsv: vi.fn() }
})

vi.mock('@/shared/ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/ui')>()
  return {
    ...actual,
    Metric: ({ label, value }: { label: string; value: number | string }) => (
      <span data-testid="metric">{`${label}: ${value}`}</span>
    ),
  }
})

const delivery = {
  id: 'sd-1',
  code: 'SD-001',
  status: 'draft',
  delivery_date: '2026-08-01',
  customer_id: 'c-1',
  customer_name: '客户A',
  supplier_name: null,
  factory_name: null,
  recipient_name: '张三',
  recipient_company: '客户A',
  recipient_address: '宁波',
  express_company: 'DHL',
  tracking_no: null,
  quotation_no: null,
  quotation_id: null,
  fee_total: '0',
  fees: [],
  reviewer_id: null,
  reviewer_name: null,
  remark: null,
  lines: [],
  owner_user_id: 'u-1',
} as unknown as SampleDelivery

const emptyFeeStatistics = { total_amount: '0', currency: 'USD', by_type: [] }
const emptyDeliveryStatistics = {
  total_quantity: '0',
  customer_statistics: [],
  express_statistics: [],
  fee_statistics: [],
  status_statistics: [],
}

describe('SampleDeliveriesPage', () => {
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
    window.history.replaceState({}, '', sampleDeliveryPath)
    vi.spyOn(api, 'getSampleDeliveryFeeStatistics').mockResolvedValue(
      emptyFeeStatistics as never,
    )
    vi.spyOn(api, 'getSampleDeliveryStatistics').mockResolvedValue(
      emptyDeliveryStatistics as never,
    )
    vi.spyOn(api, 'listSampleRecords').mockResolvedValue({ items: [], total: 0 } as never)
    vi.spyOn(api, 'listCustomers').mockResolvedValue({
      items: [
        {
          id: 'c-1',
          code: 'C-001',
          cn_name: '客户A',
          en_name: 'Customer A',
          country: 'CN',
        },
        {
          id: 'c-2',
          code: 'C-002',
          cn_name: '客户B',
          en_name: 'Customer B',
          country: 'CN',
        },
      ],
      total: 2,
    } as never)
    vi.spyOn(api, 'listExportQuotations').mockResolvedValue({
      items: [],
      total: 0,
      summary: { submitted_count: 0, approved_count: 0, total_amount: '0', currency: null },
    } as never)
  })

  it('退出详情后重开物流表单恢复已保存值', async () => {
    vi.spyOn(api, 'listSampleDeliveries').mockResolvedValue({
      items: [{ ...delivery, status: 'shipped', tracking_no: 'TRACK-SAVED' }], total: 1,
    })
    const props = { currentUser, onNavigate }
    const { rerender } = render(<SampleDeliveriesPage {...props} detailId="sd-1" />)
    await waitFor(() => expect(screen.getByLabelText('快递单号')).toHaveValue('TRACK-SAVED'))
    fireEvent.change(screen.getByLabelText('快递单号'), { target: { value: 'UNSAVED' } })
    rerender(<SampleDeliveriesPage {...props} detailId={null} />)
    rerender(<SampleDeliveriesPage {...props} detailId="sd-1" />)
    expect(screen.getByLabelText('快递单号')).toHaveValue('TRACK-SAVED')
  })

  it('renders without crashing', () => {
    const { container } = render(
      <SampleDeliveriesPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />,
    )
    expect(container).toBeTruthy()
  })

  it('renders sample delivery list panel', () => {
    render(<SampleDeliveriesPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)
    expect(screen.getByText('寄样单列表')).toBeTruthy()
  })

  it('首屏同时加载寄样单列表与费用、数量统计', async () => {
    const listSpy = vi
      .spyOn(api, 'listSampleDeliveries')
      .mockResolvedValue({ items: [delivery], total: 1 })

    render(<SampleDeliveriesPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)

    await waitFor(() => expect(listSpy).toHaveBeenCalledTimes(1))
    expect(api.getSampleDeliveryFeeStatistics).toHaveBeenCalledTimes(1)
    expect(api.getSampleDeliveryStatistics).toHaveBeenCalledTimes(1)
  })

  it('按 URL 页码请求服务端分页，并用后端汇总渲染指标', async () => {
    window.history.replaceState({}, '', `${sampleDeliveryPath}?page=2`)
    const listSpy = vi.spyOn(api, 'listSampleDeliveries').mockResolvedValue({
      items: [delivery],
      total: 90,
      summary: { total: 90, pending_count: 12, approved_count: 40 },
    })

    render(<SampleDeliveriesPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)

    await waitFor(() =>
      expect(listSpy).toHaveBeenCalledWith(
        expect.objectContaining({ limit: 50, offset: 50 }),
      ),
    )
    await waitFor(() => {
      const metrics = screen.getAllByTestId('metric').map((element) => element.textContent ?? '')
      expect(metrics.some((text) => text.endsWith(': 90'))).toBe(true)
      expect(metrics.some((text) => text.endsWith(': 12'))).toBe(true)
      expect(metrics.some((text) => text.endsWith(': 40'))).toBe(true)
    })
  })

  it('URL 筛选参数进入服务端请求', async () => {
    window.history.replaceState(
      {},
      '',
      `${sampleDeliveryPath}?status=submitted&customer_id=c-9&express_company=DHL`,
    )
    const listSpy = vi
      .spyOn(api, 'listSampleDeliveries')
      .mockResolvedValue({ items: [delivery], total: 1 })

    render(<SampleDeliveriesPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)

    await waitFor(() =>
      expect(listSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'submitted',
          customer_id: 'c-9',
          express_company: 'DHL',
          limit: 50,
          offset: 0,
        }),
      ),
    )
  })

  it('筛选查询同时作用于列表与报表统计', async () => {
    vi.spyOn(api, 'listCustomers').mockResolvedValue({ items: [{ id: 'c-9', code: 'C-009', cn_name: '筛选客户九' }], total: 1 } as never)
    vi.spyOn(api, 'getCustomer').mockResolvedValue({ id: 'c-9', code: 'C-009', cn_name: '筛选客户九' } as never)
    const listSpy = vi
      .spyOn(api, 'listSampleDeliveries')
      .mockResolvedValue({ items: [delivery], total: 1 })

    render(<SampleDeliveriesPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)
    await waitFor(() => expect(listSpy).toHaveBeenCalled())

    await userEvent.type(screen.getByLabelText('寄样搜索'), 'SD-9')
    await userEvent.type(screen.getByRole('combobox', { name: '客户' }), 'C-009')
    await userEvent.click(await screen.findByText('筛选客户九'))
    await userEvent.click(screen.getByRole('button', { name: '查询' }))

    await waitFor(() => {
      expect(listSpy).toHaveBeenLastCalledWith(
        expect.objectContaining({ q: 'SD-9', customer_id: 'c-9' }),
      )
    })
    expect(api.getSampleDeliveryStatistics).toHaveBeenLastCalledWith(
      expect.objectContaining({ customer_id: 'c-9' }),
    )
  })

  it('费用统计失败时也标明旧结果，重试仍使用当前列表关键词', async () => {
    const list = vi.spyOn(api, 'listSampleDeliveries').mockResolvedValue({ items: [delivery], total: 1 })
    render(<SampleDeliveriesPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)
    await screen.findByText('SD-001')
    vi.mocked(api.getSampleDeliveryFeeStatistics).mockRejectedValueOnce(new TypeError('Failed to fetch'))
    await userEvent.type(screen.getByLabelText('寄样搜索'), 'NO-MATCH')
    await userEvent.click(screen.getByRole('button', { name: '查询' }))
    expect(await screen.findByText(/上次成功结果/)).toBeTruthy()
    expect(screen.getByText('SD-001')).toBeTruthy()
    list.mockResolvedValue({ items: [], total: 0 })
    await userEvent.click(screen.getByRole('button', { name: /重\s*试/ }))
    expect(await screen.findByText('没有匹配的结果')).toBeTruthy()
    expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ q: 'NO-MATCH' }))
    expect(screen.queryByText(/上次成功结果/)).toBeNull()
  })

  it('新增寄样单提交表头与明细并提示成功', async () => {
    const created = { ...delivery, id: 'sd-2', code: 'SD-002' }
    vi.spyOn(api, 'listSampleDeliveries').mockResolvedValue({ items: [delivery], total: 1 })
    vi.spyOn(api, 'listSampleRecords').mockResolvedValue({
      items: [
        {
          id: 'rec-1',
          code: 'S-001',
          sample_type: 'confirm_sample',
          product_id: 'p-1',
          product_code: 'P-1',
          product_name: '样品杯',
          unit: 'pcs',
          customer_id: 'c-1',
        },
      ],
      total: 1,
    } as never)
    const createSpy = vi.spyOn(api, 'createSampleDelivery').mockResolvedValue(created)

    render(<SampleDeliveriesPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)
    await waitFor(() => expect(api.listSampleDeliveries).toHaveBeenCalled())

    await userEvent.click(screen.getByRole('button', { name: '新增寄样单' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByLabelText('客户'))
    const customerOption = await screen.findByText('客户B')
    await userEvent.click(customerOption)
    await userEvent.click(within(dialog).getByLabelText('样品登记'))
    await userEvent.click(await screen.findByText('S-001 / 样品杯'))
    await userEvent.click(within(dialog).getByRole('button', { name: '新增寄样单' }))

    await waitFor(() => expect(createSpy).toHaveBeenCalledTimes(1))
    expect(createSpy.mock.calls[0][0]).toMatchObject({
      customer_name: '客户B',
      lines: [expect.objectContaining({ sample_record_id: 'rec-1', quantity: '1' })],
    })
    expect(await screen.findByText('已新增寄样单 SD-002')).toBeTruthy()
  })

  it('选择报价与样品登记后只提交登记标识与数量', async () => {
    vi.spyOn(api, 'listSampleDeliveries').mockResolvedValue({ items: [delivery], total: 1 })
    vi.spyOn(api, 'listExportQuotations').mockResolvedValue({
      items: [{ id: 'q-1', code: 'Q-001', customer_name: '客户A' }],
      total: 1,
      summary: { submitted_count: 1, approved_count: 0, total_amount: '0', currency: 'USD' },
    } as never)
    vi.spyOn(api, 'listSampleRecords').mockResolvedValue({
      items: [
        {
          id: 'rec-1',
          code: 'S-001',
          sample_type: 'confirm_sample',
          product_id: 'p-1',
          product_code: 'P-1',
          product_name: '样品杯',
          unit: 'pcs',
          customer_id: 'c-1',
          stock_summary: { retained_quantity: '8' },
        },
      ],
      total: 1,
    } as never)
    const createSpy = vi.spyOn(api, 'createSampleDelivery').mockResolvedValue({
      ...delivery,
      id: 'sd-3',
      code: 'SD-003',
    })

    render(<SampleDeliveriesPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)
    await userEvent.click(screen.getByRole('button', { name: '新增寄样单' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByLabelText('关联报价'))
    await userEvent.click(await screen.findByText('Q-001 / 客户A'))
    await userEvent.click(within(dialog).getByLabelText('样品登记'))
    await userEvent.click(await screen.findByText('S-001 / 样品杯'))
    expect(within(dialog).getByText(/留样数量/)).toBeTruthy()
    await userEvent.click(within(dialog).getByRole('button', { name: '新增寄样单' }))

    await waitFor(() => expect(createSpy).toHaveBeenCalledTimes(1))
    const payload = createSpy.mock.calls[0][0] as unknown as {
      quotation_id?: string | null
      quotation_no?: string | null
      lines: Array<Record<string, unknown>>
    }
    expect(payload.quotation_id).toBe('q-1')
    expect(payload.quotation_no).toBe('Q-001')
    expect(payload.lines).toEqual([
      { sample_record_id: 'rec-1', quantity: '1', remark: null },
    ])
  })

  it('清空关联样品后样品分类恢复默认值', async () => {
    vi.spyOn(api, 'listSampleDeliveries').mockResolvedValue({ items: [delivery], total: 1 })
    vi.spyOn(api, 'listSampleRecords').mockResolvedValue({
      items: [
        { id: 'rec-1', code: 'S-001', sample_type: 'confirm_sample', product_name: '样品杯', unit: 'pcs' },
        { id: 'rec-2', code: 'S-002', sample_type: 'incoming', product_name: '来样杯', unit: 'pcs' },
      ],
      total: 2,
    } as never)

    render(<SampleDeliveriesPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)
    await userEvent.click(screen.getByRole('button', { name: '新增寄样单' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByDisplayValue('确认样')).toBeTruthy()

    await userEvent.click(within(dialog).getByLabelText('样品登记'))
    await userEvent.click(await screen.findByText('S-002 / 来样杯'))
    expect(within(dialog).getByDisplayValue('来样')).toBeTruthy()

    const clear = dialog.querySelector('.ant-select-clear')
    expect(clear).toBeTruthy()
    await userEvent.click(clear as HTMLElement)
    expect(within(dialog).getByDisplayValue('确认样')).toBeTruthy()
    expect(within(dialog).queryByDisplayValue('来样')).toBeNull()
  })

  it('非指定审批人不可审核并提示等待指定人', async () => {
    vi.spyOn(api, 'listSampleDeliveries').mockResolvedValue({
      items: [
        {
          ...delivery,
          status: 'submitted',
          reviewer_id: 'u-other',
          reviewer_name: '张三',
        },
      ],
      total: 1,
    })

    render(
      <SampleDeliveriesPage
        currentUser={{ ...currentUser, id: 'u-sales', permissions: ['sample:delivery:approve'] }}
        detailId="sd-1"
        onNavigate={onNavigate}
      />,
    )

    const approveButton = await screen.findByRole('button', { name: '审核通过' })
    expect(approveButton).toBeDisabled()
    expect(screen.getByText('等待 张三 审批')).toBeTruthy()
  })

  it('保存草稿编辑提交更新后的客户名称', async () => {
    vi.spyOn(api, 'listSampleDeliveries').mockResolvedValue({ items: [delivery], total: 1 })
    const updateSpy = vi
      .spyOn(api, 'updateSampleDelivery')
      .mockResolvedValue({ ...delivery, customer_name: '客户B' })

    render(
      <SampleDeliveriesPage currentUser={currentUser} detailId="sd-1" onNavigate={onNavigate} />,
    )

    await userEvent.click(await screen.findByRole('button', { name: '编辑草稿' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByLabelText('客户'))
    const customerOptions = await screen.findAllByText('客户B')
    await userEvent.click(customerOptions[0])
    await userEvent.click(within(dialog).getByRole('button', { name: '保存草稿编辑' }))

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(
        'sd-1',
        expect.objectContaining({ customer_name: '客户B' }),
      )
    })
    expect(await screen.findByText('已保存寄样单 SD-001')).toBeTruthy()
  })

  it('指定审批人后提交寄样单审核', async () => {
    vi.spyOn(api, 'listSampleDeliveries').mockResolvedValue({ items: [delivery], total: 1 })
    vi.spyOn(api, 'listAssignableUsers').mockResolvedValue({
      users: [{ id: 'u-2', display_name: '李四', department_name: '管理部' }],
    } as never)
    const submitSpy = vi
      .spyOn(api, 'submitSampleDelivery')
      .mockResolvedValue({ ...delivery, status: 'submitted', reviewer_id: 'u-2' })

    render(
      <SampleDeliveriesPage currentUser={currentUser} detailId="sd-1" onNavigate={onNavigate} />,
    )

    await userEvent.click(await screen.findByLabelText('审批人'))
    await userEvent.click(await screen.findByText('李四 / 管理部'))
    await userEvent.click(screen.getByRole('button', { name: '提交审核' }))

    await waitFor(() => {
      expect(submitSpy).toHaveBeenCalledWith('sd-1', { reviewer_id: 'u-2' })
    })
    expect(await screen.findByText('已提交寄样单 SD-001')).toBeTruthy()
  })

  it('指定审批人审核通过寄样单', async () => {
    vi.spyOn(api, 'listSampleDeliveries').mockResolvedValue({
      items: [
        {
          ...delivery,
          status: 'submitted',
          reviewer_id: 'u-reviewer',
          reviewer_name: '李四',
        },
      ],
      total: 1,
    })
    const approveSpy = vi
      .spyOn(api, 'approveSampleDelivery')
      .mockResolvedValue({ ...delivery, status: 'approved', reviewer_id: 'u-reviewer' })

    render(
      <SampleDeliveriesPage
        currentUser={{ ...currentUser, id: 'u-reviewer', permissions: ['sample:delivery:approve'] }}
        detailId="sd-1"
        onNavigate={onNavigate}
      />,
    )

    const approveButton = await screen.findByRole('button', { name: '审核通过' })
    expect(approveButton).toBeEnabled()
    await userEvent.click(approveButton)

    await waitFor(() => {
      expect(approveSpy).toHaveBeenCalledWith(
        'sd-1',
        expect.objectContaining({ approved_at: '2026-08-01' }),
      )
    })
    expect(await screen.findByText('已审核寄样单 SD-001')).toBeTruthy()
  })

  it('按客户筛选导出寄样记录', async () => {
    vi.spyOn(api, 'listCustomers').mockResolvedValue({ items: [{ id: 'c-9', code: 'C-009', cn_name: '筛选客户九' }], total: 1 } as never)
    vi.spyOn(api, 'getCustomer').mockResolvedValue({ id: 'c-9', code: 'C-009', cn_name: '筛选客户九' } as never)
    vi.spyOn(api, 'listSampleDeliveries').mockResolvedValue({ items: [delivery], total: 1 })
    const exportSpy = vi.spyOn(api, 'exportSampleDeliveries').mockResolvedValue({
      filename: 'sample-deliveries.csv',
      content: 'code\nSD-001',
      total: 2,
    } as never)

    render(
      <SampleDeliveriesPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />,
    )
    await waitFor(() => expect(api.listSampleDeliveries).toHaveBeenCalled())

    await userEvent.type(screen.getByRole('combobox', { name: '客户' }), 'C-009')
    await userEvent.click(await screen.findByText('筛选客户九'))
    await userEvent.click(screen.getByRole('button', { name: '导出寄样报表' }))

    await waitFor(() => {
      expect(exportSpy).toHaveBeenCalledWith(expect.objectContaining({ customer_id: 'c-9' }))
    })
    expect(await screen.findByText('已导出 2 条寄样记录')).toBeTruthy()
  })

  it('更新物流提交快递单号并提示', async () => {
    vi.spyOn(api, 'listSampleDeliveries').mockResolvedValue({
      items: [{ ...delivery, status: 'approved' }],
      total: 1,
    })
    const trackingSpy = vi.spyOn(api, 'updateSampleDeliveryTracking').mockResolvedValue({
      ...delivery,
      status: 'shipped',
      tracking_no: 'DHL-999',
    })

    render(
      <SampleDeliveriesPage currentUser={currentUser} detailId="sd-1" onNavigate={onNavigate} />,
    )

    const trackingInput = await screen.findByLabelText('快递单号')
    await userEvent.type(trackingInput, 'DHL-999')
    await userEvent.click(screen.getByRole('button', { name: '更新物流' }))

    await waitFor(() => expect(trackingSpy).toHaveBeenCalledTimes(1))
    expect(trackingSpy.mock.calls[0][0]).toBe('sd-1')
    expect(trackingSpy.mock.calls[0][1]).toMatchObject({ tracking_no: 'DHL-999' })
    expect(await screen.findByText('已更新物流 DHL-999')).toBeTruthy()
  })

  it('详情页按样品与客户、产品加载样品和报价历史', async () => {
    vi.spyOn(api, 'listSampleDeliveries').mockResolvedValue({
      items: [
        {
          ...delivery,
          lines: [
            {
              id: 'line-1',
              sample_record_id: 'sr-1',
              sample_code: 'S-001',
              sample_type: 'confirm_sample',
              product_id: 'p-1',
              product_code: 'P-001',
              product_name: '新品杯',
              quantity: '2',
              unit: 'pcs',
              remark: null,
            },
          ],
        } as unknown as SampleDelivery,
      ],
      total: 1,
    })
    const sampleHistorySpy = vi
      .spyOn(api, 'getSampleDeliverySampleHistory')
      .mockResolvedValue({ items: [delivery], total: 1 })
    const quoteHistorySpy = vi
      .spyOn(api, 'getSampleDeliveryQuoteHistory')
      .mockResolvedValue({ items: [], total: 0 })

    render(
      <SampleDeliveriesPage currentUser={currentUser} detailId="sd-1" onNavigate={onNavigate} />,
    )

    await waitFor(() => expect(sampleHistorySpy).toHaveBeenCalledWith('sr-1'))
    expect(quoteHistorySpy).toHaveBeenCalledWith({ customer_id: 'c-1', product_id: 'p-1' })
  })

  it('撤回与驳回入口仅在已提交寄样单显示', async () => {
    vi.spyOn(api, 'listSampleDeliveries').mockResolvedValue({
      items: [
        {
          ...delivery,
          status: 'submitted',
          reviewer_id: 'u-admin',
          reviewer_name: '管理员',
        },
      ],
      total: 1,
    })
    const first = render(
      <SampleDeliveriesPage currentUser={currentUser} detailId="sd-1" onNavigate={onNavigate} />,
    )

    expect(await screen.findByRole('button', { name: /撤\s*回/ })).toBeEnabled()
    expect(screen.getByRole('button', { name: /驳\s*回/ })).toBeEnabled()
    first.unmount()

    vi.spyOn(api, 'listSampleDeliveries').mockResolvedValue({ items: [delivery], total: 1 })
    render(
      <SampleDeliveriesPage currentUser={currentUser} detailId="sd-1" onNavigate={onNavigate} />,
    )

    await screen.findByRole('button', { name: '编辑草稿' })
    expect(screen.queryByRole('button', { name: /撤\s*回/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /驳\s*回/ })).toBeNull()
  })

  it('驳回原因必填，填写后提交驳回请求', async () => {
    vi.spyOn(api, 'listSampleDeliveries').mockResolvedValue({
      items: [
        {
          ...delivery,
          status: 'submitted',
          reviewer_id: 'u-admin',
          reviewer_name: '管理员',
        },
      ],
      total: 1,
    })
    const rejectSpy = vi
      .spyOn(api, 'rejectSampleDelivery')
      .mockResolvedValue({ ...delivery, status: 'rejected' })

    render(
      <SampleDeliveriesPage currentUser={currentUser} detailId="sd-1" onNavigate={onNavigate} />,
    )

    await userEvent.click(await screen.findByRole('button', { name: /驳\s*回/ }))
    const dialog = await screen.findByRole('dialog')
    const confirm = within(dialog).getByRole('button', { name: '确认驳回' })
    expect(confirm).toBeDisabled()

    await userEvent.type(within(dialog).getByLabelText(/驳回原因/), '收件地址不完整')
    await userEvent.click(confirm)

    await waitFor(() => {
      expect(rejectSpy).toHaveBeenCalledWith('sd-1', {
        rejected_at: '2026-08-01',
        rejection_reason: '收件地址不完整',
      })
    })
  })

  it('撤回提交后调用撤回接口', async () => {
    vi.spyOn(api, 'listSampleDeliveries').mockResolvedValue({
      items: [
        {
          ...delivery,
          status: 'submitted',
          reviewer_id: 'u-admin',
          reviewer_name: '管理员',
        },
      ],
      total: 1,
    })
    const withdrawSpy = vi
      .spyOn(api, 'withdrawSampleDelivery')
      .mockResolvedValue({ ...delivery, status: 'draft' })

    render(
      <SampleDeliveriesPage currentUser={currentUser} detailId="sd-1" onNavigate={onNavigate} />,
    )

    await userEvent.click(await screen.findByRole('button', { name: /撤\s*回/ }))

    await waitFor(() => {
      expect(withdrawSpy).toHaveBeenCalledWith('sd-1')
    })
  })

  it('已驳回寄样单展示原因且可编辑', async () => {
    vi.spyOn(api, 'listSampleDeliveries').mockResolvedValue({
      items: [
        {
          ...delivery,
          status: 'rejected',
          rejected_at: '2026-08-02',
          rejection_reason: '收件地址不完整',
        },
      ],
      total: 1,
    })

    render(
      <SampleDeliveriesPage currentUser={currentUser} detailId="sd-1" onNavigate={onNavigate} />,
    )

    expect(await screen.findByText('驳回原因：收件地址不完整')).toBeTruthy()
    expect(screen.getByText('驳回日期：2026-08-02')).toBeTruthy()
    expect(screen.getByRole('button', { name: '编辑草稿' })).toBeEnabled()
  })

  it('详情页返回列表跳转寄样单列表路径', async () => {
    vi.spyOn(api, 'listSampleDeliveries').mockResolvedValue({ items: [delivery], total: 1 })

    render(
      <SampleDeliveriesPage currentUser={currentUser} detailId="sd-1" onNavigate={onNavigate} />,
    )

    await userEvent.click(await screen.findByRole('button', { name: '返回列表' }))
    expect(onNavigate).toHaveBeenCalledWith(sampleDeliveryPath)
  })

  it('列表加载失败显示独立错误态并可重试且保留筛选', async () => {
    window.history.replaceState({}, '', `${sampleDeliveryPath}?q=SD-9`)
    const listSpy = vi
      .spyOn(api, 'listSampleDeliveries')
      .mockRejectedValueOnce(new Error('Failed to fetch'))
      .mockResolvedValue({ items: [delivery], total: 1 })

    render(<SampleDeliveriesPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)

    const errorCell = (await screen.findByText('加载失败')).closest('td')
    if (!errorCell) throw new Error('列表未在表格内展示加载失败状态')
    expect(screen.queryByText('完成首次录入后，这里会显示对应记录')).toBeNull()
    expect(screen.getByLabelText('寄样搜索')).toHaveValue('SD-9')

    const retry = within(errorCell).getByRole('button', { name: /重\s*试/ })
    await waitFor(() => expect(window.getComputedStyle(retry).pointerEvents).not.toBe('none'))
    await userEvent.click(retry)

    expect(await screen.findByText('SD-001')).toBeTruthy()
    expect(listSpy).toHaveBeenCalledTimes(2)
    expect(listSpy).toHaveBeenLastCalledWith(expect.objectContaining({ q: 'SD-9' }))
  })
})
