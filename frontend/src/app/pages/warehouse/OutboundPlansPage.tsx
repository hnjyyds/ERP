import { RequiredInput } from '@/shared/ui/RequiredInput'
import { RequiredMark } from '@/shared/ui/FieldFeedback'
import { detailListUrl } from '@/shared/listDetailNavigation'
import { listDetailUrl } from '@/shared/listDetailNavigation'
import { Alert, Button, Input, Modal, Select, Skeleton as _Skeleton, Table, Tag as _Tag } from 'antd'
import {
  ArrowLeft,
  LayoutDashboard,
  Plus,
  Search,
  Warehouse,
  PackagePlus,
  Save,
  Send,
} from 'lucide-react'
import type { FormEvent, MouseEvent } from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  generateOutboundPlanFromShipment,
  listOutboundPlans,
  scheduleOutboundPlan,
  type OutboundPlan,
  type OutboundPlanGeneratePayload,
  type OutboundPlanListSummary,
  type OutboundPlanSchedulePayload,
  ShipmentPlan,
  listShipments,
} from '@/api'
import { warehouseOutboundPlanPath, moduleDetailPath } from '@/app/routes'
import { FormSelect, ListPageShell, Metric, PanelTitle, RemoteSelect } from '@/shared/ui'
import { ListEmptyState, ListRefreshError } from '@/shared/ui/ListEmptyState'
import { fetchCustomerSelectOptions, fetchLocationSelectOptions, fetchOutboundPlanSourceOptions, fetchWarehouseSelectOptions, resolveCustomerSelectOption, resolveOutboundPlanSourceOption } from '@/shared/entityOptions'
import { parsePageParam, useUrlQuery } from '@/shared/useUrlQuery'
import { parsePageSizeParam, useTablePagination } from '@/shared/useTablePagination'
import { useFormModal } from '@/shared/useFormModal'
import { showError } from '@/shared/errors'
import {
  outboundPlanStatusOptions,
  outboundPlanTypeOptions,
  outboundPlanSourceTypeOptions,
} from '@/shared/formOptions'
import {
  daysFromTodayInputValue,
  formatDate,
  formatMoney as _formatMoney,
  formatQuantity as _formatQuantity,
  nullableText,
  todayInputValue as _todayInputValue,
  type RoutedDetailPageProps,
  emptyToNull,
  trimDecimal,
} from '@/app/pages/appHelpers'
import { t } from '@/app/appI18n'

type OutboundPlanGenerateFormState = {
  shipment_plan_id: string
  outbound_type: string
  planned_date: string
}

type OutboundPlanScheduleFormState = {
  planned_date: string
  warehouse_id: string
  warehouse_name: string
  location_id: string
  location_name: string
  operator_name: string
}

type _OutboundOrderFormState = {
  plan_id: string
  code: string
  outbound_mode: string
  outbound_at: string
  warehouse_id: string
  warehouse_name: string
  location_id: string
  location_name: string
  operator_name: string
  exception_reason: string
}

type _OutboundOrderApprovalFormState = {
  reviewer_name: string
  approved_at: string
  allow_negative: boolean
}

function initialOutboundPlanGenerateForm(): OutboundPlanGenerateFormState {
  return {
    shipment_plan_id: '',
    outbound_type: 'finished_goods_outbound',
    planned_date: '',
  }
}

function initialOutboundPlanScheduleForm(): OutboundPlanScheduleFormState {
  return {
    planned_date: daysFromTodayInputValue(7),
    warehouse_id: '',
    warehouse_name: '',
    location_id: '',
    location_name: '',
    operator_name: '',
  }
}

function outboundPlanGenerateFormForShipment(
  shipment: ShipmentPlan,
  current: OutboundPlanGenerateFormState,
): OutboundPlanGenerateFormState {
  return {
    ...current,
    shipment_plan_id: shipment.id,
    planned_date: shipment.planned_ship_date,
  }
}

function outboundPlanToScheduleForm(plan: OutboundPlan): OutboundPlanScheduleFormState {
  return {
    planned_date: plan.planned_date,
    warehouse_id: plan.warehouse_id ?? '',
    warehouse_name: plan.warehouse_name ?? '',
    location_id: plan.location_id ?? '',
    location_name: plan.location_name ?? '',
    operator_name: plan.operator_name ?? '',
  }
}

function outboundPlanGeneratePayload(
  form: OutboundPlanGenerateFormState,
): OutboundPlanGeneratePayload {
  return {
    shipment_plan_id: form.shipment_plan_id.trim(),
    outbound_type: form.outbound_type,
    planned_date: emptyToNull(form.planned_date),
  }
}

