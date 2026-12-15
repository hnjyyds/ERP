import { listDetailUrl } from '@/shared/listDetailNavigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { MouseEvent } from 'react'

import {
  getExportContract,
  listExportContracts,
  type ExportContract,
  type ExportContractListSummary,
} from '@/api'
import { ApiError, showError } from '@/shared/errors'
import { useLatestRequest } from '@/shared/hooks/useLatestRequest'
import { parsePageParam, useUrlQuery } from '@/shared/useUrlQuery'
import { parsePageSizeParam, useTablePagination } from '@/shared/useTablePagination'
import { t } from '@/app/appI18n'
import { exportContractPath, moduleDetailPath } from '@/app/routes'

import {
  emptyExportContractSummary,
  exportContractFiltersFromParams,
  type ExportContractListFilters,
} from '../exportContractHelpers'

type Options = {
  detailId: string | null
  onNavigate: (path: string) => void
}

/** 出口合同列表：URL 筛选、服务端分页、选中项与列表回写。 */
export function useExportContractsList({ detailId, onNavigate }: Options) {
  const urlQuery = useUrlQuery()
  const appliedUrlSearchRef = useRef(urlQuery.search)
  const [contracts, setContracts] = useState<ExportContract[]>([])
  const [summary, setSummary] = useState<ExportContractListSummary>(emptyExportContractSummary)
  const [selectedContractId, setSelectedContractId] = useState<string | null>(null)
  const [detailContract, setDetailContract] = useState<ExportContract | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const latestRequest = useLatestRequest()
  const initialFilters = exportContractFiltersFromParams(urlQuery.params)
  const [search, setSearch] = useState(initialFilters.q)
  const [statusFilter, setStatusFilter] = useState(initialFilters.status)
  const [customerFilter, setCustomerFilter] = useState(initialFilters.customer)
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const { page, pageSize, total, setTotal, setPage, setPageSize, changePage, pagination } = useTablePagination(
    parsePageSizeParam(urlQuery.params),
    parsePageParam(urlQuery.params),
  )

  const selectedContract = useMemo(() => {
    if (detailId) {
      return contracts.find((item) => item.id === detailId) ?? detailContract ?? null
    }
    return contracts.find((item) => item.id === selectedContractId) ?? contracts[0] ?? null
  }, [contracts, detailContract, detailId, selectedContractId])

  useEffect(() => {
    void loadContracts()
  }, [])

  useEffect(() => {
    if (appliedUrlSearchRef.current === urlQuery.search) return
    appliedUrlSearchRef.current = urlQuery.search
    const nextFilters = exportContractFiltersFromParams(urlQuery.params)
    setSearch(nextFilters.q)
    setStatusFilter(nextFilters.status)
    setCustomerFilter(nextFilters.customer)
    const nextPage = parsePageParam(urlQuery.params)
    const nextPageSize = parsePageSizeParam(urlQuery.params)
    setPage(nextPage)
    setPageSize(nextPageSize)
    void loadContracts(undefined, nextPage, nextPageSize, nextFilters)
  }, [urlQuery.search])

  // 详情按 ID 独立请求：列表只作为首屏优化，不再用“当前页是否包含”判断记录是否存在。
  useEffect(() => {
    if (!detailId) {
      setDetailContract(null)
      setDetailLoading(false)
      return
    }
    if (contracts.some((item) => item.id === detailId)) {
      setDetailContract(null)
      setDetailLoading(false)
      return
    }
    let cancelled = false
    setDetailLoading(true)
    void (async () => {
      try {
        const contract = await getExportContract(detailId)
        if (!cancelled) setDetailContract(contract)
      } catch (caught) {
        if (cancelled) return
        if (caught instanceof ApiError && caught.status === 404) {
          onNavigate(exportContractPath)
        } else {
          showError(caught, t('sales.contract.list.loadFailed'))
        }
      } finally {
        if (!cancelled) setDetailLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [contracts, detailId, onNavigate])

  async function loadContracts(
    preferredId?: string,
    pageOverride?: number,
    pageSizeOverride?: number,
    filtersOverride?: ExportContractListFilters,
  ) {
    const resolvedPage = pageOverride ?? page
    const resolvedPageSize = pageSizeOverride ?? pageSize
    const resolvedQ = filtersOverride?.q ?? search
    const resolvedStatus = filtersOverride?.status ?? statusFilter
    const resolvedCustomer = filtersOverride?.customer ?? customerFilter
    setLoading(true)
    setLoadError(false)
    const requestId = latestRequest.begin()
    try {
      const result = await listExportContracts({
        q: resolvedQ.trim() || undefined,
        approval_status: resolvedStatus || undefined,
        customer_id: resolvedCustomer.trim() || undefined,
        limit: resolvedPageSize,
        offset: (resolvedPage - 1) * resolvedPageSize,
      })
      if (!latestRequest.isLatest(requestId)) return
      setTotal(result.total)
      setSummary(result.summary)
      if (result.items.length === 0 && resolvedPage > 1) {
        const prevPage = resolvedPage - 1
        setPage(prevPage)
        appliedUrlSearchRef.current = urlQuery.update({
          page: prevPage === 1 ? null : prevPage,
        })
        await loadContracts(preferredId, prevPage, resolvedPageSize, filtersOverride)
        return
      }
      setContracts(result.items)
      const nextSelectedId =
        preferredId ??
        (result.items.some((item) => item.id === selectedContractId) ? selectedContractId : null) ??
        result.items[0]?.id ??
        null
      setSelectedContractId(nextSelectedId)
    } catch (caught) {
      if (!latestRequest.isLatest(requestId)) return
      setLoadError(true)
      showError(caught, t('sales.contract.list.loadFailed'))
    } finally {
      if (latestRequest.isLatest(requestId)) setLoading(false)
    }
  }

  function upsertContract(contract: ExportContract) {
    setContracts((current) => {
      const exists = current.some((item) => item.id === contract.id)
      return exists
        ? current.map((item) => (item.id === contract.id ? contract : item))
        : [contract, ...current]
    })
    setSelectedContractId(contract.id)
  }

  /** 表单/审批/签署等操作成功后：回写列表项并重新拉取列表。 */
  async function applySavedContract(saved: ExportContract) {
    upsertContract(saved)
    await loadContracts(saved.id)
  }

  function submitFilters() {
    setPage(1)
    appliedUrlSearchRef.current = urlQuery.update({
      q: search.trim(),
      status: statusFilter,
      customer: customerFilter,
      page: null,
    })
    void loadContracts(undefined, 1)
  }

  function clearFilters() {
    setSearch('')
    setStatusFilter('')
    setCustomerFilter('')
    setPage(1)
    appliedUrlSearchRef.current = urlQuery.update({
      q: null,
      status: null,
      customer: null,
      page: null,
    })
    void loadContracts(undefined, 1, pageSize, { q: '', status: '', customer: '' })
  }

  function changeContractsPage(nextPage: number, nextPageSize: number) {
    const next = changePage(nextPage, nextPageSize)
    appliedUrlSearchRef.current = urlQuery.update({
      page: next.page === 1 ? null : next.page,
      page_size: next.pageSize === 50 ? null : next.pageSize,
    })
    void loadContracts(undefined, next.page, next.pageSize)
  }

  function openContractDetail(contract: ExportContract) {
    setSelectedContractId(contract.id)
    onNavigate(listDetailUrl(moduleDetailPath(exportContractPath, contract.id), exportContractPath))
  }

  function stopAndOpenContractDetail(
    event: MouseEvent<HTMLElement>,
    contract: ExportContract,
  ) {
    event.stopPropagation()
    openContractDetail(contract)
  }

  return {
    contracts,
    summary,
    selectedContract,
    selectedContractId,
    setSelectedContractId,
    detailLoading,
    loading,
    loadError,
    total,
    pagination,
    search,
    statusFilter,
    customerFilter,
    setSearch,
    setStatusFilter,
    setCustomerFilter,
    applySavedContract,
    submitFilters,
    clearFilters,
    changeContractsPage,
    stopAndOpenContractDetail,
    loadContracts,
  }
}

export type ExportContractsListModel = ReturnType<typeof useExportContractsList>
