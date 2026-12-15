import { RequiredInput } from '@/shared/ui/RequiredInput'
import { RequiredMark } from '@/shared/ui/FieldFeedback'
// 开票通知：从报关单证生成开票通知的弹窗与行项目字段

import { Button, Input, Modal } from 'antd'
import { LayoutDashboard } from 'lucide-react'
import { useRef } from 'react'

import { t } from '@/app/appI18n'
import { PanelTitle, RemoteSelect } from '@/shared/ui'
import {
  fetchProductSelectOptions,
  fetchPurchaseContractOptions,
  fetchSupplierSelectOptions,
} from '@/shared/entityOptions'
import type { PurchaseInvoiceNoticeFormState } from '../invoiceNoticeHelpers'
import type { PurchaseInvoiceNoticesModel } from '../hooks/usePurchaseInvoiceNotices'

type Props = {
  model: PurchaseInvoiceNoticesModel
}

export function PurchaseInvoiceGenerateModal({ model }: Props) {
  const {
    invoiceModalOpen,
    invoiceSubmitting,
    form,
    setForm,
    customsDeclarationNoError,
    setCustomsDeclarationNoError,
    closeGenerateModal,
    generateFromCustoms,
  } = model

  return (
    <Modal
      destroyOnHidden
      centered
      footer={null}
      open={invoiceModalOpen}
      title={t('purchase.invoiceNotice.form.generateTitle')}
      width={1040}
      onCancel={closeGenerateModal}
    >
      <div className="workflow-modal-content entity-modal-form">
        <PanelTitle
          icon={<LayoutDashboard size={18} />}
          title={t('purchase.invoiceNotice.form.generateFromCustoms')}
        />
        <form className="record-form" onSubmit={generateFromCustoms}>
          <div className="form-pair two">
            <label htmlFor="purchase-invoice-customs-id">
              {t('purchase.invoiceNotice.field.customsDeclarationId')}
              <Input
                id="purchase-invoice-customs-id"
                aria-label={t('purchase.invoiceNotice.field.customsDeclarationId')}
                aria-describedby="purchase-invoice-customs-id-hint"
                value={form.customs_declaration_id}
                onChange={(event) =>
                  setForm({ ...form, customs_declaration_id: event.target.value })
                }
              />
              <span className="field-hint" id="purchase-invoice-customs-id-hint">
                {t('purchase.invoiceNotice.field.customsDeclarationIdHint')}
              </span>
            </label>
            <label htmlFor="purchase-invoice-customs-no">
              <span>{t('purchase.invoiceNotice.field.customsDeclarationNo')}<RequiredMark /></span>
              <RequiredInput
                id="purchase-invoice-customs-no"
                aria-invalid={Boolean(customsDeclarationNoError)}
                aria-describedby="purchase-invoice-customs-no-error"
                value={form.customs_declaration_no}
                onChange={(event) => {
                  setCustomsDeclarationNoError('')
                  setForm({ ...form, customs_declaration_no: event.target.value })
                }}
              />
              {customsDeclarationNoError ? (
                <span className="form-field-error" id="purchase-invoice-customs-no-error">
                  {customsDeclarationNoError}
                </span>
              ) : null}
            </label>
          </div>
          <div className="form-pair three">
            <label htmlFor="purchase-invoice-declaration-date">
              <span>{t('purchase.invoiceNotice.field.declarationDate')}<RequiredMark /></span>
              <RequiredInput
                id="purchase-invoice-declaration-date"
                type="date"
                value={form.declaration_date}
                onInput={(event) => setForm({ ...form, declaration_date: event.currentTarget.value })}
              />
            </label>
            <label htmlFor="purchase-invoice-notice-date">
              <span>{t('purchase.invoiceNotice.field.noticeDate')}<RequiredMark /></span>
              <RequiredInput
                id="purchase-invoice-notice-date"
                type="date"
                value={form.notice_date}
                onInput={(event) => setForm({ ...form, notice_date: event.currentTarget.value })}
              />
            </label>
            <label htmlFor="purchase-invoice-currency">
              <span>{t('purchase.invoiceNotice.field.currency')}<RequiredMark /></span>
              <RequiredInput
                id="purchase-invoice-currency"
                value={form.currency}
                onChange={(event) => setForm({ ...form, currency: event.target.value })}
              />
            </label>
          </div>
          <label htmlFor="purchase-invoice-remarks">
            {t('purchase.invoiceNotice.field.generateRemarks')}
            <Input
              id="purchase-invoice-remarks"
              value={form.remarks}
              onChange={(event) => setForm({ ...form, remarks: event.target.value })}
            />
          </label>

          <PurchaseInvoiceLineFields
            form={form}
            lineKey="a"
            required
            setForm={setForm}
            title={t('purchase.invoiceNotice.form.supplierSectionA')}
          />
          <PurchaseInvoiceLineFields
            form={form}
            lineKey="b"
            setForm={setForm}
            title={t('purchase.invoiceNotice.form.supplierSectionB')}
          />

          <Button htmlType="submit" loading={invoiceSubmitting} type="primary">
            {t('purchase.invoiceNotice.action.generate')}
          </Button>
        </form>
      </div>
    </Modal>
  )
}

