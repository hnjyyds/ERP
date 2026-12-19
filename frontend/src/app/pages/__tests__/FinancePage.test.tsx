import { describe, it, expect, vi, beforeEach } from 'vitest'
import { act, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FinancePage } from '@/app/pages/finance/FinancePage'
import * as api from '@/api'
import { useFeesModule } from '@/app/pages/finance/hooks/useFeesModule'
import { ConfigProvider } from 'antd'
import type {
  BankReceipt,
  CurrentUser,
  FeePayableItem,
  FinancialSettlement,
  MiscFeeAllocation,
  MiscFeeItem,
  PartnerFeeInvoice,
  ReceivableItem,
  SupplierInvoice,
  SupplierPaymentRequest,
  VerificationDocument,
  VerificationUsageItem,
} from '@/api'

const currentUser: CurrentUser = {
  id: 'u-finance',
  username: 'finance',
  display_name: '演示财务',
  department_name: '财务部',
  avatar_type: 'preset',
  avatar_value: 'sage-pulse',
  roles: ['finance'],
  permissions: ['finance:view'],
}

const bankReceiptFixture: BankReceipt = {
  id: 'receipt-retry',
  receipt_no: 'BR-RETRY',
  received_at: '2026-11-10',
  payer_name: '华东客户',
  customer_id: 'customer-1',
  customer_name: '华东客户',
  amount: '1200.00',
  allocated_amount: '0.00',
  unallocated_amount: '1200.00',
  currency: 'USD',
  bank_account: '招商银行 **** 8821',
  reference_no: null,
  receipt_type: 'customer_receipt',
  status: 'unclaimed',
  claim_message: '',
  remark: null,
  created_by_user_id: 'u-finance',
  created_by_user_name: '演示财务',
  claims: [],
  allocations: [],
}

const receivableFixture: ReceivableItem = {
  contract_id: 'contract-retry',
  contract_no: 'SC-RETRY',
  customer_id: 'customer-1',
  customer_name: '华东客户',
  sales_user_id: 'u-sales',
  sales_user_name: '业务员',
  currency: 'USD',
  total_amount: '1200.00',
  received_amount: '0.00',
  receivable_amount: '1200.00',
  status: 'unsettled',
}

const partnerFeeInvoiceFixture: PartnerFeeInvoice = {
  id: 'fee-invoice-retry',
  invoice_no: 'PFI-RETRY',
  invoice_date: '2026-11-10',
  partner_id: null,
  partner_name: '海外代理',
  partner_type: null,
  shipment_plan_id: null,
  shipment_no: null,
  sales_user_id: null,
  sales_user_name: null,
  fee_type: 'other',
  total_amount: '100.00',
  paid_amount: '0.00',
  unpaid_amount: '100.00',
  currency: 'USD',
  due_date: null,
  status: 'unpaid',
  remark: null,
  created_by_user_id: 'u-finance',
  created_by_user_name: '演示财务',
  fee_payment_requests: [],
  allocations: [],
}

const feePayableFixture: FeePayableItem = {
  partner_fee_invoice_id: 'fee-invoice-1',
  invoice_no: 'FP-RETRY',
  partner_id: null,
  partner_name: '海外代理',
  partner_type: null,
  shipment_plan_id: null,
  shipment_no: null,
  sales_user_id: null,
  sales_user_name: null,
  fee_type: 'other',
  currency: 'USD',
  total_amount: '100.00',
  paid_amount: '0.00',
  payable_amount: '100.00',
  due_date: null,
  status: 'unpaid',
}

const verificationDocumentFixture: VerificationDocument = {
  id: 'verification-document-retry',
  document_no: 'VD-RETRY',
  received_at: '2026-11-10',
  owner_user_id: null,
  owner_user_name: null,
  shipment_plan_id: null,
  shipment_no: null,
  customer_name: null,
  currency: 'USD',
  refundable_amount: '100.00',
  refunded_amount: '0.00',
  unrefunded_amount: '100.00',
  valid_until: '2027-11-10',
  reminder_date: '2027-01-10',
  reminder_status: 'pending',
  reminder_message: '',
  status: 'issued',
  customs_declaration_no: null,
  customs_receipt_no: null,
  customs_receipt_at: null,
  verification_no: null,
  verified_at: null,
  remark: null,
  created_by_user_id: 'u-finance',
  created_by_user_name: '演示财务',
  refunds: [],
}

const verificationUsageFixture: VerificationUsageItem = {
  verification_document_id: 'verification-document-usage',
  document_no: 'VU-RETRY',
  shipment_plan_id: null,
  shipment_no: null,
  owner_user_id: null,
  owner_user_name: null,
  customer_name: null,
  currency: 'USD',
  refundable_amount: '100.00',
  refunded_amount: '0.00',
  unrefunded_amount: '100.00',
  valid_until: '2027-11-10',
  reminder_date: '2027-01-10',
  reminder_status: 'pending',
  status: 'issued',
  customs_receipt_no: null,
  verification_no: null,
}

const miscFeeItemFixture: MiscFeeItem = {
  id: 'misc-item-retry',
  code: 'MISC-RETRY',
  name: '退运杂费',
  category: 'other',
  default_allocation_method: 'by_amount',
  is_active: true,
  status: 'active',
  remark: null,
  created_by_user_id: 'u-finance',
  created_by_user_name: '演示财务',
}

const miscFeeAllocationFixture: MiscFeeAllocation = {
  id: 'misc-allocation-retry',
  allocation_no: 'MA-RETRY',
  item_id: 'misc-item-retry',
  item_code: 'MISC-RETRY',
  item_name: '退运杂费',
  item_category: 'other',
  shipment_plan_id: 'shipment-1',
  shipment_no: 'SHIP-001',
  customer_name: '华东客户',
  sales_user_id: null,
  sales_user_name: null,
  allocated_at: '2026-11-10',
  amount: '10.00',
  currency: 'USD',
  allocation_method: 'by_amount',
  basis: null,
  status: 'allocated',
  remark: null,
  created_by_user_id: 'u-finance',
  created_by_user_name: '演示财务',
}

const financialSettlementFixture: FinancialSettlement = {
  id: 'settlement-retry',
  settlement_no: 'FS-RETRY',
  shipment_plan_id: 'shipment-1',
  shipment_no: 'SHIP-001',
  customer_name: '华东客户',
  settlement_date: '2026-11-10',
  currency: 'USD',
  sales_income: '1000.00',
  purchase_cost_amount: '0.00',
  partner_fee_amount: '0.00',
  misc_fee_amount: '0.00',
  tax_refund_amount: '0.00',
  manual_cost_amount: '0.00',
  gross_profit: '1000.00',
  gross_profit_rate: '100',
  status: 'locked',
  remark: null,
  created_by_user_id: 'u-finance',
  created_by_user_name: '演示财务',
  created_at: '2026-11-10',
  cost_items: [],
}

