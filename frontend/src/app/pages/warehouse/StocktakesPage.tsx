import { Alert, Button, Input, InputNumber, Modal, Select, Table, Tag } from 'antd'
import { ClipboardList, Eye, Plus, Search, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import {
  approveStocktake,
  createStocktake,
  getStocktake,
  listStocktakes,
  submitStocktake,
  type CurrentUser,
  type StocktakeOrder,
} from '@/api'
import { t } from '@/app/appI18n'
import { todayInputValue } from '@/app/pages/appHelpers'
import { ApprovalAssigneeSelect } from '@/app/components/ApprovalAssigneeSelect'
import { resolveErrorMessage, showError, showSuccess } from '@/shared/errors'
import { ListEmptyState, ListPageShell, PanelTitle, RemoteSelect } from '@/shared/ui'
import { FieldFeedback, RequiredMark } from '@/shared/ui/FieldFeedback'
import { focusFormField, invalidFieldProps } from '@/shared/ui/fieldValidation'
import { fetchWarehouseSelectOptions, fetchLocationSelectOptions } from '@/shared/entityOptions'
import { parsePageSizeParam, useTablePagination } from '@/shared/useTablePagination'
import { parsePageParam, useUrlQuery } from '@/shared/useUrlQuery'
import { useLatestRequest } from '@/shared/hooks/useLatestRequest'

import { inboundWarehouseOptions, locationIdFromName } from './inboundOrderHelpers'

type Props = { currentUser: CurrentUser }

type LineForm = {
  key: string
  product_id: string
  product_code: string
  product_name: string
  unit: string
  actual_quantity: string
}

type CreateForm = {
  warehouse_id: string
  warehouse_name: string
  location_id: string
  location_name: string
  manual_location: boolean
  count_date: string
  operator_name: string
  remark: string
  lines: LineForm[]
}

let lineSequence = 0

function newLine(): LineForm {
  lineSequence += 1
  return {
    key: `line-${lineSequence}`,
    product_id: '',
    product_code: '',
    product_name: '',
    unit: 'pcs',
    actual_quantity: '',
  }
}

function createInitialForm(): CreateForm {
  return {
    warehouse_id: '',
    warehouse_name: '',
    location_id: '',
    location_name: '',
    manual_location: false,
    count_date: todayInputValue(),
    operator_name: '',
    remark: '',
    lines: [newLine()],
  }
}

function stocktakeFieldErrors(form: CreateForm): Record<string, string | undefined> {
  const required = (field: string) => t('common.fieldRequired', { field })
  return {
    'stocktake-warehouse': !form.warehouse_id.trim() || !form.warehouse_name.trim()
      ? required(t('warehouse.stocktake.create.warehouse')) : undefined,
    'stocktake-location': !form.location_id.trim() || !form.location_name.trim()
      ? required(t('warehouse.stocktake.create.location')) : undefined,
    'stocktake-count-date': !form.count_date ? required(t('warehouse.stocktake.create.countDate')) : undefined,
    'stocktake-operator': !form.operator_name.trim() ? required(t('warehouse.stocktake.create.operator')) : undefined,
    ...Object.fromEntries(form.lines.flatMap((line) => [
      [`stocktake-${line.key}-product`, !line.product_name.trim() ? t('warehouse.stocktake.create.productRequired') : undefined],
      [`stocktake-${line.key}-unit`, !line.unit.trim() ? required(t('warehouse.stocktake.field.unit')) : undefined],
      [`stocktake-${line.key}-quantity`, !line.actual_quantity.trim() ? t('warehouse.stocktake.create.actualRequired') : undefined],
    ])),
  }
}

function statusColor(status: string): string {
  if (status === 'approved') return 'green'
  if (status === 'submitted') return 'gold'
  return 'default'
}

async function fetchStocktakeWarehouses(query: string) {
  const existing = await fetchWarehouseSelectOptions(query)
  const legacy = inboundWarehouseOptions
    .map((item) => ({ value: item.value, label: t(item.labelKey) }))
    .filter((item) => !existing.some((option) => option.value === item.value)
      && (!query.trim() || item.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())))
  return [...existing, ...legacy]
}

