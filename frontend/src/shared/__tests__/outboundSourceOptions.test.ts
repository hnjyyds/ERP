import { afterEach, describe, expect, it, vi } from 'vitest'
import * as api from '@/api'
import type { OutboundPlan, OutboundOrder } from '@/api'
import { fetchOutboundPlanSourceOptions, resolveOutboundOrderSourceOption } from '@/shared/entityOptions'

afterEach(() => vi.restoreAllMocks())

describe('outbound source filters', () => {
  it('按业务来源号搜索并保留非出货来源，提交来源 ID 而不是计划 ID', async () => {
    const items = [
      { id: 'plan-1', source_type: 'shipment_plan', source_id: 'shipment-1', source_code: 'SP-001', customer_name: '客户甲' },
      { id: 'plan-2', source_type: 'production_requisition', source_id: 'requisition-1', source_code: 'MR-001', customer_name: null },
      { id: 'plan-3', source_type: 'processing_issue', source_id: 'issue-1', source_code: 'PI-001', customer_name: null },
      { id: 'plan-4', source_type: 'shipment_plan', source_id: 'shipment-1', source_code: 'SP-001', customer_name: '客户甲' },
    ] as OutboundPlan[]
    const list = vi.spyOn(api, 'listOutboundPlans').mockResolvedValue({ items, total: 4 } as api.OutboundPlanList)
    expect(await fetchOutboundPlanSourceOptions(' 001 ')).toEqual([
      { value: 'shipment-1', label: 'SP-001', description: '客户甲' },
      { value: 'requisition-1', label: 'MR-001', description: undefined },
      { value: 'issue-1', label: 'PI-001', description: undefined },
    ])
    expect(list).toHaveBeenCalledWith({ q: '001', limit: 20 })
  })

  it('刷新回显按来源 ID 精确查询，不依赖候选第一页', async () => {
    const list = vi.spyOn(api, 'listOutboundOrders').mockResolvedValue({
      items: [{ id: 'order-51', source_id: 'issue-51', source_code: 'PI-051', customer_name: null } as OutboundOrder],
      total: 1,
    } as api.OutboundOrderList)
    expect(await resolveOutboundOrderSourceOption('issue-51')).toEqual({ value: 'issue-51', label: 'PI-051', description: undefined })
    expect(list).toHaveBeenCalledWith({ source_id: 'issue-51', limit: 1 })
  })
})