describe('FinancePage', () => {
  const onNavigate = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    window.history.replaceState({}, '', '/finance/receipts')
  })

  it('后返回的旧发票查询不能覆盖已切换的发票', async () => {
    let resolveOld!: (result: api.PartnerFeeInvoiceList) => void
    const old = new Promise<api.PartnerFeeInvoiceList>((resolve) => { resolveOld = resolve })
    const next = { ...partnerFeeInvoiceFixture, id: 'new', invoice_no: 'PFI-NEW' }
    vi.spyOn(api, 'listPartnerFeeInvoices')
      .mockReturnValueOnce(old)
      .mockResolvedValueOnce({ items: [next], total: 1 })
    const { result, rerender } = renderHook((id: string) => useFeesModule({
      activeModule: 'fees', detailId: id, itemId: null, currentUser,
      setMessage: vi.fn(), setError: vi.fn(), loadOverview: vi.fn(),
    }), { initialProps: partnerFeeInvoiceFixture.id })
    let previous!: Promise<void>
    act(() => { previous = result.current.loadPartnerFeeInvoices() })
    rerender(next.id)
    await act(async () => { await result.current.loadPartnerFeeInvoices() })
    expect(result.current.selectedPartnerFeeInvoice?.invoice_no).toBe('PFI-NEW')
    await act(async () => {
      resolveOld({ items: [partnerFeeInvoiceFixture], total: 1 })
      await previous
    })
    expect(result.current.selectedPartnerFeeInvoice?.invoice_no).toBe('PFI-NEW')
    expect(result.current.feePaymentRequestForm.partner_fee_invoice_id).toBe(next.id)
    expect(result.current.loadingPartnerFeeInvoices).toBe(false)
  })

  it('切换费用发票只显示本票申请，清空其他发票的审批金额、账号与备注', async () => {
    const first = partnerFeeInvoiceFixture
    const request: api.FeePaymentRequest = {
      id: 'req-a', request_no: 'FPR-A', partner_fee_invoice_id: first.id,
      partner_fee_invoice_no: first.invoice_no, partner_id: null, partner_name: first.partner_name,
      partner_type: null, shipment_plan_id: null, shipment_no: null, sales_user_id: null,
      sales_user_name: null, fee_type: first.fee_type, request_date: '2026-12-19',
      requested_amount: '4.50', approved_amount: '0.00', paid_amount: '0.00', currency: 'USD',
      status: 'submitted', requester_user_id: 'other', requester_user_name: '申请人',
      reviewer_id: currentUser.id, reviewer_name: currentUser.display_name,
      approved_at: null, payment_account: null, remark: null,
    }
    const items = [
      { ...first, fee_payment_requests: [request] },
      { ...first, id: 'invoice-b', invoice_no: 'PFI-B', unpaid_amount: '5.50' },
      // 即使意外混入外票申请，也不能展示或审批。
      { ...first, id: 'invoice-c', invoice_no: 'PFI-C', fee_payment_requests: [request] },
    ]
    vi.spyOn(api, 'listPartnerFeeInvoices').mockResolvedValue({ items, total: 3 })
    const globalRequests = vi.spyOn(api, 'listFeePaymentRequests')
    const approve = vi.spyOn(api, 'approveFeePaymentRequest')
    const detail = (id: string) => (
      <FinancePage currentUser={currentUser} view={{ module: 'fees', id }} onNavigate={onNavigate} />
    )
    const { rerender } = render(detail(first.id))
    expect(await screen.findByText('FPR-A')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByLabelText('审批金额')).toHaveValue('4.50'))
    expect(screen.getByRole('button', { name: '审批付费' })).toBeEnabled()
    fireEvent.change(screen.getByLabelText('付款账号'), { target: { value: 'test-account' } })
    fireEvent.change(screen.getByLabelText('审批备注'), { target: { value: '仅本单' } })
    for (const item of items.slice(1)) {
      rerender(detail(item.id))
      expect(screen.queryByText('FPR-A')).toBeNull()
      expect(screen.getByText('当前费用发票暂无付费申请')).toBeInTheDocument()
      expect(screen.getByLabelText('申请金额')).toHaveValue(item.unpaid_amount)
      for (const label of ['审批金额', '付款账号', '审批备注']) {
        expect(screen.getByLabelText(label)).toHaveValue('')
        expect(screen.getByLabelText(label)).toBeDisabled()
      }
      const button = screen.getByRole('button', { name: '审批付费' })
      expect(button).toBeDisabled()
      fireEvent.submit(button.closest('form')!)
    }
    rerender(detail('missing'))
    expect(screen.queryByText('FPR-A')).toBeNull()
    expect(screen.getByLabelText('费用发票号')).toHaveValue('')
    expect(approve).not.toHaveBeenCalled()
    expect(globalRequests).not.toHaveBeenCalled()
    rerender(detail(first.id))
    expect(await screen.findByText('FPR-A')).toBeInTheDocument()
    expect(screen.getByLabelText('审批金额')).toHaveValue('4.50')
  })

  it('样品费用按币种分列，付款状态使用业务文案', async () => {
    vi.spyOn(api, 'getFinanceOverview').mockResolvedValue({
      summary: {
        shipment_count: 0, currency_label: '', receivable_amount: '0.00', payable_amount: '0.00',
        profit_amount: '0.00', profit_rate: '0', invoice_notice_count: 0, invoice_notice_amount: '0.00',
        sample_fee_count: 2, sample_fee_amount: null, partner_count: 0, active_partner_count: 0,
      },
      sample_fee_totals: { CNY: '10.25', USD: '1.01' },
      sample_fee_statuses: [
        { status: 'not_requested', currency: 'CNY', count: 1, amount: '10.25' },
        { status: 'not_requested', currency: 'USD', count: 1, amount: '1.01' },
      ],
      currency_summaries: [], invoice_notice_statuses: [], partner_type_summaries: [], shipment_profit_items: [],
    })
    render(<FinancePage currentUser={currentUser} view={{ module: 'overview', id: null }} onNavigate={onNavigate} />)
    expect(await screen.findAllByText('未申请')).toHaveLength(2)
    const metric = screen.getByText('样品费用').closest('.metric-cell')
    expect(metric).toHaveTextContent('CNY 10.25')
    expect(metric).toHaveTextContent('USD 1.01')
    expect(metric).not.toHaveTextContent('11.26')
    expect(screen.queryByText('not_requested')).toBeNull()
  })

  it('核销单空金额和非正数均阻止提交，移焦后提示保留，补填后清除', async () => {
    const issue = vi.spyOn(api, 'createVerificationDocument')
    render(<FinancePage currentUser={currentUser} view={{ module: 'tax', id: null }} onNavigate={onNavigate} />)
    fireEvent.click(await screen.findByText('领用核销单'))
    const dialog = within(await screen.findByRole('dialog'))
    const amount = dialog.getByLabelText('可退税金额')
    fireEvent.click(dialog.getByText('领用核销单'))
    expect(amount).toHaveFocus()
    expect(amount).toHaveAttribute('aria-invalid', 'true')
    fireEvent.blur(amount)
    expect(dialog.getByRole('alert')).toHaveTextContent('请输入大于 0 的可退税金额')
    for (const value of ['0', '-1', '1e9', 'abc']) {
      fireEvent.change(amount, { target: { value } })
      expect(amount).toHaveAttribute('aria-invalid', 'true')
    }
    fireEvent.change(amount, { target: { value: '1.23' } })
    expect(amount).toHaveAttribute('aria-invalid', 'false')
    expect(dialog.queryByText('请输入大于 0 的可退税金额')).toBeNull()
    expect(issue).not.toHaveBeenCalled()
  })

  it('未选出运单不提交，选定后保存失败保留备注，重试成功才关闭', async () => {
    const user = userEvent.setup()
    vi.spyOn(api, 'listShipments').mockResolvedValue({
      items: [{ id: 'sh-1', code: 'SP-01', customer_name: '测试客户' } as api.ShipmentPlan],
      total: 1,
      summary: { submitted_count: 0, approved_count: 1, receivable_amount: '0', profit_amount: '0', currency: 'USD' },
    })
    const submit = vi.spyOn(api, 'createFinancialSettlement')
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(financialSettlementFixture)
    render(
      <ConfigProvider theme={{ token: { motion: false } }}>
        <FinancePage currentUser={currentUser} view={{ module: 'settlement', id: null }} onNavigate={onNavigate} />
      </ConfigProvider>,
    )
    fireEvent.click(await screen.findByText('新增结算'))
    const node = await screen.findByRole('dialog')
    const dialog = within(node)
    const note = dialog.getByLabelText('结算备注')
    fireEvent.change(note, { target: { value: '保留本次备注' } })
    const lock = dialog.getByText('锁定结算')
    fireEvent.click(lock)
    expect(dialog.getByText('请选择出运单')).toBeInTheDocument()
    expect(submit).not.toHaveBeenCalled()
    const input = dialog.getByRole('combobox')
    fireEvent.keyDown(input, { key: 'ArrowDown', keyCode: 40 })
    await user.click(await screen.findByText('SP-01 / 测试客户', { selector: '.ant-select-item-option-content *' }))
    fireEvent.click(lock)
    await waitFor(() => expect(submit).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(lock).toBeEnabled())
    expect(note).toHaveValue('保留本次备注')
    fireEvent.click(lock)
    await waitFor(() => expect(submit).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it.each(['home', 'overview'] as const)('%s首次读取失败不显示零统计，重试恢复真实汇总', async (module) => {
    const load = vi.spyOn(api, 'getFinanceOverview')
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce({
        summary: {
          shipment_count: 7, currency_label: 'USD', receivable_amount: '123.00',
          payable_amount: '0.00', profit_amount: '123.00', profit_rate: '100',
          invoice_notice_count: 0, invoice_notice_amount: '0.00', sample_fee_count: 0,
          sample_fee_amount: '0.00', partner_count: 0, active_partner_count: 0,
        },
        currency_summaries: [], invoice_notice_statuses: [], sample_fee_statuses: [],
        partner_type_summaries: [], shipment_profit_items: [],
      })
    render(<FinancePage currentUser={currentUser} view={{ module, id: null }} onNavigate={onNavigate} />)
    await screen.findByText('加载失败')
    expect(screen.queryByText('出货单')).toBeNull()
    expect(screen.queryByText('暂无数据')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: /重\s*试/ }))
    const labels = await screen.findAllByText('出货单')
    const metric = labels.map((label) => label.closest('.metric-cell')).find(Boolean)
    expect(metric).toHaveTextContent('7')
    expect(screen.queryByText('加载失败')).toBeNull()
    expect(load).toHaveBeenCalledTimes(2)
  })

  it('renders without crashing (home view)', () => {
    const { container } = render(
      <FinancePage currentUser={currentUser} view={{ module: 'home', id: null }} onNavigate={onNavigate} />,
    )
    expect(container).toBeTruthy()
  })

  it('入口数量读取失败不冒充零，重试后使用接口总数而非当前页条数', async () => {
    vi.spyOn(api, 'getFinanceOverview').mockResolvedValue({
      summary: {
        shipment_count: 0, currency_label: 'USD', receivable_amount: '0.00', payable_amount: '0.00',
        profit_amount: '0.00', profit_rate: '0', invoice_notice_count: 0, invoice_notice_amount: '0.00',
        sample_fee_count: 0, sample_fee_amount: '0.00', partner_count: 0, active_partner_count: 0,
      },
      currency_summaries: [], invoice_notice_statuses: [], sample_fee_statuses: [],
      partner_type_summaries: [], shipment_profit_items: [],
    })
    vi.spyOn(api, 'listMiscFeeItems').mockResolvedValue({ items: [], total: 0 })
    vi.spyOn(api, 'listFinancialSettlements').mockResolvedValue({ items: [], total: 0, total_sales_income: '0.00', total_gross_profit: '0.00' })
    vi.spyOn(api, 'listReimbursements').mockResolvedValue({ items: [], total: 0, total_amount: '0.00' })
    vi.spyOn(api, 'listPortImportBatches').mockResolvedValue({ items: [], total: 0 })
    vi.spyOn(api, 'listVerificationDocuments').mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce({ items: [verificationDocumentFixture], total: 120 })
    render(<FinancePage currentUser={currentUser} view={{ module: 'home', id: null }} onNavigate={onNavigate} />)
    await screen.findByText('部分入口数量未能读取')
    const card = screen.getByRole('button', { name: /核销退税/ })
    expect(within(card).getByText('—')).toBeInTheDocument()
    expect(within(card).queryByText('0')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: /重\s*试/ }))
    await within(card).findByText('120')
    expect(screen.queryByText('部分入口数量未能读取')).toBeNull()
  })

  it('renders overview view', () => {
    const { container } = render(
      <FinancePage currentUser={currentUser} view={{ module: 'overview', id: null }} onNavigate={onNavigate} />,
    )
    expect(container).toBeTruthy()
  })

  it('renders receipts view', () => {
    const { container } = render(
      <FinancePage currentUser={currentUser} view={{ module: 'receipts', id: null }} onNavigate={onNavigate} />,
    )
    expect(container).toBeTruthy()
  })

  it('renders payments view', () => {
    const { container } = render(
      <FinancePage currentUser={currentUser} view={{ module: 'payments', id: null }} onNavigate={onNavigate} />,
    )
    expect(container).toBeTruthy()
  })

  it('供应商发票加载失败显示错误态并可重试', async () => {
    const user = userEvent.setup()
    const invoice: SupplierInvoice = {
      id: 'invoice-retry',
      invoice_no: 'SI-RETRY',
      invoice_date: '2026-11-10',
      supplier_id: 'supplier-1',
      supplier_name: '华东包装制品厂',
      purchase_invoice_notice_id: null,
      purchase_invoice_notice_code: null,
      purchase_contract_id: null,
      purchase_contract_no: null,
      total_amount: '10.00',
      paid_amount: '0.00',
      unpaid_amount: '10.00',
      currency: 'CNY',
      due_date: null,
      status: 'unpaid',
      remark: null,
      created_by_user_id: 'u-finance',
      created_by_user_name: '演示财务',
      payment_requests: [],
      allocations: [],
    }
    const spy = vi
      .spyOn(api, 'listSupplierInvoices')
      .mockRejectedValueOnce(new Error('Failed to fetch'))
      .mockResolvedValue({ items: [invoice], total: 1 })

    render(
      <FinancePage currentUser={currentUser} view={{ module: 'payments', id: null }} onNavigate={onNavigate} />,
    )

    expect(await screen.findByText('加载失败')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: /重\s*试/ }))
    await waitFor(() => expect(spy).toHaveBeenCalledTimes(2))
    expect(await screen.findByText('SI-RETRY')).toBeTruthy()
  })

  it('应付账款加载失败显示独立错误态并可重试', async () => {
    vi.spyOn(api, 'listSupplierInvoices').mockResolvedValue({ items: [], total: 0 })
    const spy = vi
      .spyOn(api, 'listPayables')
      .mockRejectedValueOnce(new Error('Failed to fetch'))
      .mockResolvedValue({ items: [], total: 0, total_payable_amount: '0' })

    render(
      <FinancePage currentUser={currentUser} view={{ module: 'payments', id: null }} onNavigate={onNavigate} />,
    )

    await waitFor(() => expect(spy).toHaveBeenCalled())
    const panel = screen.getByText('应付账款查询').closest('section') as HTMLElement
    expect(await within(panel).findByText('加载失败')).toBeTruthy()

    fireEvent.click(within(panel).getByRole('button', { name: /重\s*试/ }))
    await waitFor(() => expect(spy).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(within(panel).queryByText('加载失败')).not.toBeInTheDocument())
  })

  it('keeps tax document filters and actions in the shared desktop toolbar', () => {
    render(
      <FinancePage currentUser={currentUser} view={{ module: 'tax', id: null }} onNavigate={onNavigate} />,
    )

    expect(screen.getByRole('form', { name: '核销单筛选' })).toHaveClass(
      'single-line-filter-toolbar',
    )
  })

  it('keeps report filters and actions in the shared desktop toolbar', () => {
    render(
      <FinancePage currentUser={currentUser} view={{ module: 'reports', id: null }} onNavigate={onNavigate} />,
    )

    expect(screen.getByRole('form', { name: '财务报表筛选' })).toHaveClass(
      'finance-report-filters',
    )
  })

  it('催收报表不显示无效币种筛选，也不受其他页签币种的空态影响', async () => {
    const report = vi.spyOn(api, 'getCustomsReceiptCollectionReport').mockResolvedValue({ rows: [], total_count: 0 } as never)
    render(<FinancePage currentUser={currentUser} view={{ module: 'reports', id: null }} onNavigate={onNavigate} />)
    fireEvent.change(screen.getByPlaceholderText('如 USD'), { target: { value: 'ZZZ' } })
    await userEvent.click(screen.getByRole('button', { name: '报关回单催收' }))
    await waitFor(() => expect(report).toHaveBeenCalled())
    expect(screen.queryByPlaceholderText('如 USD')).toBeNull()
    expect(await screen.findByText('当前统计范围没有记录')).toBeTruthy()
    expect(screen.queryByText('没有匹配的结果')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: '水单使用明细' }))
    expect(screen.getByPlaceholderText('如 USD')).toHaveValue('ZZZ')
  })

  it('货款报表专属筛选无匹配时可清空，后续查询不再沿用旧供应商', async () => {
    const report = vi.spyOn(api, 'getGoodsPaymentReport').mockResolvedValue({ rows: [], total: 0 } as never)
    render(<FinancePage currentUser={currentUser} view={{ module: 'reports', id: null }} onNavigate={onNavigate} />)
    await userEvent.click(screen.getByRole('button', { name: '货款支付情况' }))
    await waitFor(() => expect(report).toHaveBeenCalled())
    fireEvent.change(screen.getByLabelText('供应商'), { target: { value: 'NO-MATCH' } })
    await userEvent.click(screen.getByRole('button', { name: /查\s*询/ }))
    await waitFor(() => expect(report).toHaveBeenLastCalledWith(expect.objectContaining({ supplier_name: 'NO-MATCH' })))
    expect(await screen.findByText('没有匹配的结果')).toBeTruthy()
    await waitFor(() => expect(getComputedStyle(screen.getByRole('button', { name: '清空筛选' })).pointerEvents).not.toBe('none'))
    await userEvent.click(screen.getByRole('button', { name: '清空筛选' }))
    await waitFor(() => expect(report).toHaveBeenLastCalledWith(expect.objectContaining({ supplier_name: undefined, status: undefined })))
    expect(screen.getByLabelText('供应商')).toHaveValue('')
    await userEvent.click(screen.getByRole('button', { name: /查\s*询/ }))
    expect(report).toHaveBeenLastCalledWith(expect.objectContaining({ supplier_name: undefined }))
  })

  it('切换到退税报表时清除付款域状态，按中文选项提交原状态值', async () => {
    const payment = vi.spyOn(api, 'getGoodsPaymentReport').mockResolvedValue({ rows: [], total_count: 0, currency_summaries: [] })
    const tax = vi.spyOn(api, 'getTaxRefundStatisticsReport').mockResolvedValue({ rows: [], currency_totals: [] } as never)
    render(<FinancePage currentUser={currentUser} view={{ module: 'reports', id: null }} onNavigate={onNavigate} />)
    await userEvent.click(screen.getByRole('button', { name: '货款支付情况' }))
    await userEvent.click(screen.getByRole('combobox', { name: '状态' }))
    await userEvent.click(await screen.findByText('已审批'))
    await userEvent.click(screen.getByRole('button', { name: '查询' }))
    await waitFor(() => expect(payment).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'approved' })))
    await userEvent.click(screen.getByRole('button', { name: '申报退税统计' }))
    await waitFor(() => expect(tax).toHaveBeenLastCalledWith(expect.objectContaining({ status: undefined })))
    expect(screen.getByRole('combobox', { name: '状态' }).closest('.ant-select')).toHaveTextContent('全部')
  })

  it('报表刷新失败保留旧结果并常驻说明，重试使用当前筛选', async () => {
    const report = vi.spyOn(api, 'getGoodsPaymentReport')
      .mockResolvedValueOnce({ rows: [{ request_no: 'PR-OLD', supplier_invoice_no: 'INV-OLD', currency: 'USD', status: 'approved' }], total_count: 1, currency_summaries: [] } as never)
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValue({ rows: [], total_count: 0, currency_summaries: [] } as never)
    render(<FinancePage currentUser={currentUser} view={{ module: 'reports', id: null }} onNavigate={onNavigate} />)
    await userEvent.click(screen.getByRole('button', { name: '货款支付情况' }))
    await screen.findByText('PR-OLD')
    fireEvent.change(screen.getByLabelText('供应商'), { target: { value: 'NEW-FILTER' } })
    await userEvent.click(screen.getByRole('button', { name: /查\s*询/ }))
    expect(await screen.findByText(/上次成功结果/)).toBeTruthy()
    expect(screen.getByText('PR-OLD')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: /重\s*试/ }))
    await waitFor(() => expect(report).toHaveBeenLastCalledWith(expect.objectContaining({ supplier_name: 'NEW-FILTER' })))
    expect(await screen.findByText('没有匹配的结果')).toBeTruthy()
    expect(screen.queryByText('PR-OLD')).toBeNull()
    expect(screen.queryByText(/上次成功结果/)).toBeNull()
  })

  it('付款和付费报表来源按关联发票号下钻，不拿申请号筛发票', async () => {
    vi.spyOn(api, 'getGoodsPaymentReport').mockResolvedValue({ rows: [{ request_no: 'PR-1', supplier_invoice_no: 'INV-1', currency: 'USD', status: 'approved' }], total_count: 1, currency_summaries: [] } as never)
    vi.spyOn(api, 'getFeePaymentReport').mockResolvedValue({ rows: [{ request_no: 'FPR-1', partner_fee_invoice_no: 'FEE-1', currency: 'USD', status: 'approved' }], total_count: 1, currency_summaries: [] } as never)
    vi.spyOn(api, 'drilldownFinanceReport').mockImplementation(async (key, source) => ({ report_key: key, source_no: source, source_type: key === 'goods-payment' ? 'payment_request' : 'fee_payment_request', items: [{ label: '来源单据', value: source, target_path: key === 'goods-payment' ? '/finance/payments' : '/finance/fees' }] }))
    render(<FinancePage currentUser={currentUser} view={{ module: 'reports', id: null }} onNavigate={onNavigate} />)
    for (const [tab, href, label] of [['货款支付情况', '/finance/payments?supplier_invoices_q=INV-1', '付款申请'], ['费用支付情况', '/finance/fees?fee_invoices_q=FEE-1', '付费申请']]) {
      await userEvent.click(screen.getByRole('button', { name: tab }))
      await userEvent.click(await screen.findByRole('button', { name: /来\s*源/ }))
      expect(await screen.findByRole('link', { name: /来源单据/ })).toHaveAttribute('href', href)
      expect(screen.getByText(label, { exact: true })).toBeTruthy()
    }
  })

  it('keeps the supplier invoice selected by the payment detail route', async () => {
    const invoice = (id: string, invoiceNo: string): SupplierInvoice => ({
      id,
      invoice_no: invoiceNo,
      invoice_date: '2026-08-04',
      supplier_id: 'supplier-1',
      supplier_name: '华东包装制品厂',
      purchase_invoice_notice_id: null,
      purchase_invoice_notice_code: null,
      purchase_contract_id: 'purchase-contract-1',
      purchase_contract_no: 'PC-001',
      total_amount: '3600.00',
      paid_amount: '0.00',
      unpaid_amount: '3600.00',
      currency: 'CNY',
      due_date: '2026-08-20',
      status: 'unpaid',
      remark: null,
      created_by_user_id: 'u-finance',
      created_by_user_name: '演示财务',
      payment_requests: [],
      allocations: [],
    })
    vi.spyOn(api, 'listSupplierInvoices').mockResolvedValue({
      items: [invoice('invoice-first', 'SI-FIRST'), invoice('invoice-target', 'SI-TARGET')],
      total: 2,
    })
    const paymentRequest: SupplierPaymentRequest = {
      id: 'payment-request-target',
      request_no: 'PR-TARGET',
      supplier_invoice_id: 'invoice-target',
      supplier_invoice_no: 'SI-TARGET',
      supplier_id: 'supplier-1',
      supplier_name: '华东包装制品厂',
      purchase_contract_id: 'purchase-contract-1',
      purchase_contract_no: 'PC-001',
      payment_type: 'goods',
      request_date: '2026-08-04',
      requested_amount: '100.00',
      approved_amount: '0.00',
      paid_amount: '0.00',
      currency: 'CNY',
      status: 'submitted',
      requester_user_id: 'u-requester',
      requester_user_name: '采购专员',
      reviewer_id: currentUser.id,
      reviewer_name: currentUser.display_name,
      approved_at: null,
      payment_account: null,
      remark: null,
    }
    vi.spyOn(api, 'listPaymentRequests').mockResolvedValue({
      items: [
        { ...paymentRequest, id: 'payment-request-first', request_no: 'PR-FIRST' },
        paymentRequest,
      ],
      total: 2,
    })

    render(
      <FinancePage
        currentUser={currentUser}
        view={{
          module: 'payments',
          id: 'invoice-target',
          itemId: 'payment-request-target',
        }}
        onNavigate={onNavigate}
      />,
    )

    expect((await screen.findAllByText('SI-TARGET')).length).toBeGreaterThan(0)
    expect(screen.getByRole('textbox', { name: '供应商发票号' })).toHaveValue('SI-TARGET')
    expect(screen.getByRole('textbox', { name: '供应商发票号' })).toHaveAttribute('readonly')
    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: '审批金额' })).toHaveValue('100.00'),
    )
    expect(screen.getByRole('button', { name: '审批付款' })).toBeEnabled()
  })

  it('指定跨发票申请时审批区不回填当前发票金额且禁止审批', async () => {
    const invoice = (id: string, invoiceNo: string, unpaid: string): SupplierInvoice => ({
      id,
      invoice_no: invoiceNo,
      invoice_date: '2026-08-04',
      supplier_id: 'supplier-1',
      supplier_name: '华东包装制品厂',
      purchase_invoice_notice_id: null,
      purchase_invoice_notice_code: null,
      purchase_contract_id: 'purchase-contract-1',
      purchase_contract_no: 'PC-001',
      total_amount: '60.00',
      paid_amount: '0.00',
      unpaid_amount: unpaid,
      currency: 'CNY',
      due_date: '2026-08-20',
      status: 'unpaid',
      remark: null,
      created_by_user_id: 'u-finance',
      created_by_user_name: '演示财务',
      payment_requests: [],
      allocations: [],
    })
    vi.spyOn(api, 'listSupplierInvoices').mockResolvedValue({
      items: [invoice('invoice-b', 'SI-B', '0.00'), invoice('invoice-a', 'SI-A', '60.00')],
      total: 2,
    })
    vi.spyOn(api, 'listPaymentRequests').mockResolvedValue({
      items: [
        {
          id: 'payment-request-a',
          request_no: 'PR-A',
          supplier_invoice_id: 'invoice-a',
          supplier_invoice_no: 'SI-A',
          supplier_id: 'supplier-1',
          supplier_name: '华东包装制品厂',
          purchase_contract_id: 'purchase-contract-1',
          purchase_contract_no: 'PC-001',
          payment_type: 'goods_payment',
          request_date: '2026-08-04',
          requested_amount: '60.00',
          approved_amount: '0.00',
          paid_amount: '0.00',
          currency: 'CNY',
          status: 'submitted',
          requester_user_id: 'u-requester',
          requester_user_name: '采购专员',
          reviewer_id: currentUser.id,
          reviewer_name: currentUser.display_name,
          approved_at: null,
          payment_account: null,
          remark: null,
        },
      ],
      total: 1,
    })

    render(
      <FinancePage
        currentUser={currentUser}
        view={{ module: 'payments', id: 'invoice-b', itemId: 'payment-request-a' }}
        onNavigate={onNavigate}
      />,
    )

    expect((await screen.findAllByText('SI-B')).length).toBeGreaterThan(0)
    await screen.findByText('PR-A')
    // 发票B未付0.00，不得把跨发票申请A的60.00混入审批区。
    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: '审批金额' })).toHaveValue(''),
    )
    expect(screen.getByRole('button', { name: '审批付款' })).toBeDisabled()
  })

  it('已审批申请回显保存的审批日期、付款账号与备注', async () => {
    const invoice: SupplierInvoice = {
      id: 'invoice-approved',
      invoice_no: 'SI-APPROVED',
      invoice_date: '2026-11-10',
      supplier_id: 'supplier-1',
      supplier_name: '华东包装制品厂',
      purchase_invoice_notice_id: null,
      purchase_invoice_notice_code: null,
      purchase_contract_id: null,
      purchase_contract_no: null,
      total_amount: '0.01',
      paid_amount: '0.01',
      unpaid_amount: '0.00',
      currency: 'CNY',
      due_date: null,
      status: 'paid',
      remark: null,
      created_by_user_id: 'u-finance',
      created_by_user_name: '演示财务',
      payment_requests: [],
      allocations: [],
    }
    vi.spyOn(api, 'listSupplierInvoices').mockResolvedValue({ items: [invoice], total: 1 })
    vi.spyOn(api, 'listPaymentRequests').mockResolvedValue({
      items: [
        {
          id: 'payment-request-approved',
          request_no: 'PR-APPROVED',
          supplier_invoice_id: invoice.id,
          supplier_invoice_no: invoice.invoice_no,
          supplier_id: 'supplier-1',
          supplier_name: '华东包装制品厂',
          purchase_contract_id: null,
          purchase_contract_no: null,
          payment_type: 'goods_payment',
          request_date: '2026-11-17',
          requested_amount: '0.01',
          approved_amount: '0.01',
          paid_amount: '0.01',
          currency: 'CNY',
          status: 'approved',
          requester_user_id: 'u-requester',
          requester_user_name: '采购专员',
          reviewer_id: currentUser.id,
          reviewer_name: currentUser.display_name,
          approved_at: '2026-11-17',
          payment_account: 'UIQA-TEST-ACCOUNT',
          remark: '已保存的审批备注',
        },
      ],
      total: 1,
    })

    render(
      <FinancePage
        currentUser={currentUser}
        view={{ module: 'payments', id: invoice.id, itemId: 'payment-request-approved' }}
        onNavigate={onNavigate}
      />,
    )

    expect(await screen.findByRole('textbox', { name: '审批金额' })).toBeTruthy()
    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: '审批金额' })).toHaveValue('0.01'),
    )
    expect(screen.getByLabelText('审批日期')).toHaveValue('2026-11-17')
    expect(screen.getByRole('textbox', { name: '付款账号' })).toHaveValue('UIQA-TEST-ACCOUNT')
    expect(screen.getByRole('textbox', { name: '审批备注' })).toHaveValue('已保存的审批备注')
    expect(screen.getByRole('button', { name: '审批付款' })).toBeDisabled()
  })

  it('pages receipts on the server without changing backend summary totals', async () => {
    const receipt: BankReceipt = {
      id: 'receipt-1',
      receipt_no: 'BR-PAGE-001',
      received_at: '2026-08-04',
      payer_name: '华东客户',
      customer_id: 'customer-1',
      customer_name: '华东客户',
      amount: '1200.00',
      allocated_amount: '1200.00',
      unallocated_amount: '0.00',
      currency: 'USD',
      bank_account: '招商银行 **** 8821',
      reference_no: null,
      receipt_type: 'customer_receipt',
      status: 'allocated',
      claim_message: '',
      remark: null,
      created_by_user_id: 'u-finance',
      created_by_user_name: '演示财务',
      claims: [],
      allocations: [],
    }
    const receivable: ReceivableItem = {
      contract_id: 'contract-1',
      contract_no: 'SC-001',
      customer_id: 'customer-1',
      customer_name: '华东客户',
      sales_user_id: 'u-sales',
      sales_user_name: '业务员',
      currency: 'USD',
      total_amount: '1200.00',
      received_amount: '1200.00',
      receivable_amount: '0.00',
      status: 'settled',
    }
    vi.spyOn(api, 'listBankReceipts').mockResolvedValue({
      items: [receipt],
      total: 120,
      total_amount: '1200.00',
      unallocated_amount: '0.00',
      currency: 'USD',
    })
    vi.spyOn(api, 'listReceivables').mockResolvedValue({
      items: [receivable],
      total: 1,
      total_receivable_amount: '0.00',
    })

    render(
      <FinancePage
        currentUser={currentUser}
        view={{ module: 'receipts', id: null }}
        onNavigate={onNavigate}
      />,
    )

    expect(await screen.findByText('BR-PAGE-001')).toBeInTheDocument()
    expect(api.listBankReceipts).toHaveBeenCalledWith(
      expect.objectContaining({ limit: 50, offset: 0 }),
    )
    const summaryBefore = screen.getAllByText('USD 1,200.00').length
    expect(summaryBefore).toBeGreaterThan(0)

    fireEvent.click(screen.getByTitle('2'))

    await waitFor(() => {
      expect(api.listBankReceipts).toHaveBeenLastCalledWith(
        expect.objectContaining({ limit: 50, offset: 50 }),
      )
    })
    expect(window.location.search).toContain('receipts_page=2')
    expect(screen.getAllByText('USD 1,200.00').length).toBe(summaryBefore)
  })

  it('收款客户筛选提交 UUID 而不是手输文本', async () => {
    const user = userEvent.setup()
    vi.spyOn(api, 'listBankReceipts').mockResolvedValue({
      items: [],
      total: 0,
      total_amount: '0.00',
      unallocated_amount: '0.00',
      currency: 'USD',
    })
    vi.spyOn(api, 'listReceivables').mockResolvedValue({
      items: [],
      total: 0,
      total_receivable_amount: '0.00',
    })
    vi.spyOn(api, 'listCustomers').mockResolvedValue({
      items: [
        {
          id: 'customer-uuid-1',
          code: 'QA261112-C01',
          cn_name: '宁波家电',
          en_name: 'Ningbo Appliance',
          status: 'active',
        },
      ],
      total: 1,
      summary: { active_count: 1, contact_count: 0, credit_profile_count: 0 },
    } as never)

    render(
      <FinancePage
        currentUser={currentUser}
        view={{ module: 'receipts', id: null }}
        onNavigate={onNavigate}
      />,
    )

    const customerFilter = await screen.findByRole('combobox', { name: '客户标识' })
    await user.click(customerFilter)
    await user.click(await screen.findByText('宁波家电'))
    const filterForm = customerFilter.closest('form') as HTMLElement
    await user.click(within(filterForm).getByRole('button', { name: '查询' }))

    await waitFor(() => {
      expect(api.listBankReceipts).toHaveBeenLastCalledWith(
        expect.objectContaining({ customer_id: 'customer-uuid-1' }),
      )
    })
  })

  it('restores receipt filters and page from the URL on direct load', async () => {
    window.history.replaceState(
      {},
      '',
      '/finance/receipts?receipts_q=BR-2026&receipts_status=claimed&receipts_page=2',
    )
    vi.spyOn(api, 'listBankReceipts').mockResolvedValue({
      items: [],
      total: 120,
      total_amount: '0.00',
      unallocated_amount: '0.00',
      currency: 'USD',
    })
    vi.spyOn(api, 'listReceivables').mockResolvedValue({
      items: [],
      total: 0,
      total_receivable_amount: '0.00',
    })

    render(
      <FinancePage
        currentUser={currentUser}
        view={{ module: 'receipts', id: null }}
        onNavigate={onNavigate}
      />,
    )

    expect(await screen.findByDisplayValue('BR-2026')).toBeInTheDocument()
    expect(screen.getByTitle('已认领')).toBeInTheDocument()
    expect(api.listBankReceipts).toHaveBeenCalledWith(
      expect.objectContaining({ q: 'BR-2026', status: 'claimed', limit: 50, offset: 50 }),
    )
  })

  it('writes receipt filters to the URL, resets to page 1 and keeps other list keys', async () => {
    window.history.replaceState(
      {},
      '',
      '/finance/receipts?receipts_page=2&payables_q=SI-KEEP&payables_page=3',
    )
    vi.spyOn(api, 'listBankReceipts').mockResolvedValue({
      items: [],
      total: 120,
      total_amount: '0.00',
      unallocated_amount: '0.00',
      currency: 'USD',
    })
    vi.spyOn(api, 'listReceivables').mockResolvedValue({
      items: [],
      total: 0,
      total_receivable_amount: '0.00',
    })

    render(
      <FinancePage
        currentUser={currentUser}
        view={{ module: 'receipts', id: null }}
        onNavigate={onNavigate}
      />,
    )

    const searchInput = await screen.findByLabelText('水单搜索')
    fireEvent.change(searchInput, { target: { value: 'BR-2026' } })
    fireEvent.click(screen.getAllByRole('button', { name: '查询' })[0])

    await waitFor(() => {
      expect(api.listBankReceipts).toHaveBeenLastCalledWith(
        expect.objectContaining({ q: 'BR-2026', limit: 50, offset: 0 }),
      )
    })
    expect(window.location.search).toContain('receipts_q=BR-2026')
    expect(window.location.search).not.toContain('receipts_page=')
    expect(window.location.search).toContain('payables_q=SI-KEEP')
    expect(window.location.search).toContain('payables_page=3')
  })

  it('收款单加载失败显示独立错误态并可重试', async () => {
    const spy = vi
      .spyOn(api, 'listBankReceipts')
      .mockRejectedValueOnce(new Error('Failed to fetch'))
      .mockResolvedValue({
        items: [bankReceiptFixture],
        total: 1,
        total_amount: '1200.00',
        unallocated_amount: '1200.00',
        currency: 'USD',
      })
    vi.spyOn(api, 'listReceivables').mockResolvedValue({
      items: [],
      total: 0,
      total_receivable_amount: '0.00',
    })

    render(
      <FinancePage currentUser={currentUser} view={{ module: 'receipts', id: null }} onNavigate={onNavigate} />,
    )

    const panel = screen.getByText('银行水单列表').closest('section') as HTMLElement
    expect(await within(panel).findByText('加载失败')).toBeInTheDocument()
    expect(within(panel).queryByText('完成首次录入后，这里会显示对应记录')).toBeNull()

    fireEvent.click(within(panel).getByRole('button', { name: /重\s*试/ }))
    await waitFor(() => expect(spy).toHaveBeenCalledTimes(2))
    expect(await within(panel).findByText('BR-RETRY')).toBeInTheDocument()
  })

  it('应收账款加载失败显示独立错误态并可重试', async () => {
    vi.spyOn(api, 'listBankReceipts').mockResolvedValue({
      items: [],
      total: 0,
      total_amount: '0.00',
      unallocated_amount: '0.00',
      currency: 'USD',
    })
    const spy = vi
      .spyOn(api, 'listReceivables')
      .mockRejectedValueOnce(new Error('Failed to fetch'))
      .mockResolvedValue({
        items: [receivableFixture],
        total: 1,
        total_receivable_amount: '1200.00',
      })

    render(
      <FinancePage currentUser={currentUser} view={{ module: 'receipts', id: null }} onNavigate={onNavigate} />,
    )

    const panel = screen.getByText('应收账款查询').closest('section') as HTMLElement
    expect(await within(panel).findByText('加载失败')).toBeInTheDocument()
    expect(within(panel).queryByText('完成首次录入后，这里会显示对应记录')).toBeNull()

    fireEvent.click(within(panel).getByRole('button', { name: /重\s*试/ }))
    await waitFor(() => expect(spy).toHaveBeenCalledTimes(2))
    expect(await within(panel).findByText('SC-RETRY')).toBeInTheDocument()
  })

  it('合作伙伴费用发票加载失败显示独立错误态并可重试', async () => {
    const spy = vi
      .spyOn(api, 'listPartnerFeeInvoices')
      .mockRejectedValueOnce(new Error('Failed to fetch'))
      .mockResolvedValue({ items: [partnerFeeInvoiceFixture], total: 1 })
    vi.spyOn(api, 'listFeePayables').mockResolvedValue({
      items: [],
      total: 0,
      total_payable_amount: '0.00',
    })

    render(
      <FinancePage currentUser={currentUser} view={{ module: 'fees', id: null }} onNavigate={onNavigate} />,
    )

    const panel = screen.getByText('合作伙伴费用发票').closest('section') as HTMLElement
    expect(await within(panel).findByText('加载失败')).toBeInTheDocument()
    expect(within(panel).queryByText('完成首次录入后，这里会显示对应记录')).toBeNull()

    fireEvent.click(within(panel).getByRole('button', { name: /重\s*试/ }))
    await waitFor(() => expect(spy).toHaveBeenCalledTimes(2))
    expect(await within(panel).findByText('PFI-RETRY')).toBeInTheDocument()
  })

  it('应付费用加载失败显示独立错误态并可重试', async () => {
    vi.spyOn(api, 'listPartnerFeeInvoices').mockResolvedValue({ items: [], total: 0 })
    const spy = vi
      .spyOn(api, 'listFeePayables')
      .mockRejectedValueOnce(new Error('Failed to fetch'))
      .mockResolvedValue({
        items: [feePayableFixture],
        total: 1,
        total_payable_amount: '100.00',
      })

    render(
      <FinancePage currentUser={currentUser} view={{ module: 'fees', id: null }} onNavigate={onNavigate} />,
    )

    const panel = screen.getByText('应付费用查询').closest('section') as HTMLElement
    expect(await within(panel).findByText('加载失败')).toBeInTheDocument()
    expect(within(panel).queryByText('完成首次录入后，这里会显示对应记录')).toBeNull()

    fireEvent.click(within(panel).getByRole('button', { name: /重\s*试/ }))
    await waitFor(() => expect(spy).toHaveBeenCalledTimes(2))
    expect(await within(panel).findByText('FP-RETRY')).toBeInTheDocument()
  })

  it('核销单加载失败显示独立错误态并可重试', async () => {
    const spy = vi
      .spyOn(api, 'listVerificationDocuments')
      .mockRejectedValueOnce(new Error('Failed to fetch'))
      .mockResolvedValue({ items: [verificationDocumentFixture], total: 1 })
    vi.spyOn(api, 'listVerificationUsage').mockResolvedValue({
      items: [],
      total: 0,
      total_refunded_amount: '0.00',
    })

    render(
      <FinancePage currentUser={currentUser} view={{ module: 'tax', id: null }} onNavigate={onNavigate} />,
    )

    const panel = screen.getByText('核销单列表').closest('section') as HTMLElement
    expect(await within(panel).findByText('加载失败')).toBeInTheDocument()
    expect(within(panel).queryByText('完成首次录入后，这里会显示对应记录')).toBeNull()

    fireEvent.click(within(panel).getByRole('button', { name: /重\s*试/ }))
    await waitFor(() => expect(spy).toHaveBeenCalledTimes(2))
    expect(await within(panel).findByText('VD-RETRY')).toBeInTheDocument()
  })

  it('核销单使用情况加载失败显示独立错误态并可重试', async () => {
    vi.spyOn(api, 'listVerificationDocuments').mockResolvedValue({ items: [], total: 0 })
    const spy = vi
      .spyOn(api, 'listVerificationUsage')
      .mockRejectedValueOnce(new Error('Failed to fetch'))
      .mockResolvedValue({
        items: [verificationUsageFixture],
        total: 1,
        total_refunded_amount: '0.00',
      })

    render(
      <FinancePage currentUser={currentUser} view={{ module: 'tax', id: null }} onNavigate={onNavigate} />,
    )

    const panel = screen.getByText('核销单使用情况查询').closest('section') as HTMLElement
    expect(await within(panel).findByText('加载失败')).toBeInTheDocument()
    expect(within(panel).queryByText('完成首次录入后，这里会显示对应记录')).toBeNull()

    fireEvent.click(within(panel).getByRole('button', { name: /重\s*试/ }))
    await waitFor(() => expect(spy).toHaveBeenCalledTimes(2))
    expect(await within(panel).findByText('VU-RETRY')).toBeInTheDocument()
  })

  it('从杂费项目详情返回原筛选，并保留列表页码', async () => {
    const source = '/finance/misc?misc_items_q=MISC&misc_items_page=2'
    window.history.replaceState({}, '', source)
    vi.spyOn(api, 'listMiscFeeItems').mockResolvedValue({ items: [miscFeeItemFixture], total: 51 })
    const { rerender } = render(
      <FinancePage currentUser={currentUser} view={{ module: 'misc', id: null }} onNavigate={onNavigate} />,
    )
    fireEvent.click(await screen.findByText('MISC-RETRY'))
    const url = new URL(onNavigate.mock.lastCall?.[0], window.location.origin)
    expect(url.searchParams.get('returnTo')).toBe(source)
    expect(url.searchParams.get('misc_items_page')).toBe('2')
    window.history.replaceState({}, '', url)
    rerender(
      <FinancePage currentUser={currentUser} view={{ module: 'misc', id: miscFeeItemFixture.id }} onNavigate={onNavigate} />,
    )
    expect(screen.getByDisplayValue('MISC-RETRY')).toHaveAttribute('readonly')
    expect(screen.queryByDisplayValue(miscFeeItemFixture.id)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '杂费管理' }))
    expect(onNavigate).toHaveBeenLastCalledWith(source)
  })

  it('杂费项目加载失败显示独立错误态并可重试', async () => {
    const spy = vi
      .spyOn(api, 'listMiscFeeItems')
      .mockRejectedValueOnce(new Error('Failed to fetch'))
      .mockResolvedValue({ items: [miscFeeItemFixture], total: 1 })
    vi.spyOn(api, 'listMiscFeeAllocations').mockResolvedValue({
      items: [],
      total: 0,
      total_allocated_amount: '0.00',
    })

    render(
      <FinancePage currentUser={currentUser} view={{ module: 'misc', id: null }} onNavigate={onNavigate} />,
    )

    const panel = screen.getByText('杂费项目配置').closest('section') as HTMLElement
    expect(await within(panel).findByText('加载失败')).toBeInTheDocument()
    expect(within(panel).queryByText('完成首次录入后，这里会显示对应记录')).toBeNull()

    fireEvent.click(within(panel).getByRole('button', { name: /重\s*试/ }))
    await waitFor(() => expect(spy).toHaveBeenCalledTimes(2))
    expect(await within(panel).findByText('MISC-RETRY')).toBeInTheDocument()
  })

  it('杂费分摊加载失败显示独立错误态并可重试', async () => {
    vi.spyOn(api, 'listMiscFeeItems').mockResolvedValue({ items: [], total: 0 })
    const spy = vi
      .spyOn(api, 'listMiscFeeAllocations')
      .mockRejectedValueOnce(new Error('Failed to fetch'))
      .mockResolvedValue({
        items: [miscFeeAllocationFixture],
        total: 1,
        total_allocated_amount: '10.00',
      })

    render(
      <FinancePage currentUser={currentUser} view={{ module: 'misc', id: null }} onNavigate={onNavigate} />,
    )

    const panel = screen.getByText('杂费分摊查询').closest('section') as HTMLElement
    expect(await within(panel).findByText('加载失败')).toBeInTheDocument()
    expect(within(panel).queryByText('完成首次录入后，这里会显示对应记录')).toBeNull()

    fireEvent.click(within(panel).getByRole('button', { name: /重\s*试/ }))
    await waitFor(() => expect(spy).toHaveBeenCalledTimes(2))
    expect(await within(panel).findByText('MA-RETRY')).toBeInTheDocument()
  })

  it('财务结算加载失败显示独立错误态并可重试', async () => {
    const spy = vi
      .spyOn(api, 'listFinancialSettlements')
      .mockRejectedValueOnce(new Error('Failed to fetch'))
      .mockResolvedValue({
        items: [financialSettlementFixture],
        total: 1,
        total_sales_income: '1000.00',
        total_gross_profit: '1000.00',
      })
    vi.spyOn(api, 'listProfitCalculations').mockResolvedValue({
      items: [],
      total: 0,
      total_sales_income: '0.00',
      total_gross_profit: '0.00',
    })

    render(
      <FinancePage currentUser={currentUser} view={{ module: 'settlement', id: null }} onNavigate={onNavigate} />,
    )

    const panel = screen.getByText('财务结算列表').closest('section') as HTMLElement
    expect(await within(panel).findByText('加载失败')).toBeInTheDocument()
    expect(within(panel).queryByText('完成首次录入后，这里会显示对应记录')).toBeNull()

    fireEvent.click(within(panel).getByRole('button', { name: /重\s*试/ }))
    await waitFor(() => expect(spy).toHaveBeenCalledTimes(2))
    expect(await within(panel).findByText('FS-RETRY')).toBeInTheDocument()
  })

  it('在结算单详情显示所选单据的锁定状态', async () => {
    vi.mocked(api.listFinancialSettlements).mockResolvedValue({
      items: [financialSettlementFixture],
      total: 1,
      total_sales_income: '1000.00',
      total_gross_profit: '1000.00',
    })

    render(
      <FinancePage
        currentUser={currentUser}
        view={{ module: 'settlement', id: financialSettlementFixture.id }}
        onNavigate={onNavigate}
      />,
    )

    const panel = screen.getByText('手工成本关联').closest('section') as HTMLElement
    expect(await within(panel).findByText('FS-RETRY')).toBeInTheDocument()
    expect(within(panel).getByText('状态')).toBeInTheDocument()
    expect(within(panel).getByText('已锁定')).toBeInTheDocument()
  })

  it('利润核算加载失败显示独立错误态并可重试', async () => {
    vi.spyOn(api, 'listFinancialSettlements').mockResolvedValue({
      items: [],
      total: 0,
      total_sales_income: '0.00',
      total_gross_profit: '0.00',
    })
    const spy = vi
      .spyOn(api, 'listProfitCalculations')
      .mockRejectedValueOnce(new Error('Failed to fetch'))
      .mockResolvedValue({
        items: [financialSettlementFixture],
        total: 1,
        total_sales_income: '1000.00',
        total_gross_profit: '1000.00',
      })

    render(
      <FinancePage currentUser={currentUser} view={{ module: 'settlement', id: null }} onNavigate={onNavigate} />,
    )

    const panel = screen.getByText('利润核算表').closest('section') as HTMLElement
    expect(await within(panel).findByText('加载失败')).toBeInTheDocument()
    expect(within(panel).queryByText('完成首次录入后，这里会显示对应记录')).toBeNull()

    fireEvent.click(within(panel).getByRole('button', { name: /重\s*试/ }))
    await waitFor(() => expect(spy).toHaveBeenCalledTimes(2))
    expect(await within(panel).findByText('FS-RETRY')).toBeInTheDocument()
  })
})
