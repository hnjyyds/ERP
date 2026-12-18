import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import * as api from '@/api'
import { FinancePage } from '@/app/pages/finance/FinancePage'
import { parseFinanceView } from '@/app/routes'

const user: api.CurrentUser = {
  id: 'finance',
  username: 'finance',
  display_name: '财务',
  department_name: '财务部',
  avatar_type: 'preset',
  avatar_value: 'sage-pulse',
  roles: ['finance'],
  permissions: ['finance:view'],
}
const payment: api.SupplierPaymentRequest = {
  id: 'p2',
  request_no: 'PR-2',
  supplier_invoice_id: 'i1',
  supplier_invoice_no: 'INV A&B',
  supplier_id: null,
  supplier_name: '测试供应商',
  purchase_contract_id: null,
  purchase_contract_no: null,
  payment_type: 'goods',
  request_date: '2026-12-12',
  requested_amount: '60.00',
  approved_amount: '60.00',
  paid_amount: '60.00',
  currency: 'RMB',
  status: 'approved',
  requester_user_id: 'u1',
  requester_user_name: '申请人甲',
  reviewer_id: 'u2',
  reviewer_name: '审批人乙',
  approved_at: '2026-12-14',
  payment_account: null,
  remark: null,
}
const navigate = vi.fn()
function page(path: string) {
  return <FinancePage currentUser={user} view={parseFinanceView(path)} onNavigate={navigate} />
}

afterEach(() => {
  vi.restoreAllMocks()
  navigate.mockClear()
})

it('按申请主键读取，切换同张发票的申请不复用上次结果', async () => {
  const get = vi
    .spyOn(api, 'getPaymentRequest')
    .mockResolvedValueOnce(payment)
    .mockResolvedValueOnce({ ...payment, id: 'p1', request_no: 'PR-1' })
  const { rerender } = render(page('/finance/payments/requests/p2'))
  expect(await screen.findByText('PR-2')).toBeVisible()
  expect(get).toHaveBeenCalledWith('p2')
  rerender(page('/finance/payments/requests/p1'))
  expect(screen.queryByText('PR-2')).not.toBeInTheDocument()
  expect(await screen.findByText('PR-1')).toBeVisible()
  expect(get).toHaveBeenLastCalledWith('p1')
  await userEvent.click(screen.getByText('查找关联发票'))
  expect(navigate).toHaveBeenCalledWith('/finance/payments?supplier_invoices_q=INV+A%26B')
})

it('费用申请使用合作伙伴发票，读取失败可原地重试', async () => {
  const get = vi
    .spyOn(api, 'getFeePaymentRequest')
    .mockRejectedValueOnce(new Error('unavailable'))
    .mockResolvedValueOnce({
      ...payment,
      id: 'f',
      request_no: 'FPR-3',
      partner_fee_invoice_id: 'fi',
      partner_fee_invoice_no: 'FI-3',
      partner_id: null,
      partner_name: '实测货代',
      partner_type: null,
      shipment_plan_id: null,
      shipment_no: null,
      sales_user_id: null,
      sales_user_name: null,
      fee_type: 'freight',
    })
  render(page('/finance/fees/requests/f'))
  expect(await screen.findByText(/无法读取这张申请/)).toBeVisible()
  expect(screen.queryByText('查找关联发票')).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: /重\s*试/ }))
  expect(await screen.findByText('FPR-3')).toBeVisible()
  expect(screen.getByText('实测货代')).toBeVisible()
  expect(get).toHaveBeenCalledTimes(2)
  await userEvent.click(screen.getByText('查找关联发票'))
  expect(navigate).toHaveBeenCalledWith('/finance/fees?fee_invoices_q=FI-3')
})

it('返回的主键与目标不符时不展示其他申请', async () => {
  vi.spyOn(api, 'getPaymentRequest').mockResolvedValue(payment)
  render(page('/finance/payments/requests/missing'))
  expect(await screen.findByText(/无法读取这张申请/)).toBeVisible()
  expect(screen.queryByText('PR-2')).not.toBeInTheDocument()
})
