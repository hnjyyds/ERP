import {
  getCustomer,
  getPurchaseContract,
  getProduct,
  getSupplier,
  listCustomers,
  listExportContracts,
  listInboundOrders,
  listInventoryBalances,
  listOutboundOrders,
  listOutboundPlans,
  listPartners,
  listProducts,
  listPurchaseContracts,
  listPurchaseInvoiceNotices,
  listQualityInspections,
  listSampleRecords,
  listShipments,
  listSuppliers,
  listAssignableUsers,
} from '@/api'
import { t } from '@/app/appI18n'
import { qualityResultOptions, qualityTaskStatusOptions } from '@/shared/formOptions'
import type { RemoteSelectOption } from '@/shared/ui'

/** 供应商搜索选项：提交 UUID，编号与名称均可命中。 */
export async function fetchSupplierSelectOptions(
  query: string,
  status?: 'active',
): Promise<RemoteSelectOption[]> {
  const result = await listSuppliers({ q: query.trim() || undefined, limit: 20, status })
  return result.items.map((supplier) => ({
    value: supplier.id,
    label: supplier.cn_name || supplier.en_name || supplier.code,
    description: supplier.code,
  }))
}

/** 回显已选值不依赖搜索结果第一页，支持刷新空结果列表时显示业务名称。 */
export async function resolveSupplierSelectOption(id: string): Promise<RemoteSelectOption> {
  const supplier = await getSupplier(id)
  return { value: supplier.id, label: supplier.cn_name || supplier.en_name || supplier.code, description: supplier.code }
}

export async function resolveProductSelectOption(id: string): Promise<RemoteSelectOption> {
  const product = await getProduct(id)
  return { value: product.id, label: product.cn_name || product.en_name || product.code, description: product.code }
}

export async function resolveCustomerSelectOption(id: string): Promise<RemoteSelectOption> {
  const customer = await getCustomer(id)
  return { value: customer.id, label: customer.cn_name || customer.en_name || customer.code, description: customer.code }
}

export async function resolvePurchaseContractOption(id: string): Promise<RemoteSelectOption> {
  const contract = await getPurchaseContract(id)
  return { value: contract.id, label: contract.code, description: contract.supplier_name }
}

/** 从已有单据收集来源，保留出货、生产领料、加工发料等业务差异。 */
function outboundSourceOptions(rows: { source_id: string; source_code: string; customer_name: string | null }[]): RemoteSelectOption[] {
  const options = new Map<string, RemoteSelectOption>()
  for (const row of rows) {
    if (!row.source_id || !row.source_code) continue
    options.set(row.source_id, { value: row.source_id, label: row.source_code, description: row.customer_name || undefined })
  }
  return [...options.values()]
}

export async function fetchOutboundPlanSourceOptions(query: string): Promise<RemoteSelectOption[]> {
  return outboundSourceOptions((await listOutboundPlans({ q: query.trim() || undefined, limit: 20 })).items)
}

export async function resolveOutboundPlanSourceOption(id: string): Promise<RemoteSelectOption | null> {
  return outboundSourceOptions((await listOutboundPlans({ source_id: id, limit: 1 })).items)[0] ?? null
}

export async function fetchOutboundOrderSourceOptions(query: string): Promise<RemoteSelectOption[]> {
  return outboundSourceOptions((await listOutboundOrders({ q: query.trim() || undefined, limit: 20 })).items)
}

export async function resolveOutboundOrderSourceOption(id: string): Promise<RemoteSelectOption | null> {
  return outboundSourceOptions((await listOutboundOrders({ source_id: id, limit: 1 })).items)[0] ?? null
}

/** 查询旧单据时允许选择停用商品；新增单据仍使用仅启用的商品选项。 */
export async function fetchProductFilterOptions(query: string): Promise<RemoteSelectOption[]> {
  const result = await listProducts({ q: query.trim() || undefined, limit: 20 })
  return result.items.map((product) => ({ value: product.id, label: product.cn_name || product.en_name || product.code, description: product.code }))
}

/** 客户搜索选项：提交 UUID，编号与名称均可命中。 */
export async function fetchCustomerSelectOptions(query: string): Promise<RemoteSelectOption[]> {
  const result = await listCustomers({ q: query.trim() || undefined, limit: 20 })
  return result.items.map((customer) => ({
    value: customer.id,
    label: customer.cn_name || customer.en_name || customer.code,
    description: customer.code,
  }))
}

/** 商品搜索选项：提交 UUID，展示商品名称与编号，并携带规格/型号/单位派生值。 */
export async function fetchProductSelectOptions(query: string): Promise<RemoteSelectOption[]> {
  const result = await listProducts({
    q: query.trim() || undefined,
    status: 'active',
    limit: 20,
  })
  return result.items.map((product) => ({
    value: product.id,
    label: product.cn_name || product.en_name || product.code,
    description: product.code,
    unit: product.unit ?? '',
    specification: product.specification ?? '',
    model: product.model ?? '',
  }))
}

/** 开票通知选项：提交 UUID，展示通知编号与供应商名称。 */
export async function fetchPurchaseInvoiceNoticeOptions(
  query: string,
): Promise<RemoteSelectOption[]> {
  const result = await listPurchaseInvoiceNotices({ q: query.trim() || undefined, limit: 20 })
  return result.items.map((notice) => ({
    value: notice.id,
    label: notice.code,
    description: notice.supplier_name,
  }))
}

/** 采购合同选项：提交 UUID，展示合同编号与供应商名称。 */
export async function fetchPurchaseContractOptions(query: string): Promise<RemoteSelectOption[]> {
  const result = await listPurchaseContracts({ q: query.trim() || undefined, limit: 20 })
  return result.items.map((contract) => ({
    value: contract.id,
    label: contract.code,
    description: contract.supplier_name,
  }))
}

