import { Button, Descriptions, Input, Table, Tag } from 'antd'
import { Search, ChevronRight, FileSpreadsheet } from 'lucide-react'
import {
  type ReceiptUsageDetailRow,
  type BankReceiptCurrencySummary,
  type GoodsPaymentQueryRow,
  type FeePaymentQueryRow,
  type CustomsReceiptCollectionRow,
  type TaxRefundCurrencyTotal,
} from '@/api'
import { FormSelect, ListEmptyState, PanelTitle, RemoteSelect } from '@/shared/ui'
import { fetchUserSelectOptions, resolveUserSelectOption } from '@/shared/entityOptions'
import { ListRefreshError } from '@/shared/ui/ListEmptyState'
import { allocationTypeLabel } from '@/app/pages/finance/forms/receiptForms'
import { optionLabel } from '@/app/pages/finance/forms/labels'
import { feeTypeOptions, paymentRequestStatusOptions, verificationDocumentStatusOptions, verificationReminderStatusOptions } from '@/shared/formOptions'
import { formatFinanceAmount, nullableText } from '@/app/pages/appHelpers'
import { t, type TranslationKey } from '@/app/appI18n'
import type { ReportsModel } from '@/app/pages/finance/hooks/useReportsModule'
import type { FinanceViewShell } from '@/app/pages/finance/financePageTypes'

type Props = {
  model: ReportsModel
  shell: FinanceViewShell
}

const drilldownQueryKeys: Record<string, string> = {
  'receipt-usage': 'q',
  'goods-payment': 'supplier_invoices_q',
  'fee-payment': 'fee_invoices_q',
  'customs-receipt-collection': 'usage_q',
}

/** 来源入口链接：带上来源编号作为目标页的查询条件，避免用户重新查找。 */
function drilldownHref(reportKey: string, targetPath: string, sourceNo: string): string {
  const queryKey = drilldownQueryKeys[reportKey]
  if (!queryKey || !sourceNo) return targetPath
  const separator = targetPath.includes('?') ? '&' : '?'
  return `${targetPath}${separator}${queryKey}=${encodeURIComponent(sourceNo)}`
}

/** 报表中的审批状态按业务文案展示，未知值回退原始码。 */
function reportStatusLabel(value: string): string {
  const key = `finance.payment.requestStatus.${value}` as TranslationKey
  const label = t(key)
  return label === key ? value : label
}

/** 报表中的费用类型按业务文案展示，未知值回退原始码。 */
function reportFeeTypeLabel(value: string): string {
  const key = `finance.fee.type.${value}` as TranslationKey
  const label = t(key)
  return label === key ? value : label
}

