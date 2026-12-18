import { useFinanceTablePage } from '../hooks/useFinanceTablePage'
import { RequiredMark } from '@/shared/ui/FieldFeedback'
import { Alert, Button, Input, Modal, Table } from 'antd'
import { ArrowLeft, Plus, Search, CheckCircle2, Save, ShieldCheck } from 'lucide-react'
import {
  type PayableItem,
  type SupplierInvoice,
  type SupplierPaymentRequest,
} from '@/api'
import { FormSelect, PanelTitle, RemoteSelect } from '@/shared/ui'
import { ListEmptyState, ListRefreshError } from '@/shared/ui/ListEmptyState'
import {
  fetchPurchaseContractOptions,
  fetchPurchaseInvoiceNoticeOptions,
  fetchSupplierSelectOptions,
} from '@/shared/entityOptions'
import { supplierInvoiceStatusOptions, paymentTypeOptions } from '@/shared/formOptions'
import { formatFinanceAmount, nullableText } from '@/app/pages/appHelpers'
import { t } from '@/app/appI18n'
import {
  supplierInvoiceStatusLabel,
  supplierInvoiceStatusTag,
  paymentRequestStatusTag,
  paymentTypeLabel,
  overpaidAmount,
} from '@/app/pages/finance/financeHelpers'
import { ApprovalAssigneeSelect } from '@/app/components/ApprovalAssigneeSelect'
import type { PaymentsModel } from '@/app/pages/finance/hooks/usePaymentsModule'
import type { FinanceViewShell } from '@/app/pages/finance/financePageTypes'

type Props = {
  model: PaymentsModel
  shell: FinanceViewShell
}