/** 出口合同选项：提交 UUID，展示合同号与客户名称。 */
export async function fetchExportContractSelectOptions(
  query: string,
): Promise<RemoteSelectOption[]> {
  const result = await listExportContracts({ q: query.trim() || undefined, limit: 20 })
  return result.items.map((contract) => ({
    value: contract.id,
    label: contract.code,
    description: contract.customer_name,
  }))
}

/** 合作伙伴选项：提交 UUID，展示名称与编号。 */
export async function fetchPartnerSelectOptions(query: string): Promise<RemoteSelectOption[]> {
  const result = await listPartners({ q: query.trim() || undefined, limit: 20, status: 'active' })
  return result.items.map((partner) => ({
    value: partner.id,
    label: partner.cn_name || partner.en_name || partner.code,
    description: partner.code,
  }))
}

/** 出货单选项：提交 UUID，展示出货单号与客户名称。 */
export async function fetchShipmentSelectOptions(query: string): Promise<RemoteSelectOption[]> {
  const result = await listShipments({ q: query.trim() || undefined, limit: 20 })
  return result.items.map((shipment) => ({
    value: shipment.id,
    label: shipment.code,
    description: shipment.customer_name,
  }))
}

/** 业务员选项：提交用户 UUID，展示姓名与部门。 */
export async function fetchUserSelectOptions(query: string): Promise<RemoteSelectOption[]> {
  const result = await listAssignableUsers()
  const keyword = query.trim().toLowerCase()
  return result.users
    .filter(
      (user) =>
        !keyword ||
        user.display_name.toLowerCase().includes(keyword) ||
        user.username.toLowerCase().includes(keyword),
    )
    .slice(0, 20)
    .map((user) => ({
      value: user.id,
      label: user.display_name || user.username,
      description: user.department_name || user.username,
    }))
}

/** URL 回显按完整人员列表解析，不受搜索候选的前20条限制。 */
export async function resolveUserSelectOption(id: string): Promise<RemoteSelectOption | null> {
  const { users } = await listAssignableUsers()
  const user = users.find((item) => item.id === id)
  return user ? {
    value: user.id,
    label: user.display_name || user.username,
    description: user.department_name || user.username,
  } : null
}

/** 仓库选项：从库存余额与出入仓记录中汇总既有仓库。 */
export async function fetchWarehouseSelectOptions(query: string): Promise<RemoteSelectOption[]> {
  const result = await listInventoryBalances({ q: query.trim() || undefined, limit: 100 })
  const seen = new Set<string>()
  const options: RemoteSelectOption[] = []
  for (const balance of result.items) {
    if (!balance.warehouse_id || seen.has(balance.warehouse_id)) continue
    seen.add(balance.warehouse_id)
    options.push({
      value: balance.warehouse_id,
      label: balance.warehouse_name || balance.warehouse_id,
      description: balance.warehouse_name ? '' : undefined,
    })
  }
  return options
}

/** 库位选项：从库存余额中汇总既有库位，展示所属仓库。 */
export async function fetchLocationSelectOptions(query: string, warehouseId?: string): Promise<RemoteSelectOption[]> {
  const result = await listInventoryBalances({ q: query.trim() || undefined, warehouse_id: warehouseId, limit: 100 })
  const seen = new Set<string>()
  const options: RemoteSelectOption[] = []
  for (const balance of result.items) {
    if (!balance.location_id || seen.has(balance.location_id)) continue
    seen.add(balance.location_id)
    options.push({
      value: balance.location_id,
      label: balance.location_name || balance.location_id,
      description: balance.warehouse_name || undefined,
    })
  }
  return options
}

/** 跟单来源记录选项：按来源类型选择对应业务记录，提交业务记录 UUID。 */
export async function fetchFollowupSourceSelectOptions(
  sourceType: string,
  query: string,
  contractId: string,
): Promise<RemoteSelectOption[]> {
  if (!contractId) return []
  const q = query.trim() || undefined
  const filters = { q, limit: 20, purchase_contract_id: contractId }
  if (sourceType === 'quality_inspection') {
    const result = await listQualityInspections(filters)
    return result.items.map((inspection) => {
      const option = qualityResultOptions.find((item) => item.value === inspection.result)
        ?? qualityTaskStatusOptions.find((item) => item.value === inspection.status)
      return {
        value: inspection.id,
        label: inspection.code,
        description: [inspection.supplier_name, option && t(option.labelKey)].filter(Boolean).join(' · '),
      }
    })
  }
  if (sourceType === 'inventory_inbound') {
    const result = await listInboundOrders(filters)
    return result.items.map((order) => ({
      value: order.id,
      label: order.code,
      description: [order.supplier_name, order.purchase_contract_no].filter(Boolean).join(' · '),
    }))
  }
  if (sourceType === 'inventory_outbound') {
    const result = await listOutboundOrders({ q, limit: 20 })
    return result.items.map((order) => ({
      value: order.id,
      label: order.code,
      description: [order.customer_name, order.outbound_type].filter(Boolean).join(' · '),
    }))
  }
  if (sourceType === 'sample_followup_event') {
    const result = await listSampleRecords(filters)
    const options: RemoteSelectOption[] = []
    for (const record of result.items) {
      for (const event of record.followup_events ?? []) {
        if (event.purchase_contract_id !== contractId) continue
        options.push({
          value: event.id,
          label: `${record.code} · ${event.node_label}`,
          description: [event.purchase_contract_no, event.actual_date].filter(Boolean).join(' · '),
        })
      }
    }
    return options.slice(0, 20)
  }
  return []
}
