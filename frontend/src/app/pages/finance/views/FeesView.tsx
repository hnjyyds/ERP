import { useFinanceTablePage } from '../hooks/useFinanceTablePage'
import { RequiredMark } from '@/shared/ui/FieldFeedback'
import { Alert, Button, Input, Modal, Table } from 'antd'
import { ArrowLeft, Plus, Search, CheckCircle2, Save, ShieldCheck, Wallet } from 'lucide-react'
import {
  type FeePayableItem,
  type FeePaymentRequest,
  type PartnerFeeInvoice,
} from '@/api'
import { FormSelect, PanelTitle, RemoteSelect } from '@/shared/ui'
import { ListEmptyState, ListRefreshError } from '@/shared/ui/ListEmptyState'
import {
  fetchPartnerSelectOptions,
  fetchShipmentSelectOptions,
  fetchUserSelectOptions,
} from '@/shared/entityOptions'
import {
  partnerFeeInvoiceStatusOptions,
  feeTypeOptions,
  partnerTypeOptions,
} from '@/shared/formOptions'
import { t } from '@/app/appI18n'
import { formatFinanceAmount, nullableText } from '@/app/pages/appHelpers'
import {
  initialFeePaymentRequestForm,
  partnerFeeInvoiceStatusTag,
  feePaymentRequestStatusTag,
  feeTypeLabel,
} from '@/app/pages/finance/financeHelpers'
import { ApprovalAssigneeSelect } from '@/app/components/ApprovalAssigneeSelect'
import type { FeesModel } from '@/app/pages/finance/hooks/useFeesModule'
import type { FinanceViewShell } from '@/app/pages/finance/financePageTypes'

type Props = {
  model: FeesModel
  shell: FinanceViewShell
}