export function ReportsView({ model, shell }: Props) {
  const {
    activeReport,
    bankReceiptSummaryReport,
    customsCollectionReport,
    exportFinanceReport,
    exportingReport,
    feePaymentReport,
    goodsPaymentReport,
    loadFinanceReport,
    loadingReport,
    openFinanceReportDrilldown,
    receiptUsageReport,
    reportCurrency,
    reportDateFrom,
    reportDateTo,
    reportDrilldown,
    reportFeeType,
    reportIncludeRegistered,
    reportLoadError,
    reportOwnerUserId,
    reportPartnerName,
    reportReceiptNo,
    reportReceiptType,
    reportReminderStatus,
    reportSalesUserId,
    reportStatus,
    reportSupplierName,
    setActiveReport,
    setReportCurrency,
    setReportDateFrom,
    setReportDateTo,
    setReportFeeType,
    setReportIncludeRegistered,
    setReportOwnerUserId,
    setReportPartnerName,
    setReportReceiptNo,
    setReportReceiptType,
    setReportReminderStatus,
    setReportSalesUserId,
    setReportStatus,
    setReportSupplierName,
    taxRefundStatisticsReport,
  } = model
  const { moduleAlerts, moduleHeader } = shell
  const currentReportRows = activeReport === 'receipt-usage' ? receiptUsageReport?.rows
    : activeReport === 'bank-receipt-summary' ? bankReceiptSummaryReport?.currency_summaries
      : activeReport === 'goods-payment' ? goodsPaymentReport?.rows
        : activeReport === 'fee-payment' ? feePaymentReport?.rows
          : activeReport === 'customs-receipt-collection' ? customsCollectionReport?.rows
            : taxRefundStatisticsReport?.currency_totals

  const drilldownSourceLabels: Record<string, string> = {
    bank_receipt: t('finance.report.drilldown.bankReceipt'),
    payment_request: t('finance.report.drilldown.paymentRequest'),
    fee_payment_request: t('finance.report.drilldown.feePaymentRequest'),
    verification_document: t('finance.report.drilldown.verificationDocument'),
  }

  function sourceHref(targetPath: string) {
    if (!reportDrilldown) return targetPath
    const { report_key: key, source_no: source } = reportDrilldown
    const targetNo = key === 'goods-payment'
      ? goodsPaymentReport?.rows.find((row) => row.request_no === source)?.supplier_invoice_no
      : key === 'fee-payment'
        ? feePaymentReport?.rows.find((row) => row.request_no === source)?.partner_fee_invoice_no
        : source
    return drilldownHref(key, targetPath, targetNo ?? '')
  }

  function clearReportFilters() {
    setReportDateFrom('')
    setReportDateTo('')
    setReportCurrency('')
    setReportReceiptNo('')
    setReportReceiptType('')
    setReportSupplierName('')
    setReportPartnerName('')
    setReportFeeType('')
    setReportSalesUserId('')
    setReportOwnerUserId('')
    setReportReminderStatus('')
    setReportStatus('')
    setReportIncludeRegistered(false)
    // 状态更新是异步的，显式传空筛选，避免清空后仍按旧条件查询。
    void loadFinanceReport(activeReport, {})
  }

  const reportFiltered = Boolean(
    reportDateFrom || reportDateTo || (activeReport !== 'customs-receipt-collection' && reportCurrency) ||
    (activeReport === 'receipt-usage' && reportReceiptNo) ||
    (activeReport === 'bank-receipt-summary' && reportReceiptType) ||
    (activeReport === 'goods-payment' && (reportSupplierName || reportStatus)) ||
    (activeReport === 'fee-payment' && (reportPartnerName || reportFeeType || reportSalesUserId || reportStatus)) ||
    (activeReport === 'customs-receipt-collection' && (reportOwnerUserId || reportReminderStatus || reportIncludeRegistered)) ||
    (activeReport === 'tax-refund-statistics' && reportStatus),
  )

  const reportTabs: { key: string; labelKey: TranslationKey }[] = [
    { key: 'receipt-usage', labelKey: 'finance.report.tab.receiptUsage' },
    { key: 'bank-receipt-summary', labelKey: 'finance.report.tab.bankReceiptSummary' },
    { key: 'goods-payment', labelKey: 'finance.report.tab.goodsPayment' },
    { key: 'fee-payment', labelKey: 'finance.report.tab.feePayment' },
    { key: 'customs-receipt-collection', labelKey: 'finance.report.tab.customsReceiptCollection' },
    { key: 'tax-refund-statistics', labelKey: 'finance.report.tab.taxRefundStatistics' },
  ]
  return (
    <section className="finance-page">
      {moduleHeader}
      {moduleAlerts}
      <section className="workspace-panel" aria-label={t('finance.report.pageAria')}>
        <div className="panel-heading toolbar-heading">
          <PanelTitle
            icon={<FileSpreadsheet size={18} />}
            title={t('finance.report.title')}
          />
          <form
            aria-label={t('finance.report.filter.formAria')}
            className="inline-filters finance-report-filters"
            onSubmit={(event) => {
              event.preventDefault()
              void loadFinanceReport(activeReport)
            }}
          >
            <label>
              {t('finance.report.filter.dateFrom')}
              <Input
                type="date"
                value={reportDateFrom}
                onChange={(event) => setReportDateFrom(event.target.value)}
              />
            </label>
            <label>
              {t('finance.report.filter.dateTo')}
              <Input
                type="date"
                value={reportDateTo}
                onChange={(event) => setReportDateTo(event.target.value)}
              />
            </label>
            {activeReport !== 'customs-receipt-collection' ? (
            <label>
              {t('finance.report.filter.currency')}
              <Input
                value={reportCurrency}
                placeholder={t('finance.report.filter.currencyPlaceholder')}
                onChange={(event) => setReportCurrency(event.target.value)}
              />
            </label>
            ) : null}
            {activeReport === 'receipt-usage' ? (
              <label>
                {t('finance.report.filter.receiptNo')}
                <Input
                  value={reportReceiptNo}
                  onChange={(event) => setReportReceiptNo(event.target.value)}
                />
              </label>
            ) : null}
            {activeReport === 'bank-receipt-summary' ? (
              <label>
                {t('finance.report.filter.receiptType')}
                <FormSelect
                  value={reportReceiptType}
                  onChange={(event) => setReportReceiptType(event.target.value)}
                >
                  <option value="">{t('finance.report.filter.all')}</option>
                  <option value="advance">{t('finance.report.filter.receiptTypeAdvance')}</option>
                  <option value="normal">{t('finance.report.filter.receiptTypeNormal')}</option>
                  <option value="tax_refund">{t('finance.report.filter.receiptTypeTaxRefund')}</option>
                </FormSelect>
              </label>
            ) : null}
            {activeReport === 'goods-payment' ? (
              <label>
                {t('finance.report.filter.supplier')}
                <Input
                  value={reportSupplierName}
                  onChange={(event) => setReportSupplierName(event.target.value)}
                />
              </label>
            ) : null}
            {activeReport === 'fee-payment' ? (
              <>
                <label>
                  {t('finance.report.filter.partner')}
                  <Input
                    value={reportPartnerName}
                    onChange={(event) => setReportPartnerName(event.target.value)}
                  />
                </label>
                <label>
                  {t('finance.report.filter.feeType')}
                  <FormSelect
                    aria-label={t('finance.report.filter.feeType')}
                    value={reportFeeType}
                    onChange={(event) => setReportFeeType(event.target.value)}
                  >
                    <option value="">{t('finance.report.filter.all')}</option>
                    {feeTypeOptions.map((item) => <option key={item.value} value={item.value}>{t(item.labelKey)}</option>)}
                  </FormSelect>
                </label>
                <label>
                  {t('finance.report.filter.salesperson')}
                  <RemoteSelect
                    id="fee-report-salesperson"
                    ariaLabel={t('finance.report.filter.salesperson')}
                    fetchOptions={fetchUserSelectOptions}
                    resolveOption={resolveUserSelectOption}
                    value={reportSalesUserId}
                    onChange={setReportSalesUserId}
                  />
                </label>
              </>
            ) : null}
            {activeReport === 'customs-receipt-collection' ? (
              <>
                <label>
                  {t('finance.report.filter.salesperson')}
                  <RemoteSelect
                    id="customs-report-salesperson"
                    ariaLabel={t('finance.report.filter.salesperson')}
                    fetchOptions={fetchUserSelectOptions}
                    resolveOption={resolveUserSelectOption}
                    value={reportOwnerUserId}
                    onChange={setReportOwnerUserId}
                  />
                </label>
                <label>
                  {t('finance.report.filter.reminderStatus')}
                  <FormSelect
                    value={reportReminderStatus}
                    onChange={(event) => setReportReminderStatus(event.target.value)}
                  >
                    <option value="">{t('finance.report.filter.all')}</option>
                    <option value="pending">{t('finance.report.filter.reminderPending')}</option>
                    <option value="done">
                      {t('finance.tax.verificationReminder.status.done')}
                    </option>
                    <option value="overdue">
                      {t('finance.tax.verificationReminder.status.overdue')}
                    </option>
                  </FormSelect>
                </label>
                <label className="checkbox-line finance-report-registered-filter">
                  <input
                    aria-label={t('finance.report.filter.includeRegistered')}
                    checked={reportIncludeRegistered}
                    type="checkbox"
                    onChange={(event) => setReportIncludeRegistered(event.target.checked)}
                  />
                  <span>{t('finance.report.filter.includeRegistered')}</span>
                </label>
              </>
            ) : null}
            {['goods-payment', 'fee-payment', 'tax-refund-statistics'].includes(activeReport) ? (
              <label>
                {t('finance.field.status')}
                <FormSelect
                  aria-label={t('finance.field.status')}
                  value={reportStatus}
                  onChange={(event) => setReportStatus(event.target.value)}
                >
                  <option value="">{t('finance.report.filter.all')}</option>
                  {(activeReport === 'tax-refund-statistics' ? verificationDocumentStatusOptions : paymentRequestStatusOptions).map((item) => (
                    <option key={item.value} value={item.value}>{t(item.labelKey)}</option>
                  ))}
                </FormSelect>
              </label>
            ) : null}
            <div className="filter-actions">
              <Button htmlType="submit" icon={<Search size={16} />} loading={loadingReport}>
                {t('finance.report.action.search')}
              </Button>
              <Button
                htmlType="button"
                icon={<FileSpreadsheet size={16} />}
                loading={exportingReport}
                onClick={() => void exportFinanceReport(activeReport)}
              >
                {t('finance.report.action.exportCsv')}
              </Button>
            </div>
          </form>
        </div>

        <nav className="finance-tab-rail" aria-label={t('finance.report.tab.aria')}>
          {reportTabs.map((tab) => (
            <button
              key={tab.key}
              aria-current={tab.key === activeReport ? 'page' : undefined}
              className={tab.key === activeReport ? 'finance-tab active' : 'finance-tab'}
              type="button"
              onClick={() => {
                // 付款审批状态与核销状态属于不同业务域，不能把旧状态带到新报表。
                if (activeReport !== tab.key && (activeReport === 'tax-refund-statistics' || tab.key === 'tax-refund-statistics')) {
                  setReportStatus('')
                }
                setActiveReport(tab.key)
              }}
            >
              {t(tab.labelKey)}
            </button>
          ))}
        </nav>

        <ListRefreshError
          error={reportLoadError}
          hasData={Boolean(currentReportRows?.length)}
          onRetry={() => void loadFinanceReport(activeReport)}
        />

        {activeReport === 'receipt-usage' ? (
          <Table<ReceiptUsageDetailRow>
            scroll={{ x: 1100 }}
            columns={[
              { title: t('finance.report.table.receiptNo'), dataIndex: 'receipt_no' },
              { title: t('finance.report.table.receivedAt'), dataIndex: 'received_at' },
              { title: t('finance.report.table.payerName'), dataIndex: 'payer_name' },
              {
                title: t('finance.report.table.allocationType'),
                dataIndex: 'allocation_type',
                render: (value: string) => allocationTypeLabel(value),
              },
              {
                title: t('finance.report.table.contractNo'),
                dataIndex: 'contract_no',
                render: nullableText,
              },
              {
                title: t('finance.report.table.invoiceNo'),
                dataIndex: 'invoice_no',
                render: nullableText,
              },
              {
                title: t('finance.report.table.allocatedAmount'),
                dataIndex: 'amount',
                render: (value: string, record) => formatFinanceAmount(value, record.currency),
              },
              {
                title: t('finance.report.table.drilldown'),
                render: (_, record) => (
                  <Button
                    size="small"
                    onClick={() => void openFinanceReportDrilldown(activeReport, record.receipt_no)}
                  >
                    {t('finance.report.action.source')}
                  </Button>
                ),
              },
            ]}
            dataSource={receiptUsageReport?.rows ?? []}
            loading={loadingReport}
            locale={{
              emptyText: (
                <ListEmptyState
                  emptyTitle={t('finance.report.empty.scopeTitle')}
                  emptyDescription={t('finance.report.empty.scopeDescription')}
                  error={reportLoadError}
                  filtered={reportFiltered}
                  onClearFilters={clearReportFilters}
                  onRetry={() => void loadFinanceReport(activeReport)}
                />
              ),
            }}
            pagination={false}
            rowKey={(record) =>
              `${record.receipt_no}-${record.invoice_no ?? record.contract_no ?? ''}-${record.allocated_at}`
            }
            size="small"
          />
        ) : null}

        {activeReport === 'bank-receipt-summary' ? (
          <Table<BankReceiptCurrencySummary>
            scroll={{ x: 650 }}
            columns={[
              { title: t('finance.field.currency'), dataIndex: 'currency' },
              { title: t('finance.report.table.receiptCount'), dataIndex: 'receipt_count' },
              {
                title: t('finance.report.table.totalAmount'),
                dataIndex: 'total_amount',
                render: (value: string, record) => formatFinanceAmount(value, record.currency),
              },
              {
                title: t('finance.report.table.allocated'),
                dataIndex: 'allocated_amount',
                render: (value: string, record) => formatFinanceAmount(value, record.currency),
              },
              {
                title: t('finance.report.table.unallocated'),
                dataIndex: 'unallocated_amount',
                render: (value: string, record) => (
                  <>
                    {formatFinanceAmount(value, record.currency)}
                    {Number(value) < 0 ? (
                      <Tag color="red" style={{ marginLeft: 8 }}>{t('finance.receipt.tag.overAllocated')}</Tag>
                    ) : null}
                  </>
                ),
              },
            ]}
            locale={{
              emptyText: (
                <ListEmptyState
                  emptyTitle={t('finance.report.empty.scopeTitle')}
                  emptyDescription={t('finance.report.empty.scopeDescription')}
                  error={reportLoadError}
                  filtered={reportFiltered}
                  onClearFilters={clearReportFilters}
                  onRetry={() => void loadFinanceReport(activeReport)}
                />
              ),
            }}
            dataSource={bankReceiptSummaryReport?.currency_summaries ?? []}
            loading={loadingReport}
            pagination={false}
            rowKey="currency"
            size="small"
          />
        ) : null}

        {activeReport === 'goods-payment' ? (
          <Table<GoodsPaymentQueryRow>
            scroll={{ x: 1200 }}
            columns={[
              { title: t('finance.report.table.paymentRequestNo'), dataIndex: 'request_no' },
              { title: t('finance.report.table.date'), dataIndex: 'request_date' },
              { title: t('finance.report.table.supplier'), dataIndex: 'supplier_name' },
              { title: t('finance.report.table.invoiceNo'), dataIndex: 'supplier_invoice_no' },
              {
                title: t('finance.report.table.requestedAmount'),
                dataIndex: 'requested_amount',
                render: (value: string, record) => formatFinanceAmount(value, record.currency),
              },
              {
                title: t('finance.report.table.paid'),
                dataIndex: 'paid_amount',
                render: (value: string, record) => formatFinanceAmount(value, record.currency),
              },
              {
                title: t('finance.report.table.unpaid'),
                dataIndex: 'outstanding_amount',
                render: (value: string, record) => formatFinanceAmount(value, record.currency),
              },
              { title: t('finance.field.status'), dataIndex: 'status', render: reportStatusLabel },
              {
                title: t('finance.report.table.drilldown'),
                render: (_, record) => (
                  <Button
                    size="small"
                    onClick={() => void openFinanceReportDrilldown(activeReport, record.request_no)}
                  >
                    {t('finance.report.action.source')}
                  </Button>
                ),
              },
            ]}
            locale={{
              emptyText: (
                <ListEmptyState
                  emptyTitle={t('finance.report.empty.scopeTitle')}
                  emptyDescription={t('finance.report.empty.scopeDescription')}
                  error={reportLoadError}
                  filtered={reportFiltered}
                  onClearFilters={clearReportFilters}
                  onRetry={() => void loadFinanceReport(activeReport)}
                />
              ),
            }}
            dataSource={goodsPaymentReport?.rows ?? []}
            loading={loadingReport}
            pagination={false}
            rowKey="request_no"
            size="small"
          />
        ) : null}

        {activeReport === 'fee-payment' ? (
          <Table<FeePaymentQueryRow>
            scroll={{ x: 1200 }}
            columns={[
              { title: t('finance.report.table.feeRequestNo'), dataIndex: 'request_no' },
              { title: t('finance.report.table.date'), dataIndex: 'request_date' },
              { title: t('finance.report.table.partner'), dataIndex: 'partner_name' },
              { title: t('finance.report.table.feeType'), dataIndex: 'fee_type', render: reportFeeTypeLabel },
              {
                title: t('finance.report.table.shipmentNo'),
                dataIndex: 'shipment_no',
                render: nullableText,
              },
              {
                title: t('finance.report.table.requestedAmount'),
                dataIndex: 'requested_amount',
                render: (value: string, record) => formatFinanceAmount(value, record.currency),
              },
              {
                title: t('finance.report.table.unpaid'),
                dataIndex: 'outstanding_amount',
                render: (value: string, record) => formatFinanceAmount(value, record.currency),
              },
              { title: t('finance.field.status'), dataIndex: 'status', render: reportStatusLabel },
              {
                title: t('finance.report.table.drilldown'),
                render: (_, record) => (
                  <Button
                    size="small"
                    onClick={() => void openFinanceReportDrilldown(activeReport, record.request_no)}
                  >
                    {t('finance.report.action.source')}
                  </Button>
                ),
              },
            ]}
            locale={{
              emptyText: (
                <ListEmptyState
                  emptyTitle={t('finance.report.empty.scopeTitle')}
                  emptyDescription={t('finance.report.empty.scopeDescription')}
                  error={reportLoadError}
                  filtered={reportFiltered}
                  onClearFilters={clearReportFilters}
                  onRetry={() => void loadFinanceReport(activeReport)}
                />
              ),
            }}
            dataSource={feePaymentReport?.rows ?? []}
            loading={loadingReport}
            pagination={false}
            rowKey="request_no"
            size="small"
          />
        ) : null}

        {activeReport === 'customs-receipt-collection' ? (
          <Table<CustomsReceiptCollectionRow>
            scroll={{ x: 1200 }}
            columns={[
              { title: t('finance.report.table.documentNo'), dataIndex: 'document_no' },
              { title: t('finance.report.table.issuedAt'), dataIndex: 'received_at' },
              {
                title: t('finance.report.table.salesperson'),
                dataIndex: 'owner_user_name',
                render: nullableText,
              },
              {
                title: t('finance.report.table.shipmentNo'),
                dataIndex: 'shipment_no',
                render: nullableText,
              },
              {
                title: t('finance.report.table.customsDeclarationNo'),
                dataIndex: 'customs_declaration_no',
                render: nullableText,
              },
              { title: t('finance.report.table.reminderDate'), dataIndex: 'reminder_date' },
              {
                title: t('finance.report.table.reminderStatus'),
                dataIndex: 'reminder_status',
                render: (value: string) => optionLabel(verificationReminderStatusOptions, value),
              },
              {
                title: t('finance.report.table.refundableAmount'),
                dataIndex: 'refundable_amount',
                render: (value: string, record) => formatFinanceAmount(value, record.currency),
              },
              {
                title: t('finance.report.table.drilldown'),
                render: (_, record) => (
                  <Button
                    size="small"
                    onClick={() =>
                      void openFinanceReportDrilldown(activeReport, record.document_no)
                    }
                  >
                    {t('finance.report.action.source')}
                  </Button>
                ),
              },
            ]}
            locale={{
              emptyText: (
                <ListEmptyState
                  emptyTitle={t('finance.report.empty.scopeTitle')}
                  emptyDescription={t('finance.report.empty.scopeDescription')}
                  error={reportLoadError}
                  filtered={reportFiltered}
                  onClearFilters={clearReportFilters}
                  onRetry={() => void loadFinanceReport(activeReport)}
                />
              ),
            }}
            dataSource={customsCollectionReport?.rows ?? []}
            loading={loadingReport}
            pagination={false}
            rowKey="document_no"
            size="small"
          />
        ) : null}

        {activeReport === 'tax-refund-statistics' ? (
          <Table<TaxRefundCurrencyTotal>
            scroll={{ x: 700 }}
            columns={[
              { title: t('finance.field.currency'), dataIndex: 'currency' },
              { title: t('finance.report.table.documentCount'), dataIndex: 'document_count' },
              {
                title: t('finance.report.table.refundableAmount'),
                dataIndex: 'refundable_amount',
                render: (value: string, record) => formatFinanceAmount(value, record.currency),
              },
              {
                title: t('finance.report.table.refundedAmount'),
                dataIndex: 'refunded_amount',
                render: (value: string, record) => formatFinanceAmount(value, record.currency),
              },
              {
                title: t('finance.report.table.pendingRefundAmount'),
                dataIndex: 'outstanding_amount',
                render: (value: string, record) => formatFinanceAmount(value, record.currency),
              },
            ]}
            locale={{
              emptyText: (
                <ListEmptyState
                  emptyTitle={t('finance.report.empty.scopeTitle')}
                  emptyDescription={t('finance.report.empty.scopeDescription')}
                  error={reportLoadError}
                  filtered={reportFiltered}
                  onClearFilters={clearReportFilters}
                  onRetry={() => void loadFinanceReport(activeReport)}
                />
              ),
            }}
            dataSource={taxRefundStatisticsReport?.currency_totals ?? []}
            loading={loadingReport}
            pagination={false}
            rowKey="currency"
            size="small"
          />
        ) : null}

        {reportDrilldown ? (
          <section className="finance-action-block" aria-label={t('finance.report.drilldown.aria')}>
            <PanelTitle
              icon={<ChevronRight size={18} />}
              title={t('finance.report.drilldown.title')}
            />
            <Descriptions column={1} size="small">
              <Descriptions.Item label={t('finance.report.drilldown.sourceNo')}>
                {reportDrilldown.source_no}
              </Descriptions.Item>
              <Descriptions.Item label={t('finance.report.drilldown.sourceType')}>
                {drilldownSourceLabels[reportDrilldown.source_type] ?? reportDrilldown.source_type}
              </Descriptions.Item>
              <Descriptions.Item label={t('finance.report.drilldown.entry')}>
                {reportDrilldown.items.length > 0
                  ? reportDrilldown.items.map((item, index) =>
                      item.target_path ? (
                        <a
                          key={`${item.label}-${index}`}
                          className="inline-link"
                          href={sourceHref(item.target_path)}
                        >
                          {item.label}：{item.value ?? reportDrilldown.source_no}
                        </a>
                      ) : (
                        <span key={`${item.label}-${index}`}>
                          {item.label}: {item.value ?? ''}
                        </span>
                      ),
                    )
                  : t('finance.report.empty.drilldownSource')}
              </Descriptions.Item>
            </Descriptions>
          </section>
        ) : null}
      </section>
    </section>
  )
}