function totalDifference(order: StocktakeOrder): number {
  return order.lines.reduce((sum, line) => sum + Number(line.difference_quantity), 0)
}

function differenceText(value: number): string {
  if (value > 0) return `+${value}`
  return String(value)
}

export function StocktakesPage({ currentUser }: Props) {
  const urlQuery = useUrlQuery()
  const appliedUrlSearchRef = useRef(urlQuery.search)
  const { begin, isLatest } = useLatestRequest()
  const { begin: beginDetail, isLatest: isLatestDetail } = useLatestRequest()
  const requestedDetailId = urlQuery.params.get('detail')
  const { page, pageSize, setTotal, setPage, setPageSize, resetPage, changePage, pagination } =
    useTablePagination(parsePageSizeParam(urlQuery.params), parsePageParam(urlQuery.params))

  const [items, setItems] = useState<StocktakeOrder[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [keywordInput, setKeywordInput] = useState(() => urlQuery.params.get('q') ?? '')
  const [keyword, setKeyword] = useState(() => urlQuery.params.get('q') ?? '')
  const [statusFilter, setStatusFilter] = useState<string | undefined>(
    () => urlQuery.params.get('status') || undefined,
  )

  const [createOpen, setCreateOpen] = useState(false)
  const [createForm, setCreateForm] = useState<CreateForm>(createInitialForm)
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const [createValidationShown, setCreateValidationShown] = useState(false)
  const fieldErrors = createValidationShown ? stocktakeFieldErrors(createForm) : {}
  const fetchStocktakeLocations = useCallback(
    (query: string) => fetchLocationSelectOptions(query, createForm.warehouse_id || undefined),
    [createForm.warehouse_id],
  )

  const [detail, setDetail] = useState<StocktakeOrder | null>(null)
  const [detailLoading, setDetailLoading] = useState(() => Boolean(requestedDetailId))
  const [detailError, setDetailError] = useState<string | null>(null)

  const [submitTarget, setSubmitTarget] = useState<StocktakeOrder | null>(null)
  const [reviewerId, setReviewerId] = useState('')
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const [approveTarget, setApproveTarget] = useState<StocktakeOrder | null>(null)
  const [approving, setApproving] = useState(false)

  const canApprove = currentUser.permissions.includes('warehouse:stocktake:approve')

  const load = useCallback(async () => {
    const requestId = begin()
    setLoading(true)
    setError(null)
    try {
      const data = await listStocktakes({
        q: keyword || undefined,
        status: statusFilter,
        limit: pageSize,
        offset: (page - 1) * pageSize,
      })
      if (!isLatest(requestId)) return
      setTotal(data.total)
      if (data.items.length === 0 && page > 1) {
        const validPage = Math.min(page - 1, Math.max(1, Math.ceil(data.total / pageSize)))
        setPage(validPage)
        appliedUrlSearchRef.current = urlQuery.update({ page: validPage === 1 ? null : validPage })
        return
      }
      setItems(data.items)
    } catch (caught) {
      if (isLatest(requestId)) {
        setError(resolveErrorMessage(caught, t('warehouse.stocktake.list.loadFailed')))
      }
    } finally {
      if (isLatest(requestId)) setLoading(false)
    }
  }, [begin, isLatest, keyword, page, pageSize, setPage, setTotal, statusFilter, urlQuery.update])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (appliedUrlSearchRef.current === urlQuery.search) return
    appliedUrlSearchRef.current = urlQuery.search
    const nextKeyword = urlQuery.params.get('q') ?? ''
    setKeywordInput(nextKeyword)
    setKeyword(nextKeyword)
    setStatusFilter(urlQuery.params.get('status') || undefined)
    setPage(parsePageParam(urlQuery.params))
    setPageSize(parsePageSizeParam(urlQuery.params))
  }, [urlQuery.search])

  function queryList() {
    const nextKeyword = keywordInput.trim()
    appliedUrlSearchRef.current = urlQuery.update({ q: nextKeyword, page: null })
    if (nextKeyword === keyword && page === 1) void load()
    else {
      resetPage()
      setKeyword(nextKeyword)
    }
  }

  function clearListFilters() {
    appliedUrlSearchRef.current = urlQuery.update({ q: null, status: null, page: null })
    setKeywordInput('')
    setKeyword('')
    setStatusFilter(undefined)
    resetPage()
  }

  const loadDetail = useCallback(async (orderId: string) => {
    const requestId = beginDetail()
    setDetail(null)
    setDetailError(null)
    setDetailLoading(true)
    try {
      const data = await getStocktake(orderId)
      if (isLatestDetail(requestId)) setDetail(data)
    } catch (caught) {
      if (isLatestDetail(requestId)) {
        setDetailError(resolveErrorMessage(caught, t('warehouse.stocktake.list.loadFailed')))
      }
    } finally {
      if (isLatestDetail(requestId)) setDetailLoading(false)
    }
  }, [beginDetail, isLatestDetail])

  useEffect(() => {
    if (requestedDetailId) {
      void loadDetail(requestedDetailId)
    } else {
      beginDetail()
      setDetail(null)
      setDetailError(null)
      setDetailLoading(false)
    }
  }, [requestedDetailId, loadDetail, beginDetail])

  function openDetail(orderId: string) {
    setDetail(null)
    setDetailError(null)
    setDetailLoading(true)
    appliedUrlSearchRef.current = urlQuery.update({ detail: orderId })
  }

  function closeDetail() {
    beginDetail()
    setDetail(null)
    setDetailError(null)
    setDetailLoading(false)
    appliedUrlSearchRef.current = urlQuery.update({ detail: null })
  }

  function patchLine(key: string, patch: Partial<LineForm>) {
    setCreateForm((current) => ({
      ...current,
      lines: current.lines.map((line) => (line.key === key ? { ...line, ...patch } : line)),
    }))
  }

  async function handleCreate() {
    const form = createForm
    const invalid = Object.entries(stocktakeFieldErrors(form)).find(([, error]) => error)
    if (invalid) {
      setCreateValidationShown(true)
      setCreateError(null)
      focusFormField(invalid[0])
      return
    }
    if (form.lines.length === 0) {
      setCreateError(t('warehouse.stocktake.create.emptyLines'))
      return
    }
    setCreating(true)
    setCreateError(null)
    try {
      await createStocktake({
        warehouse_id: form.warehouse_id.trim(),
        warehouse_name: form.warehouse_name.trim(),
        location_id: form.location_id.trim(),
        location_name: form.location_name.trim(),
        count_date: form.count_date,
        operator_name: form.operator_name.trim(),
        remark: form.remark.trim() || null,
        lines: form.lines.map((line) => ({
          product_id: line.product_id.trim() || null,
          product_code: line.product_code.trim() || null,
          product_name: line.product_name.trim(),
          unit: line.unit.trim(),
          actual_quantity: line.actual_quantity,
        })),
      })
      showSuccess(t('warehouse.stocktake.create.success'))
      setCreateOpen(false)
      setCreateValidationShown(false)
      setCreateForm(createInitialForm())
      resetPage()
      await load()
    } catch (caught) {
      setCreateError(resolveErrorMessage(caught, t('warehouse.stocktake.create.failed')))
    } finally {
      setCreating(false)
    }
  }

  async function handleSubmit() {
    if (!submitTarget) return
    if (!reviewerId) {
      setSubmitError(t('warehouse.stocktake.submit.reviewerRequired'))
      return
    }
    setSubmitting(true)
    setSubmitError(null)
    try {
      const updated = await submitStocktake(submitTarget.id, { reviewer_id: reviewerId })
      showSuccess(t('warehouse.stocktake.submit.success'))
      setSubmitTarget(null)
      setReviewerId('')
      setDetail(updated)
      await load()
    } catch (caught) {
      setSubmitError(resolveErrorMessage(caught, t('warehouse.stocktake.submit.failed')))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleApprove() {
    if (!approveTarget) return
    setApproving(true)
    try {
      const updated = await approveStocktake(approveTarget.id, {
        approved_at: todayInputValue(),
      })
      showSuccess(t('warehouse.stocktake.approve.success'))
      setApproveTarget(null)
      setDetail(updated)
      await load()
    } catch (caught) {
      showError(caught, t('warehouse.stocktake.approve.failed'))
    } finally {
      setApproving(false)
    }
  }

  const detailDifference = useMemo(
    () => (detail ? totalDifference(detail) : 0),
    [detail],
  )

  return (
    <ListPageShell
      icon={<ClipboardList size={18} />}
      title={t('warehouse.stocktake.list.title')}
      toolbar={
        <div className="toolbar-actions">
          <Button icon={<Plus size={16} />} onClick={() => setCreateOpen(true)} type="primary">
            {t('warehouse.stocktake.list.create')}
          </Button>
        </div>
      }
    >
      <p className="panel-subtitle">{t('warehouse.stocktake.subtitle')}</p>

      <div className="list-filters">
        <Input
          allowClear
          aria-label={t('warehouse.stocktake.list.searchPlaceholder')}
          placeholder={t('warehouse.stocktake.list.searchPlaceholder')}
          prefix={<Search size={16} />}
          value={keywordInput}
          onChange={(event) => setKeywordInput(event.target.value)}
          onPressEnter={queryList}
        />
        <Select
          allowClear
          aria-label={t('warehouse.stocktake.list.statusFilter')}
          placeholder={t('warehouse.stocktake.list.allStatuses')}
          value={statusFilter}
          onChange={(value) => {
            appliedUrlSearchRef.current = urlQuery.update({ status: value, page: null })
            resetPage()
            setStatusFilter(value)
          }}
          options={[
            { value: 'draft', label: t('warehouse.stocktake.status.draft') },
            { value: 'submitted', label: t('warehouse.stocktake.status.submitted') },
            { value: 'approved', label: t('warehouse.stocktake.status.approved') },
          ]}
        />
        <Button
          onClick={queryList}
        >
          {t('warehouse.stocktake.list.search')}
        </Button>
      </div>

      {error ? (
        <Alert
          title={t('common.empty.loadFailedTitle')}
          description={<>{error}{items.length > 0 ? <p>{t('common.empty.staleDescription')}</p> : null}</>}
          action={<Button onClick={() => void load()}>{t('common.empty.retry')}</Button>}
          showIcon
          type="error"
        />
      ) : null}

      <Table<StocktakeOrder>
        dataSource={items}
        loading={loading || detailLoading}
        locale={{
          emptyText: error ? null : (
            <ListEmptyState
              filtered={Boolean(keyword || statusFilter)}
              emptyTitle={t('warehouse.stocktake.empty')}
              createLabel={t('warehouse.stocktake.list.create')}
              onCreate={() => setCreateOpen(true)}
              onClearFilters={clearListFilters}
            />
          ),
        }}
        pagination={{
          ...pagination,
          onChange: (nextPage, nextPageSize) => changePageTo(nextPage, nextPageSize),
        }}
        rowKey="id"
        columns={[
          { title: t('warehouse.stocktake.field.code'), dataIndex: 'code' },
          {
            title: t('warehouse.stocktake.field.warehouse'),
            render: (_, order) => `${order.warehouse_name} / ${order.location_name}`,
          },
          { title: t('warehouse.stocktake.field.countDate'), dataIndex: 'count_date' },
          {
            title: t('warehouse.stocktake.field.lineCount'),
            render: (_, order) => order.lines.length,
          },
          {
            title: t('warehouse.stocktake.field.difference'),
            render: (_, order) => differenceText(totalDifference(order)),
          },
          {
            title: t('warehouse.stocktake.field.status'),
            render: (_, order) => (
              <Tag color={statusColor(order.status)}>
                {t(`warehouse.stocktake.status.${order.status}` as never)}
              </Tag>
            ),
          },
          { title: t('warehouse.stocktake.field.operator'), dataIndex: 'operator_name' },
          {
            title: t('warehouse.stocktake.field.reviewer'),
            render: (_, order) => order.reviewer_name ?? '-',
          },
          {
            title: '',
            render: (_, order) => (
              <Button
                icon={<Eye size={15} />}
                onClick={() => void openDetail(order.id)}
                size="small"
                type="link"
              >
                {t('warehouse.stocktake.action.view')}
              </Button>
            ),
          },
        ]}
        scroll={{ x: 'max-content' }}
      />

      <Modal
        cancelText={t('warehouse.stocktake.action.cancel')}
        centered
        className="stocktake-create-modal"
        confirmLoading={creating}
        footer={(buttons) => (
          <div className="stocktake-create-footer">
            {createError && (
              <Alert
                className="stocktake-create-error"
                title={t('warehouse.stocktake.create.failed')}
                description={createError === t('warehouse.stocktake.create.failed') ? undefined : createError}
                showIcon
                type="error"
              />
            )}
            <div className="stocktake-create-buttons">{buttons}</div>
          </div>
        )}
        okText={t('warehouse.stocktake.action.confirmCreate')}
        onCancel={() => {
          setCreateOpen(false)
          setCreateValidationShown(false)
          setCreateForm(createInitialForm())
          setCreateError(null)
        }}
        onOk={() => void handleCreate()}
        open={createOpen}
        title={t('warehouse.stocktake.create.title')}
        width={880}
      >
        <div className="form-grid">
          <label>
            <span>{t('warehouse.stocktake.create.warehouse')}<RequiredMark /></span>
            <RemoteSelect
              id="stocktake-warehouse"
              required
              ariaInvalid={Boolean(fieldErrors['stocktake-warehouse'])}
              ariaDescribedBy={fieldErrors['stocktake-warehouse'] ? "stocktake-warehouse-error" : undefined}
              allowClear
              ariaLabel={t('warehouse.stocktake.create.warehouse')}
              fetchOptions={fetchStocktakeWarehouses}
              value={createForm.warehouse_id}
              onChange={(id, option) => {
                setCreateForm((current) => ({
                  ...current,
                  warehouse_id: id,
                  warehouse_name: option?.label ?? '',
                  location_id: '',
                  location_name: '',
                }))
              }}
            />
            <FieldFeedback id="stocktake-warehouse" error={fieldErrors['stocktake-warehouse']} />
          </label>
          <label>
            <span>{t('warehouse.stocktake.create.location')}<RequiredMark /></span>
            {createForm.manual_location ? <Input
              {...invalidFieldProps('stocktake-location', fieldErrors['stocktake-location'])}
              aria-required="true"
              disabled={!createForm.warehouse_id}
              placeholder={t('warehouse.inboundOrder.form.locationPlaceholder')}
              value={createForm.location_name}
              onChange={(event) =>
                setCreateForm((current) => ({
                  ...current,
                  location_name: event.target.value,
                  location_id: locationIdFromName(event.target.value),
                }))
              }
            /> : <RemoteSelect
              id="stocktake-location"
              required
              ariaInvalid={Boolean(fieldErrors['stocktake-location'])}
              ariaDescribedBy={fieldErrors['stocktake-location'] ? "stocktake-location-error" : undefined}
              allowClear
              ariaLabel={t('warehouse.stocktake.create.location')}
              disabled={!createForm.warehouse_id}
              fetchOptions={fetchStocktakeLocations}
              value={createForm.location_id}
              onChange={(id, option) => setCreateForm((current) => ({
                ...current,
                location_id: id,
                location_name: option?.label ?? '',
              }))}
            />}
            <FieldFeedback id="stocktake-location" error={fieldErrors['stocktake-location']} />
          </label>
          <label className="checkbox-label stocktake-manual-location">
            <input
              aria-label={t('warehouse.stocktake.create.manualLocation')}
              type="checkbox"
              checked={createForm.manual_location}
              onChange={(event) => setCreateForm((current) => ({
                ...current,
                manual_location: event.target.checked,
                location_id: '',
                location_name: '',
              }))}
            />
            {t('warehouse.stocktake.create.manualLocation')}
          </label>
          <label>
            <span>{t('warehouse.stocktake.create.countDate')}<RequiredMark /></span>
            <Input
              {...invalidFieldProps('stocktake-count-date', fieldErrors['stocktake-count-date'])}
              aria-required="true"
              type="date"
              value={createForm.count_date}
              onChange={(event) =>
                setCreateForm((current) => ({ ...current, count_date: event.target.value }))
              }
            />
            <FieldFeedback id="stocktake-count-date" error={fieldErrors['stocktake-count-date']} />
          </label>
          <label>
            <span>{t('warehouse.stocktake.create.operator')}<RequiredMark /></span>
            <Input
              {...invalidFieldProps('stocktake-operator', fieldErrors['stocktake-operator'])}
              aria-required="true"
              value={createForm.operator_name}
              onChange={(event) =>
                setCreateForm((current) => ({ ...current, operator_name: event.target.value }))
              }
            />
            <FieldFeedback id="stocktake-operator" error={fieldErrors['stocktake-operator']} />
          </label>
          <label>
            <span>{t('warehouse.stocktake.create.remark')}</span>
            <Input
              value={createForm.remark}
              onChange={(event) =>
                setCreateForm((current) => ({ ...current, remark: event.target.value }))
              }
            />
          </label>
        </div>

        <PanelTitle
          icon={<ClipboardList size={16} />}
          title={t('warehouse.stocktake.create.linesSection')}
        />
        <div className="stocktake-lines">
          {createForm.lines.map((line) => (
            <div className="stocktake-line" key={line.key}>
              <Input
                {...invalidFieldProps(`stocktake-${line.key}-product`, fieldErrors[`stocktake-${line.key}-product`])}
                aria-required="true"
                aria-label={t('warehouse.stocktake.field.product')}
                placeholder={t('warehouse.stocktake.field.product')}
                value={line.product_name}
                onChange={(event) => patchLine(line.key, { product_name: event.target.value })}
              />
              <Input
                aria-label={t('warehouse.stocktake.field.productCode')}
                placeholder={t('warehouse.stocktake.field.productCode')}
                value={line.product_code}
                onChange={(event) => patchLine(line.key, { product_code: event.target.value })}
              />
              <Input
                {...invalidFieldProps(`stocktake-${line.key}-unit`, fieldErrors[`stocktake-${line.key}-unit`])}
                aria-required="true"
                aria-label={t('warehouse.stocktake.field.unit')}
                placeholder={t('warehouse.stocktake.field.unit')}
                value={line.unit}
                onChange={(event) => patchLine(line.key, { unit: event.target.value })}
              />
              <InputNumber
                {...invalidFieldProps(`stocktake-${line.key}-quantity`, fieldErrors[`stocktake-${line.key}-quantity`])}
                aria-required="true"
                aria-label={t('warehouse.stocktake.field.actualQuantity')}
                min={0}
                placeholder={t('warehouse.stocktake.field.actualQuantity')}
                value={line.actual_quantity === '' ? null : Number(line.actual_quantity)}
                onChange={(value) =>
                  patchLine(line.key, {
                    actual_quantity: value === null ? '' : String(value),
                  })
                }
              />
              <Button
                aria-label={t('warehouse.stocktake.action.removeLine')}
                disabled={createForm.lines.length <= 1}
                icon={<Trash2 size={15} />}
                onClick={() =>
                  setCreateForm((current) => ({
                    ...current,
                    lines: current.lines.filter((item) => item.key !== line.key),
                  }))
                }
                type="text"
              />
              {(['product', 'unit', 'quantity'] as const).some((field) => fieldErrors[`stocktake-${line.key}-${field}`]) ? (
                <div className="stocktake-line-feedback">
                  {(['product', 'unit', 'quantity'] as const).map((field) => {
                    const id = `stocktake-${line.key}-${field}`
                    return <FieldFeedback key={id} id={id} error={fieldErrors[id]} />
                  })}
                </div>
              ) : null}
            </div>
          ))}
          <Button
            icon={<Plus size={15} />}
            onClick={() =>
              setCreateForm((current) => ({ ...current, lines: [...current.lines, newLine()] }))
            }
            type="dashed"
          >
            {t('warehouse.stocktake.action.addLine')}
          </Button>
        </div>
      </Modal>

      <Modal
        destroyOnHidden
        footer={null}
        loading={detailLoading}
        onCancel={closeDetail}
        open={Boolean(requestedDetailId)}
        title={detail?.id === requestedDetailId ? detail.code : t('warehouse.stocktake.title')}
        width={880}
      >
        {detailError ? (
          <Alert
            title={t('common.empty.loadFailedTitle')}
            description={detailError}
            action={<Button onClick={() => { if (requestedDetailId) void loadDetail(requestedDetailId) }}>{t('common.empty.retry')}</Button>}
            showIcon
            type="error"
          />
        ) : detail?.id === requestedDetailId && detail ? (
          <div>
            <div className="form-grid">
              <div>
                {t('warehouse.stocktake.field.warehouse')}：{detail.warehouse_name} /{' '}
                {detail.location_name}
              </div>
              <div>
                {t('warehouse.stocktake.field.countDate')}：{detail.count_date}
              </div>
              <div>
                {t('warehouse.stocktake.field.status')}：
                <Tag color={statusColor(detail.status)}>
                  {t(`warehouse.stocktake.status.${detail.status}` as never)}
                </Tag>
              </div>
              <div>
                {t('warehouse.stocktake.field.operator')}：{detail.operator_name}
              </div>
              <div>
                {t('warehouse.stocktake.field.reviewer')}：{detail.reviewer_name ?? '-'}
              </div>
              <div>
                {t('warehouse.stocktake.field.difference')}：
                {differenceText(detailDifference)}
              </div>
            </div>
            <Table
              dataSource={detail.lines}
              pagination={false}
              rowKey="id"
              size="small"
              scroll={{ x: 700 }}
              columns={[
                { title: t('warehouse.stocktake.field.product'), dataIndex: 'product_name', width: 200 },
                { title: t('warehouse.stocktake.field.productCode'), dataIndex: 'product_code', width: 160 },
                { title: t('warehouse.stocktake.field.unit'), dataIndex: 'unit', width: 70 },
                { title: t('warehouse.stocktake.field.bookQuantity'), dataIndex: 'book_quantity', width: 90 },
                {
                  title: t('warehouse.stocktake.field.actualQuantity'),
                  dataIndex: 'actual_quantity',
                  width: 90,
                },
                {
                  title: t('warehouse.stocktake.field.difference'),
                  dataIndex: 'difference_quantity',
                  width: 90,
                },
              ]}
            />
            <div className="toolbar-actions">
              {detail.status === 'draft' ? (
                <Button
                  onClick={() => {
                    setSubmitTarget(detail)
                    setReviewerId('')
                    setSubmitError(null)
                  }}
                  type="primary"
                >
                  {t('warehouse.stocktake.action.submit')}
                </Button>
              ) : null}
              {detail.status === 'submitted' &&
              canApprove &&
              detail.reviewer_id === currentUser.id ? (
                <Button onClick={() => setApproveTarget(detail)} type="primary">
                  {t('warehouse.stocktake.action.approve')}
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal
        confirmLoading={submitting}
        okText={t('warehouse.stocktake.action.confirmSubmit')}
        onCancel={() => setSubmitTarget(null)}
        onOk={() => void handleSubmit()}
        open={submitTarget !== null}
        title={t('warehouse.stocktake.submit.title')}
      >
        <ApprovalAssigneeSelect
          currentUserId={currentUser.id}
          label={t('warehouse.stocktake.submit.reviewer')}
          onChange={(value) => setReviewerId(value)}
          requiredPermission="warehouse:stocktake:approve"
          value={reviewerId}
        />
        {submitError ? <Alert title={submitError} showIcon type="error" /> : null}
      </Modal>

      <Modal
        confirmLoading={approving}
        okText={t('warehouse.stocktake.action.confirmApprove')}
        onCancel={() => setApproveTarget(null)}
        onOk={() => void handleApprove()}
        open={approveTarget !== null}
        title={t('warehouse.stocktake.approve.title')}
      >
        <p>{t('warehouse.stocktake.approve.tip')}</p>
      </Modal>
    </ListPageShell>
  )

  function changePageTo(nextPage: number, nextPageSize: number) {
    const next = changePage(nextPage, nextPageSize)
    appliedUrlSearchRef.current = urlQuery.update({
      page: next.page === 1 ? null : next.page,
      page_size: next.pageSize === 50 ? null : next.pageSize,
    })
  }
}
