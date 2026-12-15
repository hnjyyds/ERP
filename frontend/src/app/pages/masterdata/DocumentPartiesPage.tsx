import { detailListUrl, listDetailUrl } from '@/shared/listDetailNavigation'
import { Alert, Button, Checkbox, Input, Modal, Select, Table, Tag } from 'antd'
import {
  ArrowLeft,
  Building2,
  FilePenLine,
  Landmark,
  Plus,
  Search,
  Star,
  Trash2,
} from 'lucide-react'
import type { CheckboxChangeEvent } from 'antd/es/checkbox'
import type { FormEvent, MouseEvent } from 'react'
import { useEffect, useMemo, useRef, useState } from 'react'

import {
  createDocumentParty,
  deactivateDocumentParty,
  listAssignableUsers,
  listDocumentParties,
  updateDocumentParty,
  type DocumentParty,
  type DocumentPartyCreatePayload,
  type DocumentPartyListSummary,
  type DocumentPartyUpdatePayload,
} from '@/api'
import { showError, showWarningDialog } from '@/shared/errors'
import { documentPartyTypeOptions, type LocalizedOption } from '@/shared/formOptions'
import { useFormModal } from '@/shared/useFormModal'
import { parsePageSizeParam, useTablePagination } from '@/shared/useTablePagination'
import { parsePageParam, useUrlQuery } from '@/shared/useUrlQuery'
import { ListPageShell, Metric, PanelTitle, RemoteSelect } from '@/shared/ui'
import { ListEmptyState, ListRefreshError } from '@/shared/ui/ListEmptyState'
import { fetchCustomerSelectOptions } from '@/shared/entityOptions'
import { t } from '@/app/appI18n'
import { documentPartyPath, moduleDetailPath } from '@/app/routes'

type DocumentPartyFormState = {
  code: string
  party_type: string
  display_name: string
  customer_id: string
  customer_name: string
  country: string
  address: string
  contact_person: string
  email: string
  phone: string
  bank_name: string
  swift_code: string
  account_no: string
  tax_id: string
  remarks: string
  is_default: boolean
  status: string
}

const statusKeys: LocalizedOption[] = [
  { value: 'active', labelKey: 'status.active' },
  { value: 'inactive', labelKey: 'status.inactive' },
]

type DocumentPartiesPageProps = {
  detailId: string | null
  onNavigate: (path: string) => void
}

