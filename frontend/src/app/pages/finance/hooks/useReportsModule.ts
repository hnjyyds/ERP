import { downloadCsv } from '@/shared/print'
import { localizeFinanceReportCsv } from '../financeReportCsv'
import { useEffect, useState } from 'react'
import {
  getReceiptUsageReport,
  getBankReceiptSummaryReport,
  getGoodsPaymentReport,
  getFeePaymentReport,
  getCustomsReceiptCollectionReport,
  getTaxRefundStatisticsReport,
  type ReceiptUsageDetailReport,
  type BankReceiptSummaryReport,
  type GoodsPaymentQueryReport,
  type FeePaymentQueryReport,
  type CustomsReceiptCollectionReport,
  type TaxRefundStatisticsReport,
  FinanceReportDrilldown,
  FinanceReportExplanation,
  exportBankReceiptSummaryReport,
  exportCustomsReceiptCollectionReport,
  exportFeePaymentReport,
  exportGoodsPaymentReport,
  exportReceiptUsageReport,
  exportTaxRefundStatisticsReport,
  drilldownFinanceReport,
  explainFinanceReport,
} from '@/api'
import { showError } from '@/shared/errors'
import { t } from '@/app/appI18n'

import type { FinanceModuleEnv } from '@/app/pages/finance/financePageTypes'

