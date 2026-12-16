import type { FormEvent } from 'react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  allocateBankReceipt,
  claimBankReceipt,
  createBankReceipt,
  listBankReceipts,
  listReceivables,
  type BankReceipt,
  type ReceivableItem,
} from '@/api'
import { resolveErrorMessage, showError } from '@/shared/errors'
import { focusFormField } from '@/shared/ui/fieldValidation'
import { parsePageParam, useUrlQuery } from '@/shared/useUrlQuery'
import { useTablePagination } from '@/shared/useTablePagination'
import { useFormModal } from '@/shared/useFormModal'
import {
  ReceiptClaimFormState,
  ReceiptAllocationFormState,
  type BankReceiptFormState,
  initialBankReceiptForm,
  initialReceiptClaimForm,
  initialReceiptAllocationForm,
  bankReceiptPayload,
  receiptClaimPayload,
  receiptAllocationPayload,
} from '@/app/pages/finance/financeHelpers'
import { t } from '@/app/appI18n'

import type { FinanceModuleEnv } from '@/app/pages/finance/financePageTypes'

type ReceiptFilters = { q: string; status: string; customer: string }

type ReceivableFilters = { q: string; contract: string; invoice: string }

function receiptFieldErrors(form: BankReceiptFormState) {
  const amount = form.amount.trim()
  const numericAmount = Number(amount)
  const positiveDecimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(amount)
    && Number.isFinite(numericAmount) && numericAmount > 0

  return {
    received_at: form.received_at ? undefined : t('finance.receipt.validation.receivedDateRequired'),
    payer_name: form.payer_name.trim() ? undefined : t('finance.receipt.validation.payerRequired'),
    amount: positiveDecimal ? undefined : t('finance.receipt.validation.amountPositive'),
    currency: form.currency.trim() ? undefined : t('finance.receipt.validation.currencyRequired'),
    bank_account: form.bank_account.trim() ? undefined : t('finance.receipt.validation.bankAccountRequired'),
  }
}

function receiptFiltersFromParams(params: URLSearchParams): ReceiptFilters {
  return {
    q: params.get('receipts_q') ?? '',
    status: params.get('receipts_status') ?? '',
    customer: params.get('receipts_customer') ?? '',
  }
}

function receivableFiltersFromParams(params: URLSearchParams): ReceivableFilters {
  return {
    q: params.get('receivables_q') ?? '',
    contract: params.get('receivables_contract') ?? '',
    invoice: params.get('receivables_invoice') ?? '',
  }
}

function receiptSignature(params: URLSearchParams): string {
  return JSON.stringify([parsePageParam(params, 'receipts_page'), receiptFiltersFromParams(params)])
}

function receivableSignature(params: URLSearchParams): string {
  return JSON.stringify([
    parsePageParam(params, 'receivables_page'),
    receivableFiltersFromParams(params),
  ])
}

