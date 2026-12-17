import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import {
  getQualityInboundEligibility,
  getQualityInspection,
  listPurchaseContracts,
  listQualityInspections,
  type CurrentUser,
  type QualityInspection,
  type QualityInspectionInboundEligibility,
  type QualityInspectionListSummary,
} from '@/api'
import { showError } from '@/shared/errors'
import { parsePageParam, useUrlQuery } from '@/shared/useUrlQuery'
import { parsePageSizeParam, useTablePagination } from '@/shared/useTablePagination'
import { t } from '@/app/appI18n'
import { qualityInspectionPath } from '@/app/routes'

import {
  emptySummary,
  filtersFromUrl,
  type QualityInspectionAssigneeFilter,
  type QualityInspectionListFilters,
} from '../qualityInspectionMeta'

type Options = {
  currentUser: CurrentUser
  detailId: string | null
  onNavigate: (path: string) => void
  setMessage: (message: string) => void
}

export function useQualityInspectionsList({
  currentUser,
  detailId,
  onNavigate,
  setMessage,
}: Options) {
  const [inspections, setInspections] = useState<QualityInspection[]>([])
  const [summary, setSummary] = useState<QualityInspectionListSummary>(emptySummary)
  const urlQuery = useUrlQuery()
  const appliedUrlSearchRef = useRef(urlQuery.search)
  const { page, pageSize, setTotal, setPage, setPageSize, changePage, pagination } = useTablePagination(
    parsePageSizeParam(urlQuery.params),
    parsePageParam(urlQuery.params),
  )
  const [selectedInspectionId, setSelectedInspectionId] = useState<string | null>(null)
  const [search, setSearch] = useState(() => urlQuery.params.get('q') ?? '')
  const [statusFilter, setStatusFilter] = useState(() => urlQuery.params.get('status') ?? '')
  const [resultFilter, setResultFilter] = useState(() => urlQuery.params.get('result') ?? '')
  const [supplierFilter, setSupplierFilter] = useState(
    () => urlQuery.params.get('supplier') ?? '',
  )
  const [contractFilter, setContractFilter] = useState(
    () => urlQuery.params.get('contract') ?? '',
  )
  const [assigneeFilter, setAssigneeFilter] = useState<QualityInspectionAssigneeFilter>(
    () => (urlQuery.params.get('assignee') === 'mine' ? 'mine' : 'all'),
  )
  const [linkedInspection, setLinkedInspection] = useState<QualityInspection | null>(null)
  const [listReady, setListReady] = useState(false)
  const [decision, setDecision] = useState<{
    inspectionId: string
    eligibility: QualityInspectionInboundEligibility | null
  } | null>(null)
  const [latestLookup, setLatestLookup] = useState<{ id: string; code?: string } | null>(null)
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState(false)

  const fetchSupplierOptions = useCallback(async (query: string) => {
    const result = await listPurchaseContracts({
      q: query.trim() || undefined,
      approval_status: 'approved',
    })
    const suppliers = new Map<string, { value: string; label: string; description: string }>()
    result.items.forEach((item) => {
      if (!item.supplier_id || suppliers.has(item.supplier_id)) return
      suppliers.set(item.supplier_id, {
        value: item.supplier_id,
        label: item.supplier_name,
        description: t('quality.inspection.option.relatedContract', { code: item.code }),
      })
    })
    return [...suppliers.values()].slice(0, 20)
  }, [])

  const fetchFilterContractOptions = useCallback(
    async (query: string) => {
      const result = await listPurchaseContracts({
        q: query.trim() || undefined,
        approval_status: 'approved',
        supplier_id: supplierFilter || undefined,
      })
      return result.items.slice(0, 20).map((item) => ({
        value: item.id,
        label: `${item.code} / ${item.supplier_name}`,
        description: t('quality.inspection.option.contractSchedule', {
          contractDate: item.contract_date,
          deliveryDate: item.delivery_date,
        }),
      }))
    },
    [supplierFilter],
  )

  const selectedInspection = useMemo(() => {
    if (detailId) {
      return inspections.find((item) => item.id === detailId) ??
        (linkedInspection?.id === detailId ? linkedInspection : null)
    }
    return inspections.find((item) => item.id === selectedInspectionId) ?? inspections[0] ?? null
  }, [detailId, inspections, selectedInspectionId, linkedInspection])

  useEffect(() => {
    void loadQualityInspections()
  }, [])

  useEffect(() => {
    if (appliedUrlSearchRef.current === urlQuery.search) return
    appliedUrlSearchRef.current = urlQuery.search
    const nextFilters = filtersFromUrl(urlQuery.params)
    setSearch(nextFilters.search)
    setStatusFilter(nextFilters.status)
    setResultFilter(nextFilters.result)
    setSupplierFilter(nextFilters.supplier)
    setContractFilter(nextFilters.contract)
    setAssigneeFilter(nextFilters.assignee)
    const nextPage = parsePageParam(urlQuery.params)
    const nextPageSize = parsePageSizeParam(urlQuery.params)
    setPage(nextPage)
    setPageSize(nextPageSize)
    void loadQualityInspections(undefined, nextPage, nextPageSize, nextFilters)
  }, [urlQuery.search])

  // Direct links from "My tasks" or another QC may be outside this list page.
  useEffect(() => {
    if (!detailId || !listReady || selectedInspection || loading || loadError) return
    let cancelled = false
    void getQualityInspection(detailId)
      .then((item) => {
        if (!cancelled && item.id === detailId) setLinkedInspection(item)
      })
      .catch((caught) => {
        if (cancelled) return
        showError(caught, t('quality.inspection.message.loadFailed'))
        onNavigate(qualityInspectionPath)
      })
    return () => { cancelled = true }
  }, [detailId, listReady, selectedInspection, loading, loadError, onNavigate])

  const contractId = selectedInspection?.purchase_contract_id
  useEffect(() => {
    setDecision(null)
    if (!detailId || !contractId) return
    let cancelled = false
    void getQualityInboundEligibility(contractId)
      .then((result) => {
        if (!cancelled) {
          const eligibility = result?.purchase_contract_id === contractId ? result : null
          setDecision({ inspectionId: detailId, eligibility })
        }
      })
      .catch(() => {
        if (!cancelled) setDecision({ inspectionId: detailId, eligibility: null })
      })
    return () => { cancelled = true }
  }, [detailId, contractId])

  const currentDecision = decision?.inspectionId === detailId ? decision : null
  const eligibility = currentDecision?.eligibility ?? null
  const latestId = eligibility?.latest_inspection_id
  const knownCode = inspections.find(
    (row) => row.id === latestId && row.purchase_contract_id === contractId,
  )?.code

  useEffect(() => {
    setLatestLookup(null)
    if (!latestId || latestId === detailId || knownCode) return
    let cancelled = false
    void getQualityInspection(latestId)
      .then((latest) => {
        if (cancelled) return
        const code = latest?.id === latestId && latest.purchase_contract_id === contractId
          ? latest.code
          : undefined
        setLatestLookup({ id: latestId, code })
      })
      .catch(() => {
        if (!cancelled) setLatestLookup({ id: latestId })
      })
    return () => { cancelled = true }
  }, [latestId, detailId, knownCode, contractId])

  const lookup = latestLookup?.id === latestId ? latestLookup : null

  async function loadQualityInspections(
    preferredInspectionId?: string,
    pageOverride?: number,
    pageSizeOverride?: number,
    filters?: QualityInspectionListFilters,
  ) {
    const activeFilters = filters ?? {
      search,
      status: statusFilter,
      result: resultFilter,
      supplier: supplierFilter,
      contract: contractFilter,
      assignee: assigneeFilter,
    }
    const resolvedPage = pageOverride ?? page
    const resolvedPageSize = pageSizeOverride ?? pageSize
    setLoading(true)
    setLoadError(false)
    try {
      const result = await listQualityInspections({
        q: activeFilters.search.trim() || undefined,
        status: activeFilters.status || undefined,
        result: activeFilters.result || undefined,
        supplier_id: activeFilters.supplier.trim() || undefined,
        purchase_contract_id: activeFilters.contract.trim() || undefined,
        inspector_user_id: activeFilters.assignee === 'mine' ? currentUser.id : undefined,
        limit: resolvedPageSize,
        offset: (resolvedPage - 1) * resolvedPageSize,
      })
      setTotal(result.total)
      setSummary(result.summary)
      if (result.items.length === 0 && resolvedPage > 1) {
        const prevPage = resolvedPage - 1
        setPage(prevPage)
        appliedUrlSearchRef.current = urlQuery.update({
          page: prevPage === 1 ? null : prevPage,
        })
        await loadQualityInspections(
          preferredInspectionId,
          prevPage,
          resolvedPageSize,
          filters,
        )
        return
      }
      setInspections(result.items)
      setListReady(true)
      setSelectedInspectionId((current) => {
        if (preferredInspectionId) return preferredInspectionId
        if (current && result.items.some((item) => item.id === current)) return current
        return result.items[0]?.id ?? null
      })
    } catch (caught) {
      setLoadError(true)
      showError(caught, t('quality.inspection.message.loadFailed'))
    } finally {
      setLoading(false)
    }
  }

  function resetFilters() {
    const resetFiltersValue: QualityInspectionListFilters = {
      search: '',
      status: '',
      result: '',
      supplier: '',
      contract: '',
      assignee: 'all',
    }
    setSearch(resetFiltersValue.search)
    setStatusFilter(resetFiltersValue.status)
    setResultFilter(resetFiltersValue.result)
    setSupplierFilter(resetFiltersValue.supplier)
    setContractFilter(resetFiltersValue.contract)
    setAssigneeFilter(resetFiltersValue.assignee)
    setMessage('')
    setPage(1)
    appliedUrlSearchRef.current = urlQuery.update({
      q: null,
      status: null,
      result: null,
      supplier: null,
      contract: null,
      assignee: null,
      page: null,
    })
    void loadQualityInspections(undefined, 1, pageSize, resetFiltersValue)
  }

  function submitFilters() {
    setPage(1)
    appliedUrlSearchRef.current = urlQuery.update({
      q: search.trim(),
      status: statusFilter,
      result: resultFilter,
      supplier: supplierFilter,
      contract: contractFilter,
      assignee: assigneeFilter === 'mine' ? 'mine' : '',
      page: null,
    })
    void loadQualityInspections(undefined, 1, pageSize)
  }

  function changeInspectionsPage(nextPage: number, nextPageSize: number) {
    const next = changePage(nextPage, nextPageSize)
    appliedUrlSearchRef.current = urlQuery.update({
      page: next.page === 1 ? null : next.page,
      page_size: next.pageSize === 50 ? null : next.pageSize,
    })
    void loadQualityInspections(undefined, next.page, next.pageSize)
  }

  function replaceInspection(updated: QualityInspection) {
    setLinkedInspection((current) => current?.id === updated.id ? updated : current)
    setInspections((current) =>
      current.map((inspection) => (inspection.id === updated.id ? updated : inspection)),
    )
  }

  function prependInspection(inspection: QualityInspection) {
    setInspections((current) => [inspection, ...current])
  }

  function decrementOpenIssueCount() {
    setSummary((current) => ({
      ...current,
      open_issue_count: Math.max(0, current.open_issue_count - 1),
    }))
  }

  return {
    inspections,
    summary,
    loading,
    loadError,
    pagination,
    search,
    statusFilter,
    resultFilter,
    supplierFilter,
    contractFilter,
    assigneeFilter,
    setSearch,
    setStatusFilter,
    setResultFilter,
    setSupplierFilter,
    setContractFilter,
    setAssigneeFilter,
    selectedInspection,
    setSelectedInspectionId,
    eligibility,
    latestCode: knownCode ?? lookup?.code,
    eligibilityUnavailable: Boolean(currentDecision && !eligibility) || Boolean(lookup && !lookup.code),
    fetchSupplierOptions,
    fetchFilterContractOptions,
    loadQualityInspections,
    submitFilters,
    resetFilters,
    changeInspectionsPage,
    replaceInspection,
    prependInspection,
    decrementOpenIssueCount,
  }
}