export function useReportsModule(env: FinanceModuleEnv) {
  const { activeModule, setMessage, setError } = env

  const [reportDateFrom, setReportDateFrom] = useState('')

  const [reportDateTo, setReportDateTo] = useState('')

  const [reportCurrency, setReportCurrency] = useState('')

  const [reportReceiptNo, setReportReceiptNo] = useState('')

  const [reportReceiptType, setReportReceiptType] = useState('')

  const [reportSupplierName, setReportSupplierName] = useState('')

  const [reportPartnerName, setReportPartnerName] = useState('')

  const [reportFeeType, setReportFeeType] = useState('')

  const [reportSalesUserId, setReportSalesUserId] = useState('')

  const [reportOwnerUserId, setReportOwnerUserId] = useState('')

  const [reportReminderStatus, setReportReminderStatus] = useState('')

  const [reportStatus, setReportStatus] = useState('')

  const [reportIncludeRegistered, setReportIncludeRegistered] = useState(false)

  const [activeReport, setActiveReport] = useState('receipt-usage')

  const [loadingReport, setLoadingReport] = useState(false)

  const [reportLoadError, setReportLoadError] = useState(false)

  const [exportingReport, setExportingReport] = useState(false)

  const [_loadingReportExplanation, setLoadingReportExplanation] = useState(false)

  const [_reportExplanation, setReportExplanation] = useState<FinanceReportExplanation | null>(null)

  const [reportDrilldown, setReportDrilldown] = useState<FinanceReportDrilldown | null>(null)

  const [receiptUsageReport, setReceiptUsageReport] = useState<ReceiptUsageDetailReport | null>(
    null,
  )

  const [bankReceiptSummaryReport, setBankReceiptSummaryReport] =
    useState<BankReceiptSummaryReport | null>(null)

  const [goodsPaymentReport, setGoodsPaymentReport] = useState<GoodsPaymentQueryReport | null>(null)

  const [feePaymentReport, setFeePaymentReport] = useState<FeePaymentQueryReport | null>(null)

  const [customsCollectionReport, setCustomsCollectionReport] =
    useState<CustomsReceiptCollectionReport | null>(null)

  const [taxRefundStatisticsReport, setTaxRefundStatisticsReport] =
    useState<TaxRefundStatisticsReport | null>(null)

  useEffect(() => {
    if (activeModule === 'reports') {
      void loadFinanceReport(activeReport)
      void loadReportExplanation(activeReport)
    }
  }, [activeModule, activeReport])

  function financeReportFilters(
    report: string,
    overrides?: {
      date_from?: string
      date_to?: string
      currency?: string
      receipt_no?: string
    },
  ) {
    const useOverrides = overrides !== undefined
    const base = {
      date_from: useOverrides ? overrides.date_from : reportDateFrom || undefined,
      date_to: useOverrides ? overrides.date_to : reportDateTo || undefined,
      currency: useOverrides ? overrides.currency : reportCurrency.trim() || undefined,
    }
    if (report === 'receipt-usage') {
      return {
        ...base,
        receipt_no: useOverrides
          ? overrides.receipt_no
          : reportReceiptNo.trim() || undefined,
      }
    }
    if (report === 'bank-receipt-summary') {
      return { ...base, receipt_type: useOverrides ? undefined : reportReceiptType.trim() || undefined }
    }
    if (report === 'goods-payment') {
      return {
        ...base,
        supplier_name: useOverrides ? undefined : reportSupplierName.trim() || undefined,
        status: useOverrides ? undefined : reportStatus.trim() || undefined,
      }
    }
    if (report === 'fee-payment') {
      return {
        ...base,
        partner_name: useOverrides ? undefined : reportPartnerName.trim() || undefined,
        fee_type: useOverrides ? undefined : reportFeeType.trim() || undefined,
        sales_user_id: useOverrides ? undefined : reportSalesUserId.trim() || undefined,
        status: useOverrides ? undefined : reportStatus.trim() || undefined,
      }
    }
    if (report === 'customs-receipt-collection') {
      return {
        date_from: base.date_from,
        date_to: base.date_to,
        owner_user_id: useOverrides ? undefined : reportOwnerUserId.trim() || undefined,
        reminder_status: useOverrides ? undefined : reportReminderStatus.trim() || undefined,
        include_registered: useOverrides ? false : reportIncludeRegistered,
      }
    }
    return { ...base, status: useOverrides ? undefined : reportStatus.trim() || undefined }
  }

  async function loadFinanceReport(
    report: string,
    overrides?: {
      date_from?: string
      date_to?: string
      currency?: string
      receipt_no?: string
    },
  ) {
    setLoadingReport(true)
    setReportLoadError(false)
    setError('')
    setReportDrilldown(null)
    const filters = financeReportFilters(report, overrides)
    try {
      if (report === 'receipt-usage') {
        setReceiptUsageReport(await getReceiptUsageReport(filters))
      } else if (report === 'bank-receipt-summary') {
        setBankReceiptSummaryReport(await getBankReceiptSummaryReport(filters))
      } else if (report === 'goods-payment') {
        setGoodsPaymentReport(await getGoodsPaymentReport(filters))
      } else if (report === 'fee-payment') {
        setFeePaymentReport(await getFeePaymentReport(filters))
      } else if (report === 'customs-receipt-collection') {
        setCustomsCollectionReport(await getCustomsReceiptCollectionReport(filters))
      } else if (report === 'tax-refund-statistics') {
        setTaxRefundStatisticsReport(await getTaxRefundStatisticsReport(filters))
      }
    } catch (caught) {
      setReportLoadError(true)
      showError(caught, t('finance.report.message.loadFailed'))
    } finally {
      setLoadingReport(false)
    }
  }

  async function exportFinanceReport(report: string) {
    setExportingReport(true)
    setMessage('')
    setError('')
    const filters = financeReportFilters(report)
    try {
      const exported =
        report === 'receipt-usage'
          ? await exportReceiptUsageReport(filters)
          : report === 'bank-receipt-summary'
            ? await exportBankReceiptSummaryReport(filters)
            : report === 'goods-payment'
              ? await exportGoodsPaymentReport(filters)
              : report === 'fee-payment'
                ? await exportFeePaymentReport(filters)
                : report === 'customs-receipt-collection'
                  ? await exportCustomsReceiptCollectionReport(filters)
                  : await exportTaxRefundStatisticsReport(filters)
      downloadCsv(exported.filename, localizeFinanceReportCsv(report, exported.content))
      setMessage(t('finance.report.message.exported', { count: exported.total }))
    } catch (caught) {
      showError(caught, t('finance.report.message.exportFailed'))
    } finally {
      setExportingReport(false)
    }
  }

  async function loadReportExplanation(report: string) {
    setLoadingReportExplanation(true)
    setError('')
    try {
      setReportExplanation(await explainFinanceReport(report))
    } catch (caught) {
      showError(caught, t('finance.report.message.explanationLoadFailed'))
    } finally {
      setLoadingReportExplanation(false)
    }
  }

  async function openFinanceReportDrilldown(report: string, sourceNo: string) {
    setError('')
    try {
      setReportDrilldown(await drilldownFinanceReport(report, sourceNo))
    } catch (caught) {
      showError(caught, t('finance.report.message.drilldownFailed'))
    }
  }

  return {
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
  }
}

export type ReportsModel = ReturnType<typeof useReportsModule>