export function DocumentPartiesPage({ detailId, onNavigate }: DocumentPartiesPageProps) {
  const urlQuery = useUrlQuery()
  const initialParams = useRef(urlQuery.params)
  const appliedUrlSearchRef = useRef(urlQuery.search)
  const [parties, setParties] = useState<DocumentParty[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [search, setSearch] = useState(initialParams.current.get('q') ?? '')
  const [typeFilter, setTypeFilter] = useState(initialParams.current.get('party_type') ?? '')
  const [statusFilter, setStatusFilter] = useState(initialParams.current.get('status') ?? '')
  const [summary, setSummary] = useState<DocumentPartyListSummary | null>(null)
  const [ownerNames, setOwnerNames] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [message, setMessage] = useState('')
  const [editingPartyId, setEditingPartyId] = useState<string | null>(null)
  const [formError, setFormError] = useState<DocumentPartyFormError | null>(null)
  const { page, pageSize, total, setTotal, setPage, setPageSize, changePage, pagination } =
    useTablePagination(parsePageSizeParam(initialParams.current), parsePageParam(initialParams.current))
  const {
    open: partyModalOpen,
    form,
    setForm,
    submitting,
    openWith: openPartyModal,
    close: closePartyModal,
    runSubmit: runPartySubmit,
  } = useFormModal(initialDocumentPartyForm)

  const typeFilterOptions = [
    { value: '', label: t('masterdata.documentParty.allTypes') },
    ...documentPartyTypeOptions.map((option) => ({
      value: option.value,
      label: t(option.labelKey),
    })),
  ]
  const formTypeOptions = documentPartyTypeOptions.map((option) => ({
    value: option.value,
    label: t(option.labelKey),
  }))
  const statusFilterOptions = [
    { value: '', label: t('masterdata.field.allStatus') },
    ...statusKeys.map((option) => ({ value: option.value, label: t(option.labelKey) })),
  ]
  const formStatusOptions = statusKeys.map((option) => ({
    value: option.value,
    label: t(option.labelKey),
  }))
  // 补填字段后立即收起字段旁的错误，不必再次提交才消失。
  const activeFormError = formError && !form[formError.field].trim() ? formError : null

  useEffect(() => {
    if (!activeFormError) return
    document.getElementById(`document-party-field-${activeFormError.field}`)?.focus()
  }, [activeFormError])

  const fieldError = (field: DocumentPartyFormErrorField) =>
    activeFormError?.field === field ? (
      <span className="form-field-error" id={`document-party-field-${field}-error`}>
        {activeFormError.message}
      </span>
    ) : null

  const invalid = (field: DocumentPartyFormErrorField) => ({
    'aria-invalid': activeFormError?.field === field,
    'aria-describedby':
      activeFormError?.field === field ? `document-party-field-${field}-error` : undefined,
  })

  function documentPartyTypeLabel(value: string): string {
    const option = documentPartyTypeOptions.find((item) => item.value === value)
    return option ? t(option.labelKey) : value
  }

  const selectedParty = useMemo(
    () => {
      if (detailId) {
        return parties.find((item) => item.id === detailId) ?? null
      }
      return parties.find((item) => item.id === selectedId) ?? parties[0] ?? null
    },
    [detailId, parties, selectedId],
  )
  const selectedOwnerName = selectedParty?.owner_user_id
    ? ownerNames[selectedParty.owner_user_id]
    : undefined

  useEffect(() => {
    void loadParties()
  }, [])

  // 详情里的负责人字段只存内部用户 ID，这里换成可读姓名；目录不可用时保留 ID 供追溯。
  useEffect(() => {
    let active = true
    listAssignableUsers()
      .then((response) => {
        if (!active || response.users.length === 0) return
        setOwnerNames(
          Object.fromEntries(response.users.map((user) => [user.id, user.display_name])),
        )
      })
      .catch(() => {
        /* 保留当前值 */
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (appliedUrlSearchRef.current === urlQuery.search) return
    appliedUrlSearchRef.current = urlQuery.search
    const params = urlQuery.params
    const nextSearch = params.get('q') ?? ''
    const nextType = params.get('party_type') ?? ''
    const nextStatus = params.get('status') ?? ''
    const nextPage = parsePageParam(params)
    const nextPageSize = parsePageSizeParam(params)
    setSearch(nextSearch)
    setTypeFilter(nextType)
    setStatusFilter(nextStatus)
    setPage(nextPage)
    setPageSize(nextPageSize)
    void loadParties({
      pageOverride: nextPage,
      pageSizeOverride: nextPageSize,
      filters: {
        q: nextSearch.trim() || undefined,
        party_type: nextType || undefined,
        status: nextStatus || undefined,
      },
    })
  }, [urlQuery.search])

  useEffect(() => {
    if (detailId && parties.length > 0 && !parties.some((item) => item.id === detailId)) {
      onNavigate(documentPartyPath)
    }
  }, [detailId, onNavigate, parties])

  function openDetail(party: DocumentParty) {
    setSelectedId(party.id)
    onNavigate(listDetailUrl(moduleDetailPath(documentPartyPath, party.id), documentPartyPath, { keepListQuery: true }))
  }

  function stopAndOpenDetail(event: MouseEvent<HTMLElement>, party: DocumentParty) {
    event.stopPropagation()
    openDetail(party)
  }

  async function loadParties(options?: {
    pageOverride?: number
    pageSizeOverride?: number
    filters?: { q?: string; party_type?: string; status?: string }
  }) {
    const nextPage = options?.pageOverride ?? page
    const nextPageSize = options?.pageSizeOverride ?? pageSize
    const filters = options?.filters ?? {
      q: search.trim() || undefined,
      party_type: typeFilter || undefined,
      status: statusFilter || undefined,
    }
    setLoading(true)
    setLoadError(false)
    try {
      const result = await listDocumentParties({
        ...filters,
        limit: nextPageSize,
        offset: (nextPage - 1) * nextPageSize,
      })
      setParties(result.items)
      setTotal(result.total)
      setSummary(result.summary ?? null)
      setSelectedId((current) => {
        if (current && result.items.some((item) => item.id === current)) return current
        return result.items[0]?.id ?? null
      })
    } catch (caught) {
      setLoadError(true)
      showError(caught, t('masterdata.documentParty.loadFailed'))
    } finally {
      setLoading(false)
    }
  }

  function clearFilters() {
    setSearch('')
    setTypeFilter('')
    setStatusFilter('')
    setPage(1)
    appliedUrlSearchRef.current = urlQuery.update({
      q: null,
      party_type: null,
      status: null,
      page: null,
    })
    void loadParties({
      pageOverride: 1,
      filters: { q: '', party_type: '', status: '' },
    })
  }

  function closePartyForm() {
    setEditingPartyId(null)
    setFormError(null)
    closePartyModal()
  }

  function openCreate() {
    setEditingPartyId(null)
    setFormError(null)
    setMessage('')
    openPartyModal()
  }

  function openEdit() {
    if (!selectedParty) return
    setEditingPartyId(selectedParty.id)
    setFormError(null)
    openPartyModal(documentPartyToForm(selectedParty))
  }

  async function submitParty(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    const isCreate = !editingPartyId
    const validationError = validateDocumentPartyForm(form, isCreate)
    if (validationError) {
      // 字段旁同步保留错误提示并聚焦，避免只依赖 3 秒后消失的顶部提示。
      setFormError(validationError)
      showWarningDialog(validationError.message)
      return
    }
    setFormError(null)
    const saved = await runPartySubmit(
      async () => {
        if (editingPartyId) {
          const updated = await updateDocumentParty(
            editingPartyId,
            documentPartyUpdatePayload(form),
          )
          setParties((current) => current.map((item) => (item.id === updated.id ? updated : item)))
          setMessage(t('masterdata.documentParty.saved'))
        } else {
          const created = await createDocumentParty(documentPartyPayload(form))
          setSelectedId(created.id)
          setMessage(t('masterdata.documentParty.created'))
          void loadParties({ pageOverride: 1 })
        }
        if (editingPartyId) void loadParties()
      },
      (caught) => showError(caught, t('masterdata.documentParty.saveFailed')),
    )
    if (saved) closePartyForm()
  }

  function confirmDeactivate() {
    if (!selectedParty) return
    Modal.confirm({
      title: t('masterdata.documentParty.deactivateTitle', { name: selectedParty.display_name }),
      content: t('masterdata.documentParty.deactivateContent'),
      okText: t('masterdata.action.deactivate'),
      cancelText: t('common.cancel'),
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          const updated = await deactivateDocumentParty(selectedParty.id)
          setParties((current) => current.map((item) => (item.id === updated.id ? updated : item)))
          setMessage(t('masterdata.documentParty.deactivated'))
          void loadParties()
        } catch (caught) {
          showError(caught, t('masterdata.documentParty.deactivateFailed'))
        }
      },
    })
  }

  return (
    <section className="masterdata-page document-party-page masterdata-entity-page">
      <div className="summary-strip" aria-label={t('masterdata.documentParty.overviewAria')}>
        <Metric label={t('masterdata.documentParty.entityLabel')} value={summary?.total ?? total} />
        <Metric
          label={t('masterdata.documentParty.defaultMetric')}
          value={summary?.default_count ?? 0}
        />
        <Metric
          label={t('masterdata.documentParty.consigneeMetric')}
          value={summary?.consignee_count ?? 0}
        />
        <Metric
          label={t('masterdata.documentParty.issuingBankMetric')}
          value={summary?.issuing_bank_count ?? 0}
        />
      </div>

      {message ? <Alert className="workspace-alert" title={message} type="success" showIcon /> : null}

      <section
        className={
          detailId
            ? 'business-grid masterdata-entity-grid masterdata-detail-page-grid'
            : 'business-grid masterdata-entity-grid'
        }
      >
        {!detailId ? (
          <ListPageShell
            className="masterdata-list-panel"
            icon={<Search size={18} />}
            title={t('masterdata.documentParty.listTitle')}
            toolbar={<form
              className="inline-filters"
              onSubmit={(event) => {
                event.preventDefault()
                setPage(1)
                appliedUrlSearchRef.current = urlQuery.update({
                  q: search.trim(),
                  party_type: typeFilter,
                  status: statusFilter,
                  page: null,
                })
                void loadParties({ pageOverride: 1 })
              }}
            >
              <label className="inline-filter-search">
                {t('masterdata.documentParty.searchLabel')}
                <Input
                  value={search}
                  placeholder={t('masterdata.documentParty.searchPlaceholder')}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </label>
              <label className="inline-filter-compact">
                {t('masterdata.field.type')}
                <Select options={typeFilterOptions} value={typeFilter} onChange={setTypeFilter} />
              </label>
              <label className="inline-filter-compact">
                {t('masterdata.field.status')}
                <Select options={statusFilterOptions} value={statusFilter} onChange={setStatusFilter} />
              </label>
              <div className="filter-actions">
                <Button htmlType="submit" icon={<Search size={16} />}>
                  {t('masterdata.documentParty.query')}
                </Button>
                <Button type="primary" icon={<Plus size={16} />} onClick={openCreate}>
                  {t('masterdata.documentParty.create')}
                </Button>
              </div>
            </form>}

          >
            <ListRefreshError
              error={loadError}
              hasData={parties.length > 0}
              onRetry={() => void loadParties()}
            />
            <Table<DocumentParty>
              scroll={{ x: 1100 }}
            locale={{
              emptyText: (
                <ListEmptyState
                  emptyTitle={t('common.empty.noDataTitle')}
                  error={loadError}
                  filtered={
                    Boolean(search.trim()) || Boolean(typeFilter) || Boolean(statusFilter)
                  }
                  onClearFilters={clearFilters}
                  onRetry={() => void loadParties()}
                />
              ),
            }}
            columns={[
              {
                title: t('masterdata.field.code'),
                dataIndex: 'code',
                width: 130,
                render: (value: string, record: DocumentParty) => (
                  <button
                    className="row-button"
                    type="button"
                    onClick={(event) => stopAndOpenDetail(event, record)}
                  >
                    {value}
                  </button>
                ),
              },
              { title: t('masterdata.field.name'), dataIndex: 'display_name' },
              {
                title: t('masterdata.field.type'),
                dataIndex: 'party_type',
                width: 120,
                render: documentPartyTypeLabel,
              },
              {
                title: t('masterdata.documentParty.relatedCustomer'),
                dataIndex: 'customer_name',
                render: (value) => value ?? t('masterdata.documentParty.generic'),
              },
              { title: t('masterdata.field.country'), dataIndex: 'country', width: 120 },
              {
                title: t('masterdata.field.status'),
                dataIndex: 'status',
                width: 90,
                render: (value: string) => <StatusTag value={value} />,
              },
              {
                title: t('masterdata.field.entry'),
                key: 'detail',
                width: 110,
                render: (_value: unknown, record: DocumentParty) => (
                  <Button size="small" onClick={(event) => stopAndOpenDetail(event, record)}>
                    {t('masterdata.action.viewDetail')}
                  </Button>
                ),
              },
            ]}
            dataSource={parties}
            loading={loading}
            pagination={{
              ...pagination,
              total,
              onChange: (nextPage, nextPageSize) => {
                const next = changePage(nextPage, nextPageSize)
                appliedUrlSearchRef.current = urlQuery.update({
                  page: next.page === 1 ? null : next.page,
                  page_size: next.pageSize === 50 ? null : next.pageSize,
                })
                void loadParties({
                  pageOverride: next.page,
                  pageSizeOverride: next.pageSize,
                })
              },
            }}
            rowClassName={(record) => (record.id === selectedParty?.id ? 'selected-row' : '')}
            rowKey="id"
            size="small"
            onRow={(record) => ({
              onClick: () => setSelectedId(record.id),
            })}
          />
          </ListPageShell>
        ) : null}

        {detailId ? (
          <section className="workspace-panel masterdata-detail-panel masterdata-standalone-detail">
          <div className="panel-heading toolbar-heading">
            <PanelTitle icon={<Building2 size={18} />} title={t('masterdata.documentParty.detailTitle')} />
            {selectedParty ? (
              <div className="section-actions">
                <Button icon={<ArrowLeft size={16} />} onClick={() => onNavigate(detailListUrl(documentPartyPath))}>
                  {t('masterdata.action.backToList')}
                </Button>
                <Button icon={<FilePenLine size={16} />} onClick={openEdit}>
                  {t('masterdata.action.editProfile')}
                </Button>
                <Button danger icon={<Trash2 size={16} />} onClick={confirmDeactivate}>
                  {t('masterdata.action.deactivate')}
                </Button>
              </div>
            ) : null}
          </div>

          {selectedParty ? (
            <>
              <div className="entity-detail-hero">
                <div className="entity-avatar">{selectedParty.display_name.slice(0, 1)}</div>
                <div>
                  <span>{selectedParty.code}</span>
                  <h2>{selectedParty.display_name}</h2>
                  <p>{documentPartyTypeLabel(selectedParty.party_type)}</p>
                </div>
                <div className="section-actions">
                  {selectedParty.is_default ? (
                    <Tag icon={<Star size={12} />} color="gold">
                      {t('masterdata.documentParty.defaultTag')}
                    </Tag>
                  ) : null}
                  <StatusTag value={selectedParty.status} />
                </div>
              </div>

              <dl className="detail-list">
                <div>
                  <dt>{t('masterdata.documentParty.relatedCustomer')}</dt>
                  <dd>{selectedParty.customer_name ?? t('masterdata.documentParty.genericProfile')}</dd>
                </div>
                <div>
                  <dt>{t('masterdata.field.country')}</dt>
                  <dd>{selectedParty.country}</dd>
                </div>
                <div>
                  <dt>{t('masterdata.field.contact')}</dt>
                  <dd>{selectedParty.contact_person ?? t('masterdata.field.notMaintained')}</dd>
                </div>
                <div>
                  <dt>{t('masterdata.documentParty.contactInfo')}</dt>
                  <dd>
                    {selectedParty.email ??
                      selectedParty.phone ??
                      t('masterdata.field.notMaintained')}
                  </dd>
                </div>
                <div>
                  <dt>{t('masterdata.field.address')}</dt>
                  <dd>{selectedParty.address ?? t('masterdata.field.notMaintained')}</dd>
                </div>
                <div>
                  <dt>{t('masterdata.field.taxId')}</dt>
                  <dd>{selectedParty.tax_id ?? t('masterdata.field.notMaintained')}</dd>
                </div>
                <div>
                  <dt>{t('masterdata.field.remarks')}</dt>
                  <dd>{selectedParty.remarks ?? t('common.none')}</dd>
                </div>
                <div>
                  <dt>{t('masterdata.field.owner')}</dt>
                  <dd
                    title={
                      selectedParty.owner_user_id && !selectedOwnerName
                        ? selectedParty.owner_user_id
                        : undefined
                    }
                  >
                    {selectedOwnerName ?? t('masterdata.field.ownerUnassigned')}
                  </dd>
                </div>
              </dl>

              <section className="compact-section bank-card">
                <PanelTitle
                  icon={<Landmark size={18} />}
                  title={t('masterdata.documentParty.bankSection')}
                />
                <dl className="detail-list">
                  <div>
                    <dt>{t('masterdata.documentParty.bankName')}</dt>
                    <dd>{selectedParty.bank_name ?? t('masterdata.field.notMaintained')}</dd>
                  </div>
                  <div>
                    <dt>SWIFT</dt>
                    <dd>{selectedParty.swift_code ?? t('masterdata.field.notMaintained')}</dd>
                  </div>
                  <div>
                    <dt>{t('masterdata.documentParty.accountNo')}</dt>
                    <dd>{selectedParty.account_no ?? t('masterdata.field.notMaintained')}</dd>
                  </div>
                </dl>
              </section>
            </>
          ) : (
            <div className="module-state panel-empty-state">
              <Building2 size={28} />
              <strong>{t('masterdata.documentParty.emptyTitle')}</strong>
              <span>{t('masterdata.documentParty.emptyDescription')}</span>
            </div>
          )}
          </section>
        ) : null}
      </section>

      <Modal
        centered
        footer={null}
        destroyOnHidden
        open={partyModalOpen}
        title={
          editingPartyId
            ? t('masterdata.documentParty.editTitle')
            : t('masterdata.documentParty.createTitle')
        }
        width={1040}
        onCancel={closePartyForm}
      >
        <form className="record-form entity-modal-form" onSubmit={submitParty}>
          <div className="entity-modal-grid">
            <label>
              <span className="form-field-label">
                {t('masterdata.field.code')}
                {!editingPartyId ? <span className="form-required-mark">*</span> : null}
              </span>
              <Input
                id="document-party-field-code"
                disabled={Boolean(editingPartyId)}
                value={form.code}
                onChange={(event) => setForm({ ...form, code: event.target.value })}
                {...invalid('code')}
              />
              {fieldError('code')}
            </label>
            <label>
              {t('masterdata.field.type')}
              <Select
                options={formTypeOptions}
                value={form.party_type}
                onChange={(value) => setForm({ ...form, party_type: value })}
              />
            </label>
            <label>
              {t('masterdata.field.status')}
              <Select
                options={formStatusOptions}
                value={form.status}
                onChange={(value) => setForm({ ...form, status: value })}
              />
            </label>
            <label className="entity-modal-span">
              <span className="form-field-label">
                {t('masterdata.documentParty.displayName')}
                <span className="form-required-mark">*</span>
              </span>
              <Input
                id="document-party-field-display_name"
                value={form.display_name}
                onChange={(event) => setForm({ ...form, display_name: event.target.value })}
                {...invalid('display_name')}
              />
              {fieldError('display_name')}
            </label>
            <label>
              {t('masterdata.documentParty.relatedCustomer')}
              <RemoteSelect
                allowClear
                ariaLabel={t('masterdata.documentParty.relatedCustomer')}
                fetchOptions={fetchCustomerSelectOptions}
                initialOption={
                  form.customer_id
                    ? {
                        value: form.customer_id,
                        label: form.customer_name || form.customer_id,
                      }
                    : undefined
                }
                placeholder={t('masterdata.documentParty.customerPlaceholder')}
                value={form.customer_id}
                onChange={(customerId, option) =>
                  setForm({
                    ...form,
                    customer_id: customerId,
                    customer_name: option?.label ?? '',
                  })
                }
              />
            </label>
            <label>
              <span className="form-field-label">
                {t('masterdata.field.country')}
                <span className="form-required-mark">*</span>
              </span>
              <Input
                id="document-party-field-country"
                value={form.country}
                onChange={(event) => setForm({ ...form, country: event.target.value })}
                {...invalid('country')}
              />
              {fieldError('country')}
            </label>
            <label className="entity-modal-span">
              {t('masterdata.field.address')}
              <Input value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} />
            </label>
          </div>

          <div className="entity-modal-section">
            <div className="form-divider">{t('masterdata.documentParty.contactAndBankSection')}</div>
            <div className="entity-modal-grid">
              <label>
                {t('masterdata.field.contact')}
                <Input
                  value={form.contact_person}
                  onChange={(event) => setForm({ ...form, contact_person: event.target.value })}
                />
              </label>
              <label>
                {t('masterdata.field.email')}
                <Input value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
              </label>
              <label>
                {t('masterdata.field.phone')}
                <Input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} />
              </label>
              <label>
                {t('masterdata.documentParty.bankName')}
                <Input
                  value={form.bank_name}
                  onChange={(event) => setForm({ ...form, bank_name: event.target.value })}
                />
              </label>
              <label>
                SWIFT
                <Input
                  value={form.swift_code}
                  onChange={(event) => setForm({ ...form, swift_code: event.target.value })}
                />
              </label>
              <label>
                {t('masterdata.documentParty.accountNo')}
                <Input
                  value={form.account_no}
                  onChange={(event) => setForm({ ...form, account_no: event.target.value })}
                />
              </label>
              <label>
                {t('masterdata.field.taxId')}
                <Input value={form.tax_id} onChange={(event) => setForm({ ...form, tax_id: event.target.value })} />
              </label>
              <label className="checkbox-label">
                <Checkbox
                  checked={form.is_default}
                  onChange={(event: CheckboxChangeEvent) =>
                    setForm({ ...form, is_default: event.target.checked })
                  }
                />
                {t('masterdata.documentParty.isDefault')}
              </label>
              <label className="entity-modal-span">
                {t('masterdata.field.remarks')}
                <Input.TextArea
                  rows={4}
                  value={form.remarks}
                  onChange={(event) => setForm({ ...form, remarks: event.target.value })}
                />
              </label>
            </div>
          </div>

          <div className="modal-actions">
            <button className="secondary-inline" type="button" onClick={closePartyForm}>
              {t('common.cancel')}
            </button>
            <button className="inline-submit" disabled={submitting} type="submit">
              {editingPartyId
                ? t('masterdata.documentParty.saveButton')
                : t('masterdata.documentParty.create')}
            </button>
          </div>
        </form>
      </Modal>
    </section>
  )
}

