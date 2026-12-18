import { Button, Input, Table } from 'antd'
import { Plus, Search } from 'lucide-react'

import type { PurchaseInquiry } from '@/api'
import { ListPageShell, FormSelect, RemoteSelect } from '@/shared/ui'
import { fetchProductFilterOptions, fetchSupplierSelectOptions, resolveProductSelectOption, resolveSupplierSelectOption } from '@/shared/entityOptions'
import { ListEmptyState, ListRefreshError } from '@/shared/ui/ListEmptyState'
import { formatDate, formatUnitPrice } from '@/app/pages/appHelpers'
import { t } from '@/app/appI18n'
import { purchaseInquiryStatusOptions } from '@/shared/formOptions'

import { lowestSupplierQuotation, purchaseInquiryStatusLabel } from '../purchaseInquiryHelpers'
import type { usePurchaseInquiriesList } from '../hooks/usePurchaseInquiriesList'

type Props = {
  model: ReturnType<typeof usePurchaseInquiriesList>
  onCreate: () => void
}

export function PurchaseInquiryListPanel({ model, onCreate }: Props) {
  return (
    <ListPageShell
      className="product-list-panel"
      icon={<Search size={18} />}
      title={t('purchase.inquiry.list.title')}
      toolbar={
        <form
          className="inline-filters"
          onSubmit={(event) => {
            event.preventDefault()
            model.submitFilters()
          }}
        >
          <label>
            {t('purchase.inquiry.list.searchLabel')}
            <Input
              value={model.search}
              placeholder={t('purchase.inquiry.list.searchPlaceholder')}
              onChange={(event) => model.setSearch(event.target.value)}
            />
          </label>
          <label>
            {t('purchase.inquiry.list.statusFilter')}
            <FormSelect
              value={model.statusFilter}
              onChange={(event) => model.setStatusFilter(event.target.value)}
            >
              <option value="">{t('purchase.inquiry.list.allStatuses')}</option>
              {purchaseInquiryStatusOptions.map((item) => (
                <option key={item.value} value={item.value}>
                  {t(item.labelKey)}
                </option>
              ))}
            </FormSelect>
          </label>
          <label>
            {t('purchase.inquiry.list.productFilter')}
            <RemoteSelect
              ariaLabel={t('purchase.inquiry.list.productFilter')}
              fetchOptions={fetchProductFilterOptions}
              resolveOption={resolveProductSelectOption}
              value={model.productFilter}
              placeholder={t('purchase.inquiry.list.productFilterPlaceholder')}
              onChange={(value) => model.setProductFilter(value)}
            />
          </label>
          <label>
            {t('purchase.inquiry.list.supplierFilter')}
            <RemoteSelect
              ariaLabel={t('purchase.inquiry.list.supplierFilter')}
              fetchOptions={fetchSupplierSelectOptions}
              resolveOption={resolveSupplierSelectOption}
              value={model.supplierFilter}
              placeholder={t('purchase.inquiry.list.supplierFilterPlaceholder')}
              onChange={(value) => model.setSupplierFilter(value)}
            />
          </label>
          <div className="filter-actions">
            <Button htmlType="submit" icon={<Search size={16} />}>
              {t('purchase.inquiry.list.query')}
            </Button>
            <Button htmlType="button" icon={<Plus size={16} />} onClick={onCreate}>
              {t('purchase.inquiry.list.create')}
            </Button>
          </div>
        </form>
      }
    >
      <ListRefreshError
        error={model.loadError}
        hasData={model.inquiries.length > 0}
        onRetry={() => void model.loadInquiries()}
      />
      <Table<PurchaseInquiry>
        scroll={{ x: 1100 }}
        columns={[
          {
            title: t('purchase.inquiry.field.code'),
            dataIndex: 'code',
            render: (value: string, record: PurchaseInquiry) => (
              <button
                className="row-button"
                type="button"
                onClick={(event) => model.stopAndOpenInquiryDetail(event, record)}
              >
                {value}
              </button>
            ),
          },
          {
            title: t('purchase.inquiry.field.status'),
            dataIndex: 'status',
            render: purchaseInquiryStatusLabel,
          },
          {
            title: t('purchase.inquiry.field.product'),
            dataIndex: 'lines',
            render: (_, inquiry) =>
              `${inquiry.lines[0]?.product_code ?? t('purchase.inquiry.detail.notFilled')} / ${inquiry.lines[0]?.product_name ?? t('purchase.inquiry.detail.notFilled')}`,
          },
          {
            title: t('purchase.inquiry.field.inquiryDay'),
            dataIndex: 'inquiry_date',
            render: formatDate,
          },
          {
            title: t('purchase.inquiry.field.quoteCount'),
            dataIndex: 'quotations',
            render: (_, inquiry) => inquiry.quotations.length,
          },
          {
            title: t('purchase.inquiry.field.lowestPrice'),
            dataIndex: 'quotations',
            render: (_, inquiry) => {
              const lowest = lowestSupplierQuotation(inquiry.quotations)
              return lowest
                ? formatUnitPrice(lowest.unit_price, lowest.currency)
                : t('purchase.inquiry.detail.notQuoted')
            },
          },
          {
            title: t('purchase.inquiry.field.entry'),
            key: 'detail',
            width: 110,
            render: (_: unknown, record: PurchaseInquiry) => (
              <Button size="small" onClick={(event) => model.stopAndOpenInquiryDetail(event, record)}>
                {t('purchase.inquiry.action.viewDetail')}
              </Button>
            ),
          },
        ]}
        dataSource={model.inquiries}
        locale={{
          emptyText: (
            <ListEmptyState
              createLabel={t('purchase.inquiry.list.create')}
              emptyDescription={t('purchase.inquiry.list.emptyDescription')}
              emptyTitle={t('purchase.inquiry.list.emptyTitle')}
              error={model.loadError}
              filtered={
                Boolean(model.search.trim()) ||
                Boolean(model.statusFilter) ||
                Boolean(model.productFilter.trim()) ||
                Boolean(model.supplierFilter.trim())
              }
              onCreate={onCreate}
              onClearFilters={model.clearFilters}
              onRetry={() => void model.loadInquiries()}
            />
          ),
        }}
        loading={model.loading}
        pagination={{
          ...model.pagination,
          onChange: (nextPage, nextPageSize) => model.changeListPage(nextPage, nextPageSize),
        }}
        rowClassName={(record) => (record.id === model.selectedInquiry?.id ? 'selected-row' : '')}
        rowKey="id"
        size="small"
        onRow={(record) => ({
          onClick: () => model.setSelectedInquiryId(record.id),
        })}
      />
    </ListPageShell>
  )
}