export function PaymentsView({ model, shell }: Props) {
  const { ref: invoicesRef, turnPage: turnInvoicesPage } = useFinanceTablePage()
  const { ref: payablesTableRef, turnPage: turnPayablesTablePage } = useFinanceTablePage()
  const {
    changePayablesPage,
    changeSupplierInvoicesPage,
    clearInvoiceFilters,
    clearPayableFilters,
    invoiceContractFilter,
    invoiceModalOpen,
    invoiceSearch,
    invoiceStatusFilter,
    invoiceSupplierFilter,
    loadingPayables,
    loadPayables,
    payablesLoadError,
    loadingPaymentRequests,
    loadingSupplierInvoices,
    loadSupplierInvoices,
    supplierInvoicesLoadError,
    payableContractFilter,
    payableSearch,
    payableStatusFilter,
    payableSupplierFilter,
    payables,
    payablesPagination,
    paymentApprovalForm,
    paymentRequestForm,
    paymentRequests,
    selectedPaymentRequest,
    selectedPaymentRequestCanApprove,
    selectedSupplierInvoice,
    supplierInvoicesPagination,
    setInvoiceContractFilter,
    setInvoiceModalOpen,
    setInvoiceSearch,
    setInvoiceStatusFilter,
    setInvoiceSupplierFilter,
    setPayableContractFilter,
    setPayableSearch,
    setPayableStatusFilter,
    setPayableSupplierFilter,
    setPaymentApprovalForm,
    setPaymentRequestForm,
    setSelectedPaymentRequestId,
    setSelectedSupplierInvoiceId,
    setSupplierInvoiceForm,
    setSupplierInvoiceNoError,
    submitPaymentApproval,
    submitPaymentRequest,
    submitSupplierInvoice,
    submittingPaymentApproval,
    submittingPaymentRequest,
    submittingSupplierInvoice,
    supplierInvoiceForm,
    supplierInvoiceNoError,
    supplierInvoices,
  } = model
  const { detailId, goModule, goDetail, moduleAlerts, moduleHeader, currentUser } = shell
  const selectedInvoiceOverpaid = selectedSupplierInvoice
    ? overpaidAmount(selectedSupplierInvoice.total_amount, selectedSupplierInvoice.paid_amount)
    : 0
  const selectedInvoiceOverpaidText = selectedSupplierInvoice
    ? formatFinanceAmount(
        selectedInvoiceOverpaid.toFixed(2),
        selectedSupplierInvoice.currency,
      )
    : '-'
  // 已审批申请只展示历史值，不允许在界面上改写后再次提交。
  const approvalHistoryReadOnly =
    Boolean(selectedPaymentRequest) && selectedPaymentRequest?.status !== 'submitted'

  return (
    <section className={detailId ? 'finance-page finance-detail-page' : 'finance-page'}>
      {detailId ? (
        <div className="finance-subnav">
          <button
            className="finance-back-button"
            type="button"
            onClick={() => goModule('payments')}
          >
            <ArrowLeft size={16} />
            {t('finance.payment.title')}
          </button>
        </div>
      ) : (
        moduleHeader
      )}
      {moduleAlerts}
      <section
        className={detailId ? 'finance-detail-grid' : 'finance-payment-grid'}
        aria-label={t('finance.payment.title')}
      >
        {!detailId ? (
          <section className="workspace-panel finance-payment-list-panel">
            <div className="panel-heading toolbar-heading">
              <PanelTitle icon={<Search size={18} />} title={t('finance.payment.panel.supplierInvoices')} />
              <form
                className="inline-filters single-line-filter-toolbar"
                onSubmit={(event) => {
                  event.preventDefault()
                  void changeSupplierInvoicesPage(1, supplierInvoicesPagination.pageSize)
                }}
              >
                <label>
                  {t('finance.payment.filter.invoiceSearch')}
                  <Input
                    value={invoiceSearch}
                    onChange={(event) => setInvoiceSearch(event.target.value)}
                  />
                </label>
                <label>
                  {t('finance.payment.filter.invoiceStatus')}
                  <FormSelect
                    value={invoiceStatusFilter}
                    onChange={(event) => setInvoiceStatusFilter(event.target.value)}
                  >
                    <option value="">{t('finance.payment.filter.allStatuses')}</option>
                    {supplierInvoiceStatusOptions.map((item) => (
                      <option key={item.value} value={item.value}>
                        {t(item.labelKey)}
                      </option>
                    ))}
                  </FormSelect>
                </label>
                <label className="entity-search-filter">
                  {t('finance.payment.field.supplierId')}
                  <RemoteSelect
                    ariaLabel={t('finance.payment.filter.invoiceSupplierAria')}
                    fetchOptions={fetchSupplierSelectOptions}
                    placeholder={t('finance.payment.filter.supplierPlaceholder')}
                    value={invoiceSupplierFilter || null}
                    onChange={setInvoiceSupplierFilter}
                  />
                </label>
                <label>
                  {t('finance.payment.field.purchaseContractNo')}
                  <Input
                    value={invoiceContractFilter}
                    onChange={(event) => setInvoiceContractFilter(event.target.value)}
                  />
                </label>
                <div className="filter-actions">
                  <Button htmlType="submit" icon={<Search size={16} />}>
                    {t('finance.payment.action.search')}
                  </Button>
                  <Button
                    type="primary"
                    icon={<Plus size={16} />}
                    onClick={() => {
                      setSupplierInvoiceNoError('')
                      setInvoiceModalOpen(true)
                    }}
                  >
                    {t('finance.payment.action.registerInvoice')}
                  </Button>
                </div>
              </form>
            </div>
            <ListRefreshError
              error={supplierInvoicesLoadError}
              hasData={supplierInvoices.length > 0}
              onRetry={() => void loadSupplierInvoices()}
            />
            <Table<SupplierInvoice>
              ref={invoicesRef}
              className="finance-list-start"
              locale={{
                emptyText: (
                  <ListEmptyState
                    emptyTitle={t('common.empty.noDataTitle')}
                    error={supplierInvoicesLoadError}
                    filtered={Boolean(
                      invoiceSearch.trim() ||
                        invoiceStatusFilter ||
                        invoiceSupplierFilter ||
                        invoiceContractFilter.trim(),
                    )}
                    onClearFilters={() => void clearInvoiceFilters()}
                    onRetry={() => void loadSupplierInvoices()}
                  />
                ),
              }}
              columns={[
                {
                  title: t('finance.payment.table.supplierInvoice'),
                  dataIndex: 'invoice_no',
                  render: (value: string) => (
                    <button className="row-button" type="button">
                      {value}
                    </button>
                  ),
                },
                { title: t('finance.field.status'), dataIndex: 'status', render: supplierInvoiceStatusTag },
                { title: t('finance.payment.table.supplier'), dataIndex: 'supplier_name' },
                { title: t('finance.payment.table.purchaseContract'), dataIndex: 'purchase_contract_no', render: nullableText },
                {
                  title: t('finance.payment.field.invoiceAmount'),
                  dataIndex: 'total_amount',
                  render: (value: string, record) => formatFinanceAmount(value, record.currency),
                },
                {
                  title: t('finance.payment.field.paid'),
                  dataIndex: 'paid_amount',
                  render: (value: string, record) => formatFinanceAmount(value, record.currency),
                },
                {
                  title: t('finance.payment.field.unpaid'),
                  dataIndex: 'unpaid_amount',
                  render: (value: string, record) => formatFinanceAmount(value, record.currency),
                },
                {
                  title: t('finance.payment.field.overpaid'),
                  dataIndex: 'paid_amount',
                  render: (value: string, record) => {
                    const overpaid = overpaidAmount(record.total_amount, value)
                    return overpaid > 0
                      ? formatFinanceAmount(overpaid.toFixed(2), record.currency)
                      : '-'
                  },
                },
              ]}
              dataSource={supplierInvoices}
              loading={loadingSupplierInvoices}
              pagination={{
                ...supplierInvoicesPagination,
                onChange: (nextPage, nextPageSize) => {
                  void turnInvoicesPage(changeSupplierInvoicesPage(nextPage, nextPageSize))
                },
              }}
              rowClassName={(record) =>
                record.id === selectedSupplierInvoice?.id ? 'selected-row' : ''
              }
              rowKey="id"
              size="small"
              onRow={(record) => ({
                onClick: () => {
                  setSelectedSupplierInvoiceId(record.id)
                  goDetail('payments', record.id)
                },
              })}
            />
          </section>
        ) : null}

        {!detailId ? (
          <Modal
            centered
            footer={null}
            open={invoiceModalOpen}
            title={t('finance.payment.modal.supplierInvoiceTitle')}
            width={760}
            onCancel={() => setInvoiceModalOpen(false)}
          >
            <form className="record-form" onSubmit={submitSupplierInvoice}>
              <div className="form-pair two">
                <label>
                  <span>{t('finance.payment.field.supplierInvoiceNo')}<RequiredMark /></span>
                  <Input
                    id="supplier-invoice-no"
                    aria-required="true"
                    aria-invalid={Boolean(supplierInvoiceNoError)}
                    aria-describedby="supplier-invoice-no-error"
                    value={supplierInvoiceForm.invoice_no}
                    onChange={(event) => {
                      setSupplierInvoiceNoError('')
                      setSupplierInvoiceForm({
                        ...supplierInvoiceForm,
                        invoice_no: event.target.value,
                      })
                    }}
                  />
                  {supplierInvoiceNoError ? (
                    <span className="form-field-error" id="supplier-invoice-no-error">
                      {supplierInvoiceNoError}
                    </span>
                  ) : null}
                </label>
                <label>
                  {t('finance.payment.field.invoiceDate')}
                  <Input
                    type="date"
                    value={supplierInvoiceForm.invoice_date}
                    onChange={(event) =>
                      setSupplierInvoiceForm({
                        ...supplierInvoiceForm,
                        invoice_date: event.target.value,
                      })
                    }
                  />
                </label>
              </div>
              <div className="form-pair three">
                <label>
                  {t('finance.payment.field.supplierId')}
                  <RemoteSelect
                    ariaLabel={t('finance.payment.field.supplierId')}
                    fetchOptions={fetchSupplierSelectOptions}
                    placeholder={t('finance.payment.filter.supplierPlaceholder')}
                    value={supplierInvoiceForm.supplier_id || null}
                    onChange={(value, option) =>
                      setSupplierInvoiceForm({
                        ...supplierInvoiceForm,
                        supplier_id: value,
                        supplier_name: option?.label ?? '',
                      })
                    }
                  />
                </label>
                <label>
                  {t('finance.payment.field.invoiceNoticeId')}
                  <RemoteSelect
                    ariaLabel={t('finance.payment.field.invoiceNoticeId')}
                    fetchOptions={fetchPurchaseInvoiceNoticeOptions}
                    value={supplierInvoiceForm.purchase_invoice_notice_id || null}
                    onChange={(value, option) =>
                      setSupplierInvoiceForm({
                        ...supplierInvoiceForm,
                        purchase_invoice_notice_id: value,
                        purchase_invoice_notice_code: option?.label ?? '',
                      })
                    }
                  />
                </label>
                <label>
                  {t('finance.payment.field.purchaseContractId')}
                  <RemoteSelect
                    ariaLabel={t('finance.payment.field.purchaseContractId')}
                    fetchOptions={fetchPurchaseContractOptions}
                    value={supplierInvoiceForm.purchase_contract_id || null}
                    onChange={(value, option) =>
                      setSupplierInvoiceForm({
                        ...supplierInvoiceForm,
                        purchase_contract_id: value,
                        purchase_contract_no: option?.label ?? '',
                      })
                    }
                  />
                </label>
              </div>
              <div className="form-pair three">
                <label>
                  {t('finance.payment.field.invoiceAmount')}
                  <Input
                    value={supplierInvoiceForm.total_amount}
                    onChange={(event) =>
                      setSupplierInvoiceForm({
                        ...supplierInvoiceForm,
                        total_amount: event.target.value,
                      })
                    }
                  />
                </label>
                <label>
                  {t('finance.field.currency')}
                  <Input
                    value={supplierInvoiceForm.currency}
                    onChange={(event) =>
                      setSupplierInvoiceForm({
                        ...supplierInvoiceForm,
                        currency: event.target.value,
                      })
                    }
                  />
                </label>
                <label>
                  {t('finance.payment.field.dueDate')}
                  <Input
                    type="date"
                    value={supplierInvoiceForm.due_date}
                    onChange={(event) =>
                      setSupplierInvoiceForm({
                        ...supplierInvoiceForm,
                        due_date: event.target.value,
                      })
                    }
                  />
                </label>
              </div>
              <label>
                {t('finance.payment.field.remark')}
                <Input
                  value={supplierInvoiceForm.remark}
                  onChange={(event) =>
                    setSupplierInvoiceForm({ ...supplierInvoiceForm, remark: event.target.value })
                  }
                />
              </label>
              <div className="modal-actions">
                <button
                  className="secondary-inline"
                  type="button"
                  onClick={() => setInvoiceModalOpen(false)}
                >
                  {t('finance.payment.action.cancel')}
                </button>
                <button
                  className="inline-submit"
                  disabled={submittingSupplierInvoice}
                  type="submit"
                >
                  {t('finance.payment.action.submitSupplierInvoice')}
                </button>
              </div>
            </form>
          </Modal>
        ) : null}

        {detailId ? (
          <section className="workspace-panel finance-payment-request-panel">
            <PanelTitle icon={<CheckCircle2 size={18} />} title={t('finance.payment.panel.paymentRequests')} />
            {selectedSupplierInvoice ? (
              <>
                <dl className="detail-list finance-payment-detail-list">
                <div>
                  <dt>{t('finance.payment.field.currentInvoice')}</dt>
                  <dd>{selectedSupplierInvoice.invoice_no}</dd>
                </div>
                <div>
                  <dt>{t('finance.field.status')}</dt>
                  <dd>{supplierInvoiceStatusLabel(selectedSupplierInvoice.status)}</dd>
                </div>
                <div>
                  <dt>{t('finance.payment.field.paid')}</dt>
                  <dd>
                    {formatFinanceAmount(
                      selectedSupplierInvoice.paid_amount,
                      selectedSupplierInvoice.currency,
                    )}
                  </dd>
                </div>
                <div>
                  <dt>{t('finance.payment.field.unpaid')}</dt>
                  <dd>
                    {formatFinanceAmount(
                      selectedSupplierInvoice.unpaid_amount,
                      selectedSupplierInvoice.currency,
                    )}
                  </dd>
                </div>
                <div>
                  <dt>{t('finance.payment.field.overpaid')}</dt>
                  <dd>{selectedInvoiceOverpaidText}</dd>
                </div>
              </dl>
              {selectedInvoiceOverpaid > 0 ? (
                <Alert
                  className="workspace-alert"
                  showIcon
                  type="warning"
                  message={t('finance.payment.message.overpaidHint', {
                    amount: selectedInvoiceOverpaidText,
                  })}
                />
              ) : null}
              </>
            ) : (
              <div className="module-state">{t('finance.payment.message.noSupplierInvoice')}</div>
            )}
            <div className="finance-receipt-actions">
              <form className="record-form compact-section" onSubmit={submitPaymentRequest}>
                <div className="form-divider">{t('finance.payment.panel.newPaymentRequest')}</div>
                <div className="finance-payment-fields">
                  <label>
                    {t('finance.payment.field.requestNo')}
                    <Input
                      readOnly
                      value={paymentRequestForm.request_no}
                      placeholder={t('finance.form.codeAutoGenerated')}
                    />
                  </label>
                  <label>
                    {t('finance.payment.field.supplierInvoiceNo')}
                    <Input
                      readOnly
                      value={supplierInvoices.find((invoice) => invoice.id === paymentRequestForm.supplier_invoice_id)?.invoice_no ?? selectedSupplierInvoice?.invoice_no ?? ''}
                    />
                  </label>
                  <label>
                    {t('finance.payment.field.paymentType')}
                    <FormSelect
                      value={paymentRequestForm.payment_type}
                      onChange={(event) =>
                        setPaymentRequestForm({
                          ...paymentRequestForm,
                          payment_type: event.target.value,
                        })
                      }
                    >
                      {paymentTypeOptions.map((item) => (
                        <option key={item.value} value={item.value}>
                          {t(item.labelKey)}
                        </option>
                      ))}
                    </FormSelect>
                  </label>
                  <label>
                    {t('finance.payment.field.requestDate')}
                    <Input
                      type="date"
                      value={paymentRequestForm.request_date}
                      onChange={(event) =>
                        setPaymentRequestForm({
                          ...paymentRequestForm,
                          request_date: event.target.value,
                        })
                      }
                    />
                  </label>
                  <label>
                    {t('finance.payment.field.requestedAmount')}
                    <Input
                      value={paymentRequestForm.requested_amount}
                      onChange={(event) =>
                        setPaymentRequestForm({
                          ...paymentRequestForm,
                          requested_amount: event.target.value,
                        })
                      }
                    />
                  </label>
                  <label>
                    {t('finance.field.currency')}
                    <Input
                      value={paymentRequestForm.currency}
                      onChange={(event) =>
                        setPaymentRequestForm({
                          ...paymentRequestForm,
                          currency: event.target.value,
                        })
                      }
                    />
                  </label>
                  <label>
                    {t('finance.payment.field.requestRemark')}
                    <Input
                      value={paymentRequestForm.remark}
                      onChange={(event) =>
                        setPaymentRequestForm({
                          ...paymentRequestForm,
                          remark: event.target.value,
                        })
                      }
                    />
                  </label>
                  <ApprovalAssigneeSelect
                    currentUserId={currentUser.id}
                    onChange={(reviewer_id) =>
                      setPaymentRequestForm({ ...paymentRequestForm, reviewer_id })
                    }
                    requiredPermission="finance:view"
                    value={paymentRequestForm.reviewer_id}
                  />
                </div>
                <Button
                  htmlType="submit"
                  icon={<Save size={16} />}
                  loading={submittingPaymentRequest}
                  disabled={!selectedSupplierInvoice || !paymentRequestForm.reviewer_id}
                >
                  {t('finance.payment.action.createPaymentRequest')}
                </Button>
              </form>
              <form className="record-form compact-section" onSubmit={submitPaymentApproval}>
                <div className="form-divider">{t('finance.payment.panel.paymentApproval')}</div>
                <div className="finance-payment-fields">
                  <label>
                    {t('finance.payment.field.approvedAmount')}
                    <Input
                      disabled={approvalHistoryReadOnly}
                      value={paymentApprovalForm.approved_amount}
                      onChange={(event) =>
                        setPaymentApprovalForm({
                          ...paymentApprovalForm,
                          approved_amount: event.target.value,
                        })
                      }
                    />
                  </label>
                  <label>
                    {t('finance.payment.field.approvedAt')}
                    <Input
                      disabled={approvalHistoryReadOnly}
                      type="date"
                      value={paymentApprovalForm.approved_at}
                      onChange={(event) =>
                        setPaymentApprovalForm({
                          ...paymentApprovalForm,
                          approved_at: event.target.value,
                        })
                      }
                    />
                  </label>
                  <label>
                    {t('finance.payment.field.reviewer')}
                    <Input disabled value={selectedPaymentRequest?.reviewer_name ?? ''} />
                  </label>
                  <label>
                    {t('finance.payment.field.paymentAccount')}
                    <Input
                      disabled={approvalHistoryReadOnly}
                      value={paymentApprovalForm.payment_account}
                      onChange={(event) =>
                        setPaymentApprovalForm({
                          ...paymentApprovalForm,
                          payment_account: event.target.value,
                        })
                      }
                    />
                  </label>
                  <label>
                    {t('finance.payment.field.approvalRemark')}
                    <Input
                      disabled={approvalHistoryReadOnly}
                      value={paymentApprovalForm.remark}
                      onChange={(event) =>
                        setPaymentApprovalForm({
                          ...paymentApprovalForm,
                          remark: event.target.value,
                        })
                      }
                    />
                  </label>
                </div>
                <Button
                  htmlType="submit"
                  icon={<CheckCircle2 size={16} />}
                  loading={submittingPaymentApproval}
                  disabled={!selectedPaymentRequestCanApprove}
                >
                  {t('finance.payment.action.approvePayment')}
                </Button>
                {selectedPaymentRequest?.status === 'submitted' &&
                !selectedPaymentRequestCanApprove ? (
                  <Alert
                    showIcon
                    type="info"
                    message={t('finance.payment.message.waitingApproval', {
                      reviewer:
                        selectedPaymentRequest.reviewer_name ??
                        t('finance.payment.message.designatedReviewer'),
                    })}
                  />
                ) : null}
              </form>
            </div>
            <section className="finance-allocation-history">
              <strong>{t('finance.payment.panel.paymentRequestList')}</strong>
              <Table<SupplierPaymentRequest>
                scroll={{ x: 1000 }}
                columns={[
                  {
                    title: t('finance.payment.table.requestNo'),
                    dataIndex: 'request_no',
                    render: (value: string) => (
                      <button className="row-button" type="button">
                        {value}
                      </button>
                    ),
                  },
                  { title: t('finance.field.status'), dataIndex: 'status', render: paymentRequestStatusTag },
                  { title: t('finance.payment.table.category'), dataIndex: 'payment_type', render: paymentTypeLabel },
                  { title: t('finance.payment.table.supplier'), dataIndex: 'supplier_name' },
                  { title: t('finance.payment.table.invoiceNo'), dataIndex: 'supplier_invoice_no' },
                  {
                    title: t('finance.payment.field.requestedAmount'),
                    dataIndex: 'requested_amount',
                    render: (value: string, record) => formatFinanceAmount(value, record.currency),
                  },
                  {
                    title: t('finance.payment.field.paid'),
                    dataIndex: 'paid_amount',
                    render: (value: string, record) => formatFinanceAmount(value, record.currency),
                  },
                ]}
                dataSource={paymentRequests}
                loading={loadingPaymentRequests}
                pagination={false}
                rowClassName={(record) =>
                  record.id === selectedPaymentRequest?.id ? 'selected-row' : ''
                }
                rowKey="id"
                size="small"
                onRow={(record) => ({
                  onClick: () => {
                    setSelectedPaymentRequestId(record.id)
                  },
                })}
              />
            </section>
          </section>
        ) : null}

        {!detailId ? (
          <section className="workspace-panel finance-payable-panel">
            <div className="panel-heading toolbar-heading">
              <PanelTitle icon={<ShieldCheck size={18} />} title={t('finance.payment.panel.payables')} />
              <form
                className="inline-filters single-line-filter-toolbar"
                onSubmit={(event) => {
                  event.preventDefault()
                  void changePayablesPage(1, payablesPagination.pageSize)
                }}
              >
                <label>
                  {t('finance.payment.filter.payableSearch')}
                  <Input
                    value={payableSearch}
                    onChange={(event) => setPayableSearch(event.target.value)}
                  />
                </label>
                <label>
                  {t('finance.payment.filter.payableStatus')}
                  <FormSelect
                    value={payableStatusFilter}
                    onChange={(event) => setPayableStatusFilter(event.target.value)}
                  >
                    <option value="">{t('finance.payment.filter.allStatuses')}</option>
                    {supplierInvoiceStatusOptions.map((item) => (
                      <option key={item.value} value={item.value}>
                        {t(item.labelKey)}
                      </option>
                    ))}
                  </FormSelect>
                </label>
                <label className="entity-search-filter">
                  {t('finance.payment.field.supplierId')}
                  <RemoteSelect
                    ariaLabel={t('finance.payment.filter.payableSupplierAria')}
                    fetchOptions={fetchSupplierSelectOptions}
                    placeholder={t('finance.payment.filter.supplierPlaceholder')}
                    value={payableSupplierFilter || null}
                    onChange={setPayableSupplierFilter}
                  />
                </label>
                <label>
                  {t('finance.payment.field.purchaseContractNo')}
                  <Input
                    value={payableContractFilter}
                    onChange={(event) => setPayableContractFilter(event.target.value)}
                  />
                </label>
                <Button htmlType="submit" icon={<Search size={16} />}>
                  {t('finance.payment.action.search')}
                </Button>
              </form>
            </div>
            <ListRefreshError
              error={payablesLoadError}
              hasData={payables.length > 0}
              onRetry={() => void loadPayables()}
            />
            <Table<PayableItem>
              ref={payablesTableRef}
              className="finance-list-start"
              locale={{
                emptyText: (
                  <ListEmptyState
                    emptyTitle={t('common.empty.noDataTitle')}
                    error={payablesLoadError}
                    filtered={Boolean(
                      payableSearch.trim() ||
                        payableStatusFilter ||
                        payableSupplierFilter ||
                        payableContractFilter.trim(),
                    )}
                    onClearFilters={() => void clearPayableFilters()}
                    onRetry={() => void loadPayables()}
                  />
                ),
              }}
              columns={[
                {
                  title: t('finance.payment.table.supplierInvoice'),
                  dataIndex: 'invoice_no',
                  render: (value: string) => <strong>{value}</strong>,
                },
                { title: t('finance.payment.table.supplier'), dataIndex: 'supplier_name' },
                { title: t('finance.payment.table.purchaseContract'), dataIndex: 'purchase_contract_no', render: nullableText },
                {
                  title: t('finance.payment.field.invoiceAmount'),
                  dataIndex: 'total_amount',
                  render: (value: string, record) => formatFinanceAmount(value, record.currency),
                },
                {
                  title: t('finance.payment.table.paidAmount'),
                  dataIndex: 'paid_amount',
                  render: (value: string, record) => formatFinanceAmount(value, record.currency),
                },
                {
                  title: t('finance.payment.table.payableBalance'),
                  dataIndex: 'payable_amount',
                  render: (value: string, record) => formatFinanceAmount(value, record.currency),
                },
                {
                  title: t('finance.payment.field.overpaid'),
                  dataIndex: 'paid_amount',
                  render: (value: string, record) => {
                    const overpaid = overpaidAmount(record.total_amount, value)
                    return overpaid > 0
                      ? formatFinanceAmount(overpaid.toFixed(2), record.currency)
                      : '-'
                  },
                },
                { title: t('finance.field.status'), dataIndex: 'status', render: supplierInvoiceStatusTag },
              ]}
              dataSource={payables}
              loading={loadingPayables}
              pagination={{
                ...payablesPagination,
                onChange: (nextPage, nextPageSize) => {
                  void turnPayablesTablePage(changePayablesPage(nextPage, nextPageSize))
                },
              }}
              rowKey="supplier_invoice_id"
              size="small"
            />
          </section>
        ) : null}
      </section>
    </section>
  )
}
