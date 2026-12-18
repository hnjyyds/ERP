import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as api from '@/api'
import type { PurchaseInquiry } from '@/api'
import { PurchaseInquiriesPage } from '@/app/pages/purchase/PurchaseInquiriesPage'

const inquiry: PurchaseInquiry = {
  id: 'pi-1',
  code: 'PI-001',
  inquiry_date: '2026-08-01',
  buyer_user_id: null,
  buyer_user_name: null,
  status: 'sent',
  template_name: null,
  template_sent_at: null,
  remarks: null,
  owner_user_id: 'u-1',
  lines: [],
  quotations: [],
}

const detailInquiry = {
  ...inquiry,
  lines: [
    {
      id: 'line-1',
      inquiry_id: 'pi-1',
      product_id: 'p-1',
      product_code: 'P-001',
      product_name: '陶瓷杯',
      specification: '350ml',
      model: null,
      quantity: '1000',
      unit: 'pcs',
    },
  ],
  quotations: [
    {
      id: 'q-1',
      inquiry_id: 'pi-1',
      inquiry_line_id: 'line-1',
      product_id: 'p-1',
      product_code: 'P-001',
      product_name: '陶瓷杯',
      supplier_id: 'sup-1',
      supplier_name: '供应商A',
      quoted_at: '2026-08-02',
      unit_price: '0.78',
      currency: 'USD',
      lead_time_days: 18,
      min_order_quantity: '800',
      sample_available: true,
      has_sample: true,
      remark: null,
    },
  ],
} as unknown as PurchaseInquiry

const emptySummary = { sent_count: 0, quoted_count: 0, quotation_count: 0 }

function metricValue(label: string): string | null | undefined {
  const cell = Array.from(document.querySelectorAll('.metric-cell')).find(
    (node) => node.querySelector('.metric-label')?.textContent === label,
  )
  return cell?.querySelector('.metric-value')?.textContent
}