export function useReceiptsModule(env: FinanceModuleEnv) {
  const { activeModule, detailId, setMessage, setError } = env

  const urlQuery = useUrlQuery()

  const [receipts, setReceipts] = useState<BankReceipt[]>([])

  const [receivables, setReceivables] = useState<ReceivableItem[]>([])

  const receiptsPager = useTablePagination(
    undefined,
    parsePageParam(urlQuery.params, 'receipts_page'),
  )

  const receivablesPager = useTablePagination(
    undefined,
    parsePageParam(urlQuery.params, 'receivables_page'),
  )

  const [receiptTotals, setReceiptTotals] = useState({
    totalAmount: '0.00',
    unallocatedAmount: '0.00',
    currency: null as string | null,
  })

  const [receivableTotal, setReceivableTotal] = useState('0.00')

  const [receiptFilters, setReceiptFilters] = useState(() =>
    receiptFiltersFromParams(urlQuery.params),
  )

  const appliedReceiptsSignatureRef = useRef(receiptSignature(urlQuery.params))

  const [receivableFilters, setReceivableFilters] = useState(() =>
    receivableFiltersFromParams(urlQuery.params),
  )

  const appliedReceivablesSignatureRef = useRef(receivableSignature(urlQuery.params))

  const [selectedReceiptId, setSelectedReceiptId] = useState<string | null>(null)

  const receiptModal = useFormModal(initialBankReceiptForm)
  const [receiptValidationShown, setReceiptValidationShown] = useState(false)
  const [receiptSaveError, setReceiptSaveError] = useState('')
  const receiptErrors: Partial<ReturnType<typeof receiptFieldErrors>> =
    receiptValidationShown ? receiptFieldErrors(receiptModal.form) : {}

  const [claimForm, setClaimForm] = useState<ReceiptClaimFormState>(() => initialReceiptClaimForm())

  const [allocationForm, setAllocationForm] = useState<ReceiptAllocationFormState>(() =>
    initialReceiptAllocationForm(),
  )

  const [loadingReceipts, setLoadingReceipts] = useState(false)

  const [receiptsLoadError, setReceiptsLoadError] = useState(false)

  const [loadingReceivables, setLoadingReceivables] = useState(false)

  const [receivablesLoadError, setReceivablesLoadError] = useState(false)

  const [submittingClaim, setSubmittingClaim] = useState(false)

  const [submittingAllocation, setSubmittingAllocation] = useState(false)

  const selectedReceipt = useMemo(
    () => receipts.find((item) => item.id === selectedReceiptId) ?? receipts[0] ?? null,
    [receipts, selectedReceiptId],
  )

  async function loadReceipts(
    preferredId?: string,
    pageOverride?: number,
    pageSizeOverride?: number,
    filtersOverride?: ReceiptFilters,
  ) {
    setLoadingReceipts(true)
    setReceiptsLoadError(false)
    setError('')
    try {
      const filters = filtersOverride ?? receiptFilters
      const page = pageOverride ?? receiptsPager.page
      const pageSize = pageSizeOverride ?? receiptsPager.pageSize
      const result = await listBankReceipts({
        q: filters.q.trim() || undefined,
        status: filters.status || undefined,
        customer_id: filters.customer.trim() || undefined,
        limit: pageSize,
        offset: (page - 1) * pageSize,
      })
      setReceipts(result.items)
      receiptsPager.setTotal(result.total)
      setReceiptTotals({
        totalAmount: result.total_amount,
        unallocatedAmount: result.unallocated_amount,
        currency: result.currency,
      })
      const nextReceiptId =
        preferredId ??
        (activeModule === 'receipts' && result.items.some((item) => item.id === detailId)
          ? detailId
          : null) ??
        (result.items.some((item) => item.id === selectedReceiptId) ? selectedReceiptId : null) ??
        result.items[0]?.id ??
        null
      setSelectedReceiptId(nextReceiptId)
    } catch (caught) {
      setReceiptsLoadError(true)
      showError(caught, t('finance.receipt.message.loadReceiptsFailed'))
    } finally {
      setLoadingReceipts(false)
    }
  }

  async function loadReceivables(
    pageOverride?: number,
    pageSizeOverride?: number,
    filtersOverride?: ReceivableFilters,
  ) {
    setLoadingReceivables(true)
    setReceivablesLoadError(false)
    setError('')
    try {
      const filters = filtersOverride ?? receivableFilters
      const page = pageOverride ?? receivablesPager.page
      const pageSize = pageSizeOverride ?? receivablesPager.pageSize
      const result = await listReceivables({
        q: filters.q.trim() || undefined,
        contract_no: filters.contract.trim() || undefined,
        invoice_no: filters.invoice.trim() || undefined,
        limit: pageSize,
        offset: (page - 1) * pageSize,
      })
      setReceivables(result.items)
      receivablesPager.setTotal(result.total)
      setReceivableTotal(result.total_receivable_amount)
    } catch (caught) {
      setReceivablesLoadError(true)
      showError(caught, t('finance.receipt.message.loadReceivablesFailed'))
    } finally {
      setLoadingReceivables(false)
    }
  }

  async function submitReceipt(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (receiptModal.submitting) return
    setMessage('')
    setError('')
    setReceiptSaveError('')
    const firstError = Object.entries(receiptFieldErrors(receiptModal.form)).find(([, error]) => error)
    if (firstError) {
      setReceiptValidationShown(true)
      focusFormField(`receipt-${firstError[0]}`)
      return
    }
    const created = await receiptModal.runSubmit(async () => {
      const saved = await createBankReceipt(bankReceiptPayload(receiptModal.form))
      setMessage(t('finance.receipt.message.receiptCreated', { code: saved.receipt_no }))
      await loadReceipts(saved.id, 1, receiptsPager.pageSize)
    }, (caught) => setReceiptSaveError(resolveErrorMessage(caught, t('finance.receipt.message.receiptCreateFailed'))))
    if (created) receiptModal.close()
  }

  async function submitClaim(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedReceipt) return
    setSubmittingClaim(true)
    setMessage('')
    setError('')
    try {
      const claimed = await claimBankReceipt(selectedReceipt.id, receiptClaimPayload(claimForm))
      setMessage(t('finance.receipt.message.receiptClaimed', { code: claimed.receipt_no }))
      setClaimForm(initialReceiptClaimForm())
      setReceipts((current) => current.map((item) => (item.id === claimed.id ? claimed : item)))
      setSelectedReceiptId(claimed.id)
      await loadReceipts(claimed.id)
    } catch (caught) {
      showError(caught, t('finance.receipt.message.receiptClaimFailed'))
    } finally {
      setSubmittingClaim(false)
    }
  }

  async function submitAllocation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedReceipt) return
    setSubmittingAllocation(true)
    setMessage('')
    setError('')
    try {
      const allocated = await allocateBankReceipt(
        selectedReceipt.id,
        receiptAllocationPayload(allocationForm),
      )
      setMessage(t('finance.receipt.message.receiptAllocated', { code: allocated.receipt_no }))
      setAllocationForm(initialReceiptAllocationForm(allocated.currency))
      setReceipts((current) => current.map((item) => (item.id === allocated.id ? allocated : item)))
      setSelectedReceiptId(allocated.id)
      await loadReceipts(allocated.id)
      await loadReceivables()
    } catch (caught) {
      showError(caught, t('finance.receipt.message.receiptAllocationFailed'))
    } finally {
      setSubmittingAllocation(false)
    }
  }

  async function changeReceiptsPage(nextPage: number, nextPageSize: number) {
    const next = receiptsPager.changePage(nextPage, nextPageSize)
    const nextSearch = urlQuery.update({
      receipts_page: next.page === 1 ? null : next.page,
      receipts_q: receiptFilters.q,
      receipts_status: receiptFilters.status,
      receipts_customer: receiptFilters.customer,
    })
    appliedReceiptsSignatureRef.current = receiptSignature(new URLSearchParams(nextSearch))
    await loadReceipts(undefined, next.page, next.pageSize, receiptFilters)
  }

  async function changeReceivablesPage(nextPage: number, nextPageSize: number) {
    const next = receivablesPager.changePage(nextPage, nextPageSize)
    const nextSearch = urlQuery.update({
      receivables_page: next.page === 1 ? null : next.page,
      receivables_q: receivableFilters.q,
      receivables_contract: receivableFilters.contract,
      receivables_invoice: receivableFilters.invoice,
    })
    appliedReceivablesSignatureRef.current = receivableSignature(new URLSearchParams(nextSearch))
    await loadReceivables(next.page, next.pageSize, receivableFilters)
  }

  async function clearReceiptFilters() {
    const filters: ReceiptFilters = { q: '', status: '', customer: '' }
    setReceiptFilters(filters)
    receiptsPager.setPage(1)
    const nextSearch = urlQuery.update({
      receipts_page: null,
      receipts_q: null,
      receipts_status: null,
      receipts_customer: null,
    })
    appliedReceiptsSignatureRef.current = receiptSignature(new URLSearchParams(nextSearch))
    await loadReceipts(undefined, 1, receiptsPager.pageSize, filters)
  }

  async function clearReceivableFilters() {
    const filters: ReceivableFilters = { q: '', contract: '', invoice: '' }
    setReceivableFilters(filters)
    receivablesPager.setPage(1)
    const nextSearch = urlQuery.update({
      receivables_page: null,
      receivables_q: null,
      receivables_contract: null,
      receivables_invoice: null,
    })
    appliedReceivablesSignatureRef.current = receivableSignature(new URLSearchParams(nextSearch))
    await loadReceivables(1, receivablesPager.pageSize, filters)
  }

  useEffect(() => {
    const signature = receiptSignature(urlQuery.params)
    if (appliedReceiptsSignatureRef.current === signature) return
    appliedReceiptsSignatureRef.current = signature
    const filters = receiptFiltersFromParams(urlQuery.params)
    const nextPage = parsePageParam(urlQuery.params, 'receipts_page')
    setReceiptFilters(filters)
    receiptsPager.setPage(nextPage)
    void loadReceipts(undefined, nextPage, receiptsPager.pageSize, filters)
  }, [urlQuery.search])

  useEffect(() => {
    const signature = receivableSignature(urlQuery.params)
    if (appliedReceivablesSignatureRef.current === signature) return
    appliedReceivablesSignatureRef.current = signature
    const filters = receivableFiltersFromParams(urlQuery.params)
    const nextPage = parsePageParam(urlQuery.params, 'receivables_page')
    setReceivableFilters(filters)
    receivablesPager.setPage(nextPage)
    void loadReceivables(nextPage, receivablesPager.pageSize, filters)
  }, [urlQuery.search])

  const totalReceiptAmount = receiptTotals.totalAmount

  const totalUnallocatedAmount = receiptTotals.unallocatedAmount

  const receiptCurrency = receiptTotals.currency

  const totalReceivableAmount = receivableTotal

  const selectedReceiptCanClaim = selectedReceipt?.status === 'unclaimed'

  const selectedReceiptCanAllocate = selectedReceipt
    ? selectedReceipt.status !== 'unclaimed' && Number(selectedReceipt.unallocated_amount) > 0
    : false

  return {
    allocationForm,
    changeReceiptsPage,
    changeReceivablesPage,
    claimForm,
    clearReceiptFilters,
    clearReceivableFilters,
    loadReceipts,
    loadReceivables,
    loadingReceipts,
    loadingReceivables,
    receiptCurrency,
    receiptsPagination: receiptsPager.pagination,
    receiptsTotal: receiptsPager.total,
    receivablesPagination: receivablesPager.pagination,
    receivablesTotal: receivablesPager.total,
    totalReceivableAmount,
    receiptCustomerFilter: receiptFilters.customer,
    receiptErrors,
    receiptForm: receiptModal.form,
    receiptModalOpen: receiptModal.open,
    receiptSaveError,
    receiptSearch: receiptFilters.q,
    receiptStatusFilter: receiptFilters.status,
    receipts,
    receiptsLoadError,
    receivableContractFilter: receivableFilters.contract,
    receivableInvoiceFilter: receivableFilters.invoice,
    receivableSearch: receivableFilters.q,
    receivables,
    receivablesLoadError,
    selectedReceipt,
    selectedReceiptCanAllocate,
    selectedReceiptCanClaim,
    setAllocationForm,
    setClaimForm,
    setReceiptCustomerFilter: (value: string) =>
      setReceiptFilters((current) => ({ ...current, customer: value })),
    setReceiptForm: receiptModal.setForm,
    setReceiptModalOpen: (open: boolean) => {
      if (receiptModal.submitting) return
      setReceiptSaveError('')
      setReceiptValidationShown(false)
      if (open) receiptModal.openWith()
      else receiptModal.close()
    },
    setReceiptSearch: (value: string) =>
      setReceiptFilters((current) => ({ ...current, q: value })),
    setReceiptStatusFilter: (value: string) =>
      setReceiptFilters((current) => ({ ...current, status: value })),
    setReceivableContractFilter: (value: string) =>
      setReceivableFilters((current) => ({ ...current, contract: value })),
    setReceivableInvoiceFilter: (value: string) =>
      setReceivableFilters((current) => ({ ...current, invoice: value })),
    setReceivableSearch: (value: string) =>
      setReceivableFilters((current) => ({ ...current, q: value })),
    setSelectedReceiptId,
    submitAllocation,
    submitClaim,
    submitReceipt,
    submittingAllocation,
    submittingClaim,
    submittingReceipt: receiptModal.submitting,
    totalReceiptAmount,
    totalUnallocatedAmount,
  }
}

export type ReceiptsModel = ReturnType<typeof useReceiptsModule>