function outboundPlanSchedulePayload(
  form: OutboundPlanScheduleFormState,
): OutboundPlanSchedulePayload {
  return {
    planned_date: form.planned_date,
    warehouse_id: form.warehouse_id.trim(),
    warehouse_name: form.warehouse_name.trim(),
    location_id: form.location_id.trim(),
    location_name: form.location_name.trim(),
    operator_name: form.operator_name.trim(),
  }
}

function outboundPlanStatusLabel(value: string): string {
  const option = outboundPlanStatusOptions.find((item) => item.value === value)
  return option ? t(option.labelKey) : value
}

function outboundPlanTypeLabel(value: string): string {
  const option = outboundPlanTypeOptions.find((item) => item.value === value)
  return option ? t(option.labelKey) : value
}

function outboundPlanSourceTypeLabel(value: string): string {
  const option = outboundPlanSourceTypeOptions.find((item) => item.value === value)
  return option ? t(option.labelKey) : value
}

function outboundPlanLineStatusLabel(value: string): string {
  if (value === 'pending') return t('warehouse.outboundPlan.detail.lineStatusPending')
  if (value === 'partial') return t('warehouse.outboundPlan.detail.lineStatusPartial')
  if (value === 'completed' || value === 'shipped') {
    return t('warehouse.outboundPlan.detail.lineStatusCompleted')
  }
  if (value === 'cancelled') return t('warehouse.outboundPlan.detail.lineStatusCancelled')
  return value
}

function outboundPlanTotalQuantity(plan: OutboundPlan): number {
  return plan.lines.reduce((sum, line) => sum + Number(line.planned_quantity || 0), 0)
}

