import { useFinanceTablePage } from '../hooks/useFinanceTablePage'
import { useState } from 'react'
import { FieldFeedback, RequiredMark } from '@/shared/ui/FieldFeedback'
import { RequiredInput } from '@/shared/ui/RequiredInput'
import { Button, Input, Modal, Table } from 'antd'
import {
  ArrowLeft,
  LayoutDashboard,
  Plus,
  Search,
  CheckCircle2,
  Save,
  ShieldCheck,
} from 'lucide-react'
import { type VerificationDocument, type VerificationUsageItem } from '@/api'
import { FormSelect, PanelTitle, RemoteSelect } from '@/shared/ui'
import { fetchShipmentSelectOptions, fetchUserSelectOptions, resolveUserSelectOption } from '@/shared/entityOptions'
import { ListEmptyState, ListRefreshError } from '@/shared/ui/ListEmptyState'
import { t } from '@/app/appI18n'
import {
  verificationDocumentStatusOptions,
  verificationReminderStatusOptions,
} from '@/shared/formOptions'
import { formatDate, formatFinanceAmount, nullableText } from '@/app/pages/appHelpers'
import {
  initialTaxRefundForm,
  verificationDocumentStatusLabel,
  verificationDocumentStatusTag,
  verificationReminderStatusTag,
} from '@/app/pages/finance/financeHelpers'
import type { TaxModel } from '@/app/pages/finance/hooks/useTaxModule'
import type { FinanceViewShell } from '@/app/pages/finance/financePageTypes'

type Props = {
  model: TaxModel
  shell: FinanceViewShell
}

