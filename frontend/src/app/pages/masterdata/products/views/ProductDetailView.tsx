// 商品资料：独立详情页（图片、基础信息、配件、关联客户、业务记录）

import { Button, Image, Table } from 'antd'
import { cloneElement, type ReactElement } from 'react'
import { ArrowLeft, FilePenLine, LayoutDashboard, Plus, Trash2, Users, X } from 'lucide-react'

import type {
  Product,
  ProductCustomer,
  ProductExport,
  ProductTransaction,
} from '@/api'
import { t } from '@/app/appI18n'
import { PanelTitle } from '@/shared/ui'
import { accessoryRuleLabel, productImageNames, productImages, productTransactionSourceLabel } from '../productHelpers'
import { formatRatePercent } from '../formatters'

type Props = {
  product: Product | null
  customers: ProductCustomer[]
  transactions: ProductTransaction[]
  exportResult: ProductExport | null
  loading?: boolean
  onBack: () => void
  onEdit: () => void
  onDeactivate: () => void
  onAddAccessory: () => void
  onEditAccessory: (accessory: Product['accessories'][number]) => void
  onDeleteAccessory: (accessory: Product['accessories'][number]) => void
}

export function ProductDetailView({
  product,
  customers,
  transactions,
  exportResult,
  loading = false,
  onBack,
  onEdit,
  onDeactivate,
  onAddAccessory,
  onEditAccessory,
  onDeleteAccessory,
}: Props) {
  const images = product ? productImages(product) : []
  const imageNames = product ? productImageNames(product) : []

  return (
    <section className="workspace-panel detail-panel product-standalone-detail">
      <div className="panel-heading toolbar-heading">
        <PanelTitle icon={<LayoutDashboard size={18} />} title={t('masterdata.product.detailTitle')} />
        {product ? (
          <div className="section-actions">
            <Button icon={<ArrowLeft size={16} />} onClick={onBack}>
              {t('masterdata.product.backToList')}
            </Button>
            <Button icon={<FilePenLine size={16} />} onClick={onEdit}>
              {t('masterdata.product.edit')}
            </Button>
            <Button danger icon={<Trash2 size={16} />} onClick={onDeactivate}>
              {t('masterdata.product.deactivate')}
            </Button>
          </div>
        ) : null}
      </div>
      {product ? (
        <>
          <div className="product-detail-layout">
            <div className="product-gallery">
              <div className="product-gallery-head">
                <span>{t('masterdata.product.field.image')}</span>
                <span>
                  {t('masterdata.product.imageCount', { count: images.length })}
                </span>
              </div>
              {images.length > 0 ? (
                <Image.PreviewGroup
                  classNames={{ popup: { root: 'product-image-preview' } }}
                  preview={{
                    closeIcon: (
                      <span role="img" aria-label={t('masterdata.product.preview.close')}>
                        <X size={20} aria-hidden />
                      </span>
                    ),
                    actionsRender: (originalNode, { icons }) => cloneElement(originalNode, {},
                      (['prev', 'flipY', 'flipX', 'rotateLeft', 'rotateRight', 'zoomOut', 'zoomIn', 'next'] as const).map((action) => {
                        const icon = icons[`${action}Icon`]
                        return icon ? cloneElement(icon as ReactElement<{ 'aria-label': string }>, {
                          key: action,
                          'aria-label': t(`masterdata.product.preview.${action}`),
                        }) : null
                      }),
                    ),
                    // 大图预览同样保留文件名与可访问名称，避免多图时只能看到图片本身。
                    imageRender: (originalNode, { current }) => {
                      const fileName =
                        imageNames[current] ||
                        t('masterdata.product.imageFallbackName', { index: current + 1 })
                      const alt = t('masterdata.product.imageAccessibleName', {
                        name: product.cn_name,
                        index: current + 1,
                        fileName,
                      })
                      return (
                        <figure className="product-preview-figure">
                          {cloneElement(originalNode as ReactElement<{ alt?: string }>, { alt })}
                          <figcaption className="product-preview-name">{fileName}</figcaption>
                        </figure>
                      )
                    },
                  }}
                >
                  <div className="product-gallery-grid">
                    {images.map((url, index) => (
                      <div
                        className={`product-gallery-item${index === 0 ? ' is-primary' : ''}`}
                        key={`${url}-${index}`}
                      >
                        <Image
                          alt={t('masterdata.product.imageAccessibleName', {
                            name: product.cn_name,
                            index: index + 1,
                            fileName:
                              imageNames[index] ||
                              t('masterdata.product.imageFallbackName', { index: index + 1 }),
                          })}
                          preview={{ mask: t('masterdata.product.viewLargeImage') }}
                          src={url}
                        />
                        <span className="product-image-name" title={imageNames[index] || undefined}>
                          {imageNames[index] || t('masterdata.product.imageFallbackName', { index: index + 1 })}
                        </span>
                        {index === 0 ? (
                          <span className="product-image-primary">
                            {t('masterdata.product.primaryImage')}
                          </span>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </Image.PreviewGroup>
              ) : (
                <div className="product-gallery-empty">{t('masterdata.product.noImage')}</div>
              )}
            </div>
            <dl className="detail-list">
                <div><dt>{t('masterdata.product.field.code')}</dt><dd>{product.code}</dd></div>
              <div>
                <dt>{t('masterdata.product.field.cnName')}</dt>
                <dd>{product.cn_name}</dd>
              </div>
              <div>
                <dt>{t('masterdata.product.field.enName')}</dt>
                <dd>{product.en_name}</dd>
              </div>
              <div>
                <dt>{t('masterdata.product.field.specificationModel')}</dt>
                <dd>
                  {product.specification ?? t('masterdata.product.notFilled')} /{' '}
                  {product.model ?? t('masterdata.product.notFilled')}
                </dd>
              </div>
              <div>
                <dt>{t('masterdata.product.field.customsCode')}</dt>
                <dd>{product.customs_code}</dd>
              </div>
              <div>
                <dt>{t('masterdata.product.field.taxRebateRate')}</dt>
                <dd>
                  {formatRatePercent(product.tax_rate) ?? t('masterdata.product.notFilled')} /{' '}
                  {formatRatePercent(product.rebate_rate) ?? t('masterdata.product.notFilled')}
                </dd>
              </div>
              <div>
                <dt>{t('masterdata.product.field.status')}</dt>
                <dd>
                  {product.status === 'active'
                    ? t('status.active')
                    : t('status.inactive')}
                </dd>
              </div>
              <div>
                <dt>{t('masterdata.product.field.packageInfo')}</dt>
                <dd>{product.package_info}</dd>
              </div>
            </dl>
          </div>

          <div className="compact-section section-actions">
            <Button icon={<Plus size={16} />} onClick={onAddAccessory}>
              {t('masterdata.product.accessory.add')}
            </Button>
          </div>

          <Table
            className="compact-section"
            columns={[
              { title: t('masterdata.product.field.accessoryName'), dataIndex: 'accessory_name' },
              {
                title: t('masterdata.product.field.unitConsumption'),
                dataIndex: 'unit_consumption',
              },
              { title: t('masterdata.product.field.unit'), dataIndex: 'unit' },
              {
                title: t('masterdata.product.field.defaultSupplier'),
                dataIndex: 'default_supplier_name',
              },
              {
                title: t('masterdata.product.field.purchaseSplit'),
                dataIndex: 'purchase_split_rule',
                render: accessoryRuleLabel,
              },
              {
                title: t('masterdata.product.field.actions'),
                width: 150,
                render: (_, record) => (
                  <div className="table-actions">
                    <Button size="small" onClick={() => onEditAccessory(record)}>
                      {t('common.edit')}
                    </Button>
                    <Button danger size="small" onClick={() => onDeleteAccessory(record)}>
                      {t('common.delete')}
                    </Button>
                  </div>
                ),
              },
            ]}
            dataSource={product.accessories}
            pagination={false}
            rowKey="id"
            size="small"
          />

          <div className="compact-section">
            <PanelTitle icon={<Users size={16} />} title={t('masterdata.product.related.title')} />
            <Table<ProductCustomer>
              columns={[
                { title: t('masterdata.product.related.customer'), dataIndex: 'customer_name' },
                {
                  title: t('masterdata.product.related.contractCount'),
                  dataIndex: 'contract_count',
                  width: 90,
                },
                {
                  title: t('masterdata.product.related.totalQuantity'),
                  dataIndex: 'total_quantity',
                  width: 110,
                },
                {
                  title: t('masterdata.product.related.totalAmount'),
                  dataIndex: 'total_amount',
                  width: 120,
                },
                {
                  title: t('masterdata.product.related.lastContract'),
                  dataIndex: 'last_contract_date',
                  width: 130,
                },
              ]}
              dataSource={customers}
              locale={{ emptyText: t('masterdata.product.related.empty') }}
              pagination={false}
              rowKey={(record) => record.customer_id ?? record.customer_name}
              size="small"
            />
          </div>

          <div className="compact-section">
            <PanelTitle
              icon={<LayoutDashboard size={16} />}
              title={t('masterdata.product.transactions.title')}
            />
            <Table<ProductTransaction>
              columns={[
                {
                  title: t('masterdata.product.transactions.source'),
                  dataIndex: 'source_type',
                  width: 110,
                  render: productTransactionSourceLabel,
                },
                {
                  title: t('masterdata.product.transactions.sourceCode'),
                  dataIndex: 'source_code',
                  width: 160,
                },
                {
                  title: t('masterdata.product.transactions.date'),
                  dataIndex: 'occurred_at',
                  width: 120,
                },
                {
                  title: t('masterdata.product.transactions.counterparty'),
                  dataIndex: 'counterparty_name',
                  width: 150,
                },
                {
                  title: t('masterdata.product.transactions.quantity'),
                  width: 120,
                  render: (_, record) =>
                    record.quantity ? `${record.quantity} ${record.unit ?? ''}` : '-',
                },
                {
                  title: t('masterdata.product.transactions.amount'),
                  dataIndex: 'amount',
                  width: 120,
                },
                {
                  title: t('masterdata.product.transactions.summary'),
                  dataIndex: 'summary',
                },
              ]}
              dataSource={transactions}
              locale={{ emptyText: t('masterdata.product.transactions.empty') }}
              pagination={false}
              rowKey={(record) =>
                `${record.source_type}-${record.source_code}-${record.occurred_at}`
              }
              size="small"
            />
          </div>

          {exportResult ? (
            <section className="export-preview compact-section">
              <strong>{exportResult.filename}</strong>
              <pre>{exportResult.content.slice(0, 1200)}</pre>
            </section>
          ) : null}
        </>
      ) : loading ? null : (
        <div className="module-state panel-empty-state">
          <LayoutDashboard size={28} />
          <strong>{t('masterdata.product.empty.title')}</strong>
          <span>{t('masterdata.product.empty.description')}</span>
        </div>
      )}
    </section>
  )
}