export function FeesView({ model, shell }: Props) {
  const { ref: invoicesRef, turnPage: turnInvoicesPage } = useFinanceTablePage()
  const { ref: payablesTableRef, turnPage: turnPayablesTablePage } = useFinanceTablePage()
  const {
    changeFeePayablesPage,
    changePartnerFeeInvoicesPage,
    clearFeeInvoiceFilters,
    clearFeePayableFilters,
    feeInvoiceModalOpen,
    feeInvoicePartnerFilter,
    feeInvoiceSearch,
    feeInvoiceShipmentFilter,
    feeInvoiceStatusFilter,
    feeInvoiceTypeFilter,
    feePayablePartnerFilter,
    feePayableSearch,
    feePayableShipmentFilter,
    feePayableStatusFilter,
    feePayableTypeFilter,
    feePayables,
    feePayablesLoadError,
    feePayablesPagination,
    feePaymentApprovalForm,
    feePaymentRequestForm,
    feePaymentRequests,
    loadFeePayables,
    loadPartnerFeeInvoices,
    loadingFeePayables,
    loadingPartnerFeeInvoices,
    partnerFeeInvoiceForm,
    partnerFeeInvoiceNoError,
    partnerFeeInvoices,
    partnerFeeInvoicesLoadError,
    partnerFeeInvoicesPagination,
    selectedFeePaymentRequest,
    selectedFeePaymentRequestCanApprove,
    selectedPartnerFeeInvoice,
    setFeeInvoiceModalOpen,
    setFeeInvoicePartnerFilter,
    setFeeInvoiceSearch,
    setFeeInvoiceShipmentFilter,
    setPartnerFeeInvoiceNoError,
    setFeeInvoiceStatusFilter,
    setFeeInvoiceTypeFilter,
    setFeePayablePartnerFilter,
    setFeePayableSearch,
    setFeePayableShipmentFilter,
    setFeePayableStatusFilter,
    setFeePayableTypeFilter,
    setFeePaymentApprovalForm,
    setFeePaymentRequestForm,
    setPartnerFeeInvoiceForm,
    setSelectedFeePaymentRequestId,
    setSelectedPartnerFeeInvoiceId,
    submitFeePaymentApproval,
    submitFeePaymentRequest,
    submitPartnerFeeInvoice,
    submittingFeePaymentApproval,
    submittingFeePaymentRequest,
    submittingPartnerFeeInvoice,
  } = model
  const { detailId, goModule, goDetail, moduleAlerts, moduleHeader, currentUser } = shell

  return (
    <section className={detailId ? 'finance-page finance-detail-page' : 'finance-page'}>
      {detailId ? (
        <div className="finance-subnav">
          <button className="finance-back-button" type="button" onClick={() => goModule('fees')}>
            <ArrowLeft size={16} />
            {t('finance.fee.title')}
          </button>
        </div>
      ) : (
        moduleHeader
      )}
      {moduleAlerts}
      <section
        className={detailId ? 'finance-detail-grid' : 'finance-fee-grid'}
        aria-label={t('finance.fee.title')}
      >
        {!detailId ? (
          <section className="workspace-panel finance-fee-list-panel">
            <div className="panel-heading toolbar-heading">
              <PanelTitle
                icon={<Wallet size={18} />}
                title={t('finance.fee.panel.invoices')}
              />
              <form
                className="inline-filters single-line-filter-toolbar"
                onSubmit={(event) => {
                  event.preventDefault()
                  void changePartnerFeeInvoicesPage(
                    1,
                    partnerFeeInvoicesPagination.pageSize,
                  )
                }}
              >
                <label>
                  {t('finance.fee.filter.invoiceSearch')}
                  <Input
                    value={feeInvoiceSearch}
                    onChange={(event) => setFeeInvoiceSearch(event.target.value)}
                  />
                </label>
                <label>
                  {t('finance.fee.filter.invoiceStatus')}
                  <FormSelect
                    value={feeInvoiceStatusFilter}
                    onChange={(event) => setFeeInvoiceStatusFilter(event.target.value)}
                  >
                    <option value="">{t('finance.fee.filter.allStatuses')}</option>
                    {partnerFeeInvoiceStatusOptions.map((item) => (
                      <option key={item.value} value={item.value}>
                        {t(item.labelKey)}
                      </option>
                    ))}
                  </FormSelect>
                </label>
                <label>
                  {t('finance.fee.field.feeType')}
                  <FormSelect
                    value={feeInvoiceTypeFilter}
                    onChange={(event) => setFeeInvoiceTypeFilter(event.target.value)}
                  >
                    <option value="">{t('finance.fee.filter.allTypes')}</option>
                    {feeTypeOptions.map((item) => (
                      <option key={item.value} value={item.value}>
                        {t(item.labelKey)}
                      </option>
                    ))}
                  </FormSelect>
                </label>
                <label>
                  {t('finance.fee.field.partnerId')}
                  <Input
                    value={feeInvoicePartnerFilter}
                    onChange={(event) => setFeeInvoicePartnerFilter(event.target.value)}
                  />
                </label>
                <label>
                  {t('finance.fee.field.shipmentNo')}
                  <Input
                    value={feeInvoiceShipmentFilter}
                    onChange={(event) => setFeeInvoiceShipmentFilter(event.target.value)}
                  />
                </label>
                <div className="filter-actions">
                  <Button htmlType="submit" icon={<Search size={16} />}>
                    {t('finance.fee.action.search')}
                  </Button>
                  <Button
                    type="primary"
                    icon={<Plus size={16} />}
                    onClick={() => setFeeInvoiceModalOpen(true)}
                  >
                    {t('finance.fee.action.registerInvoice')}
                  </Button>
                </div>
              </form>
            </div>
            <ListRefreshError error={partnerFeeInvoicesLoadError} hasData={partnerFeeInvoices.length > 0} onRetry={() => void loadPartnerFeeInvoices()} />
            <Table<PartnerFeeInvoice>
              ref={invoicesRef}
              className="finance-list-start"
              scroll={{ x: 1000 }}
              locale={{
                emptyText: (
                  <ListEmptyState
                    emptyTitle={t('common.empty.noDataTitle')}
                    error={partnerFeeInvoicesLoadError}
                    filtered={
                      Boolean(feeInvoiceSearch.trim()) ||
                      Boolean(feeInvoiceStatusFilter) ||
                      Boolean(feeInvoiceTypeFilter) ||
                      Boolean(feeInvoicePartnerFilter.trim()) ||
                      Boolean(feeInvoiceShipmentFilter.trim())
                    }
                    onClearFilters={() => void clearFeeInvoiceFilters()}
                    onRetry={() => void loadPartnerFeeInvoices()}
                  />
                ),
              }}
              columns={[
                {
                  title: t('finance.fee.table.feeInvoice'),
                  dataIndex: 'invoice_no',
                  render: (value: string) => (
                    <button className="row-button" type="button">
                      {value}
                    </button>
                  ),
                },
                { title: t('finance.field.status'), dataIndex: 'status', render: partnerFeeInvoiceStatusTag },
                { title: t('finance.fee.table.partner'), dataIndex: 'partner_name' },
                { title: t('finance.fee.table.shipment'), dataIndex: 'shipment_no', render: nullableText },
                { title: t('finance.fee.field.feeType'), dataIndex: 'fee_type', width: 120, render: feeTypeLabel },
                {
                  title: t('finance.fee.field.invoiceAmount'),
                  dataIndex: 'total_amount',
                  render: (value: string, record) => formatFinanceAmount(value, record.currency),
                },
                {
                  title: t('finance.fee.field.unpaid'),
                  dataIndex: 'unpaid_amount',
                  render: (value: string, record) => formatFinanceAmount(value, record.currency),
                },
              ]}
              dataSource={partnerFeeInvoices}
              loading={loadingPartnerFeeInvoices}
              pagination={{
                ...partnerFeeInvoicesPagination,
                onChange: (nextPage, nextPageSize) => {
                  void turnInvoicesPage(changePartnerFeeInvoicesPage(nextPage, nextPageSize))
                },
              }}
              rowClassName={(record) =>
                record.id === selectedPartnerFeeInvoice?.id ? 'selected-row' : ''
              }
              rowKey="id"
              size="small"
              onRow={(record) => ({
                onClick: () => {
                  setSelectedPartnerFeeInvoiceId(record.id)
                  setFeePaymentRequestForm(initialFeePaymentRequestForm(record))
                  goDetail('fees', record.id)
                },
              })}
            />
          </section>
        ) : null}

        {!detailId ? (
          <Modal
            centered
            footer={null}
            open={feeInvoiceModalOpen}
            title={t('finance.fee.modal.registerInvoiceTitle')}
            width={760}
            onCancel={() => setFeeInvoiceModalOpen(false)}
          >
            <form className="record-form" onSubmit={submitPartnerFeeInvoice}>
              <div className="form-pair two">
                <label>
                  <span>{t('finance.fee.field.feeInvoiceNo')}<RequiredMark /></span>
                  <Input
                    id="partner-fee-invoice-no"
                    aria-required="true"
                    aria-invalid={Boolean(partnerFeeInvoiceNoError)}
                    aria-describedby="partner-fee-invoice-no-error"
                    value={partnerFeeInvoiceForm.invoice_no}
                    onChange={(event) => {
                      setPartnerFeeInvoiceNoError('')
                      setPartnerFeeInvoiceForm({
                        ...partnerFeeInvoiceForm,
                        invoice_no: event.target.value,
                      })
                    }}
                  />
                  {partnerFeeInvoiceNoError ? (
                    <span className="form-field-error" id="partner-fee-invoice-no-error">
                      {partnerFeeInvoiceNoError}
                    </span>
                  ) : null}
                </label>
                <label>
                  {t('finance.fee.field.invoiceDate')}
                  <Input
                    type="date"
                    value={partnerFeeInvoiceForm.invoice_date}
                    onChange={(event) =>
                      setPartnerFeeInvoiceForm({
                        ...partnerFeeInvoiceForm,
                        invoice_date: event.target.value,
                      })
                    }
                  />
                </label>
              </div>
              <label>
                {t('finance.fee.field.partnerName')}
                <RemoteSelect
                  allowClear
                  ariaLabel={t('finance.fee.field.partnerName')}
                  fetchOptions={fetchPartnerSelectOptions}
                  initialOption={
                    partnerFeeInvoiceForm.partner_id
                      ? {
                          value: partnerFeeInvoiceForm.partner_id,
                          label:
                            partnerFeeInvoiceForm.partner_name ||
                            partnerFeeInvoiceForm.partner_id,
                        }
                      : undefined
                  }
                  placeholder={t('finance.fee.field.partnerPlaceholder')}
                  value={partnerFeeInvoiceForm.partner_id}
                  onChange={(partnerId, option) =>
                    setPartnerFeeInvoiceForm({
                      ...partnerFeeInvoiceForm,
                      partner_id: partnerId,
                      partner_name: option?.label ?? '',
                    })
                  }
                />
              </label>
              <div className="form-pair two">
                <label>
                  {t('finance.fee.field.partnerType')}
                  <FormSelect
                    value={partnerFeeInvoiceForm.partner_type}
                    onChange={(event) =>
                      setPartnerFeeInvoiceForm({
                        ...partnerFeeInvoiceForm,
                        partner_type: event.target.value,
                      })
                    }
                  >
                    <option value="">{t('finance.fee.field.autoMatch')}</option>
                    {partnerTypeOptions.map((item) => (
                      <option key={item.value} value={item.value}>
                        {t(item.labelKey)}
                      </option>
                    ))}
                  </FormSelect>
                </label>
                <label>
                  {t('finance.fee.field.feeType')}
                  <FormSelect
                    value={partnerFeeInvoiceForm.fee_type}
                    onChange={(event) =>
                      setPartnerFeeInvoiceForm({
                        ...partnerFeeInvoiceForm,
                        fee_type: event.target.value,
                      })
                    }
                  >
                    {feeTypeOptions.map((item) => (
                      <option key={item.value} value={item.value}>
                        {t(item.labelKey)}
                      </option>
                    ))}
                  </FormSelect>
                </label>
              </div>
              <label>
                {t('finance.fee.field.shipmentNo')}
                <RemoteSelect
                  allowClear
                  ariaLabel={t('finance.fee.field.shipmentNo')}
                  fetchOptions={fetchShipmentSelectOptions}
                  initialOption={
                    partnerFeeInvoiceForm.shipment_plan_id
                      ? {
                          value: partnerFeeInvoiceForm.shipment_plan_id,
                          label:
                            partnerFeeInvoiceForm.shipment_no ||
                            partnerFeeInvoiceForm.shipment_plan_id,
                        }
                      : undefined
                  }
                  placeholder={t('finance.fee.field.shipmentPlaceholder')}
                  value={partnerFeeInvoiceForm.shipment_plan_id}
                  onChange={(shipmentId, option) =>
                    setPartnerFeeInvoiceForm({
                      ...partnerFeeInvoiceForm,
                      shipment_plan_id: shipmentId,
                      shipment_no: option?.label ?? '',
                    })
                  }
                />
              </label>
              <label>
                {t('finance.fee.field.salesUserName')}
                <RemoteSelect
                  allowClear
                  ariaLabel={t('finance.fee.field.salesUserName')}
                  fetchOptions={fetchUserSelectOptions}
                  initialOption={
                    partnerFeeInvoiceForm.sales_user_id
                      ? {
                          value: partnerFeeInvoiceForm.sales_user_id,
                          label:
                            partnerFeeInvoiceForm.sales_user_name ||
                            partnerFeeInvoiceForm.sales_user_id,
                        }
                      : undefined
                  }
                  placeholder={t('finance.fee.field.userPlaceholder')}
                  value={partnerFeeInvoiceForm.sales_user_id}
                  onChange={(userId, option) =>
                    setPartnerFeeInvoiceForm({
                      ...partnerFeeInvoiceForm,
                      sales_user_id: userId,
                      sales_user_name: option?.label ?? '',
                    })
                  }
                />
              </label>
              <div className="form-pair three">
                <label>
                  {t('finance.fee.field.invoiceAmount')}
                  <Input
                    value={partnerFeeInvoiceForm.total_amount}
                    onChange={(event) =>
                      setPartnerFeeInvoiceForm({
                        ...partnerFeeInvoiceForm,
                        total_amount: event.target.value,
                      })
                    }
                  />
                </label>
                <label>
                  {t('finance.field.currency')}
                  <Input
                    value={partnerFeeInvoiceForm.currency}
                    onChange={(event) =>
                      setPartnerFeeInvoiceForm({
                        ...partnerFeeInvoiceForm,
                        currency: event.target.value,
                      })
                    }
                  />
                </label>
                <label>
                  {t('finance.fee.field.dueDate')}
                  <Input
                    type="date"
                    value={partnerFeeInvoiceForm.due_date}
                    onChange={(event) =>
                      setPartnerFeeInvoiceForm({
                        ...partnerFeeInvoiceForm,
                        due_date: event.target.value,
                      })
                    }
                  />
                </label>
              </div>
              <label>
                {t('finance.fee.field.remark')}
                <Input
                  value={partnerFeeInvoiceForm.remark}
                  onChange={(event) =>
                    setPartnerFeeInvoiceForm({
                      ...partnerFeeInvoiceForm,
                      remark: event.target.value,
                    })
                  }
                />
              </label>
              <div className="modal-actions">
                <button
                  className="secondary-inline"
                  type="button"
                  onClick={() => setFeeInvoiceModalOpen(false)}
                >
                  {t('finance.fee.action.cancel')}
                </button>
                <button
                  className="inline-submit"
                  disabled={submittingPartnerFeeInvoice}
                  type="submit"
                >
                  {t('finance.fee.action.submitInvoice')}
                </button>
              </div>
            </form>
          </Modal>
        ) : null}

        {detailId ? (
          <section className="workspace-panel finance-fee-request-panel">
            <PanelTitle
              icon={<CheckCircle2 size={18} />}
              title={t('finance.fee.panel.paymentRequests')}
            />
            {selectedPartnerFeeInvoice ? (
              <dl className="detail-list finance-fee-detail-list">
                <div>
                  <dt>{t('finance.fee.field.currentInvoice')}</dt>
                  <dd>{selectedPartnerFeeInvoice.invoice_no}</dd>
                </div>
                <div>
                  <dt>{t('finance.fee.field.feeType')}</dt>
                  <dd>{feeTypeLabel(selectedPartnerFeeInvoice.fee_type)}</dd>
                </div>
                <div>
                  <dt>{t('finance.fee.field.paid')}</dt>
                  <dd>
                    {formatFinanceAmount(
                      selectedPartnerFeeInvoice.paid_amount,
                      selectedPartnerFeeInvoice.currency,
                    )}
                  </dd>
                </div>
                <div>
                  <dt>{t('finance.fee.field.unpaid')}</dt>
                  <dd>
                    {formatFinanceAmount(
                      selectedPartnerFeeInvoice.unpaid_amount,
                      selectedPartnerFeeInvoice.currency,
                    )}
                  </dd>
                </div>
              </dl>
            ) : (
              <div className="module-state">{t('finance.fee.message.noInvoice')}</div>
            )}
            <div className="finance-receipt-actions">
              <form className="record-form compact-section" onSubmit={submitFeePaymentRequest}>
                <div className="form-divider">{t('finance.fee.panel.newPaymentRequest')}</div>
                <div className="finance-payment-fields">
                  <label>
                    {t('finance.fee.field.requestNo')}
                    <Input
                      readOnly
                      value={feePaymentRequestForm.request_no}
                      placeholder={t('finance.form.codeAutoGenerated')}
                    />
                  </label>
                  <label>
                    {t('finance.fee.field.feeInvoiceNo')}
                    <Input
                      readOnly
                      value={selectedPartnerFeeInvoice?.invoice_no ?? ''}
                    />
                  </label>
                  <label>
                    {t('finance.fee.field.requestDate')}
                    <Input
                      type="date"
                      value={feePaymentRequestForm.request_date}
                      onChange={(event) =>
                        setFeePaymentRequestForm({
                          ...feePaymentRequestForm,
                          request_date: event.target.value,
                        })
                      }
                    />
                  </label>
                  <label>
                    {t('finance.fee.field.requestedAmount')}
                    <Input
                      value={feePaymentRequestForm.requested_amount}
                      onChange={(event) =>
                        setFeePaymentRequestForm({
                          ...feePaymentRequestForm,
                          requested_amount: event.target.value,
                        })
                      }
                    />
                  </label>
                  <label>
                    {t('finance.field.currency')}
                    <Input
                      value={feePaymentRequestForm.currency}
                      onChange={(event) =>
                        setFeePaymentRequestForm({
                          ...feePaymentRequestForm,
                          currency: event.target.value,
                        })
                      }
                    />
                  </label>
                  <label>
                    {t('finance.fee.field.requestRemark')}
                    <Input
                      value={feePaymentRequestForm.remark}
                      onChange={(event) =>
                        setFeePaymentRequestForm({
                          ...feePaymentRequestForm,
                          remark: event.target.value,
                        })
                      }
                    />
                  </label>
                  <ApprovalAssigneeSelect
                    currentUserId={currentUser.id}
                    onChange={(reviewer_id) =>
                      setFeePaymentRequestForm({ ...feePaymentRequestForm, reviewer_id })
                    }
                    requiredPermission="finance:view"
                    value={feePaymentRequestForm.reviewer_id}
                  />
                </div>
                <Button
                  htmlType="submit"
                  icon={<Save size={16} />}
                  loading={submittingFeePaymentRequest}
                  disabled={!selectedPartnerFeeInvoice || !feePaymentRequestForm.reviewer_id || loadingPartnerFeeInvoices || partnerFeeInvoicesLoadError}
                >
                  {t('finance.fee.action.createPaymentRequest')}
                </Button>
              </form>
              <form className="record-form compact-section" onSubmit={submitFeePaymentApproval}>
                <div className="form-divider">{t('finance.fee.panel.paymentApproval')}</div>
                <div className="finance-payment-fields">
                  <label>
                    {t('finance.fee.field.approvedAmount')}
                    <Input
                      disabled={!selectedFeePaymentRequestCanApprove}
                      value={feePaymentApprovalForm.approved_amount}
                      onChange={(event) =>
                        setFeePaymentApprovalForm({
                          ...feePaymentApprovalForm,
                          approved_amount: event.target.value,
                        })
                      }
                    />
                  </label>
                  <label>
                    {t('finance.fee.field.approvedAt')}
                    <Input
                      type="date"
                      disabled={!selectedFeePaymentRequestCanApprove}
                      value={selectedFeePaymentRequest ? feePaymentApprovalForm.approved_at : ''}
                      onChange={(event) =>
                        setFeePaymentApprovalForm({
                          ...feePaymentApprovalForm,
                          approved_at: event.target.value,
                        })
                      }
                    />
                  </label>
                  <label>
                    {t('finance.fee.field.reviewer')}
                    <Input disabled value={selectedFeePaymentRequest?.reviewer_name ?? ''} />
                  </label>
                  <label>
                    {t('finance.fee.field.paymentAccount')}
                    <Input
                      disabled={!selectedFeePaymentRequestCanApprove}
                      value={feePaymentApprovalForm.payment_account}
                      onChange={(event) =>
                        setFeePaymentApprovalForm({
                          ...feePaymentApprovalForm,
                          payment_account: event.target.value,
                        })
                      }
                    />
                  </label>
                  <label>
                    {t('finance.fee.field.approvalRemark')}
                    <Input
                      disabled={!selectedFeePaymentRequestCanApprove}
                      value={feePaymentApprovalForm.remark}
                      onChange={(event) =>
                        setFeePaymentApprovalForm({
                          ...feePaymentApprovalForm,
                          remark: event.target.value,
                        })
                      }
                    />
                  </label>
                </div>
                <Button
                  htmlType="submit"
                  icon={<CheckCircle2 size={16} />}
                  loading={submittingFeePaymentApproval}
                  disabled={!selectedFeePaymentRequestCanApprove}
                >
                  {t('finance.fee.action.approvePayment')}
                </Button>
                {selectedFeePaymentRequest?.status === 'submitted' &&
                !selectedFeePaymentRequestCanApprove ? (
                  <Alert
                    showIcon
                    type="info"
                    message={t('finance.fee.message.waitingApproval', {
                      reviewer:
                        selectedFeePaymentRequest.reviewer_name ??
                        t('finance.fee.message.designatedReviewer'),
                    })}
                  />
                ) : null}
              </form>
            </div>
            <section className="finance-allocation-history">
              <strong>{t('finance.fee.panel.paymentRequestList')}</strong>
              <ListRefreshError
                error={partnerFeeInvoicesLoadError}
                hasData={feePaymentRequests.length > 0}
                onRetry={() => void loadPartnerFeeInvoices()}
              />
              <Table<FeePaymentRequest>
                scroll={{ x: 1000 }}
                columns={[
                  {
                    title: t('finance.fee.table.requestNo'),
                    dataIndex: 'request_no',
                    render: (value: string) => (
                      <button className="row-button" type="button">
                        {value}
                      </button>
                    ),
                  },
                  { title: t('finance.field.status'), dataIndex: 'status', render: feePaymentRequestStatusTag },
                  { title: t('finance.fee.field.feeType'), dataIndex: 'fee_type', render: feeTypeLabel },
                  { title: t('finance.fee.table.partner'), dataIndex: 'partner_name' },
                  { title: t('finance.fee.table.shipment'), dataIndex: 'shipment_no', render: nullableText },
                  {
                    title: t('finance.fee.field.requestedAmount'),
                    dataIndex: 'requested_amount',
                    render: (value: string, record) => formatFinanceAmount(value, record.currency),
                  },
                  {
                    title: t('finance.fee.field.paid'),
                    dataIndex: 'paid_amount',
                    render: (value: string, record) => formatFinanceAmount(value, record.currency),
                  },
                ]}
                locale={{
                  emptyText: (
                    <ListEmptyState
                      filtered={false}
                      emptyTitle={t('finance.fee.panel.noInvoiceRequests')}
                      error={partnerFeeInvoicesLoadError}
                      onRetry={() => void loadPartnerFeeInvoices()}
                    />
                  ),
                }}
                dataSource={feePaymentRequests}
                loading={loadingPartnerFeeInvoices}
                pagination={false}
                rowClassName={(record) =>
                  record.id === selectedFeePaymentRequest?.id ? 'selected-row' : ''
                }
                rowKey="id"
                size="small"
                onRow={(record) => ({
                  onClick: () => {
                    setSelectedFeePaymentRequestId(record.id)
                  },
                })}
              />
            </section>
          </section>
        ) : null}

        {!detailId ? (
          <section className="workspace-panel finance-fee-payable-panel">
            <div className="panel-heading toolbar-heading">
              <PanelTitle
                icon={<ShieldCheck size={18} />}
                title={t('finance.fee.panel.payables')}
              />
              <form
                className="inline-filters single-line-filter-toolbar"
                onSubmit={(event) => {
                  event.preventDefault()
                  void changeFeePayablesPage(1, feePayablesPagination.pageSize)
                }}
              >
                <label>
                  {t('finance.fee.filter.payableSearch')}
                  <Input
                    value={feePayableSearch}
                    onChange={(event) => setFeePayableSearch(event.target.value)}
                  />
                </label>
                <label>
                  {t('finance.fee.filter.payableStatus')}
                  <FormSelect
                    value={feePayableStatusFilter}
                    onChange={(event) => setFeePayableStatusFilter(event.target.value)}
                  >
                    <option value="">{t('finance.fee.filter.allStatuses')}</option>
                    {partnerFeeInvoiceStatusOptions.map((item) => (
                      <option key={item.value} value={item.value}>
                        {t(item.labelKey)}
                      </option>
                    ))}
                  </FormSelect>
                </label>
                <label>
                  {t('finance.fee.field.feeType')}
                  <FormSelect
                    value={feePayableTypeFilter}
                    onChange={(event) => setFeePayableTypeFilter(event.target.value)}
                  >
                    <option value="">{t('finance.fee.filter.allTypes')}</option>
                    {feeTypeOptions.map((item) => (
                      <option key={item.value} value={item.value}>
                        {t(item.labelKey)}
                      </option>
                    ))}
                  </FormSelect>
                </label>
                <label>
                  {t('finance.fee.field.partnerId')}
                  <Input
                    value={feePayablePartnerFilter}
                    onChange={(event) => setFeePayablePartnerFilter(event.target.value)}
                  />
                </label>
                <label>
                  {t('finance.fee.field.shipmentNo')}
                  <Input
                    value={feePayableShipmentFilter}
                    onChange={(event) => setFeePayableShipmentFilter(event.target.value)}
                  />
                </label>
                <Button htmlType="submit" icon={<Search size={16} />}>
                  {t('finance.fee.action.search')}
                </Button>
              </form>
            </div>
            <ListRefreshError error={feePayablesLoadError} hasData={feePayables.length > 0} onRetry={() => void loadFeePayables()} />
            <Table<FeePayableItem>
              ref={payablesTableRef}
              className="finance-list-start"
              scroll={{ x: 1100 }}
              locale={{
                emptyText: (
                  <ListEmptyState
                    emptyTitle={t('common.empty.noDataTitle')}
                    error={feePayablesLoadError}
                    filtered={
                      Boolean(feePayableSearch.trim()) ||
                      Boolean(feePayableStatusFilter) ||
                      Boolean(feePayableTypeFilter) ||
                      Boolean(feePayablePartnerFilter.trim()) ||
                      Boolean(feePayableShipmentFilter.trim())
                    }
                    onClearFilters={() => void clearFeePayableFilters()}
                    onRetry={() => void loadFeePayables()}
                  />
                ),
              }}
              columns={[
                {
                  title: t('finance.fee.table.feeInvoice'),
                  dataIndex: 'invoice_no',
                  render: (value: string) => <strong>{value}</strong>,
                },
                { title: t('finance.fee.table.partner'), dataIndex: 'partner_name' },
                { title: t('finance.fee.table.shipment'), dataIndex: 'shipment_no', render: nullableText },
                { title: t('finance.fee.field.feeType'), dataIndex: 'fee_type', width: 120, render: feeTypeLabel },
                {
                  title: t('finance.fee.field.invoiceAmount'),
                  dataIndex: 'total_amount',
                  render: (value: string, record) => formatFinanceAmount(value, record.currency),
                },
                {
                  title: t('finance.fee.table.paidAmount'),
                  dataIndex: 'paid_amount',
                  render: (value: string, record) => formatFinanceAmount(value, record.currency),
                },
                {
                  title: t('finance.fee.table.payableBalance'),
                  dataIndex: 'payable_amount',
                  render: (value: string, record) => formatFinanceAmount(value, record.currency),
                },
                { title: t('finance.field.status'), dataIndex: 'status', render: partnerFeeInvoiceStatusTag },
              ]}
              dataSource={feePayables}
              loading={loadingFeePayables}
              pagination={{
                ...feePayablesPagination,
                onChange: (nextPage, nextPageSize) => {
                  void turnPayablesTablePage(changeFeePayablesPage(nextPage, nextPageSize))
                },
              }}
              rowKey="partner_fee_invoice_id"
              size="small"
            />
          </section>
        ) : null}
      </section>
    </section>
  )
}
