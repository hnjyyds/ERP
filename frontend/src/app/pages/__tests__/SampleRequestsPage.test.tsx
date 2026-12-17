import { describe, it, expect, vi, beforeEach } from 'vitest'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as api from '@/api'
import type { SampleRequest } from '@/api'
import {
  initialSampleRequestForm,
  sampleRequestPayload,
  withRequestProduct,
} from '@/app/pages/sample/sampleRequestHelpers'
import { sampleRequestPath } from '@/app/routes'
import { openSampleRequestPrint } from '@/shared/print'
import { SampleRequestsPage } from '@/app/pages/sample/SampleRequestsPage'

vi.mock('@/shared/print', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/print')>()
  return { ...actual, openSampleRequestPrint: vi.fn() }
})

const request: SampleRequest = {
  id: 'sr-1',
  code: 'SR-001',
  quotation_id: 'q-1',
  quotation_no: 'Q-001',
  request_date: '2026-08-01',
  customer_id: 'c-1',
  customer_name: '客户A',
  product_id: 'p-1',
  product_code: 'P-1',
  product_name: '陶瓷杯',
  supplier_id: null,
  supplier_name: null,
  sales_user_id: null,
  sales_user_name: null,
  destination: 'customer',
  requirements: '按图打样',
  due_date: '2026-08-10',
  status: 'in_progress',
  owner_user_id: 'u-1',
  lines: [],
  progress_events: [],
  fees: [],
}

const summary = { in_progress_count: 1 }

function listResult(items: SampleRequest[], total = items.length) {
  return { items, total, summary }
}