function StatusTag({ value }: { value: string }) {
  return (
    <Tag color={value === 'active' ? 'success' : 'default'}>
      {value === 'active' ? t('status.active') : t('status.inactive')}
    </Tag>
  )
}

function initialDocumentPartyForm(): DocumentPartyFormState {
  return {
    code: '',
    party_type: 'consignee',
    display_name: '',
    customer_id: '',
    customer_name: '',
    country: '',
    address: '',
    contact_person: '',
    email: '',
    phone: '',
    bank_name: '',
    swift_code: '',
    account_no: '',
    tax_id: '',
    remarks: '',
    is_default: true,
    status: 'active',
  }
}

function documentPartyToForm(party: DocumentParty): DocumentPartyFormState {
  return {
    code: party.code,
    party_type: party.party_type,
    display_name: party.display_name,
    customer_id: party.customer_id ?? '',
    customer_name: party.customer_name ?? '',
    country: party.country,
    address: party.address ?? '',
    contact_person: party.contact_person ?? '',
    email: party.email ?? '',
    phone: party.phone ?? '',
    bank_name: party.bank_name ?? '',
    swift_code: party.swift_code ?? '',
    account_no: party.account_no ?? '',
    tax_id: party.tax_id ?? '',
    remarks: party.remarks ?? '',
    is_default: party.is_default,
    status: party.status,
  }
}

