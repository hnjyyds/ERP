import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'

import { listInventoryBalances, listInventoryLedgers, type InventoryBalanceList, type InventoryLedger } from '@/api'
import { useLatestRequest } from '@/shared/hooks/useLatestRequest'

type Snapshot = {
  orderId: string | null
  balances: InventoryBalanceList
  ledgers: InventoryLedger[]
}

export function useInboundInventory(detailId: string | null) {
  const [inventorySearch, setInventorySearch] = useState('')
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null)
  const [failedQuery, setFailedQuery] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const { begin, isLatest } = useLatestRequest()

  async function load(query: string) {
    const requestId = begin()
    const q = query.trim() || undefined
    setLoading(true)
    setFailedQuery(null)
    try {
      // The list only needs the aggregate. Detail rows and metrics share one balance response.
      const [balances, ledgers] = await Promise.all([
        listInventoryBalances(detailId ? { q } : { limit: 1 }),
        detailId ? listInventoryLedgers({ q, source_id: detailId }) : null,
      ])
      if (isLatest(requestId)) {
        setSnapshot({ orderId: detailId, balances, ledgers: ledgers?.items ?? [] })
      }
    } catch {
      if (isLatest(requestId)) setFailedQuery(query)
    } finally {
      if (isLatest(requestId)) setLoading(false)
    }
  }

  useEffect(() => {
    setInventorySearch('')
    void load('')
  }, [detailId])

  function refreshAfterOrderChange(query = '') {
    const next = detailId ? query : ''
    setInventorySearch(next)
    return load(next)
  }

  function refreshInventorySnapshot(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void load(inventorySearch)
  }

  const current = snapshot?.orderId === detailId ? snapshot : null
  return {
    inventoryBalances: current?.balances.items ?? [],
    inventoryLedgers: current?.ledgers ?? [],
    inventorySummary: current?.balances.summary,
    inventorySearch,
    setInventorySearch,
    loading,
    failed: failedQuery !== null,
    retry: () => void refreshAfterOrderChange(failedQuery ?? ''),
    refreshAfterOrderChange,
    refreshInventorySnapshot,
  }
}