describe('SampleRequestsPage', () => {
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
    window.history.replaceState({}, '', sampleRequestPath)
    vi.spyOn(api, 'listCustomers').mockResolvedValue({ items: [], total: 0 } as never)
    vi.spyOn(api, 'listProducts').mockResolvedValue({ items: [], total: 0 } as never)
    vi.spyOn(api, 'listSuppliers').mockResolvedValue({ items: [], total: 0 } as never)
    vi.spyOn(api, 'listPurchaseContracts').mockResolvedValue({ items: [], total: 0 } as never)
    vi.spyOn(api, 'listExportQuotations').mockResolvedValue({
      items: [],
      total: 0,
      summary: { submitted_count: 0, approved_count: 0, total_amount: '0', currency: null },
    } as never)
  })

  it('退出详情后重开不保留进度、费用和转样品草稿', async () => {
    vi.spyOn(api, 'listSampleRequests').mockResolvedValue(listResult([request]))
    const props = { currentUser, onNavigate }
    const { rerender } = render(<SampleRequestsPage {...props} detailId="sr-1" />)
    await screen.findByText('SR-001')
    for (const name of ['进度说明', '打样费用备注', '样品说明']) {
      fireEvent.change(screen.getByLabelText(name), { target: { value: `未提交${name}` } })
    }
    rerender(<SampleRequestsPage {...props} detailId={null} />)
    rerender(<SampleRequestsPage {...props} detailId="sr-1" />)
    for (const name of ['进度说明', '打样费用备注', '样品说明']) {
      expect(screen.getByLabelText(name)).toHaveValue('')
    }
  })

  it('刷新和浏览器历史恢复筛选、日期与页容量', async () => {
    window.history.replaceState({}, '', '/sample/requests?q=SR&status=completed&customer_id=c-1&date_from=2026-08-01&date_to=2026-08-31&page=2&page_size=20')
    const list = vi.spyOn(api, 'listSampleRequests').mockResolvedValue(listResult([request], 1000))
    render(<SampleRequestsPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)
    await waitFor(() => expect(list).toHaveBeenLastCalledWith({
      q: 'SR', status: 'completed', customer_id: 'c-1', date_from: '2026-08-01', date_to: '2026-08-31', limit: 20, offset: 20,
    }))
    act(() => {
      window.history.pushState({}, '', '/sample/requests?q=NEXT&page=3&page_size=100')
      window.dispatchEvent(new PopStateEvent('popstate'))
    })
    await waitFor(() => expect(list).toHaveBeenLastCalledWith({
      q: 'NEXT', status: undefined, customer_id: undefined, date_from: undefined, date_to: undefined, limit: 100, offset: 200,
    }))
  })

  it('renders without crashing', () => {
    const { container } = render(
      <SampleRequestsPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />,
    )
    expect(container).toBeTruthy()
  })

  it('renders sample request list panel', () => {
    render(<SampleRequestsPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)
    expect(screen.getByText('打样单列表')).toBeTruthy()
  })

  it('首屏按服务端分页请求打样单', async () => {
    const listSpy = vi.spyOn(api, 'listSampleRequests').mockResolvedValue(listResult([request]))

    render(<SampleRequestsPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)

    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledWith(expect.objectContaining({ limit: 50, offset: 0 }))
    })
  })

  it('提交筛选按条件从第一页重新查询', async () => {
    const listSpy = vi.spyOn(api, 'listSampleRequests').mockResolvedValue(listResult([request]))

    render(<SampleRequestsPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)
    await waitFor(() => expect(listSpy).toHaveBeenCalled())

    await userEvent.type(screen.getByLabelText('打样搜索'), 'SR-9')
    await userEvent.click(screen.getByRole('button', { name: '查询' }))

    await waitFor(() => {
      expect(listSpy).toHaveBeenLastCalledWith(expect.objectContaining({ q: 'SR-9', offset: 0 }))
    })
  })

  it('翻到空页时回退上一页', async () => {
    const listSpy = vi
      .spyOn(api, 'listSampleRequests')
      .mockResolvedValueOnce(listResult([request], 120))
      .mockResolvedValueOnce(listResult([], 120))
      .mockResolvedValue(listResult([request], 120))

    render(<SampleRequestsPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)
    await waitFor(() => expect(listSpy).toHaveBeenCalledTimes(1))

    await userEvent.click(await screen.findByTitle('2'))

    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledWith(expect.objectContaining({ offset: 50 }))
    })
    await waitFor(() => {
      expect(listSpy).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 0 }))
    })
  })

  it('新增打样单提交表头与明细并提示成功', async () => {
    const created = { ...request, id: 'sr-2', code: 'SR-002' }
    const listSpy = vi.spyOn(api, 'listSampleRequests').mockResolvedValue(listResult([request]))
    const createSpy = vi.spyOn(api, 'createSampleRequest').mockResolvedValue(created)
    vi.spyOn(api, 'listCustomers').mockResolvedValue({
      items: [{ id: 'c-2', code: 'C-2', cn_name: '客户B', en_name: null }],
      total: 1,
    } as never)
    vi.spyOn(api, 'listProducts').mockResolvedValue({
      items: [{ id: 'p-2', code: 'P-2', cn_name: '新品杯', en_name: null }],
      total: 1,
    } as never)

    render(<SampleRequestsPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)
    await waitFor(() => expect(listSpy).toHaveBeenCalled())

    await userEvent.click(screen.getByRole('button', { name: '新增打样单' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByLabelText('打样客户'))
    await userEvent.click(await screen.findByText('客户B'))
    await userEvent.click(within(dialog).getByLabelText('打样产品'))
    await userEvent.click(await screen.findByText('P-2 / 新品杯'))
    expect(within(dialog).getByLabelText('明细产品编号')).toHaveProperty('value', 'P-2')
    expect(within(dialog).getByLabelText('明细产品名称')).toHaveProperty('value', '新品杯')
    await userEvent.click(within(dialog).getByRole('button', { name: '新增打样单' }))

    await waitFor(() => expect(createSpy).toHaveBeenCalledTimes(1))
    expect(createSpy.mock.calls[0][0]).toMatchObject({
      customer_id: 'c-2',
      customer_name: '客户B',
      product_id: 'p-2',
      product_name: '新品杯',
      lines: [expect.objectContaining({ product_id: 'p-2', product_code: 'P-2', product_name: '新品杯' })],
    })
    expect(await screen.findByText('已新增打样单 SR-002')).toBeTruthy()
    await waitFor(() => {
      expect(listSpy).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 0 }))
    })
  })

  it('换选和清空产品时同步自动明细，保留独立规格和数量', () => {
    const first = withRequestProduct(initialSampleRequestForm(), {
      product_id: 'p1', product_code: 'P1', product_name: '杯子',
    })
    const product = { product_id: 'p2', product_code: 'P2', product_name: '盘子' }
    const second = withRequestProduct(
      { ...first, line_quantity: '5', line_specification: '白色', lineSpecificationEdited: true },
      product,
      { specification: '蓝色', unit: '箱' },
    )
    expect(sampleRequestPayload(second).lines).toMatchObject([
      { ...product, quantity: '5', specification: '白色', unit: '箱' },
    ])
    const cleared = withRequestProduct(second, { product_id: '', product_code: '', product_name: '' })
    expect(cleared).toMatchObject({ line_product_id: '', line_product_name: '', line_product_code: '' })
    expect(cleared.line_unit).toBe('pcs')
    expect(sampleRequestPayload(cleared).lines).toEqual([])
  })

  it('手改编号后换选表头不覆盖明细，也不把手工编号作为产品 ID', async () => {
    vi.spyOn(api, 'listSampleRequests').mockResolvedValue(listResult([request]))
    const create = vi.spyOn(api, 'createSampleRequest').mockResolvedValue(request)
    vi.spyOn(api, 'listProducts').mockResolvedValue({
      items: [
        { id: 'p1', code: 'P1', cn_name: '杯子' },
        { id: 'p2', code: 'P2', cn_name: '盘子' },
      ],
      total: 2,
    } as never)
    render(<SampleRequestsPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)
    await userEvent.click(screen.getByRole('button', { name: '新增打样单' }))
    const modal = within(await screen.findByRole('dialog'))
    await userEvent.click(modal.getByLabelText('打样产品'))
    await userEvent.click(await screen.findByText('P1 / 杯子'))
    fireEvent.change(modal.getByLabelText('明细产品编号'), { target: { value: 'CUSTOM' } })
    await userEvent.click(modal.getByLabelText('打样产品'))
    await userEvent.click(await screen.findByText('P2 / 盘子'))
    await userEvent.click(modal.getByRole('button', { name: '新增打样单' }))
    await waitFor(() => expect(create).toHaveBeenCalledTimes(1))
    expect(create.mock.calls[0][0]).toMatchObject({
      product_id: 'p2',
      lines: [expect.objectContaining({ product_id: null, product_code: 'CUSTOM', product_name: '杯子' })],
    })
  })

  it('选择关联报价后带出客户与第一行产品', async () => {
    vi.spyOn(api, 'listSampleRequests').mockResolvedValue(listResult([request]))
    const createSpy = vi
      .spyOn(api, 'createSampleRequest')
      .mockResolvedValue({ ...request, id: 'sr-3', code: 'SR-003' })
    vi.spyOn(api, 'listExportQuotations').mockResolvedValue({
      items: [
        {
          id: 'q-9',
          code: 'Q-009',
          customer_id: 'c-9',
          customer_name: '客户九',
          lines: [
            {
              id: 'line-1',
              quotation_id: 'q-9',
              product_id: 'p-9',
              product_code: 'P-9',
              product_name: '带出产品',
              specification: '陶瓷',
              model: null,
              quantity: '10',
              unit: '套',
              unit_price: '2',
              amount: '20',
              freight_method: 'sea',
              freight_amount: '0',
              purchase_reference_supplier_name: null,
              purchase_reference_price: null,
              remark: null,
            },
          ],
        },
      ],
      total: 1,
      summary: { submitted_count: 1, approved_count: 0, total_amount: '20', currency: 'USD' },
    } as never)

    render(<SampleRequestsPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)
    await userEvent.click(screen.getByRole('button', { name: '新增打样单' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByLabelText('关联报价'))
    await userEvent.click(await screen.findByText('Q-009 / 客户九'))

    const customerSelect = within(dialog).getByLabelText('打样客户').closest('.ant-select')
    const productSelect = within(dialog).getByLabelText('打样产品').closest('.ant-select')
    await waitFor(() => {
      expect(customerSelect?.textContent).toContain('客户九')
      expect(productSelect?.textContent).toContain('P-9 / 带出产品')
    })

    expect(within(dialog).getByLabelText('明细产品名称')).toHaveProperty('value', '带出产品')
    await userEvent.click(within(dialog).getByRole('button', { name: '新增打样单' }))

    await waitFor(() => expect(createSpy).toHaveBeenCalledTimes(1))
    expect(createSpy.mock.calls[0][0]).toMatchObject({
      quotation_id: 'q-9',
      quotation_no: 'Q-009',
      customer_id: 'c-9',
      customer_name: '客户九',
      product_id: 'p-9',
      product_code: 'P-9',
      product_name: '带出产品',
      lines: [expect.objectContaining({
        product_id: 'p-9',
        product_code: 'P-9',
        product_name: '带出产品',
        specification: '陶瓷',
        unit: '套',
        quantity: '1',
      })],
    })
  })

  it('登记打样费用提交金额与币种并提示成功', async () => {
    vi.spyOn(api, 'listSampleRequests').mockResolvedValue(listResult([request]))
    const feeSpy = vi.spyOn(api, 'addSampleFee').mockResolvedValue({
      id: 'fee-1',
      fee_type: 'sample_making',
      amount: '120',
      currency: 'USD',
      payee_type: 'supplier',
      payee_name: '',
      payment_status: 'pending',
      payment_request_no: null,
      remark: null,
    } as never)

    render(<SampleRequestsPage currentUser={currentUser} detailId="sr-1" onNavigate={onNavigate} />)

    const amountInput = await screen.findByLabelText('打样费用金额')
    await userEvent.clear(amountInput)
    await userEvent.type(amountInput, '120')
    await userEvent.click(screen.getByRole('button', { name: '登记打样费用' }))

    await waitFor(() => {
      expect(feeSpy).toHaveBeenCalledWith(
        'sr-1',
        expect.objectContaining({ amount: '120', currency: 'USD' }),
      )
    })
    expect(await screen.findByText(/已登记打样费用/)).toBeTruthy()
  })

  it('指定付费审批人后发起费用付款申请', async () => {
    const requestWithFee = {
      ...request,
      fees: [
        {
          id: 'fee-1',
          fee_type: 'sample_making',
          amount: '80',
          currency: 'USD',
          payee_type: 'supplier',
          payee_name: '工厂A',
          payment_status: 'pending',
          payment_request_no: null,
          remark: null,
        },
      ],
    } as unknown as SampleRequest
    vi.spyOn(api, 'listSampleRequests').mockResolvedValue(listResult([requestWithFee]))
    vi.spyOn(api, 'listAssignableUsers').mockResolvedValue({
      users: [{ id: 'u-2', display_name: '李四', department_name: '财务部' }],
    } as never)
    const paymentSpy = vi.spyOn(api, 'requestSampleFeePayment').mockResolvedValue({
      ...requestWithFee.fees[0],
      payment_request_no: 'PR-001',
    } as never)

    render(<SampleRequestsPage currentUser={currentUser} detailId="sr-1" onNavigate={onNavigate} />)

    await userEvent.click(await screen.findByLabelText('付费审批人'))
    await userEvent.click(await screen.findByText('李四 / 财务部'))
    await userEvent.click(screen.getByRole('button', { name: '发起付款' }))

    await waitFor(() => {
      expect(paymentSpy).toHaveBeenCalledWith('sr-1', 'fee-1', { reviewer_id: 'u-2' })
    })
    expect(await screen.findByText('已发起打样费用付款申请')).toBeTruthy()
  })

  it('载入打样单并转为样品登记', async () => {
    vi.mocked(api.listPurchaseContracts).mockResolvedValue({
      items: [{ id: 'pc-convert', code: 'PC-CONVERT', supplier_name: '供应商A' }], total: 1,
    } as never)
    const completed = { ...request, status: 'completed' } as SampleRequest
    vi.spyOn(api, 'listSampleRequests').mockResolvedValue(listResult([completed]))
    const convertSpy = vi.spyOn(api, 'createSampleRecordFromRequest').mockResolvedValue({
      id: 'rec-9',
      code: 'SP-009',
    } as never)

    render(<SampleRequestsPage currentUser={currentUser} detailId="sr-1" onNavigate={onNavigate} />)

    await userEvent.click(await screen.findByRole('button', { name: '载入为样品' }))
    const quantityInput = screen.getByLabelText('收样数量')
    await userEvent.clear(quantityInput)
    await userEvent.type(quantityInput, '5')
    await userEvent.click(screen.getByRole('combobox', { name: '采购合同' }))
    await userEvent.click(await screen.findByText('PC-CONVERT', { selector: '.remote-select-option-title' }))
    expect(screen.getByLabelText('采购合同号')).toHaveValue('PC-CONVERT')
    expect(screen.getByLabelText('采购合同号')).toHaveAttribute('readonly')
    await userEvent.click(screen.getByRole('button', { name: '转为样品登记' }))

    await waitFor(() => {
      expect(convertSpy).toHaveBeenCalledWith(
        'sr-1',
        expect.objectContaining({ sample_type: 'confirm_sample', quantity: '5', unit: 'pcs', purchase_contract_id: 'pc-convert', purchase_contract_no: 'PC-CONVERT' }),
      )
    })
    expect(await screen.findByText('已转为样品 SP-009')).toBeTruthy()
  })

  it('详情页更新打样进度后提示并保留当前单', async () => {
    vi.spyOn(api, 'listSampleRequests').mockResolvedValue(listResult([request]))
    const progressSpy = vi.spyOn(api, 'addSampleProgress').mockResolvedValue({
      id: 'pg-2',
      sample_request_id: 'sr-1',
      stage: 'sampling',
      status: 'completed',
      occurred_at: '2026-08-03',
      note: null,
      handler_name: null,
    })

    render(<SampleRequestsPage currentUser={currentUser} detailId="sr-1" onNavigate={onNavigate} />)

    await userEvent.click(await screen.findByRole('button', { name: '更新打样进度' }))

    await waitFor(() => expect(progressSpy).toHaveBeenCalledTimes(1))
    expect(progressSpy.mock.calls[0][0]).toBe('sr-1')
    expect(await screen.findByText(/已更新打样进度/)).toBeTruthy()
  })

  it('详情页打印内部打样单调用打印入口', async () => {
    vi.spyOn(api, 'listSampleRequests').mockResolvedValue(listResult([request]))
    const printSpy = vi.mocked(openSampleRequestPrint).mockResolvedValue()

    render(<SampleRequestsPage currentUser={currentUser} detailId="sr-1" onNavigate={onNavigate} />)

    await userEvent.click(await screen.findByRole('button', { name: '打印内部打样单' }))

    expect(printSpy).toHaveBeenCalledWith('sr-1')
  })

  it('详情页返回列表时导航到打样单列表', async () => {
    vi.spyOn(api, 'listSampleRequests').mockResolvedValue(listResult([request]))

    render(<SampleRequestsPage currentUser={currentUser} detailId="sr-1" onNavigate={onNavigate} />)

    await userEvent.click(await screen.findByRole('button', { name: '返回列表' }))

    expect(onNavigate).toHaveBeenCalledWith(sampleRequestPath)
  })

  it('列表加载失败显示独立错误态并可重试且保留筛选', async () => {
    const listSpy = vi
      .spyOn(api, 'listSampleRequests')
      .mockRejectedValueOnce(new Error('Failed to fetch'))
      .mockResolvedValue(listResult([request]))

    render(<SampleRequestsPage currentUser={currentUser} detailId={null} onNavigate={onNavigate} />)

    expect(await screen.findByText('加载失败')).toBeTruthy()
    expect(screen.queryByText('完成首次录入后，这里会显示对应记录')).toBeNull()

    const searchInput = screen.getByLabelText('打样搜索')
    await userEvent.type(searchInput, 'SR-9')
    expect(searchInput).toHaveValue('SR-9')

    await userEvent.click(screen.getByRole('button', { name: /重\s*试/ }))

    expect(await screen.findByText('SR-001')).toBeTruthy()
    expect(listSpy).toHaveBeenLastCalledWith(expect.objectContaining({ q: 'SR-9' }))
    expect(searchInput).toHaveValue('SR-9')
  })
})