type DocumentPartyFormErrorField = 'code' | 'display_name' | 'country'

type DocumentPartyFormError = {
  field: DocumentPartyFormErrorField
  message: string
}

function validateDocumentPartyForm(
  form: DocumentPartyFormState,
  requireCode: boolean,
): DocumentPartyFormError | null {
  if (requireCode && !form.code.trim()) {
    return { field: 'code', message: t('masterdata.documentParty.validation.codeRequired') }
  }
  if (!form.display_name.trim()) {
    return {
      field: 'display_name',
      message: t('masterdata.documentParty.validation.displayNameRequired'),
    }
  }
  if (!form.country.trim()) {
    return { field: 'country', message: t('masterdata.documentParty.validation.countryRequired') }
  }
  return null
}

function documentPartyPayload(form: DocumentPartyFormState): DocumentPartyCreatePayload {
  return {
    code: form.code.trim(),
    party_type: form.party_type,
    display_name: form.display_name.trim(),
    customer_id: emptyToNull(form.customer_id),
    customer_name: emptyToNull(form.customer_name),
    country: form.country.trim(),
    address: emptyToNull(form.address),
    contact_person: emptyToNull(form.contact_person),
    email: emptyToNull(form.email),
    phone: emptyToNull(form.phone),
    bank_name: emptyToNull(form.bank_name),
    swift_code: emptyToNull(form.swift_code),
    account_no: emptyToNull(form.account_no),
    tax_id: emptyToNull(form.tax_id),
    remarks: emptyToNull(form.remarks),
    is_default: form.is_default,
    status: form.status,
  }
}

function documentPartyUpdatePayload(form: DocumentPartyFormState): DocumentPartyUpdatePayload {
  const { code: _code, ...payload } = documentPartyPayload(form)
  return payload
}

function emptyToNull(value: string): string | null {
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}
