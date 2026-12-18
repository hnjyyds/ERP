import { Alert, Button, Skeleton } from 'antd'
import { ArrowLeft, Receipt } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import {
  getFeePaymentRequest,
  getPaymentRequest,
  type FeePaymentRequest,
  type SupplierPaymentRequest,
} from '@/api'
import { t } from '@/app/appI18n'
import { formatDate, formatFinanceAmount, nullableText } from '@/app/pages/appHelpers'
import { financeModulePathByModule } from '@/app/routes'
import { PanelTitle } from '@/shared/ui'
import {
  feePaymentRequestStatusTag,
  feeTypeLabel,
  paymentRequestStatusTag,
  paymentTypeLabel,
} from '../financeHelpers'

type Props = {
  module: 'payments' | 'fees'
  requestId: string
  onNavigate: (path: string) => void
}

type Payment = SupplierPaymentRequest | FeePaymentRequest

function RequestFields({ item }: { item: Payment }) {
  const fee = 'partner_fee_invoice_id' in item
  const fields: [string, ReactNode][] = [
    [t(fee ? 'finance.fee.field.requestNo' : 'finance.payment.field.requestNo'), item.request_no],
    [
      t('finance.field.status'),
      fee ? feePaymentRequestStatusTag(item.status) : paymentRequestStatusTag(item.status),
    ],
    [t('finance.payment.field.requestDate'), formatDate(item.request_date)],
    [t('finance.requestDetail.requester'), item.requester_user_name],
    [
      t(fee ? 'finance.fee.field.partnerName' : 'finance.payment.field.supplierName'),
      fee ? item.partner_name : item.supplier_name,
    ],
    [
      t(fee ? 'finance.fee.field.feeInvoiceNo' : 'finance.payment.field.supplierInvoiceNo'),
      fee ? item.partner_fee_invoice_no : item.supplier_invoice_no,
    ],
    [
      t(fee ? 'finance.fee.field.feeType' : 'finance.payment.field.paymentType'),
      fee ? feeTypeLabel(item.fee_type) : paymentTypeLabel(item.payment_type),
    ],
    [
      t('finance.payment.field.requestedAmount'),
      formatFinanceAmount(item.requested_amount, item.currency),
    ],
    [
      t('finance.payment.field.approvedAmount'),
      formatFinanceAmount(item.approved_amount, item.currency),
    ],
    [t('finance.payment.field.paid'), formatFinanceAmount(item.paid_amount, item.currency)],
    [t('finance.payment.field.reviewer'), nullableText(item.reviewer_name)],
    [t('finance.payment.field.approvedAt'), formatDate(item.approved_at)],
  ]
  return (
    <dl className="detail-list">
      {fields.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
      <div className="finance-request-remark">
        <dt>{t('finance.payment.field.remark')}</dt>
        <dd>{nullableText(item.remark)}</dd>
      </div>
    </dl>
  )
}

export function PaymentRequestDetail({ module, requestId, onNavigate }: Props) {
  const [item, setItem] = useState<Payment | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const path = financeModulePathByModule[module]
  const fee = module === 'fees'

  useEffect(() => {
    let active = true
    const load = fee ? getFeePaymentRequest : getPaymentRequest
    void load(requestId)
      .then((record) => {
        if (!active) return
        if (record.id !== requestId) {
          setFailed(true)
          return
        }
        setItem(record)
      })
      .catch(() => {
        if (active) setFailed(true)
      })
    return () => {
      active = false
    }
  }, [fee, requestId, attempt])

  function openInvoice(record: Payment) {
    const query: Record<string, string> =
      'partner_fee_invoice_id' in record
        ? { fee_invoices_q: record.partner_fee_invoice_no }
        : { supplier_invoices_q: record.supplier_invoice_no }
    onNavigate(`${path}?${new URLSearchParams(query)}`)
  }

  return (
    <section className="finance-page finance-detail-page">
      <div className="finance-subnav">
        <button className="finance-back-button" type="button" onClick={() => onNavigate(path)}>
          <ArrowLeft size={16} />
          {t(fee ? 'finance.fee.title' : 'finance.payment.title')}
        </button>
      </div>
      <section className="workspace-panel detail-panel finance-request-detail">
        <PanelTitle
          icon={<Receipt size={18} />}
          title={t(fee ? 'finance.requestDetail.feeTitle' : 'finance.requestDetail.paymentTitle')}
        />
        {failed ? (
          <Alert
            type="error"
            showIcon
            title={t('finance.requestDetail.unavailable')}
            action={
              <Button
                onClick={() => {
                  setFailed(false)
                  setAttempt((n) => n + 1)
                }}
              >
                {t('common.empty.retry')}
              </Button>
            }
          />
        ) : item ? (
          <>
            <RequestFields item={item} />
            <Button onClick={() => openInvoice(item)}>{t('finance.requestDetail.invoice')}</Button>
          </>
        ) : (
          <Skeleton active />
        )}
      </section>
    </section>
  )
}