describe('PurchaseInquiriesPage', () => {
  const onNavigate = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    window.history.replaceState({}, '', '/')
  })

  it('renders without crashing', () => {
    const { container } = render(<PurchaseInquiriesPage detailId={null} onNavigate={onNavigate} />)
    expect(container).toBeTruthy()
  })

  it('renders purchase inquiry list panel', () => {
    render(<PurchaseInquiriesPage detailId={null} onNavigate={onNavigate} />)
    expect(screen.getByText('采购询价列表')).toBeTruthy()
  })

  it('按服务端分页请求且在翻页时保持后端汇总指标不变', async () => {
    const listSpy = vi.spyOn(api, 'listPurchaseInquiries').mockResolvedValue({
      items: [inquiry],
      total: 120,
      summary: { sent_count: 3, quoted_count: 2, quotation_count: 7 },
    })

    render(<PurchaseInquiriesPage detailId={null} onNavigate={onNavigate} />)

    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledWith(expect.objectContaining({ limit: 50, offset: 0 }))
    })
    await waitFor(() => expect(metricValue('已发模板')).toBe('3'))
    expect(metricValue('已报价')).toBe('2')
    expect(metricValue('供应商报价')).toBe('7')

    await userEvent.click(await screen.findByTitle('2'))

    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledWith(expect.objectContaining({ limit: 50, offset: 50 }))
    })
    await waitFor(() => expect(metricValue('已发模板')).toBe('3'))
    expect(metricValue('已报价')).toBe('2')
    expect(metricValue('供应商报价')).toBe('7')
  })

  it('按 URL 恢复筛选条件与页码', async () => {
    window.history.replaceState(
      {},
      '',
      '/purchase/inquiries?q=PI-1&status=sent&product=p-1&supplier=s-1&page=2',
    )
    const listSpy = vi.spyOn(api, 'listPurchaseInquiries').mockResolvedValue({
      items: [inquiry],
      total: 120,
      summary: emptySummary,
    })

    render(<PurchaseInquiriesPage detailId={null} onNavigate={onNavigate} />)

    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          q: 'PI-1',
          status: 'sent',
          product_id: 'p-1',
          supplier_id: 's-1',
          limit: 50,
          offset: 50,
        }),
      )
    })
  })

  it('提交筛选会写回 URL 并从第一页重新查询', async () => {
    const listSpy = vi.spyOn(api, 'listPurchaseInquiries').mockResolvedValue({
      items: [inquiry],
      total: 120,
      summary: emptySummary,
    })

    render(<PurchaseInquiriesPage detailId={null} onNavigate={onNavigate} />)
    await waitFor(() => expect(listSpy).toHaveBeenCalled())

    await userEvent.type(screen.getByLabelText('询价搜索'), 'PI-9')
    await userEvent.click(screen.getByRole('button', { name: '查询' }))

    await waitFor(() => {
      expect(window.location.search).toContain('q=PI-9')
    })
    expect(window.location.search).not.toContain('page=')
    await waitFor(() => {
      expect(listSpy).toHaveBeenLastCalledWith(
        expect.objectContaining({ q: 'PI-9', offset: 0 }),
      )
    })
  })

  it('翻到空页时回退上一页并清掉 URL 页码', async () => {
    const listSpy = vi
      .spyOn(api, 'listPurchaseInquiries')
      .mockResolvedValueOnce({ items: [inquiry], total: 120, summary: emptySummary })
      .mockResolvedValueOnce({ items: [], total: 120, summary: emptySummary })
      .mockResolvedValue({ items: [inquiry], total: 120, summary: emptySummary })

    render(<PurchaseInquiriesPage detailId={null} onNavigate={onNavigate} />)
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

  it('列表加载失败显示独立错误态并可重试，重试保留筛选条件', async () => {
    const user = userEvent.setup()
    const listSpy = vi
      .spyOn(api, 'listPurchaseInquiries')
      .mockRejectedValueOnce(new Error('Failed to fetch'))
      .mockRejectedValueOnce(new Error('Failed to fetch'))
      .mockResolvedValue({ items: [inquiry], total: 1, summary: emptySummary })

    render(<PurchaseInquiriesPage detailId={null} onNavigate={onNavigate} />)
    await waitFor(() => expect(listSpy).toHaveBeenCalledTimes(1))

    await user.type(screen.getByLabelText('询价搜索'), 'PI-9')
    await user.click(screen.getByRole('button', { name: '查询' }))
    await waitFor(() => expect(listSpy).toHaveBeenCalledTimes(2))

    expect(await screen.findByText('加载失败')).toBeTruthy()
    expect(screen.queryByText('还没有采购询价')).toBeNull()
    expect(screen.getByLabelText('询价搜索')).toHaveValue('PI-9')

    await user.click(screen.getByRole('button', { name: /重\s*试/ }))
    await waitFor(() => expect(listSpy).toHaveBeenCalledTimes(3))
    expect(listSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({ q: 'PI-9', offset: 0 }),
    )
    expect(await screen.findByText('PI-001')).toBeTruthy()
    expect(screen.getByLabelText('询价搜索')).toHaveValue('PI-9')
  })

  it('详情页按商品与报价供应商加载样品与参考价', async () => {
    vi.spyOn(api, 'listPurchaseInquiries').mockResolvedValue({
      items: [detailInquiry],
      total: 1,
      summary: emptySummary,
    })
    const referencesSpy = vi.spyOn(api, 'listPurchaseInquiryReferences').mockResolvedValue({
      items: [
        {
          product_id: 'p-1',
          product_code: 'P-001',
          product_name: '陶瓷杯',
          supplier_name: '供应商A',
          reference_price: '0.0001',
          currency: 'USD',
          quote_date: '2026-07-01',
          source_inquiry_no: 'PI-000',
        },
      ],
      total: 1,
    })
    const samplesSpy = vi
      .spyOn(api, 'listPurchaseInquirySupplierSamples')
      .mockResolvedValue({ items: [], total: 0 })

    render(<PurchaseInquiriesPage detailId="pi-1" onNavigate={onNavigate} />)

    await waitFor(() => {
      expect(referencesSpy).toHaveBeenCalledWith({ product_id: 'p-1' })
    })
    expect(samplesSpy).toHaveBeenCalledWith({ product_id: 'p-1', supplier_id: 'sup-1' })
    expect(await screen.findByText('PI-000')).toBeTruthy()
    expect(screen.getByText('USD 0.0001')).toBeInTheDocument()
  })

  it('新增询价提交明细后刷新列表并给出成功提示', async () => {
    const created = { ...inquiry, id: 'pi-2', code: 'PI-002' }
    const listSpy = vi.spyOn(api, 'listPurchaseInquiries').mockResolvedValue({
      items: [inquiry],
      total: 1,
      summary: emptySummary,
    })
    vi.spyOn(api, 'listProducts').mockResolvedValue({
      items: [
        {
          id: 'p-9',
          code: 'P-009',
          cn_name: '测试商品',
          en_name: 'Test Product',
          specification: '500ml',
          model: 'M-1',
          customs_code: '1234567890',
          tax_rate: '13',
          rebate_rate: '13',
          package_info: '1pc/box',
          unit: 'kg',
          image_url: null,
          status: 'active',
          accessories: [],
        },
      ],
      total: 1,
      summary: { with_image_count: 0, accessory_count: 0 },
    })
    const createSpy = vi.spyOn(api, 'createPurchaseInquiry').mockResolvedValue(created)

    render(<PurchaseInquiriesPage detailId={null} onNavigate={onNavigate} />)
    await waitFor(() => expect(listSpy).toHaveBeenCalled())

    await userEvent.click(screen.getByRole('button', { name: '新增采购询价' }))
    const dialog = await screen.findByRole('dialog')
    const product = within(dialog).getByLabelText('商品')
    await userEvent.type(within(dialog).getByLabelText('询价备注'), '保留备注')
    await userEvent.click(product)
    const productOptions = await screen.findAllByText('P-009 / 测试商品')
    await userEvent.click(productOptions[0])
    expect(within(dialog).getByLabelText('单位')).toHaveValue('kg')
    await userEvent.click(product.closest('.ant-select')!.querySelector('.ant-select-clear')!)
    for (const label of ['商品编号', '商品名称', '规格', '型号']) {
      expect(within(dialog).getByLabelText(label)).toHaveValue('')
    }
    expect(within(dialog).getByLabelText('单位')).toHaveValue('pcs')
    expect(within(dialog).getByLabelText('询价备注')).toHaveValue('保留备注')
    await userEvent.click(product)
    await userEvent.click((await screen.findAllByText('P-009 / 测试商品'))[0])
    await userEvent.click(within(dialog).getByRole('button', { name: '新增采购询价' }))

    await waitFor(() => expect(createSpy).toHaveBeenCalledTimes(1))
    expect(createSpy.mock.calls[0][0].lines[0]).toMatchObject({
      product_name: '测试商品',
      quantity: '1000',
      unit: 'kg',
    })
    expect(await screen.findByText('已新增采购询价 PI-002')).toBeTruthy()
    await waitFor(() => expect(listSpy).toHaveBeenCalled())
  })

  it('按业务编号选择供应商，回填名称并提交内部关联值', async () => {
    vi.spyOn(api, 'listPurchaseInquiries').mockResolvedValue({
      items: [detailInquiry], total: 1, summary: emptySummary,
    })
    vi.spyOn(api, 'listPurchaseInquiryReferences').mockResolvedValue({ items: [], total: 0 })
    vi.spyOn(api, 'listPurchaseInquirySupplierSamples').mockResolvedValue({ items: [], total: 0 })
    const suppliers = vi.spyOn(api, 'listSuppliers').mockResolvedValue({
      items: [{ id: 'sup-test', code: 'SUP-16', cn_name: '试验供应商' }], total: 1,
    } as Awaited<ReturnType<typeof api.listSuppliers>>)
    const add = vi.spyOn(api, 'addPurchaseInquiryQuotation').mockResolvedValue(detailInquiry)
    render(<PurchaseInquiriesPage detailId="pi-1" onNavigate={onNavigate} />)
    await userEvent.click(await screen.findByRole('button', { name: '登记供应商报价' }))
    const modal = within(await screen.findByRole('dialog'))
    const select = modal.getByRole('combobox', { name: '供应商' })
    await userEvent.type(select, 'SUP-16')
    await waitFor(() => expect(suppliers).toHaveBeenCalledWith(
      expect.objectContaining({ q: 'SUP-16', status: 'active' }),
    ))
    await userEvent.click(await screen.findByText('SUP-16'))
    expect(modal.getByLabelText('供应商名称')).toHaveValue('试验供应商')
    await userEvent.click(modal.getByRole('button', { name: '登记供应商报价' }))
    await waitFor(() => expect(add).toHaveBeenCalledWith('pi-1',
      expect.objectContaining({ supplier_id: 'sup-test', supplier_name: '试验供应商' }),
    ))
  })

  it('登记报价失败时保留弹窗与已填内容', async () => {
    vi.spyOn(api, 'listPurchaseInquiries').mockResolvedValue({
      items: [detailInquiry],
      total: 1,
      summary: emptySummary,
    })
    vi.spyOn(api, 'listPurchaseInquiryReferences').mockResolvedValue({ items: [], total: 0 })
    vi.spyOn(api, 'listPurchaseInquirySupplierSamples').mockResolvedValue({
      items: [],
      total: 0,
    })
    vi.spyOn(api, 'addPurchaseInquiryQuotation').mockRejectedValue(new Error('供应商系统超时'))

    render(<PurchaseInquiriesPage detailId="pi-1" onNavigate={onNavigate} />)

    await userEvent.click(await screen.findByRole('button', { name: '登记供应商报价' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.type(within(dialog).getByLabelText('供应商名称'), '宁波厂')
    await userEvent.click(within(dialog).getByRole('button', { name: '登记供应商报价' }))

    expect(await screen.findByText('供应商系统超时')).toBeTruthy()
    expect(within(dialog).getByLabelText('供应商名称')).toHaveValue('宁波厂')
  })
})