export function TaxView({ model, shell }: Props) {
  const { ref: documentsTableRef, turnPage: turnDocumentsTablePage } = useFinanceTablePage()
  const [amountChecked, setAmountChecked] = useState(false)
  const amount = model.verificationDocumentForm.refundable_amount.trim()
  const validAmount =
    /^\d+(?:\.\d+)?$/.test(amount) && Number(amount) > 0 && Number.isFinite(Number(amount))
  const amountError = amountChecked && !validAmount
    ? t('finance.tax.validation.refundableRequired')
    : undefined
  const {
    applyVerificationUsageFilters,
    changeVerificationDocumentsPage,
    clearDocumentFilters,
    clearUsageFilters,
    customsReceiptErrors,
    customsReceiptForm,
    loadVerificationDocuments,
    loadVerificationUsage,
    loadingVerificationDocuments,
    loadingVerificationUsage,
    selectedVerificationCanRefund,
    selectedVerificationCanRegisterCustoms,
    selectedVerificationCanVerify,
    selectedVerificationDocument,
    setCustomsReceiptErrors,
    setCustomsReceiptForm,
    setSelectedVerificationDocumentId,
    setTaxDocumentModalOpen,
    setTaxRefundForm,
    setVerificationDocumentForm,
    setVerificationOwnerFilter,
    setVerificationRegisterForm,
    setVerificationReminderFilter,
    setVerificationSearch,
    setVerificationShipmentFilter,
    setVerificationStatusFilter,
    setVerificationUsageReminderFilter,
    setVerificationUsageSearch,
    setVerificationUsageShipmentFilter,
    setVerificationUsageStatusFilter,
    submitCustomsReceipt,
    submitTaxRefund,
    submitVerificationDocument,
    submitVerificationRegister,
    submittingCustomsReceipt,
    submittingTaxRefund,
    submittingVerificationDocument,
    submittingVerificationRegister,
    taxDocumentModalOpen,
    taxRefundForm,
    verificationDocumentForm,
    verificationDocuments,
    verificationDocumentsLoadError,
    verificationDocumentsPagination,
    verificationOwnerFilter,
    verificationRegisterForm,
    verificationReminderFilter,
    verificationSearch,
    verificationShipmentFilter,
    verificationStatusFilter,
    verificationUsage,
    verificationUsageLoadError,
    verificationUsageReminderFilter,
    verificationUsageSearch,
    verificationUsageShipmentFilter,
    verificationUsageStatusFilter,
  } = model
  const { detailId, goModule, goDetail, moduleAlerts, moduleHeader } = shell

  return (
    <section className={detailId ? 'finance-page finance-detail-page' : 'finance-page'}>
      {detailId ? (
        <div className="finance-subnav">
          <button className="finance-back-button" type="button" onClick={() => goModule('tax')}>
            <ArrowLeft size={16} />
            {t('finance.tax.title')}
          </button>
        </div>
      ) : (
        moduleHeader
      )}
      {moduleAlerts}
      <section
        className={detailId ? 'finance-detail-grid' : 'finance-tax-grid'}
        aria-label={t('finance.tax.title')}
      >
        {!detailId ? (
          <section className="workspace-panel finance-tax-list-panel">
            <div className="panel-heading toolbar-heading">
              <PanelTitle
                icon={<ShieldCheck size={18} />}
                title={t('finance.tax.panel.documentList')}
              />
              <form
                aria-label={t('finance.tax.filter.formAria')}
                className="inline-filters single-line-filter-toolbar"
                onSubmit={(event) => {
                  event.preventDefault()
                  void changeVerificationDocumentsPage(1, verificationDocumentsPagination.pageSize)
                }}
              >
                <label>
                  {t('finance.tax.filter.documentSearch')}
                  <Input
                    value={verificationSearch}
                    onChange={(event) => setVerificationSearch(event.target.value)}
                  />
                </label>
                <label>
                  {t('finance.tax.filter.progressStatus')}
                  <FormSelect
                    value={verificationStatusFilter}
                    onChange={(event) => setVerificationStatusFilter(event.target.value)}
                  >
                    <option value="">{t('finance.tax.filter.allStatuses')}</option>
                    {verificationDocumentStatusOptions.map((item) => (
                      <option key={item.value} value={item.value}>
                        {t(item.labelKey)}
                      </option>
                    ))}
                  </FormSelect>
                </label>
                <label>
                  {t('finance.tax.filter.reminderStatus')}
                  <FormSelect
                    value={verificationReminderFilter}
                    onChange={(event) => setVerificationReminderFilter(event.target.value)}
                  >
                    <option value="">{t('finance.tax.filter.allReminders')}</option>
                    {verificationReminderStatusOptions.map((item) => (
                      <option key={item.value} value={item.value}>
                        {t(item.labelKey)}
                      </option>
                    ))}
                  </FormSelect>
                </label>
                <label>
                  {t('finance.tax.field.ownerUserId')}
                  <RemoteSelect
                    id="tax-owner-filter"
                    ariaLabel={t('finance.tax.field.ownerUserId')}
                    fetchOptions={fetchUserSelectOptions}
                    resolveOption={resolveUserSelectOption}
                    value={verificationOwnerFilter}
                    onChange={setVerificationOwnerFilter}
                  />
                </label>
                <label>
                  {t('finance.tax.field.shipmentNo')}
                  <Input
                    value={verificationShipmentFilter}
                    onChange={(event) => setVerificationShipmentFilter(event.target.value)}
                  />
                </label>
                <div className="filter-actions">
                  <Button htmlType="submit" icon={<Search size={16} />}>
                    {t('finance.tax.action.search')}
                  </Button>
                  <Button
                    type="primary"
                    icon={<Plus size={16} />}
                    onClick={() => {
                      setAmountChecked(false)
                      setTaxDocumentModalOpen(true)
                    }}
                  >
                    {t('finance.tax.action.issueDocument')}
                  </Button>
                </div>
              </form>
            </div>
            <ListRefreshError error={verificationDocumentsLoadError} hasData={verificationDocuments.length > 0} onRetry={() => void loadVerificationDocuments()} />
            <Table<VerificationDocument>
              ref={documentsTableRef}
              className="finance-list-start"
              scroll={{ x: 760 }}
              locale={{
                emptyText: (
                  <ListEmptyState
                    emptyTitle={t('common.empty.noDataTitle')}
                    error={verificationDocumentsLoadError}
                    filtered={
                      Boolean(verificationSearch.trim()) ||
                      Boolean(verificationStatusFilter) ||
                      Boolean(verificationReminderFilter) ||
                      Boolean(verificationOwnerFilter.trim()) ||
                      Boolean(verificationShipmentFilter.trim())
                    }
                    onClearFilters={() => void clearDocumentFilters()}
                    onRetry={() => void loadVerificationDocuments()}
                  />
                ),
              }}
              columns={[
                {
                  title: t('finance.tax.table.document'),
                  dataIndex: 'document_no',
                  render: (value: string) => (
                    <button className="row-button" type="button">
                      {value}
                    </button>
                  ),
                },
                {
                  title: t('finance.field.status'),
                  dataIndex: 'status',
                  render: verificationDocumentStatusTag,
                },
                {
                  title: t('finance.tax.table.reminder'),
                  dataIndex: 'reminder_status',
                  render: verificationReminderStatusTag,
                },
                {
                  title: t('finance.tax.table.shipment'),
                  dataIndex: 'shipment_no',
                  render: nullableText,
                },
                {
                  title: t('finance.tax.table.validUntil'),
                  dataIndex: 'valid_until',
                  width: 112,
                  className: 'finance-tax-valid-until',
                  render: formatDate,
                },
                {
                  title: t('finance.tax.table.refundable'),
                  dataIndex: 'refundable_amount',
                  render: (value: string, record) => formatFinanceAmount(value, record.currency),
                },
                {
                  title: t('finance.tax.table.refunded'),
                  dataIndex: 'refunded_amount',
                  render: (value: string, record) => formatFinanceAmount(value, record.currency),
                },
              ]}
              dataSource={verificationDocuments}
              loading={loadingVerificationDocuments}
              pagination={{
                ...verificationDocumentsPagination,
                onChange: (nextPage, nextPageSize) => {
                  void turnDocumentsTablePage(changeVerificationDocumentsPage(nextPage, nextPageSize))
                },
              }}
              rowClassName={(record) =>
                record.id === selectedVerificationDocument?.id ? 'selected-row' : ''
              }
              rowKey="id"
              size="small"
              onRow={(record) => ({
                onClick: () => {
                  setSelectedVerificationDocumentId(record.id)
                  setTaxRefundForm(initialTaxRefundForm(record.currency, record.unrefunded_amount))
                  goDetail('tax', record.id)
                },
              })}
            />
          </section>
        ) : null}

        {!detailId ? (
          <Modal
            centered
            footer={null}
            open={taxDocumentModalOpen}
            title={t('finance.tax.modal.issueTitle')}
            width={760}
            onCancel={() => setTaxDocumentModalOpen(false)}
          >
            <form
              className="record-form"
              onSubmit={async (e) => {
                if (!validAmount) {
                  e.preventDefault()
                  setAmountChecked(true)
                  document.getElementById('verification-refundable')?.focus()
                  return
                }
                const created = await submitVerificationDocument(e)
                if (created) setTaxDocumentModalOpen(false)
              }}
            >
              <div className="form-pair two">
                <label>
                  {t('finance.tax.field.documentNo')}
                  <Input
                    readOnly
                    value={verificationDocumentForm.document_no}
                    placeholder={t('finance.form.codeAutoGenerated')}
                  />
                </label>
                <label>
                  <span>{t('finance.tax.field.receivedAt')}<RequiredMark /></span>
                  <RequiredInput
                    type="date"
                    value={verificationDocumentForm.received_at}
                    onChange={(event) =>
                      setVerificationDocumentForm({
                        ...verificationDocumentForm,
                        received_at: event.target.value,
                      })
                    }
                  />
                </label>
              </div>
              <div className="form-pair two">
                <label>
                  {t('finance.tax.field.shipmentPlanId')}
                  <RemoteSelect
                    id="verification-shipment"
                    ariaLabel={t('finance.tax.field.shipmentPlanId')}
                    fetchOptions={fetchShipmentSelectOptions}
                    value={verificationDocumentForm.shipment_plan_id}
                    onChange={(value, option) =>
                      setVerificationDocumentForm({
                        ...verificationDocumentForm,
                        shipment_plan_id: value,
                        shipment_no: option?.label ?? '',
                        customer_name: option?.description ?? '',
                      })
                    }
                  />
                </label>
                <label>
                  {t('finance.tax.field.shipmentNo')}
                  <Input
                    readOnly={Boolean(verificationDocumentForm.shipment_plan_id)}
                    value={verificationDocumentForm.shipment_no}
                    onChange={(event) =>
                      setVerificationDocumentForm({
                        ...verificationDocumentForm,
                        shipment_no: event.target.value,
                      })
                    }
                  />
                </label>
              </div>
              <div className="form-pair two">
                <label>
                  {t('finance.tax.field.ownerUserId')}
                  <RemoteSelect
                    id="verification-owner"
                    ariaLabel={t('finance.tax.field.ownerUserId')}
                    fetchOptions={fetchUserSelectOptions}
                    resolveOption={resolveUserSelectOption}
                    value={verificationDocumentForm.owner_user_id}
                    onChange={(value, option) =>
                      setVerificationDocumentForm({
                        ...verificationDocumentForm,
                        owner_user_id: value,
                        owner_user_name: option?.label ?? '',
                      })
                    }
                  />
                </label>
                <label>
                  {t('finance.tax.field.ownerUserName')}
                  <Input
                    readOnly={Boolean(verificationDocumentForm.owner_user_id)}
                    value={verificationDocumentForm.owner_user_name}
                    onChange={(event) =>
                      setVerificationDocumentForm({
                        ...verificationDocumentForm,
                        owner_user_name: event.target.value,
                      })
                    }
                  />
                </label>
              </div>
              <div className="form-pair two">
                <label>
                  {t('finance.tax.field.customerName')}
                  <Input
                    value={verificationDocumentForm.customer_name}
                    onChange={(event) =>
                      setVerificationDocumentForm({
                        ...verificationDocumentForm,
                        customer_name: event.target.value,
                      })
                    }
                  />
                </label>
                <label>
                  {t('finance.tax.field.validUntil')}
                  <Input
                    type="date"
                    value={verificationDocumentForm.valid_until}
                    onChange={(event) =>
                      setVerificationDocumentForm({
                        ...verificationDocumentForm,
                        valid_until: event.target.value,
                      })
                    }
                  />
                </label>
              </div>
              <div className="form-pair two">
                <label>
                  <span>{t('finance.tax.field.refundableAmount')}<RequiredMark /></span>
                  <Input
                    id="verification-refundable"
                    inputMode="decimal"
                    aria-required="true"
                    aria-invalid={Boolean(amountError)}
                    aria-describedby={amountError ? 'verification-refundable-error' : undefined}
                    status={amountError ? 'error' : undefined}
                    value={verificationDocumentForm.refundable_amount}
                    onChange={(event) =>
                      setVerificationDocumentForm({
                        ...verificationDocumentForm,
                        refundable_amount: event.target.value,
                      })
                    }
                  />
                  <FieldFeedback id="verification-refundable" error={amountError} />
                </label>
                <label>
                  <span>{t('finance.field.currency')}<RequiredMark /></span>
                  <RequiredInput
                    value={verificationDocumentForm.currency}
                    onChange={(event) =>
                      setVerificationDocumentForm({
                        ...verificationDocumentForm,
                        currency: event.target.value,
                      })
                    }
                  />
                </label>
              </div>
              <label>
                {t('finance.tax.field.remark')}
                <Input
                  value={verificationDocumentForm.remark}
                  onChange={(event) =>
                    setVerificationDocumentForm({
                      ...verificationDocumentForm,
                      remark: event.target.value,
                    })
                  }
                />
              </label>
              <div className="modal-actions">
                <button
                  className="secondary-inline"
                  type="button"
                  onClick={() => setTaxDocumentModalOpen(false)}
                >
                  {t('finance.tax.action.cancel')}
                </button>
                <button
                  className="inline-submit"
                  disabled={submittingVerificationDocument}
                  type="submit"
                >
                  {t('finance.tax.action.issueDocument')}
                </button>
              </div>
            </form>
          </Modal>
        ) : null}

        {detailId ? (
          <section className="workspace-panel finance-tax-process-panel">
            <PanelTitle icon={<CheckCircle2 size={18} />} title={t('finance.tax.panel.process')} />
            {selectedVerificationDocument ? (
              <dl className="detail-list finance-tax-detail-list">
                <div>
                  <dt>{t('finance.tax.field.currentDocument')}</dt>
                  <dd>{selectedVerificationDocument.document_no}</dd>
                </div>
                <div>
                  <dt>{t('finance.field.status')}</dt>
                  <dd>{verificationDocumentStatusLabel(selectedVerificationDocument.status)}</dd>
                </div>
                <div>
                  <dt>{t('finance.tax.field.unrefunded')}</dt>
                  <dd>
                    {formatFinanceAmount(
                      selectedVerificationDocument.unrefunded_amount,
                      selectedVerificationDocument.currency,
                    )}
                  </dd>
                </div>
                <div>
                  <dt>{t('finance.tax.field.reminderDate')}</dt>
                  <dd>{formatDate(selectedVerificationDocument.reminder_date)}</dd>
                </div>
              </dl>
            ) : (
              <div className="module-state">{t('finance.tax.message.noDocument')}</div>
            )}
            <div className="finance-tax-actions">
              <form className="record-form compact-section" onSubmit={submitCustomsReceipt}>
                <div className="form-divider">{t('finance.tax.panel.customsReceiptForm')}</div>
                <div className="form-pair two">
                  <label>
                    {t('finance.tax.field.customsDeclarationNo')}
                    <Input
                      aria-invalid={Boolean(customsReceiptErrors.customs_declaration_no)}
                      aria-describedby="customs-declaration-no-error"
                      value={customsReceiptForm.customs_declaration_no}
                      onChange={(event) => {
                        setCustomsReceiptErrors({})
                        setCustomsReceiptForm({
                          ...customsReceiptForm,
                          customs_declaration_no: event.target.value,
                        })
                      }}
                    />
                    {customsReceiptErrors.customs_declaration_no ? (
                      <span className="form-field-error" id="customs-declaration-no-error">
                        {customsReceiptErrors.customs_declaration_no}
                      </span>
                    ) : null}
                  </label>
                  <label>
                    {t('finance.tax.field.customsReceiptNo')}
                    <Input
                      aria-invalid={Boolean(customsReceiptErrors.customs_receipt_no)}
                      aria-describedby="customs-receipt-no-error"
                      value={customsReceiptForm.customs_receipt_no}
                      onChange={(event) => {
                        setCustomsReceiptErrors({})
                        setCustomsReceiptForm({
                          ...customsReceiptForm,
                          customs_receipt_no: event.target.value,
                        })
                      }}
                    />
                    {customsReceiptErrors.customs_receipt_no ? (
                      <span className="form-field-error" id="customs-receipt-no-error">
                        {customsReceiptErrors.customs_receipt_no}
                      </span>
                    ) : null}
                  </label>
                </div>
                <div className="form-pair two">
                  <label>
                    {t('finance.tax.field.receiptDate')}
                    <Input
                      type="date"
                      value={customsReceiptForm.received_at}
                      onChange={(event) =>
                        setCustomsReceiptForm({
                          ...customsReceiptForm,
                          received_at: event.target.value,
                        })
                      }
                    />
                  </label>
                  <label>
                    {t('finance.tax.field.receiptRemark')}
                    <Input
                      value={customsReceiptForm.remark}
                      onChange={(event) =>
                        setCustomsReceiptForm({
                          ...customsReceiptForm,
                          remark: event.target.value,
                        })
                      }
                    />
                  </label>
                </div>
                <Button
                  htmlType="submit"
                  icon={<Save size={16} />}
                  loading={submittingCustomsReceipt}
                  disabled={!selectedVerificationCanRegisterCustoms}
                >
                  {t('finance.tax.action.registerReceipt')}
                </Button>
              </form>

              <form className="record-form compact-section" onSubmit={submitVerificationRegister}>
                <div className="form-divider">{t('finance.tax.panel.verificationForm')}</div>
                <div className="form-pair two">
                  <label>
                    {t('finance.tax.field.verificationNo')}
                    <Input
                      readOnly
                      value={verificationRegisterForm.verification_no}
                      placeholder={t('finance.form.codeAutoGenerated')}
                    />
                  </label>
                  <label>
                    {t('finance.tax.field.verifiedAt')}
                    <Input
                      type="date"
                      value={verificationRegisterForm.verified_at}
                      onChange={(event) =>
                        setVerificationRegisterForm({
                          ...verificationRegisterForm,
                          verified_at: event.target.value,
                        })
                      }
                    />
                  </label>
                </div>
                <label>
                  {t('finance.tax.field.verificationRemark')}
                  <Input
                    value={verificationRegisterForm.remark}
                    onChange={(event) =>
                      setVerificationRegisterForm({
                        ...verificationRegisterForm,
                        remark: event.target.value,
                      })
                    }
                  />
                </label>
                <Button
                  htmlType="submit"
                  icon={<CheckCircle2 size={16} />}
                  loading={submittingVerificationRegister}
                  disabled={!selectedVerificationCanVerify}
                >
                  {t('finance.tax.action.registerVerification')}
                </Button>
              </form>

              <form className="record-form compact-section" onSubmit={submitTaxRefund}>
                <div className="form-divider">{t('finance.tax.panel.refundForm')}</div>
                <div className="form-pair two">
                  <label>
                    {t('finance.tax.field.refundNo')}
                    <Input
                      readOnly
                      value={taxRefundForm.refund_no}
                      placeholder={t('finance.form.codeAutoGenerated')}
                    />
                  </label>
                  <label>
                    {t('finance.tax.field.refundedAt')}
                    <Input
                      type="date"
                      value={taxRefundForm.refunded_at}
                      onChange={(event) =>
                        setTaxRefundForm({ ...taxRefundForm, refunded_at: event.target.value })
                      }
                    />
                  </label>
                </div>
                <div className="form-pair three">
                  <label>
                    {t('finance.tax.field.refundAmount')}
                    <Input
                      value={taxRefundForm.amount}
                      onChange={(event) =>
                        setTaxRefundForm({ ...taxRefundForm, amount: event.target.value })
                      }
                    />
                  </label>
                  <label>
                    {t('finance.field.currency')}
                    <Input
                      value={taxRefundForm.currency}
                      onChange={(event) =>
                        setTaxRefundForm({ ...taxRefundForm, currency: event.target.value })
                      }
                    />
                  </label>
                  <label>
                    {t('finance.tax.field.bankReceiptNo')}
                    <Input
                      value={taxRefundForm.bank_receipt_no}
                      onChange={(event) =>
                        setTaxRefundForm({
                          ...taxRefundForm,
                          bank_receipt_no: event.target.value,
                        })
                      }
                    />
                  </label>
                </div>
                <label>
                  {t('finance.tax.field.refundRemark')}
                  <Input
                    value={taxRefundForm.remark}
                    onChange={(event) =>
                      setTaxRefundForm({ ...taxRefundForm, remark: event.target.value })
                    }
                  />
                </label>
                <Button
                  htmlType="submit"
                  icon={<Save size={16} />}
                  loading={submittingTaxRefund}
                  disabled={!selectedVerificationCanRefund}
                >
                  {t('finance.tax.action.registerRefund')}
                </Button>
              </form>
            </div>
          </section>
        ) : null}

        {!detailId ? (
          <section className="workspace-panel finance-tax-usage-panel">
            <div className="panel-heading toolbar-heading">
              <PanelTitle
                icon={<LayoutDashboard size={18} />}
                title={t('finance.tax.panel.usage')}
              />
              <form
                className="inline-filters"
                onSubmit={(event) => {
                  event.preventDefault()
                  void applyVerificationUsageFilters()
                }}
              >
                <label>
                  {t('finance.tax.filter.usageSearch')}
                  <Input
                    value={verificationUsageSearch}
                    onChange={(event) => setVerificationUsageSearch(event.target.value)}
                  />
                </label>
                <label>
                  {t('finance.tax.filter.progressStatus')}
                  <FormSelect
                    value={verificationUsageStatusFilter}
                    onChange={(event) => setVerificationUsageStatusFilter(event.target.value)}
                  >
                    <option value="">{t('finance.tax.filter.allStatuses')}</option>
                    {verificationDocumentStatusOptions.map((item) => (
                      <option key={item.value} value={item.value}>
                        {t(item.labelKey)}
                      </option>
                    ))}
                  </FormSelect>
                </label>
                <label>
                  {t('finance.tax.filter.reminderStatus')}
                  <FormSelect
                    value={verificationUsageReminderFilter}
                    onChange={(event) => setVerificationUsageReminderFilter(event.target.value)}
                  >
                    <option value="">{t('finance.tax.filter.allReminders')}</option>
                    {verificationReminderStatusOptions.map((item) => (
                      <option key={item.value} value={item.value}>
                        {t(item.labelKey)}
                      </option>
                    ))}
                  </FormSelect>
                </label>
                <label>
                  {t('finance.tax.field.shipmentNo')}
                  <Input
                    value={verificationUsageShipmentFilter}
                    onChange={(event) => setVerificationUsageShipmentFilter(event.target.value)}
                  />
                </label>
                <Button htmlType="submit" icon={<Search size={16} />}>
                  {t('finance.tax.action.search')}
                </Button>
              </form>
            </div>
            <ListRefreshError error={verificationUsageLoadError} hasData={verificationUsage.length > 0} onRetry={() => void loadVerificationUsage()} />
            <Table<VerificationUsageItem>
              scroll={{ x: 1200 }}
              locale={{
                emptyText: (
                  <ListEmptyState
                    emptyTitle={t('common.empty.noDataTitle')}
                    error={verificationUsageLoadError}
                    filtered={
                      Boolean(verificationUsageSearch.trim()) ||
                      Boolean(verificationUsageStatusFilter) ||
                      Boolean(verificationUsageReminderFilter) ||
                      Boolean(verificationUsageShipmentFilter.trim())
                    }
                    onClearFilters={() => void clearUsageFilters()}
                    onRetry={() => void loadVerificationUsage()}
                  />
                ),
              }}
              columns={[
                {
                  title: t('finance.tax.table.document'),
                  dataIndex: 'document_no',
                  render: (value: string) => <strong>{value}</strong>,
                },
                {
                  title: t('finance.tax.table.shipment'),
                  dataIndex: 'shipment_no',
                  render: nullableText,
                },
                {
                  title: t('finance.tax.table.salesUser'),
                  dataIndex: 'owner_user_name',
                  width: 140,
                  render: nullableText,
                },
                {
                  title: t('finance.field.status'),
                  dataIndex: 'status',
                  render: verificationDocumentStatusTag,
                },
                {
                  title: t('finance.tax.table.reminder'),
                  dataIndex: 'reminder_status',
                  render: verificationReminderStatusTag,
                },
                {
                  title: t('finance.tax.table.refundable'),
                  dataIndex: 'refundable_amount',
                  render: (value: string, record) => formatFinanceAmount(value, record.currency),
                },
                {
                  title: t('finance.tax.table.refunded'),
                  dataIndex: 'refunded_amount',
                  render: (value: string, record) => formatFinanceAmount(value, record.currency),
                },
                {
                  title: t('finance.tax.field.customsReceiptNo'),
                  dataIndex: 'customs_receipt_no',
                  render: nullableText,
                },
                {
                  title: t('finance.tax.field.verificationNo'),
                  dataIndex: 'verification_no',
                  render: nullableText,
                },
              ]}
              dataSource={verificationUsage}
              loading={loadingVerificationUsage}
              pagination={false}
              rowKey="verification_document_id"
              size="small"
            />
          </section>
        ) : null}
      </section>
    </section>
  )
}
