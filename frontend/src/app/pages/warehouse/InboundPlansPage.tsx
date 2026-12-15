import { RequiredInput } from '@/shared/ui/RequiredInput'
import { RequiredMark } from '@/shared/ui/FieldFeedback'
import { detailListUrl } from '@/shared/listDetailNavigation'
import { listDetailUrl } from '@/shared/listDetailNavigation'
import { Alert, Button, Input, Modal, Skeleton as _Skeleton, Table, Tag as _Tag } from 'antd'
import {
  ArrowLeft,
  LayoutDashboard,
  Plus,
  Search,
  Warehouse,
  PackagePlus,
  Save,
} from 'lucide-react'
import type { FormEvent, MouseEvent } from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  generateInboundPlanFromPurchaseContract,
  listInboundPlans,
  listPurchaseContracts,
  scheduleInboundPlan,
  type InboundPlan,
  type InboundPlanGeneratePayload,
  type InboundPlanListSummary,
  type InboundPlanSchedulePayload,
} from '@/api'
import { warehouseInboundPlanPath, moduleDetailPath } from '@/app/routes'
import { FormSelect, ListPageShell, Metric, PanelTitle, RemoteSelect } from '@/shared/ui'
import { ListEmptyState, ListRefreshError } from '@/shared/ui/ListEmptyState'
import { fetchLocationSelectOptions, fetchSupplierSelectOptions, fetchWarehouseSelectOptions, resolvePurchaseContractOption } from '@/shared/entityOptions'
import { parsePageParam, useUrlQuery } from '@/shared/useUrlQuery'
import { parsePageSizeParam, useTablePagination } from '@/shared/useTablePagination'
import { useFormModal } from '@/shared/useFormModal'
import { showError } from '@/shared/errors'
import { inboundPlanStatusOptions, inboundPlanTypeOptions } from '@/shared/formOptions'
import {
  daysFromTodayInputValue,
  formatDate,
  formatMoney as _formatMoney,
  formatQuantity as _formatQuantity,
  nullableText as _nullableText,
  todayInputValue as _todayInputValue,
  type RoutedDetailPageProps,
  emptyToNull,
} from '@/app/pages/appHelpers'
import { t } from '@/app/appI18n'

type InboundPlanGenerateFormState = {
  purchase_contract_id: string
  inbound_type: string
  planned_date: string
}

type InboundPlanScheduleFormState = {
  planned_date: string
  warehouse_id: string
  warehouse_name: string
  location_id: string
  location_name: string
  operator_name: string
}

type _InboundOrderFormState = {
  plan_id: string
  code: string
  inbound_mode: string
  inbound_at: string
  warehouse_id: string
  warehouse_name: string
  location_id: string
  location_name: string
  operator_name: string
}

type _InboundOrderApprovalFormState = {
  reviewer_name: string
  approved_at: string
}

function initialInboundPlanGenerateForm(): InboundPlanGenerateFormState {
  return {
    purchase_contract_id: '',
    inbound_type: 'purchase_inbound',
    planned_date: '',
  }
}

function initialInboundPlanScheduleForm(): InboundPlanScheduleFormState {
  return {
    planned_date: daysFromTodayInputValue(7),
    warehouse_id: '',
    warehouse_name: '',
    location_id: '',
    location_name: '',
    operator_name: '',
  }
}

function inboundPlanToScheduleForm(plan: InboundPlan): InboundPlanScheduleFormState {
  return {
    planned_date: plan.planned_date,
    warehouse_id: plan.warehouse_id ?? '',
    warehouse_name: plan.warehouse_name ?? '',
    location_id: plan.location_id ?? '',
    location_name: plan.location_name ?? '',
    operator_name: plan.operator_name ?? '',
  }
}

function inboundPlanGeneratePayload(
  form: InboundPlanGenerateFormState,
): InboundPlanGeneratePayload {
  return {
    purchase_contract_id: form.purchase_contract_id.trim(),
    inbound_type: form.inbound_type,
    planned_date: emptyToNull(form.planned_date),
  }
}

function inboundPlanSchedulePayload(
  form: InboundPlanScheduleFormState,
): InboundPlanSchedulePayload {
  return {
    planned_date: form.planned_date,
    warehouse_id: form.warehouse_id.trim(),
    warehouse_name: form.warehouse_name.trim(),
    location_id: form.location_id.trim(),
    location_name: form.location_name.trim(),
    operator_name: form.operator_name.trim(),
  }
}