function PurchaseInvoiceLineFields({
  form,
  lineKey,
  required = false,
  setForm,
  title,
}: {
  form: PurchaseInvoiceNoticeFormState
  lineKey: 'a' | 'b'
  required?: boolean
  setForm: (form: PurchaseInvoiceNoticeFormState) => void
  title: string
}) {
  const suffix = lineKey
  const unitBeforeProduct = useRef<string | null>(null)
  const values = {
    supplier_id: form[`supplier_id_${suffix}`],
    supplier_name: form[`supplier_name_${suffix}`],
    purchase_contract_id: form[`purchase_contract_id_${suffix}`],
    purchase_contract_no: form[`purchase_contract_no_${suffix}`],
    product_id: form[`product_id_${suffix}`],
    product_code: form[`product_code_${suffix}`],
    product_name: form[`product_name_${suffix}`],
    customs_name: form[`customs_name_${suffix}`],
    invoice_name: form[`invoice_name_${suffix}`],
    quantity: form[`quantity_${suffix}`],
    unit: form[`unit_${suffix}`],
    amount: form[`amount_${suffix}`],
    remark: form[`remark_${suffix}`],
  }

  function restoreUnit() {
    const unit = unitBeforeProduct.current ?? values.unit
    unitBeforeProduct.current = null
    return unit
  }

  function update(field: keyof typeof values, value: string) {
    if (field === 'unit') unitBeforeProduct.current = null
    setForm({
      ...form,
      [`${field}_${suffix}`]: value,
    } as PurchaseInvoiceNoticeFormState)
  }

  return (
    <>
      <div className="form-divider">{title}</div>
      <div className="form-pair two">
        <label>
          {t('purchase.invoiceNotice.field.supplier')}
          <RemoteSelect
            allowClear
            ariaLabel={t('purchase.invoiceNotice.field.supplier')}
            fetchOptions={fetchSupplierSelectOptions}
            initialOption={
              values.supplier_id
                ? {
                    value: values.supplier_id,
                    label: values.supplier_name || values.supplier_id,
                  }
                : undefined
            }
            placeholder={t('purchase.invoiceNotice.field.supplierPlaceholder')}
            value={values.supplier_id}
            onChange={(supplierId, option) =>
              setForm({
                ...form,
                [`supplier_id_${suffix}`]: supplierId,
                [`supplier_name_${suffix}`]: option?.label ?? '',
                [`purchase_contract_id_${suffix}`]: '',
                [`purchase_contract_no_${suffix}`]: '',
                [`product_id_${suffix}`]: '',
                [`product_code_${suffix}`]: '',
                [`product_name_${suffix}`]: '',
                [`unit_${suffix}`]: restoreUnit(),
              } as PurchaseInvoiceNoticeFormState)
            }
          />
        </label>
        <label>
          {t('purchase.invoiceNotice.field.purchaseContractNo')}
          <RemoteSelect
            allowClear
            ariaLabel={t('purchase.invoiceNotice.field.purchaseContractNo')}
            fetchOptions={fetchPurchaseContractOptions}
            initialOption={
              values.purchase_contract_id
                ? {
                    value: values.purchase_contract_id,
                    label: values.purchase_contract_no || values.purchase_contract_id,
                  }
                : undefined
            }
            placeholder={t('purchase.invoiceNotice.field.purchaseContractPlaceholder')}
            value={values.purchase_contract_id}
            onChange={(contractId, option) =>
              setForm({
                ...form,
                [`purchase_contract_id_${suffix}`]: contractId,
                [`purchase_contract_no_${suffix}`]: option?.label ?? '',
              } as PurchaseInvoiceNoticeFormState)
            }
          />
        </label>
      </div>
      <label>
        {t('purchase.invoiceNotice.field.product')}
        <RemoteSelect
          allowClear
          ariaLabel={t('purchase.invoiceNotice.field.product')}
          fetchOptions={fetchProductSelectOptions}
          initialOption={
            values.product_id
              ? {
                  value: values.product_id,
                  label: values.product_name || values.product_code || values.product_id,
                  description: values.product_code,
                }
              : undefined
          }
          placeholder={t('purchase.invoiceNotice.field.productPlaceholder')}
          value={values.product_id}
          onChange={(productId, option) => {
            const productUnit = option?.unit?.trim()
            let unit = values.unit
            if (productUnit) {
              unitBeforeProduct.current ??= values.unit
              unit = productUnit
            } else {
              unit = restoreUnit()
            }
            setForm({
              ...form,
              [`product_id_${suffix}`]: productId,
              [`product_code_${suffix}`]: option?.description ?? '',
              [`product_name_${suffix}`]: option?.label ?? '',
              [`unit_${suffix}`]: unit,
            } as PurchaseInvoiceNoticeFormState)
          }}
        />
      </label>
      <div className="form-pair two">
        <label htmlFor={`purchase-invoice-customs-name-${suffix}`}>
          {t('purchase.invoiceNotice.field.customsName')}
          <Input
            id={`purchase-invoice-customs-name-${suffix}`}
            required={required}
            value={values.customs_name}
            onChange={(event) => update('customs_name', event.target.value)}
          />
        </label>
        <label htmlFor={`purchase-invoice-name-${suffix}`}>
          {t('purchase.invoiceNotice.field.invoiceName')}
          <Input
            id={`purchase-invoice-name-${suffix}`}
            required={required}
            value={values.invoice_name}
            onChange={(event) => update('invoice_name', event.target.value)}
          />
        </label>
      </div>
      <div className="form-pair three">
        <label htmlFor={`purchase-invoice-quantity-${suffix}`}>
          {t('purchase.invoiceNotice.field.invoiceQuantity')}
          <Input
            id={`purchase-invoice-quantity-${suffix}`}
            min="0.0001"
            required={required}
            step="0.0001"
            type="number"
            value={values.quantity}
            onChange={(event) => update('quantity', event.target.value)}
          />
        </label>
        <label htmlFor={`purchase-invoice-unit-${suffix}`}>
          {t('purchase.invoiceNotice.field.unit')}
          <Input
            id={`purchase-invoice-unit-${suffix}`}
            required={required}
            value={values.unit}
            onChange={(event) => update('unit', event.target.value)}
          />
        </label>
        <label htmlFor={`purchase-invoice-amount-${suffix}`}>
          {t('purchase.invoiceNotice.field.amount')}
          <Input
            id={`purchase-invoice-amount-${suffix}`}
            min="0"
            step="0.01"
            type="number"
            value={values.amount}
            onChange={(event) => update('amount', event.target.value)}
          />
        </label>
      </div>
      <label htmlFor={`purchase-invoice-remark-${suffix}`}>
        {t('purchase.invoiceNotice.field.lineRemarks')}
        <Input
          id={`purchase-invoice-remark-${suffix}`}
          value={values.remark}
          onChange={(event) => update('remark', event.target.value)}
        />
      </label>
    </>
  )
}