export function OutboundPlansPage({ detailId, onNavigate }: RoutedDetailPageProps) {
  const urlQuery = useUrlQuery()
  const appliedUrlSearchRef = useRef(urlQuery.search)
  const [plans, setPlans] = useState<OutboundPlan[]>([])
  const [summary, setSummary] = useState<OutboundPlanListSummary>({
    planned_count: 0,
    scheduled_count: 0,
    total_quantity: '0',
    shipment_source_count: 0,
  })
  const [shipments, setShipments] = useState<ShipmentPlan[]>([])
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null)
  const [search, setSearch] = useState(() => urlQuery.params.get('q') ?? '')
  const [statusFilter, setStatusFilter] = useState(() => urlQuery.params.get('status') ?? '')
  const [typeFilter, setTypeFilter] = useState(() => urlQuery.params.get('type') ?? '')
  const [sourceFilter, setSourceFilter] = useState(() => urlQuery.params.get('source') ?? '')
  const [customerFilter, setCustomerFilter] = useState(() => urlQuery.params.get('customer') ?? '')
  const [sourceIdFilter, setSourceIdFilter] = useState(() => urlQuery.params.get('source_id') ?? '')
  const { page, pageSize, total, setTotal, setPage, setPageSize, changePage, pagination } = useTablePagination(
    parsePageSizeParam(urlQuery.params),
    parsePageParam(urlQuery.params),
  )
  const {
    open: outboundPlanModalOpen,
    form: generateForm,
    setForm: setGenerateForm,
    submitting: generating,
    openWith: openGenerateForm,
    close: closeGenerateForm,
    runSubmit: runGenerateSubmit,
  } = useFormModal(initialOutboundPlanGenerateForm)
  const {
    form: scheduleForm,
    setForm: setScheduleForm,
    submitting: scheduling,
    openWith: openScheduleForm,
    close: closeScheduleForm,
    runSubmit: runScheduleSubmit,
  } = useFormModal(initialOutboundPlanScheduleForm)
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [message, setMessage] = useState('')
  const scheduleLocationReady = Boolean(
    scheduleForm.warehouse_id.trim() && scheduleForm.warehouse_name.trim() &&
    scheduleForm.location_id.trim() && scheduleForm.location_name.trim(),
  )
  const fetchScheduleLocationOptions = useCallback(
    (query: string) => scheduleForm.warehouse_id
      ? fetchLocationSelectOptions(query, scheduleForm.warehouse_id)
      : Promise.resolve([]),
    [scheduleForm.warehouse_id],
  )

  const selectedPlan = useMemo(() => {
    if (detailId) return plans.find((item) => item.id === detailId) ?? null
    return plans.find((item) => item.id === selectedPlanId) ?? plans[0] ?? null
  }, [detailId, plans, selectedPlanId])

  useEffect(() => {
    void loadOutboundPlans()
  }, [])

  useEffect(() => {
    if (appliedUrlSearchRef.current === urlQuery.search) return
    appliedUrlSearchRef.current = urlQuery.search
    const nextFilters = {
      q: urlQuery.params.get('q') ?? '',
      status: urlQuery.params.get('status') ?? '',
      type: urlQuery.params.get('type') ?? '',
      source: urlQuery.params.get('source') ?? '',
      customer: urlQuery.params.get('customer') ?? '',
      sourceId: urlQuery.params.get('source_id') ?? '',
    }
    setSearch(nextFilters.q)
    setStatusFilter(nextFilters.status)
    setTypeFilter(nextFilters.type)
    setSourceFilter(nextFilters.source)
    setCustomerFilter(nextFilters.customer)
    setSourceIdFilter(nextFilters.sourceId)
    const nextPage = parsePageParam(urlQuery.params)
    const nextPageSize = parsePageSizeParam(urlQuery.params)
    setPage(nextPage)
    setPageSize(nextPageSize)
    void loadOutboundPlans(undefined, undefined, nextPage, nextPageSize, nextFilters)
  }, [urlQuery.search])

  useEffect(() => {
    if (!selectedPlan) return
    setGenerateForm((current) => ({
      ...current,
      shipment_plan_id:
        selectedPlan.source_type === 'shipment_plan'
          ? selectedPlan.source_id
          : current.shipment_plan_id,
      outbound_type: selectedPlan.outbound_type,
      planned_date: selectedPlan.planned_date,
    }))
    setScheduleForm(outboundPlanToScheduleForm(selectedPlan))
  }, [selectedPlan?.id])

  useEffect(() => {
    if (detailId && plans.length > 0 && !plans.some((item) => item.id === detailId)) {
      onNavigate(warehouseOutboundPlanPath)
    }
  }, [detailId, onNavigate, plans])

  async function loadOutboundPlans(
    preferredPlanId?: string,
    preferredPlan?: OutboundPlan,
    pageOverride?: number,
    pageSizeOverride?: number,
    filtersOverride?: {
      q: string
      status: string
      type: string
      source: string
      customer: string
      sourceId: string
    },
  ) {
    const resolvedPage = pageOverride ?? page
    const resolvedPageSize = pageSizeOverride ?? pageSize
    const resolvedQ = filtersOverride?.q ?? search
    const resolvedStatus = filtersOverride?.status ?? statusFilter
    const resolvedType = filtersOverride?.type ?? typeFilter
    const resolvedSource = filtersOverride?.source ?? sourceFilter
    const resolvedCustomer = filtersOverride?.customer ?? customerFilter
    const resolvedSourceId = filtersOverride?.sourceId ?? sourceIdFilter
    setLoading(true)
    setLoadError(false)
    try {
      const [planResult, shipmentOptions] = await Promise.all([
        listOutboundPlans({
          q: preferredPlan?.code ?? (resolvedQ.trim() || undefined),
          status: resolvedStatus || undefined,
          outbound_type: resolvedType || undefined,
          source_type: resolvedSource || undefined,
          customer_id: resolvedCustomer.trim() || undefined,
          source_id: resolvedSourceId.trim() || undefined,
          limit: resolvedPageSize,
          offset: (resolvedPage - 1) * resolvedPageSize,
        }).catch((caught) => {
          setLoadError(true)
          throw caught
        }),
        loadOutboundShipmentOptions(),
      ])
      setTotal(planResult.total)
      setSummary(planResult.summary)
      if (planResult.items.length === 0 && resolvedPage > 1) {
        const prevPage = resolvedPage - 1
        setPage(prevPage)
        appliedUrlSearchRef.current = urlQuery.update({
          page: prevPage === 1 ? null : prevPage,
        })
        await loadOutboundPlans(
          preferredPlanId,
          preferredPlan,
          prevPage,
          resolvedPageSize,
          filtersOverride,
        )
        return
      }
      const nextPlans = preferredPlan
        ? [preferredPlan, ...planResult.items.filter((item) => item.id !== preferredPlan.id)]
        : planResult.items
      const nextPlanId =
        preferredPlanId ??
        (nextPlans.some((item) => item.id === selectedPlanId) ? selectedPlanId : null) ??
        nextPlans[0]?.id ??
        null
      setPlans(nextPlans)
      setShipments(shipmentOptions)
      setSelectedPlanId(nextPlanId)
      if (!nextPlanId && shipmentOptions[0]) {
        setGenerateForm((current) =>
          outboundPlanGenerateFormForShipment(shipmentOptions[0], current),
        )
      }
    } catch (caught) {
      showError(caught, t('warehouse.outboundPlan.list.loadFailed'))
    } finally {
      setLoading(false)
    }
  }

  async function loadOutboundShipmentOptions(): Promise<ShipmentPlan[]> {
    const [approvedShipments, recentShipments] = await Promise.all([
      listShipments({ approval_status: 'approved' }),
      listShipments({}),
    ])
    const shipmentById = new Map<string, ShipmentPlan>()
    for (const shipment of [...approvedShipments.items, ...recentShipments.items]) {
      if (shipment.approval_status === 'approved') shipmentById.set(shipment.id, shipment)
    }
    return [...shipmentById.values()]
  }

  function handleOutboundShipmentChange(shipmentId: string) {
    const shipment = shipments.find((item) => item.id === shipmentId)
    setGenerateForm((current) =>
      shipment
        ? outboundPlanGenerateFormForShipment(shipment, current)
        : { ...current, shipment_plan_id: shipmentId },
    )
  }

  function upsertOutboundPlan(plan: OutboundPlan) {
    setPlans((current) => {
      const exists = current.some((item) => item.id === plan.id)
      return exists
        ? current.map((item) => (item.id === plan.id ? plan : item))
        : [plan, ...current]
    })
    setSelectedPlanId(plan.id)
  }

  function openOutboundPlanDetail(plan: OutboundPlan) {
    setSelectedPlanId(plan.id)
    onNavigate(listDetailUrl(moduleDetailPath(warehouseOutboundPlanPath, plan.id), warehouseOutboundPlanPath))
  }

  function openOutboundPlanModal() {
    openGenerateForm({
      shipment_plan_id:
        selectedPlan && selectedPlan.source_type === 'shipment_plan' ? selectedPlan.source_id : '',
      outbound_type: selectedPlan?.outbound_type ?? 'finished_goods_outbound',
      planned_date: selectedPlan?.planned_date ?? '',
    })
    openScheduleForm(
      selectedPlan ? outboundPlanToScheduleForm(selectedPlan) : initialOutboundPlanScheduleForm(),
    )
  }

  function closeOutboundPlanModal() {
    closeGenerateForm()
    closeScheduleForm()
  }

  function stopAndOpenOutboundPlanDetail(event: MouseEvent<HTMLElement>, plan: OutboundPlan) {
    event.stopPropagation()
    openOutboundPlanDetail(plan)
  }

  function clearFilters() {
    setSearch('')
    setStatusFilter('')
    setTypeFilter('')
    setSourceFilter('')
    setCustomerFilter('')
    setSourceIdFilter('')
    setPage(1)
    appliedUrlSearchRef.current = urlQuery.update({
      q: null,
      status: null,
      type: null,
      source: null,
      customer: null,
      source_id: null,
      page: null,
    })
    void loadOutboundPlans(undefined, undefined, 1, pageSize, {
      q: '',
      status: '',
      type: '',
      source: '',
      customer: '',
      sourceId: '',
    })
  }

  async function generateOutboundPlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    await runGenerateSubmit(
      async () => {
        const plan = await generateOutboundPlanFromShipment(outboundPlanGeneratePayload(generateForm))
        const nextFilters = {
          q: plan.source_code,
          status: '',
          type: plan.outbound_type,
          source: plan.source_type,
          customer: plan.customer_id ?? '',
          sourceId: plan.source_id,
        }
        setSearch(nextFilters.q)
        setStatusFilter(nextFilters.status)
        setTypeFilter(nextFilters.type)
        setSourceFilter(nextFilters.source)
        setCustomerFilter(nextFilters.customer)
        setSourceIdFilter(nextFilters.sourceId)
        setPage(1)
        appliedUrlSearchRef.current = urlQuery.update({
          q: nextFilters.q || null,
          status: null,
          type: nextFilters.type || null,
          source: nextFilters.source || null,
          customer: nextFilters.customer || null,
          source_id: nextFilters.sourceId || null,
          page: null,
        })
        upsertOutboundPlan(plan)
        closeOutboundPlanModal()
        await loadOutboundPlans(plan.id, plan, 1, pageSize, nextFilters)
        setMessage(t('warehouse.outboundPlan.message.generated', { code: plan.code }))
      },
      (caught) => showError(caught, t('warehouse.outboundPlan.message.generateFailed')),
    )
  }

  async function scheduleSelectedOutboundPlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedPlan || !scheduleLocationReady) return
    setMessage('')
    await runScheduleSubmit(
      async () => {
        const plan = await scheduleOutboundPlan(
          selectedPlan.id,
          outboundPlanSchedulePayload(scheduleForm),
        )
        upsertOutboundPlan(plan)
        closeOutboundPlanModal()
        await loadOutboundPlans(plan.id, plan)
        setMessage(
          t('warehouse.outboundPlan.message.scheduled', {
            warehouse: plan.warehouse_name ?? '',
            location: plan.location_name ?? '',
          }),
        )
      },
      (caught) => showError(caught, t('warehouse.outboundPlan.message.scheduleFailed')),
    )
  }

  const plannedCount = summary.planned_count
  const scheduledCount = summary.scheduled_count
  const totalQuantity = Number(summary.total_quantity || 0)
  const shipmentSourceCount = summary.shipment_source_count

  return (
    <section className="outbound-plan-page">
      <div className="summary-strip" aria-label={t('warehouse.outboundPlan.metric.overviewAria')}>
        <Metric label={t('warehouse.outboundPlan.metric.planCount')} value={total} />
        <Metric
          label={t('warehouse.outboundPlan.metric.plannedCount')}
          value={plannedCount}
          intent={plannedCount > 0 ? 'warning' : 'normal'}
        />
        <Metric label={t('warehouse.outboundPlan.metric.scheduledCount')} value={scheduledCount} />
        <Metric
          label={t('warehouse.outboundPlan.metric.pendingQuantity')}
          value={totalQuantity.toFixed(2)}
        />
        <Metric
          label={t('warehouse.outboundPlan.metric.shipmentSourceCount')}
          value={shipmentSourceCount}
        />
      </div>

      {message ? (
        <Alert className="workspace-alert" title={message} type="success" showIcon />
      ) : null}

      <section className="business-grid outbound-plan-grid">
        {!detailId ? (
          <ListPageShell
            className="product-list-panel"
            icon={<Search size={18} />}
            title={t('warehouse.outboundPlan.list.title')}
            toolbar={<form
              className="inline-filters"
                onSubmit={(event) => {
                  event.preventDefault()
                  const nextFilters = {
                    q: search,
                    status: statusFilter,
                    type: typeFilter,
                    source: sourceFilter,
                    customer: customerFilter,
                    sourceId: sourceIdFilter,
                  }
                  setPage(1)
                  appliedUrlSearchRef.current = urlQuery.update({
                    q: nextFilters.q || null,
                    status: nextFilters.status || null,
                    type: nextFilters.type || null,
                    source: nextFilters.source || null,
                    customer: nextFilters.customer || null,
                    source_id: nextFilters.sourceId || null,
                    page: null,
                  })
                  void loadOutboundPlans(undefined, undefined, 1, pageSize, nextFilters)
                }}
              >
                <label>
                  {t('warehouse.outboundPlan.list.searchLabel')}
                  <Input
                    value={search}
                    placeholder={t('warehouse.outboundPlan.list.searchPlaceholder')}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                </label>
                <label htmlFor="outbound-status-filter">
                  {t('warehouse.outboundPlan.list.statusFilter')}
                  <FormSelect
                    id="outbound-status-filter"
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value)}
                  >
                    <option value="">{t('warehouse.outboundPlan.list.allStatuses')}</option>
                    {outboundPlanStatusOptions.map((item) => (
                      <option key={item.value} value={item.value}>
                        {t(item.labelKey)}
                      </option>
                    ))}
                  </FormSelect>
                </label>
                <label htmlFor="outbound-type-filter">
                  {t('warehouse.outboundPlan.list.typeFilter')}
                  <FormSelect
                    id="outbound-type-filter"
                    value={typeFilter}
                    onChange={(event) => setTypeFilter(event.target.value)}
                  >
                    <option value="">{t('warehouse.outboundPlan.list.allTypes')}</option>
                    {outboundPlanTypeOptions.map((item) => (
                      <option key={item.value} value={item.value}>
                        {t(item.labelKey)}
                      </option>
                    ))}
                  </FormSelect>
                </label>
                <label htmlFor="outbound-source-filter">
                  {t('warehouse.outboundPlan.list.sourceTypeFilter')}
                  <FormSelect
                    id="outbound-source-filter"
                    value={sourceFilter}
                    onChange={(event) => setSourceFilter(event.target.value)}
                  >
                    <option value="">{t('warehouse.outboundPlan.list.allSourceTypes')}</option>
                    {outboundPlanSourceTypeOptions.map((item) => (
                      <option key={item.value} value={item.value}>
                        {t(item.labelKey)}
                      </option>
                    ))}
                  </FormSelect>
                </label>
                <label>
                  {t('warehouse.outboundPlan.list.customerFilter')}
                  <RemoteSelect
                    ariaLabel={t('warehouse.outboundPlan.list.customerFilter')}
                    fetchOptions={fetchCustomerSelectOptions}
                    resolveOption={resolveCustomerSelectOption}
                    value={customerFilter}
                    placeholder={t('warehouse.outboundPlan.list.customerFilterPlaceholder')}
                    onChange={setCustomerFilter}
                  />
                </label>
                <label>
                  {t('warehouse.outboundPlan.list.sourceIdFilter')}
                  <RemoteSelect
                    ariaLabel={t('warehouse.outboundPlan.list.sourceIdFilter')}
                    fetchOptions={fetchOutboundPlanSourceOptions}
                    resolveOption={resolveOutboundPlanSourceOption}
                    value={sourceIdFilter}
                    placeholder={t('warehouse.outboundPlan.list.sourceIdFilterPlaceholder')}
                    onChange={setSourceIdFilter}
                  />
                </label>
                <div className="filter-actions">
                  <Button htmlType="submit" icon={<Search size={16} />}>
                    {t('warehouse.outboundPlan.list.query')}
                  </Button>
                  <Button
                    htmlType="button"
                    type="primary"
                    icon={<Plus size={16} />}
                    onClick={openOutboundPlanModal}
                  >
                    {t('warehouse.outboundPlan.list.generateSchedule')}
                  </Button>
                </div>
              </form>}
            >

            <ListRefreshError
              error={loadError}
              hasData={plans.length > 0}
              onRetry={() => void loadOutboundPlans()}
            />
            <Table<OutboundPlan>
              scroll={{ x: 1100 }}
              locale={{
                emptyText: (
                  <ListEmptyState
                    emptyTitle={t('common.empty.noDataTitle')}
                    error={loadError}
                    filtered={
                      Boolean(search.trim()) ||
                      Boolean(statusFilter) ||
                      Boolean(typeFilter) ||
                      Boolean(sourceFilter) ||
                      Boolean(customerFilter.trim()) ||
                      Boolean(sourceIdFilter.trim())
                    }
                    onClearFilters={clearFilters}
                    onRetry={() => void loadOutboundPlans()}
                  />
                ),
              }}
              columns={[
                {
                  title: t('warehouse.outboundPlan.field.code'),
                  dataIndex: 'code',
                  render: (value: string, record: OutboundPlan) => (
                    <button
                      className="row-button"
                      type="button"
                      onClick={(event) => stopAndOpenOutboundPlanDetail(event, record)}
                    >
                      {value}
                    </button>
                  ),
                },
                {
                  title: t('warehouse.outboundPlan.field.status'),
                  dataIndex: 'status',
                  render: outboundPlanStatusLabel,
                },
                {
                  title: t('warehouse.outboundPlan.field.type'),
                  dataIndex: 'outbound_type',
                  render: outboundPlanTypeLabel,
                },
                { title: t('warehouse.outboundPlan.field.sourceCode'), dataIndex: 'source_code' },
                {
                  title: t('warehouse.outboundPlan.field.customer'),
                  dataIndex: 'customer_name',
                  render: nullableText,
                },
                {
                  title: t('warehouse.outboundPlan.field.plannedDate'),
                  dataIndex: 'planned_date',
                  render: formatDate,
                },
                {
                  title: t('warehouse.outboundPlan.field.quantity'),
                  dataIndex: 'lines',
                  render: (_, plan) => outboundPlanTotalQuantity(plan).toFixed(2),
                },
                {
                  title: t('warehouse.outboundPlan.field.entry'),
                  key: 'detail',
                  width: 110,
                  render: (_: unknown, record: OutboundPlan) => (
                    <Button
                      size="small"
                      onClick={(event) => stopAndOpenOutboundPlanDetail(event, record)}
                    >
                      {t('warehouse.outboundPlan.action.viewDetail')}
                    </Button>
                  ),
                },
              ]}
              dataSource={plans}
              loading={loading}
              pagination={{
                ...pagination,
                onChange: (nextPage, nextPageSize) => {
                  const next = changePage(nextPage, nextPageSize)
                  appliedUrlSearchRef.current = urlQuery.update({
                    page: next.page === 1 ? null : next.page,
                    page_size: next.pageSize === 50 ? null : next.pageSize,
                  })
                  void loadOutboundPlans(undefined, undefined, next.page, next.pageSize)
                },
              }}
              rowClassName={(record) => (record.id === selectedPlan?.id ? 'selected-row' : '')}
              rowKey="id"
              size="small"
              onRow={(record) => ({
                onClick: () => setSelectedPlanId(record.id),
              })}
            />
          </ListPageShell>
        ) : null}

        <Modal
          destroyOnHidden
          centered
          footer={null}
          open={outboundPlanModalOpen}
          title={t('warehouse.outboundPlan.form.modalTitle')}
          width={980}
          onCancel={closeOutboundPlanModal}
        >
          <div className="workflow-modal-content entity-modal-form">
            <PanelTitle
              icon={<Warehouse size={18} />}
              title={t('warehouse.outboundPlan.form.sectionTitle')}
            />
            <form className="record-form" onSubmit={generateOutboundPlan}>
              <div className="form-divider">{t('warehouse.outboundPlan.form.fromShipment')}</div>
              <label className="warehouse-source-field" htmlFor="outbound-plan-shipment-id">
                {t('warehouse.outboundPlan.field.shipmentPlan')}
                <Select<string>
                  id="outbound-plan-shipment-id"
                  aria-required
                  classNames={{ popup: { root: 'warehouse-source-popup' } }}
                  value={generateForm.shipment_plan_id}
                  onChange={handleOutboundShipmentChange}
                  options={[
                    { value: '', label: t('warehouse.outboundPlan.form.selectApprovedShipment') },
                    ...shipments.map((shipment) => ({
                      value: shipment.id,
                      label: `${shipment.code} / ${shipment.customer_name ?? t('warehouse.outboundPlan.detail.customerNotSet')} / ${formatDate(shipment.planned_ship_date)}`,
                    })),
                  ]}
                />
              </label>
              <div className="form-pair two">
                <label htmlFor="outbound-plan-type">
                  {t('warehouse.outboundPlan.field.outboundType')}
                  <FormSelect
                    id="outbound-plan-type"
                    value={generateForm.outbound_type}
                    onChange={(event) =>
                      setGenerateForm({ ...generateForm, outbound_type: event.target.value })
                    }
                  >
                    {outboundPlanTypeOptions.map((item) => (
                      <option key={item.value} value={item.value}>
                        {t(item.labelKey)}
                      </option>
                    ))}
                  </FormSelect>
                </label>
                <label htmlFor="outbound-plan-date">
                  {t('warehouse.outboundPlan.field.plannedDate')}
                  <Input
                    id="outbound-plan-date"
                    type="date"
                    value={generateForm.planned_date}
                    onChange={(event) =>
                      setGenerateForm({ ...generateForm, planned_date: event.target.value })
                    }
                  />
                </label>
              </div>
              <Button
                disabled={!generateForm.shipment_plan_id}
                htmlType="submit"
                icon={<PackagePlus size={16} />}
                loading={generating}
              >
                {t('warehouse.outboundPlan.action.generate')}
              </Button>
            </form>

            <form
              className="record-form accessory-form generation-form"
              onSubmit={scheduleSelectedOutboundPlan}
            >
              <div className="form-divider">{t('warehouse.outboundPlan.form.scheduleSection')}</div>
              <label htmlFor="outbound-schedule-date">
                <span>{t('warehouse.outboundPlan.field.plannedDate')}<RequiredMark /></span>
                <RequiredInput
                  id="outbound-schedule-date"
                  type="date"
                  value={scheduleForm.planned_date}
                  onInput={(event) =>
                    setScheduleForm({ ...scheduleForm, planned_date: event.currentTarget.value })
                  }
                />
              </label>
              <div className="form-pair two">
                <label htmlFor="outbound-warehouse-id">
                  {t('warehouse.outboundPlan.field.warehouse')}
                  <RemoteSelect
                    id="outbound-warehouse-id"
                    allowClear
                    ariaLabel={t('warehouse.outboundPlan.field.warehouse')}
                    fetchOptions={fetchWarehouseSelectOptions}
                    initialOption={
                      scheduleForm.warehouse_id
                        ? {
                            value: scheduleForm.warehouse_id,
                            label: scheduleForm.warehouse_name || scheduleForm.warehouse_id,
                          }
                        : undefined
                    }
                    placeholder={t('warehouse.outboundPlan.field.warehousePlaceholder')}
                    required
                    value={scheduleForm.warehouse_id}
                    onChange={(warehouseId, option) =>
                      setScheduleForm((current) => ({
                        ...current,
                        warehouse_id: warehouseId,
                        warehouse_name: option?.label ?? '',
                        location_id: warehouseId && warehouseId === current.warehouse_id ? current.location_id : '',
                        location_name: warehouseId && warehouseId === current.warehouse_id ? current.location_name : '',
                      }))
                    }
                  />
                </label>
                <label htmlFor="outbound-location-id">
                  {t('warehouse.outboundPlan.field.location')}
                  <RemoteSelect
                    id="outbound-location-id"
                    allowClear
                    ariaLabel={t('warehouse.outboundPlan.field.location')}
                    fetchOptions={fetchScheduleLocationOptions}
                    disabled={!scheduleForm.warehouse_id}
                    initialOption={
                      scheduleForm.location_id
                        ? {
                            value: scheduleForm.location_id,
                            label: scheduleForm.location_name || scheduleForm.location_id,
                            description: scheduleForm.warehouse_name,
                          }
                        : undefined
                    }
                    placeholder={t('warehouse.outboundPlan.field.locationPlaceholder')}
                    required
                    value={scheduleForm.location_id}
                    onChange={(locationId, option) =>
                      setScheduleForm({
                        ...scheduleForm,
                        location_id: locationId,
                        location_name: option?.label ?? '',
                      })
                    }
                  />
                </label>
              </div>
              <p className="field-hint">{t('warehouse.common.locationSelectionHint')}</p>
              <label htmlFor="outbound-operator-name">
                <span>{t('warehouse.outboundPlan.field.operator')}<RequiredMark /></span>
                <RequiredInput
                  id="outbound-operator-name"
                  value={scheduleForm.operator_name}
                  onChange={(event) =>
                    setScheduleForm({ ...scheduleForm, operator_name: event.target.value })
                  }
                />
              </label>
              <Button
                disabled={!selectedPlan || !scheduleLocationReady}
                htmlType="submit"
                icon={<Save size={16} />}
                loading={scheduling}
                type="primary"
              >
                {t('warehouse.outboundPlan.action.saveSchedule')}
              </Button>
            </form>
          </div>
        </Modal>

        {detailId ? (
          <section className="workspace-panel detail-panel product-detail-panel">
            <div className="panel-heading toolbar-heading">
              <PanelTitle
                icon={<LayoutDashboard size={18} />}
                title={t('warehouse.outboundPlan.detail.title')}
              />
              <Button
                icon={<ArrowLeft size={16} />}
                onClick={() => onNavigate(detailListUrl(warehouseOutboundPlanPath))}
              >
                {t('warehouse.outboundPlan.action.backToList')}
              </Button>
            </div>
            {selectedPlan ? (
              <>
                <dl className="detail-list">
                  <div>
                    <dt>{t('warehouse.outboundPlan.field.code')}</dt>
                    <dd>{selectedPlan.code}</dd>
                  </div>
                  <div>
                    <dt>{t('warehouse.outboundPlan.field.sourceDocument')}</dt>
                    <dd>
                      {outboundPlanSourceTypeLabel(selectedPlan.source_type)} /{' '}
                      {selectedPlan.source_code}
                    </dd>
                  </div>
                  <div>
                    <dt>{t('warehouse.outboundPlan.field.customer')}</dt>
                    <dd>
                      {selectedPlan.customer_name ??
                        t('warehouse.outboundPlan.detail.customerNotSet')}
                    </dd>
                  </div>
                  <div>
                    <dt>{t('warehouse.outboundPlan.field.outboundType')}</dt>
                    <dd>{outboundPlanTypeLabel(selectedPlan.outbound_type)}</dd>
                  </div>
                  <div>
                    <dt>{t('warehouse.outboundPlan.field.planStatus')}</dt>
                    <dd>{outboundPlanStatusLabel(selectedPlan.status)}</dd>
                  </div>
                  <div>
                    <dt>{t('warehouse.outboundPlan.field.plannedDate')}</dt>
                    <dd>{formatDate(selectedPlan.planned_date)}</dd>
                  </div>
                  <div>
                    <dt>{t('warehouse.outboundPlan.field.location')}</dt>
                    <dd>
                      {selectedPlan.warehouse_name ?? t('warehouse.outboundPlan.detail.unassigned')}{' '}
                      /{' '}
                      {selectedPlan.location_name ?? t('warehouse.outboundPlan.detail.unassigned')}
                    </dd>
                  </div>
                </dl>

                <div className="accessory-heading">
                  <strong>
                    {selectedPlan.status === 'closed'
                      ? t('warehouse.outboundPlan.detail.linesTitleClosed')
                      : t('warehouse.outboundPlan.detail.linesTitle')}
                  </strong>
                  <span>
                    {t('warehouse.outboundPlan.detail.lineCount', {
                      count: selectedPlan.lines.length,
                    })}
                  </span>
                </div>
                <div className="table-scroll" role="region" aria-label={t('warehouse.outboundPlan.detail.linesTitle')}>
                  <table className="data-table compact-table" style={{ minWidth: 680 }}>
                    <thead>
                      <tr>
                        <th>{t('warehouse.outboundPlan.field.product')}</th>
                        <th>{t('warehouse.outboundPlan.field.specification')}</th>
                        <th>{t('warehouse.outboundPlan.field.plannedQuantity')}</th>
                        <th>{t('warehouse.outboundPlan.field.outboundQuantity')}</th>
                        <th>{t('warehouse.outboundPlan.field.status')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedPlan.lines.map((line) => (
                        <tr key={line.id}>
                          <td>
                            {line.product_code ?? '-'} {line.product_name}
                          </td>
                          <td>{line.specification ?? line.model ?? t('common.notSet')}</td>
                          <td>
                            {trimDecimal(line.planned_quantity)} {line.unit}
                          </td>
                          <td>
                            {trimDecimal(line.outbound_quantity)} {line.unit}
                          </td>
                          <td>{outboundPlanLineStatusLabel(line.status)}</td>
                        </tr>
                      ))}
                      {selectedPlan.lines.length === 0 ? (
                        <tr>
                          <td className="empty-cell" colSpan={5}>
                            {t('warehouse.outboundPlan.detail.noLines')}
                          </td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <div className="module-state panel-empty-state">
                <Send size={28} />
                <strong>{t('warehouse.outboundPlan.detail.emptyTitle')}</strong>
                <span>{t('warehouse.outboundPlan.detail.emptyDescription')}</span>
              </div>
            )}
          </section>
        ) : null}
      </section>
    </section>
  )
}