function inboundPlanTypeLabel(value: string): string {
  const option = inboundPlanTypeOptions.find((item) => item.value === value)
  return option ? t(option.labelKey) : value
}

function inboundPlanStatusLabel(value: string): string {
  const option = inboundPlanStatusOptions.find((item) => item.value === value)
  return option ? t(option.labelKey) : value
}

function inboundPlanLineStatusLabel(value: string): string {
  if (value === 'pending') return t('warehouse.inboundPlan.detail.lineStatusPending')
  if (value === 'partial') return t('warehouse.inboundPlan.detail.lineStatusPartial')
  if (value === 'completed' || value === 'closed') {
    return t('warehouse.inboundPlan.detail.lineStatusCompleted')
  }
  if (value === 'cancelled') return t('warehouse.inboundPlan.detail.lineStatusCancelled')
  return value
}

function inboundPlanTotalQuantity(plan: InboundPlan): number {
  return plan.lines.reduce((sum, line) => sum + Number(line.planned_quantity || 0), 0)
}

function trimDecimal(value: string): string {
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) return value
  return Number.isInteger(numeric) ? String(numeric) : String(numeric)
}

export function InboundPlansPage({ detailId, onNavigate }: RoutedDetailPageProps) {
  const urlQuery = useUrlQuery()
  const appliedUrlSearchRef = useRef(urlQuery.search)
  const [plans, setPlans] = useState<InboundPlan[]>([])
  const [summary, setSummary] = useState<InboundPlanListSummary>({
    planned_count: 0,
    scheduled_count: 0,
    total_quantity: '0',
    type_count: 0,
  })
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null)
  const [search, setSearch] = useState(() => urlQuery.params.get('q') ?? '')
  const [statusFilter, setStatusFilter] = useState(() => urlQuery.params.get('status') ?? '')
  const [typeFilter, setTypeFilter] = useState(() => urlQuery.params.get('type') ?? '')
  const [supplierFilter, setSupplierFilter] = useState(() => urlQuery.params.get('supplier') ?? '')
  const [contractFilter, setContractFilter] = useState(() => urlQuery.params.get('contract') ?? '')
  const { page, pageSize, total, setTotal, setPage, setPageSize, changePage, pagination } = useTablePagination(
    parsePageSizeParam(urlQuery.params),
    parsePageParam(urlQuery.params),
  )
  const {
    open: inboundPlanModalOpen,
    form: generateForm,
    setForm: setGenerateForm,
    submitting: generating,
    openWith: openGenerateForm,
    close: closeGenerateForm,
    runSubmit: runGenerateSubmit,
  } = useFormModal(initialInboundPlanGenerateForm)
  const {
    form: scheduleForm,
    setForm: setScheduleForm,
    submitting: scheduling,
    openWith: openScheduleForm,
    close: closeScheduleForm,
    runSubmit: runScheduleSubmit,
  } = useFormModal(initialInboundPlanScheduleForm)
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

  const fetchPurchaseContractOptions = useCallback(async (query: string) => {
    const result = await listPurchaseContracts({
      q: query.trim() || undefined,
      approval_status: 'approved',
    })
    return result.items.slice(0, 20).map((contract) => ({
      value: contract.id,
      label: `${contract.code} / ${contract.supplier_name}`,
      description: t('warehouse.inboundPlan.form.contractOptionDescription', {
        signed: formatDate(contract.contract_date),
        delivery: formatDate(contract.delivery_date),
      }),
    }))
  }, [])

  const selectedPlan = useMemo(() => {
    if (detailId) return plans.find((item) => item.id === detailId) ?? null
    return plans.find((item) => item.id === selectedPlanId) ?? plans[0] ?? null
  }, [detailId, plans, selectedPlanId])

  useEffect(() => {
    void loadInboundPlans()
  }, [])

  useEffect(() => {
    if (appliedUrlSearchRef.current === urlQuery.search) return
    appliedUrlSearchRef.current = urlQuery.search
    const nextFilters = {
      q: urlQuery.params.get('q') ?? '',
      status: urlQuery.params.get('status') ?? '',
      type: urlQuery.params.get('type') ?? '',
      supplier: urlQuery.params.get('supplier') ?? '',
      contract: urlQuery.params.get('contract') ?? '',
    }
    setSearch(nextFilters.q)
    setStatusFilter(nextFilters.status)
    setTypeFilter(nextFilters.type)
    setSupplierFilter(nextFilters.supplier)
    setContractFilter(nextFilters.contract)
    const nextPage = parsePageParam(urlQuery.params)
    const nextPageSize = parsePageSizeParam(urlQuery.params)
    setPage(nextPage)
    setPageSize(nextPageSize)
    void loadInboundPlans(undefined, nextPage, nextPageSize, nextFilters)
  }, [urlQuery.search])

  useEffect(() => {
    if (!selectedPlan) return
    setGenerateForm((current) => ({
      ...current,
      purchase_contract_id: selectedPlan.purchase_contract_id,
      inbound_type: selectedPlan.inbound_type,
      planned_date: selectedPlan.planned_date,
    }))
    setScheduleForm(inboundPlanToScheduleForm(selectedPlan))
  }, [selectedPlan?.id])

  useEffect(() => {
    if (detailId && plans.length > 0 && !plans.some((item) => item.id === detailId)) {
      onNavigate(warehouseInboundPlanPath)
    }
  }, [detailId, onNavigate, plans])

  function openInboundPlanDetail(plan: InboundPlan) {
    setSelectedPlanId(plan.id)
    onNavigate(listDetailUrl(moduleDetailPath(warehouseInboundPlanPath, plan.id), warehouseInboundPlanPath))
  }

  function openInboundPlanModal() {
    openGenerateForm(
      selectedPlan
        ? {
            ...initialInboundPlanGenerateForm(),
            purchase_contract_id: selectedPlan.purchase_contract_id,
            inbound_type: selectedPlan.inbound_type,
            planned_date: selectedPlan.planned_date,
          }
        : initialInboundPlanGenerateForm(),
    )
    openScheduleForm(
      selectedPlan ? inboundPlanToScheduleForm(selectedPlan) : initialInboundPlanScheduleForm(),
    )
  }

  function closeInboundPlanModal() {
    closeGenerateForm()
    closeScheduleForm()
  }

  function stopAndOpenInboundPlanDetail(event: MouseEvent<HTMLElement>, plan: InboundPlan) {
    event.stopPropagation()
    openInboundPlanDetail(plan)
  }

  async function loadInboundPlans(
    preferredPlanId?: string,
    pageOverride?: number,
    pageSizeOverride?: number,
    filtersOverride?: { q: string; status: string; type: string; supplier: string; contract: string },
  ) {
    const resolvedPage = pageOverride ?? page
    const resolvedPageSize = pageSizeOverride ?? pageSize
    const resolvedQ = filtersOverride?.q ?? search
    const resolvedStatus = filtersOverride?.status ?? statusFilter
    const resolvedType = filtersOverride?.type ?? typeFilter
    const resolvedSupplier = filtersOverride?.supplier ?? supplierFilter
    const resolvedContract = filtersOverride?.contract ?? contractFilter
    setLoading(true)
    setLoadError(false)
    try {
      const result = await listInboundPlans({
        q: resolvedQ.trim() || undefined,
        status: resolvedStatus || undefined,
        inbound_type: resolvedType || undefined,
        supplier_id: resolvedSupplier.trim() || undefined,
        purchase_contract_id: resolvedContract.trim() || undefined,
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
        await loadInboundPlans(preferredPlanId, prevPage, resolvedPageSize, filtersOverride)
        return
      }
      setPlans(result.items)
      const nextId =
        preferredPlanId ??
        (result.items.some((item) => item.id === selectedPlanId) ? selectedPlanId : null) ??
        result.items[0]?.id ??
        null
      setSelectedPlanId(nextId)
    } catch (caught) {
      setLoadError(true)
      showError(caught, t('warehouse.inboundPlan.list.loadFailed'))
    } finally {
      setLoading(false)
    }
  }

  function clearFilters() {
    setSearch('')
    setStatusFilter('')
    setTypeFilter('')
    setSupplierFilter('')
    setContractFilter('')
    setPage(1)
    appliedUrlSearchRef.current = urlQuery.update({
      q: null,
      status: null,
      type: null,
      supplier: null,
      contract: null,
      page: null,
    })
    void loadInboundPlans(undefined, 1, pageSize, {
      q: '',
      status: '',
      type: '',
      supplier: '',
      contract: '',
    })
  }

  async function generateInboundPlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    await runGenerateSubmit(
      async () => {
        const plan = await generateInboundPlanFromPurchaseContract(
          inboundPlanGeneratePayload(generateForm),
        )
        const nextFilters = {
          q: plan.purchase_contract_no,
          status: statusFilter,
          type: typeFilter,
          supplier: supplierFilter,
          contract: plan.purchase_contract_id,
        }
        setSearch(nextFilters.q)
        setContractFilter(nextFilters.contract)
        setSelectedPlanId(plan.id)
        setPage(1)
        appliedUrlSearchRef.current = urlQuery.update({
          q: nextFilters.q || null,
          status: nextFilters.status || null,
          type: nextFilters.type || null,
          supplier: nextFilters.supplier || null,
          contract: nextFilters.contract || null,
          page: null,
        })
        closeInboundPlanModal()
        await loadInboundPlans(plan.id, 1, pageSize, nextFilters)
        setMessage(t('warehouse.inboundPlan.message.generated', { code: plan.code }))
      },
      (caught) => showError(caught, t('warehouse.inboundPlan.message.generateFailed')),
    )
  }

  async function scheduleSelectedInboundPlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedPlan || !scheduleLocationReady) return
    setMessage('')
    await runScheduleSubmit(
      async () => {
        const plan = await scheduleInboundPlan(
          selectedPlan.id,
          inboundPlanSchedulePayload(scheduleForm),
        )
        setSelectedPlanId(plan.id)
        closeInboundPlanModal()
        await loadInboundPlans(plan.id)
        setMessage(
          t('warehouse.inboundPlan.message.scheduled', {
            warehouse: plan.warehouse_name ?? '',
            location: plan.location_name ?? '',
          }),
        )
      },
      (caught) => showError(caught, t('warehouse.inboundPlan.message.scheduleFailed')),
    )
  }

  const scheduledCount = summary.scheduled_count
  const plannedCount = summary.planned_count
  const totalQuantity = Number(summary.total_quantity || 0)
  const typeCount = summary.type_count

  return (
    <section className="inbound-plan-page">
      <div className="summary-strip" aria-label={t('warehouse.inboundPlan.metric.overviewAria')}>
        <Metric label={t('warehouse.inboundPlan.metric.planCount')} value={total} />
        <Metric
          label={t('warehouse.inboundPlan.metric.plannedCount')}
          value={plannedCount}
          intent={plannedCount > 0 ? 'warning' : 'normal'}
        />
        <Metric label={t('warehouse.inboundPlan.metric.scheduledCount')} value={scheduledCount} />
        <Metric
          label={t('warehouse.inboundPlan.metric.pendingQuantity')}
          value={totalQuantity.toFixed(2)}
        />
        <Metric label={t('warehouse.inboundPlan.metric.typeCount')} value={typeCount} />
      </div>

      {message ? (
        <Alert className="workspace-alert" title={message} type="success" showIcon />
      ) : null}

      <section className="business-grid inbound-plan-grid">
        {!detailId ? (
          <ListPageShell
            className="product-list-panel"
            icon={<Search size={18} />}
            title={t('warehouse.inboundPlan.list.title')}
            toolbar={<form
              className="inline-filters"
                onSubmit={(event) => {
                  event.preventDefault()
                  const nextFilters = {
                    q: search,
                    status: statusFilter,
                    type: typeFilter,
                    supplier: supplierFilter,
                    contract: contractFilter,
                  }
                  setPage(1)
                  appliedUrlSearchRef.current = urlQuery.update({
                    q: nextFilters.q || null,
                    status: nextFilters.status || null,
                    type: nextFilters.type || null,
                    supplier: nextFilters.supplier || null,
                    contract: nextFilters.contract || null,
                    page: null,
                  })
                  void loadInboundPlans(undefined, 1, pageSize, nextFilters)
                }}
              >
                <label>
                  {t('warehouse.inboundPlan.list.searchLabel')}
                  <Input
                    value={search}
                    placeholder={t('warehouse.inboundPlan.list.searchPlaceholder')}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                </label>
                <label htmlFor="inbound-status-filter">
                  {t('warehouse.inboundPlan.list.statusFilter')}
                  <FormSelect
                    id="inbound-status-filter"
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value)}
                  >
                    <option value="">{t('warehouse.inboundPlan.list.allStatuses')}</option>
                    {inboundPlanStatusOptions.map((item) => (
                      <option key={item.value} value={item.value}>
                        {t(item.labelKey)}
                      </option>
                    ))}
                  </FormSelect>
                </label>
                <label htmlFor="inbound-type-filter">
                  {t('warehouse.inboundPlan.list.typeFilter')}
                  <FormSelect
                    id="inbound-type-filter"
                    value={typeFilter}
                    onChange={(event) => setTypeFilter(event.target.value)}
                  >
                    <option value="">{t('warehouse.inboundPlan.list.allTypes')}</option>
                    {inboundPlanTypeOptions.map((item) => (
                      <option key={item.value} value={item.value}>
                        {t(item.labelKey)}
                      </option>
                    ))}
                  </FormSelect>
                </label>
                <label className="entity-search-filter">
                  {t('warehouse.inboundPlan.list.supplierFilter')}
                  <RemoteSelect
                    ariaLabel={t('warehouse.inboundPlan.list.supplierFilterAria')}
                    fetchOptions={fetchSupplierSelectOptions}
                    placeholder={t('warehouse.inboundPlan.list.supplierFilterPlaceholder')}
                    value={supplierFilter || null}
                    onChange={setSupplierFilter}
                  />
                </label>
                <label>
                  {t('warehouse.inboundPlan.list.contractFilter')}
                  <RemoteSelect
                    ariaLabel={t('warehouse.inboundPlan.list.contractFilter')}
                    fetchOptions={fetchPurchaseContractOptions}
                    resolveOption={resolvePurchaseContractOption}
                    value={contractFilter}
                    placeholder={t('warehouse.inboundPlan.list.contractFilterPlaceholder')}
                    onChange={setContractFilter}
                  />
                </label>
                <div className="filter-actions">
                  <Button htmlType="submit" icon={<Search size={16} />}>
                    {t('warehouse.inboundPlan.list.query')}
                  </Button>
                  <Button
                    htmlType="button"
                    type="primary"
                    icon={<Plus size={16} />}
                    onClick={openInboundPlanModal}
                  >
                    {t('warehouse.inboundPlan.list.generateSchedule')}
                  </Button>
                </div>
              </form>}
            >

            <ListRefreshError
              error={loadError}
              hasData={plans.length > 0}
              onRetry={() => void loadInboundPlans()}
            />
            <Table<InboundPlan>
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
                      Boolean(supplierFilter) ||
                      Boolean(contractFilter.trim())
                    }
                    onClearFilters={clearFilters}
                    onRetry={() => void loadInboundPlans()}
                  />
                ),
              }}
              columns={[
                {
                  title: t('warehouse.inboundPlan.field.code'),
                  dataIndex: 'code',
                  render: (value: string, record: InboundPlan) => (
                    <button
                      className="row-button"
                      type="button"
                      onClick={(event) => stopAndOpenInboundPlanDetail(event, record)}
                    >
                      {value}
                    </button>
                  ),
                },
                {
                  title: t('warehouse.inboundPlan.field.status'),
                  dataIndex: 'status',
                  render: inboundPlanStatusLabel,
                },
                {
                  title: t('warehouse.inboundPlan.field.type'),
                  dataIndex: 'inbound_type',
                  render: inboundPlanTypeLabel,
                },
                {
                  title: t('warehouse.inboundPlan.field.purchaseContract'),
                  dataIndex: 'purchase_contract_no',
                },
                { title: t('warehouse.inboundPlan.field.supplier'), dataIndex: 'supplier_name' },
                {
                  title: t('warehouse.inboundPlan.field.plannedDate'),
                  dataIndex: 'planned_date',
                  render: formatDate,
                },
                {
                  title: t('warehouse.inboundPlan.field.quantity'),
                  dataIndex: 'lines',
                  render: (_, plan) => inboundPlanTotalQuantity(plan).toFixed(2),
                },
                {
                  title: t('warehouse.inboundPlan.field.entry'),
                  key: 'detail',
                  width: 110,
                  render: (_: unknown, record: InboundPlan) => (
                    <Button
                      size="small"
                      onClick={(event) => stopAndOpenInboundPlanDetail(event, record)}
                    >
                      {t('warehouse.inboundPlan.action.viewDetail')}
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
                  void loadInboundPlans(undefined, next.page, next.pageSize)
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
          open={inboundPlanModalOpen}
          title={t('warehouse.inboundPlan.form.modalTitle')}
          width={980}
          onCancel={closeInboundPlanModal}
        >
          <div className="workflow-modal-content entity-modal-form">
            <PanelTitle
              icon={<Warehouse size={18} />}
              title={t('warehouse.inboundPlan.form.sectionTitle')}
            />
            <form className="record-form" onSubmit={generateInboundPlan}>
              <div className="form-divider">{t('warehouse.inboundPlan.form.fromContract')}</div>
              <label htmlFor="inbound-plan-contract-id">
                {t('warehouse.inboundPlan.field.purchaseContract')}
                <RemoteSelect
                  ariaLabel={t('warehouse.inboundPlan.field.purchaseContract')}
                  fetchOptions={fetchPurchaseContractOptions}
                  id="inbound-plan-contract-id"
                  placeholder={t('warehouse.inboundPlan.form.contractSearchPlaceholder')}
                  required
                  value={generateForm.purchase_contract_id || null}
                  onChange={(value) =>
                    setGenerateForm({ ...generateForm, purchase_contract_id: value })
                  }
                />
              </label>
              <div className="form-pair two">
                <label htmlFor="inbound-plan-type">
                  {t('warehouse.inboundPlan.field.inboundType')}
                  <FormSelect
                    id="inbound-plan-type"
                    value={generateForm.inbound_type}
                    onChange={(event) =>
                      setGenerateForm({ ...generateForm, inbound_type: event.target.value })
                    }
                  >
                    {inboundPlanTypeOptions.map((item) => (
                      <option key={item.value} value={item.value}>
                        {t(item.labelKey)}
                      </option>
                    ))}
                  </FormSelect>
                </label>
                <label htmlFor="inbound-plan-date">
                  {t('warehouse.inboundPlan.field.plannedDate')}
                  <Input
                    id="inbound-plan-date"
                    type="date"
                    value={generateForm.planned_date}
                    onChange={(event) =>
                      setGenerateForm({ ...generateForm, planned_date: event.target.value })
                    }
                  />
                </label>
              </div>
              <Button htmlType="submit" icon={<PackagePlus size={16} />} loading={generating}>
                {t('warehouse.inboundPlan.action.generate')}
              </Button>
            </form>

            <form
              className="record-form accessory-form generation-form"
              onSubmit={scheduleSelectedInboundPlan}
            >
              <div className="form-divider">{t('warehouse.inboundPlan.form.scheduleSection')}</div>
              <label htmlFor="inbound-schedule-date">
                <span>{t('warehouse.inboundPlan.field.plannedDate')}<RequiredMark /></span>
                <RequiredInput
                  id="inbound-schedule-date"
                  type="date"
                  value={scheduleForm.planned_date}
                  onInput={(event) =>
                    setScheduleForm({ ...scheduleForm, planned_date: event.currentTarget.value })
                  }
                />
              </label>
              <div className="form-pair two">
                <label htmlFor="inbound-warehouse-id">
                  {t('warehouse.inboundPlan.field.warehouse')}
                  <RemoteSelect
                    id="inbound-warehouse-id"
                    allowClear
                    ariaLabel={t('warehouse.inboundPlan.field.warehouse')}
                    fetchOptions={fetchWarehouseSelectOptions}
                    initialOption={
                      scheduleForm.warehouse_id
                        ? {
                            value: scheduleForm.warehouse_id,
                            label: scheduleForm.warehouse_name || scheduleForm.warehouse_id,
                          }
                        : undefined
                    }
                    placeholder={t('warehouse.inboundPlan.field.warehousePlaceholder')}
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
                <label htmlFor="inbound-location-id">
                  {t('warehouse.inboundPlan.field.location')}
                  <RemoteSelect
                    id="inbound-location-id"
                    allowClear
                    ariaLabel={t('warehouse.inboundPlan.field.location')}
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
                    placeholder={t('warehouse.inboundPlan.field.locationPlaceholder')}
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
              <label htmlFor="inbound-operator-name">
                <span>{t('warehouse.inboundPlan.field.operator')}<RequiredMark /></span>
                <RequiredInput
                  id="inbound-operator-name"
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
                {t('warehouse.inboundPlan.action.saveSchedule')}
              </Button>
            </form>
          </div>
        </Modal>

        {detailId ? (
          <section className="workspace-panel detail-panel product-detail-panel">
            <div className="panel-heading toolbar-heading">
              <PanelTitle
                icon={<LayoutDashboard size={18} />}
                title={t('warehouse.inboundPlan.detail.title')}
              />
              <Button
                icon={<ArrowLeft size={16} />}
                onClick={() => onNavigate(detailListUrl(warehouseInboundPlanPath))}
              >
                {t('warehouse.inboundPlan.action.backToList')}
              </Button>
            </div>
            {selectedPlan ? (
              <>
                <dl className="detail-list">
                  <div>
                    <dt>{t('warehouse.inboundPlan.field.code')}</dt>
                    <dd>{selectedPlan.code}</dd>
                  </div>
                  <div>
                    <dt>{t('warehouse.inboundPlan.field.purchaseContract')}</dt>
                    <dd>{selectedPlan.purchase_contract_no}</dd>
                  </div>
                  <div>
                    <dt>{t('warehouse.inboundPlan.field.supplier')}</dt>
                    <dd>{selectedPlan.supplier_name}</dd>
                  </div>
                  <div>
                    <dt>{t('warehouse.inboundPlan.field.inboundType')}</dt>
                    <dd>{inboundPlanTypeLabel(selectedPlan.inbound_type)}</dd>
                  </div>
                  <div>
                    <dt>{t('warehouse.inboundPlan.field.planStatus')}</dt>
                    <dd>{inboundPlanStatusLabel(selectedPlan.status)}</dd>
                  </div>
                  <div>
                    <dt>{t('warehouse.inboundPlan.field.plannedDate')}</dt>
                    <dd>{formatDate(selectedPlan.planned_date)}</dd>
                  </div>
                  <div>
                    <dt>{t('warehouse.inboundPlan.field.location')}</dt>
                    <dd>
                      {selectedPlan.warehouse_name ?? t('warehouse.inboundPlan.detail.unassigned')}{' '}
                      / {selectedPlan.location_name ?? t('warehouse.inboundPlan.detail.unassigned')}
                    </dd>
                  </div>
                </dl>

                <div className="accessory-heading">
                  <strong>
                    {selectedPlan.status === 'closed'
                      ? t('warehouse.inboundPlan.detail.linesTitleClosed')
                      : t('warehouse.inboundPlan.detail.linesTitle')}
                  </strong>
                  <span>
                    {t('warehouse.inboundPlan.detail.lineCount', {
                      count: selectedPlan.lines.length,
                    })}
                  </span>
                </div>
                <div className="table-scroll" role="region" aria-label={t('warehouse.inboundPlan.detail.linesTitle')}>
                  <table className="data-table compact-table" style={{ minWidth: 680 }}>
                    <thead>
                      <tr>
                        <th>{t('warehouse.inboundPlan.field.product')}</th>
                        <th>{t('warehouse.inboundPlan.field.specification')}</th>
                        <th>{t('warehouse.inboundPlan.field.plannedQuantity')}</th>
                        <th>{t('warehouse.inboundPlan.field.receivedQuantity')}</th>
                        <th>{t('warehouse.inboundPlan.field.status')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedPlan.lines.map((line) => (
                        <tr key={line.id}>
                          <td>{`${line.product_code ?? '-'} ${line.product_name}`}</td>
                          <td>{line.specification ?? line.model ?? t('common.notSet')}</td>
                          <td>{`${trimDecimal(line.planned_quantity)} ${line.unit}`}</td>
                          <td>{`${trimDecimal(line.received_quantity)} ${line.unit}`}</td>
                          <td>{inboundPlanLineStatusLabel(line.status)}</td>
                        </tr>
                      ))}
                      {selectedPlan.lines.length === 0 ? (
                        <tr>
                          <td className="empty-cell" colSpan={5}>
                            {t('warehouse.inboundPlan.detail.noLines')}
                          </td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <div className="module-state panel-empty-state">
                <PackagePlus size={28} />
                <strong>{t('warehouse.inboundPlan.detail.emptyTitle')}</strong>
                <span>{t('warehouse.inboundPlan.detail.emptyDescription')}</span>
              </div>
            )}
          </section>
        ) : null}
      </section>
    </section>
  )
}
