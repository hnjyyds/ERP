import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as api from '@/api'
import type { SampleRecord } from '@/api'
import { SampleRecordsPage } from '@/app/pages/sample/SampleRecordsPage'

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

const record = {
  id: 'rec-1',
  code: 'SP-001',
  sample_type: 'customer',
  status: 'received',
  product_id: null,
  product_code: 'P-1',
  product_name: '陶瓷杯',
  customer_id: null,
  customer_name: '客户A',
  supplier_id: null,
  supplier_name: null,
  customer_sku: null,
  supplier_sku: null,
  purchase_contract_id: null,
  purchase_contract_no: null,
  source_type: null,
  source_id: null,
  source_code: null,
  source_note: null,
  received_at: '2026-08-01',
  submitted_at: null,
  quantity: '10',
  unit: 'pcs',
  description: null,
  owner_user_id: 'u-1',
  images: [],
  stock_summary: {
    received_quantity: '10',
    delivered_quantity: '0',
    available_quantity: '10',
    unit: 'pcs',
  },
  stock_events: [],
  followup_events: [],
} as unknown as SampleRecord

describe('SampleRecordsPage', () => {
  const onNavigate = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    window.history.replaceState({}, '', '/sample/records')
    vi.spyOn(api, 'listPurchaseContracts').mockResolvedValue({ items: [], total: 0 } as never)
    vi.spyOn(api, 'listCustomers').mockResolvedValue({ items: [], total: 0 } as never)
    vi.spyOn(api, 'listProducts').mockResolvedValue({ items: [], total: 0 } as never)
    vi.spyOn(api, 'listSuppliers').mockResolvedValue({ items: [], total: 0 } as never)
  })

  it('renders without crashing', () => {
    const { container } = render(
      <SampleRecordsPage detailId={null} onNavigate={onNavigate} />,
    )
    expect(container).toBeTruthy()
  })

  it('renders sample record list panel', () => {
    render(<SampleRecordsPage detailId={null} onNavigate={onNavigate} />)
    expect(screen.getByText('样品列表')).toBeTruthy()
  })

  it('首屏加载样品台账', async () => {
    const listSpy = vi
      .spyOn(api, 'listSampleRecords')
      .mockResolvedValue({ items: [record], total: 1 })

    render(<SampleRecordsPage detailId={null} onNavigate={onNavigate} />)

    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledWith({
        q: undefined,
        sample_type: undefined,
        customer_id: undefined,
        purchase_contract_id: undefined,
        limit: 50,
        offset: 0,
      })
    })
  })

  it('详情切换对象或退出重进时清空图片与数量事件草稿，同一对象重渲染保留草稿', async () => {
    vi.spyOn(api, 'listSampleRecords').mockResolvedValue({
      items: [record, { ...record, id: 'rec-2', code: 'SP-002' }],
      total: 2,
    })
    const { rerender } = render(<SampleRecordsPage detailId="rec-1" onNavigate={onNavigate} />)
    await screen.findByText('SP-001')
    fireEvent.change(screen.getByLabelText('图片说明'), { target: { value: 'A 的图片说明' } })
    fireEvent.change(screen.getByLabelText('接收方'), { target: { value: 'A 的接收方' } })
    rerender(<SampleRecordsPage detailId="rec-1" onNavigate={onNavigate} />)
    expect(screen.getByLabelText('图片说明')).toHaveValue('A 的图片说明')
    expect(screen.getByLabelText('接收方')).toHaveValue('A 的接收方')

    rerender(<SampleRecordsPage detailId="rec-2" onNavigate={onNavigate} />)
    await screen.findByText('SP-002')
    expect(screen.getByLabelText('图片说明')).toHaveValue('')
    expect(screen.getByLabelText('接收方')).toHaveValue('')

    fireEvent.change(screen.getByLabelText('图片说明'), { target: { value: 'B 的图片说明' } })
    fireEvent.change(screen.getByLabelText('接收方'), { target: { value: 'B 的接收方' } })
    rerender(<SampleRecordsPage detailId={null} onNavigate={onNavigate} />)
    rerender(<SampleRecordsPage detailId="rec-2" onNavigate={onNavigate} />)
    expect(screen.getByLabelText('图片说明')).toHaveValue('')
    expect(screen.getByLabelText('接收方')).toHaveValue('')
  })

  it('按 URL 页码请求服务端分页，并用后端汇总渲染指标', async () => {
    window.history.replaceState({}, '', '/sample/records?page=2')
    const listSpy = vi.spyOn(api, 'listSampleRecords').mockResolvedValue({
      items: [record],
      total: 120,
      summary: { total: 120, confirm_sample_count: 37 },
    })

    render(<SampleRecordsPage detailId={null} onNavigate={onNavigate} />)

    await waitFor(() =>
      expect(listSpy).toHaveBeenCalledWith(
        expect.objectContaining({ limit: 50, offset: 50 }),
      ),
    )
    await waitFor(() => {
      const metrics = screen.getAllByTestId('metric').map((element) => element.textContent ?? '')
      expect(metrics.some((text) => text.endsWith(': 120'))).toBe(true)
      expect(metrics.some((text) => text.endsWith(': 37'))).toBe(true)
    })
  })

  it('URL 筛选参数进入服务端请求', async () => {
    window.history.replaceState(
      {},
      '',
      '/sample/records?sample_type=bulk_sample&customer_id=c-9&purchase_contract_id=pc-9',
    )
    const listSpy = vi
      .spyOn(api, 'listSampleRecords')
      .mockResolvedValue({ items: [record], total: 1 })

    render(<SampleRecordsPage detailId={null} onNavigate={onNavigate} />)

    await waitFor(() =>
      expect(listSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          sample_type: 'bulk_sample',
          customer_id: 'c-9',
          purchase_contract_id: 'pc-9',
          limit: 50,
          offset: 0,
        }),
      ),
    )
  })

  it('提交筛选按条件重新查询', async () => {
    vi.spyOn(api, 'listCustomers').mockResolvedValue({ items: [{ id: 'c-9', code: 'C-009', cn_name: '筛选客户九' }], total: 1 } as never)
    vi.spyOn(api, 'getCustomer').mockResolvedValue({ id: 'c-9', code: 'C-009', cn_name: '筛选客户九' } as never)
    vi.spyOn(api, 'listPurchaseContracts').mockResolvedValue({ items: [{ id: 'pc-9', code: 'PC-009', supplier_name: '供应商九' }], total: 1 } as never)
    vi.spyOn(api, 'getPurchaseContract').mockResolvedValue({ id: 'pc-9', code: 'PC-009', supplier_name: '供应商九' } as never)
    const listSpy = vi
      .spyOn(api, 'listSampleRecords')
      .mockResolvedValue({ items: [record], total: 1 })

    render(<SampleRecordsPage detailId={null} onNavigate={onNavigate} />)
    await waitFor(() => expect(listSpy).toHaveBeenCalled())

    await userEvent.type(screen.getByLabelText('样品搜索'), 'SP-9')
    await userEvent.type(screen.getByRole('combobox', { name: '客户' }), 'C-009')
    await userEvent.click(await screen.findByText('筛选客户九'))
    await userEvent.type(screen.getByRole('combobox', { name: '采购合同' }), 'PC-009')
    await userEvent.click(await screen.findByText('PC-009'))
    await userEvent.click(screen.getByRole('button', { name: '查询' }))

    await waitFor(() => {
      expect(listSpy).toHaveBeenLastCalledWith({
        q: 'SP-9',
        sample_type: undefined,
        customer_id: 'c-9',
        purchase_contract_id: 'pc-9',
        limit: 50,
        offset: 0,
      })
    })
    expect(window.location.search).toContain('q=SP-9')
    expect(window.location.search).toContain('customer_id=c-9')
    expect(window.location.search).toContain('purchase_contract_id=pc-9')
    expect(window.location.search).not.toContain('page=')
  })

  it('新增样品提交表单并提示成功', async () => {
    const created = { ...record, id: 'rec-2', code: 'SP-002' }
    vi.spyOn(api, 'listSampleRecords').mockResolvedValue({ items: [record], total: 1 })
    vi.spyOn(api, 'listProducts').mockResolvedValue({
      items: [{ id: 'p-2', code: 'P-2', cn_name: '新品杯', en_name: null }],
      total: 1,
    } as never)
    const createSpy = vi.spyOn(api, 'createSampleRecord').mockResolvedValue(created)

    render(<SampleRecordsPage detailId={null} onNavigate={onNavigate} />)
    await waitFor(() => expect(api.listSampleRecords).toHaveBeenCalled())

    await userEvent.click(screen.getByRole('button', { name: '新增样品' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByLabelText('产品'))
    await userEvent.click(await screen.findByText('P-2 / 新品杯'))
    await userEvent.click(within(dialog).getByRole('button', { name: '新增样品' }))

    await waitFor(() => expect(createSpy).toHaveBeenCalledTimes(1))
    expect(createSpy.mock.calls[0][0]).toMatchObject({
      product_id: 'p-2',
      product_name: '新品杯',
      source_type: null,
      source_id: null,
      source_code: null,
    })
    expect(await screen.findByText('已新增样品 SP-002')).toBeTruthy()
  })

  it('客户来源使用真实关联，切换来源后清除旧编号并拦截缺失关联的新增和导入', async () => {
    const user = userEvent.setup()
    vi.spyOn(api, 'listSampleRecords').mockResolvedValue({ items: [record], total: 1 })
    vi.spyOn(api, 'listProducts').mockResolvedValue({
      items: [{ id: 'p-11', code: 'P-11', cn_name: '瓷盘' }], total: 1,
    } as never)
    vi.spyOn(api, 'listCustomers').mockResolvedValue({
      items: [{ id: 'cust-17', code: 'C-17', cn_name: '华北客户' }], total: 1,
    } as never)
    const create = vi.spyOn(api, 'createSampleRecord').mockResolvedValue(record)
    const batch = vi.spyOn(api, 'importSampleRecords')
    render(<SampleRecordsPage detailId={null} onNavigate={onNavigate} />)
    await user.click(screen.getByRole('button', { name: '新增样品' }))
    const form = within(await screen.findByRole('dialog'))
    const select = async (field: string, text: string) => {
      await user.click(form.getByLabelText(field))
      await user.click(await screen.findByText(text))
    }
    await select('产品', 'P-11 / 瓷盘')
    await select('客户', '华北客户')
    await select('样品来源', '客户提供')
    expect(form.getByLabelText('来源单号')).toHaveValue('C-17')
    await select('样品来源', '供应商提供')
    expect(form.getByLabelText('来源单号')).toHaveValue('')
    await user.click(form.getByRole('button', { name: '按当前表单导入' }))
    expect(form.getByLabelText('供应商')).toHaveAttribute('aria-invalid', 'true')
    expect(batch).not.toHaveBeenCalled()
    await user.click(form.getByRole('button', { name: '新增样品' }))
    expect(create).not.toHaveBeenCalled()
    await select('样品来源', '客户提供')
    await user.click(form.getByRole('button', { name: '新增样品' }))
    expect(create).toHaveBeenCalledWith(expect.objectContaining({
      source_type: 'customer', source_id: 'cust-17', source_code: 'C-17', customer_id: 'cust-17',
    }))
  })

  it('选择已完成的打样单走已有转登记流程，不能用普通导入跳过重复校验', async () => {
    const user = userEvent.setup()
    vi.spyOn(api, 'listSampleRecords').mockResolvedValue({ items: [record], total: 1 })
    vi.spyOn(api, 'listSampleRequests').mockResolvedValue({
      items: [{ id: 'req-1', code: 'SR-678', customer_name: '华北客户' }], total: 1,
    } as never)
    const transfer = vi.spyOn(api, 'createSampleRecordFromRequest').mockResolvedValue(record)
    render(<SampleRecordsPage detailId={null} onNavigate={onNavigate} />)
    await user.click(screen.getByRole('button', { name: '新增样品' }))
    const form = within(await screen.findByRole('dialog'))
    await user.click(form.getByLabelText('样品来源'))
    await user.click(await screen.findByText('打样单'))
    expect(form.getByRole('button', { name: '按当前表单导入' })).toBeDisabled()
    await user.click(form.getByLabelText('来源单号'))
    await user.click(await screen.findByText('SR-678'))
    await user.click(form.getByRole('button', { name: '新增样品' }))
    expect(transfer).toHaveBeenCalledWith('req-1', expect.objectContaining({ quantity: '1' }))
  })

  it('选择商品后按商品资料回填单位，并随单据提交', async () => {
    const created = { ...record, id: 'rec-unit', code: 'SP-UNIT' }
    vi.spyOn(api, 'listSampleRecords').mockResolvedValue({ items: [record], total: 1 })
    vi.spyOn(api, 'listProducts').mockResolvedValue({
      items: [{ id: 'p-box', code: 'P-BOX', cn_name: '盒装杯', en_name: null, unit: 'box' }],
      total: 1,
    } as never)
    const createSpy = vi.spyOn(api, 'createSampleRecord').mockResolvedValue(created)

    render(<SampleRecordsPage detailId={null} onNavigate={onNavigate} />)
    await waitFor(() => expect(api.listSampleRecords).toHaveBeenCalled())

    await userEvent.click(screen.getByRole('button', { name: '新增样品' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByLabelText('单位')).toHaveValue('pcs')

    await userEvent.click(within(dialog).getByLabelText('产品'))
    await userEvent.click(await screen.findByText('P-BOX / 盒装杯'))
    expect(within(dialog).getByLabelText('单位')).toHaveValue('box')

    await userEvent.click(within(dialog).getByRole('button', { name: '新增样品' }))
    await waitFor(() => expect(createSpy).toHaveBeenCalledTimes(1))
    expect(createSpy.mock.calls[0][0]).toMatchObject({ product_id: 'p-box', unit: 'box' })
  })

  it('按当前表单导入样品并提示新增数量', async () => {
    vi.spyOn(api, 'listSampleRecords').mockResolvedValue({ items: [record], total: 1 })
    vi.spyOn(api, 'listProducts').mockResolvedValue({
      items: [{ id: 'p-3', code: 'P-3', cn_name: '样品A', en_name: null }],
      total: 1,
    } as never)
    const importSpy = vi.spyOn(api, 'importSampleRecords').mockResolvedValue({
      created_count: 1,
      records: [{ ...record, id: 'rec-9', code: 'SP-009' }],
    } as never)

    render(<SampleRecordsPage detailId={null} onNavigate={onNavigate} />)
    await waitFor(() => expect(api.listSampleRecords).toHaveBeenCalled())

    await userEvent.click(screen.getByRole('button', { name: '新增样品' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByLabelText('产品'))
    await userEvent.click(await screen.findByText('P-3 / 样品A'))
    await userEvent.click(within(dialog).getByRole('button', { name: '按当前表单导入' }))

    await waitFor(() => {
      expect(importSpy).toHaveBeenCalledWith({
        records: [expect.objectContaining({ product_name: '样品A' })],
      })
    })
    expect(await screen.findByText('已导入 1 条样品')).toBeTruthy()
    await waitFor(() => {
      expect(api.listSampleRecords).toHaveBeenLastCalledWith(
        expect.objectContaining({ q: undefined }),
      )
    })
  })

  it('按搜索条件导出台账', async () => {
    vi.spyOn(api, 'listSampleRecords').mockResolvedValue({ items: [record], total: 1 })
    const exportSpy = vi.spyOn(api, 'exportSampleRecords').mockResolvedValue({
      filename: 'sample-records.csv',
      content: 'code\nSP-001',
      total: 2,
    } as never)

    render(<SampleRecordsPage detailId={null} onNavigate={onNavigate} />)
    await waitFor(() => expect(api.listSampleRecords).toHaveBeenCalled())

    await userEvent.type(screen.getByLabelText('样品搜索'), 'SP-9')
    await userEvent.click(screen.getByRole('button', { name: '导出台账' }))

    await waitFor(() => {
      expect(exportSpy).toHaveBeenCalledWith(
        expect.objectContaining({ q: 'SP-9', sample_type: undefined }),
      )
    })
    expect(await screen.findByText('已导出 2 条样品台账')).toBeTruthy()
  })

  it('详情页追加样品图片提交图片信息', async () => {
    vi.spyOn(api, 'listSampleRecords').mockResolvedValue({ items: [record], total: 1 })
    vi.spyOn(api, 'uploadImage').mockResolvedValue({
      url: 'https://example.com/img.png',
      filename: 'img.png',
      content_type: 'image/png',
      size: 128,
    })
    const imageSpy = vi.spyOn(api, 'addSampleRecordImage').mockResolvedValue({
      id: 'img-1',
      record_id: 'rec-1',
      file_id: 'file-9',
      filename: 'img.png',
      url: 'https://example.com/img.png',
      caption: null,
    } as never)

    render(<SampleRecordsPage detailId="rec-1" onNavigate={onNavigate} />)

    const fileInput = await screen.findByLabelText('上传图片')
    fireEvent.change(fileInput, {
      target: { files: [new File(['fake'], 'img.png', { type: 'image/png' })] },
    })
    await waitFor(() => expect(api.uploadImage).toHaveBeenCalledTimes(1))
    await screen.findByText('img.png')
    await userEvent.click(screen.getByRole('button', { name: '追加样品图片' }))

    await waitFor(() => expect(imageSpy).toHaveBeenCalledTimes(1))
    expect(imageSpy.mock.calls[0][0]).toBe('rec-1')
    expect(imageSpy.mock.calls[0][1]).toMatchObject({
      file_id: 'https://example.com/img.png',
      filename: 'img.png',
      url: 'https://example.com/img.png',
    })
    expect(await screen.findByText('已追加样品图片 img.png')).toBeTruthy()
    const preview = screen.getByTitle('img.png')
    expect(preview.getAttribute('href')).toBe('https://example.com/img.png')
    expect(within(preview).getByText('查看原图')).toBeTruthy()
  })

  it('详情页登记样品数量提交库存事件', async () => {
    vi.spyOn(api, 'listSampleRecords').mockResolvedValue({ items: [record], total: 1 })
    const stockSpy = vi.spyOn(api, 'addSampleRecordStockEvent').mockResolvedValue({
      id: 'evt-1',
      sample_record_id: 'rec-1',
      event_type: 'received',
      quantity: '3',
      unit: 'pcs',
      occurred_at: '2026-08-03',
      delivery_no: null,
      recipient: null,
      note: null,
    })

    render(<SampleRecordsPage detailId="rec-1" onNavigate={onNavigate} />)

    const quantityInput = await screen.findByLabelText('数量')
    await userEvent.clear(quantityInput)
    await userEvent.type(quantityInput, '3')
    await userEvent.click(screen.getByRole('button', { name: '登记样品数量' }))

    await waitFor(() => expect(stockSpy).toHaveBeenCalledTimes(1))
    expect(stockSpy.mock.calls[0][0]).toBe('rec-1')
    expect(stockSpy.mock.calls[0][1]).toMatchObject({ quantity: '3' })
    expect(await screen.findByText(/已登记样品数量/)).toBeTruthy()
  })

  it('列表与详情展示样品来源类型与来源单号', async () => {
    const sourced = {
      ...record,
      source_type: 'sample_request',
      source_code: 'SR-001',
    } as unknown as SampleRecord
    vi.spyOn(api, 'listSampleRecords').mockResolvedValue({ items: [sourced], total: 1 })

    const listView = render(<SampleRecordsPage detailId={null} onNavigate={onNavigate} />)
    expect(await screen.findByText('SR-001')).toBeTruthy()
    expect(screen.getAllByText('打样单').length).toBeGreaterThan(0)
    listView.unmount()

    render(<SampleRecordsPage detailId="rec-1" onNavigate={onNavigate} />)
    expect(await screen.findByText('样品来源')).toBeTruthy()
    expect(await screen.findByText('来源单号')).toBeTruthy()
    expect(screen.getAllByText('SR-001').length).toBeGreaterThan(0)
  })

  it('列表加载失败显示独立错误态并可重试且保留筛选', async () => {
    window.history.replaceState({}, '', '/sample/records?q=SP-9')
    const listSpy = vi
      .spyOn(api, 'listSampleRecords')
      .mockRejectedValueOnce(new Error('Failed to fetch'))
      .mockResolvedValue({ items: [record], total: 1 })

    render(<SampleRecordsPage detailId={null} onNavigate={onNavigate} />)

    expect(await screen.findByText('加载失败')).toBeTruthy()
    expect(screen.queryByText('完成首次录入后，这里会显示对应记录')).toBeNull()
    expect(screen.getByLabelText('样品搜索')).toHaveValue('SP-9')

    await waitFor(() => {
      expect(window.getComputedStyle(screen.getByRole('button', { name: /重\s*试/ })).pointerEvents)
        .not.toBe('none')
    })
    await userEvent.click(screen.getByRole('button', { name: /重\s*试/ }))

    expect(await screen.findByText('SP-001')).toBeTruthy()
    expect(listSpy).toHaveBeenLastCalledWith(expect.objectContaining({ q: 'SP-9' }))
  })
})
