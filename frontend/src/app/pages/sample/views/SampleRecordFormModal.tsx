import { FieldFeedback, RequiredMark } from '@/shared/ui/FieldFeedback'
import { RequiredInput } from '@/shared/ui/RequiredInput'
import { Input, Modal } from 'antd'
import { useEffect, useRef, useState, type FormEvent } from 'react'

import { listSampleRequests } from '@/api'
import { fetchPurchaseContractOptions } from '@/shared/entityOptions'
import { t } from '@/app/appI18n'
import { FormSelect, RemoteSelect } from '@/shared/ui'
import {
  sampleRecordStatusOptions,
  sampleRecordTypeOptions,
  sampleSourceTypeOptions,
} from '@/shared/formOptions'
import { useSampleFormOptions } from '../hooks/useSampleFormOptions'
import type { SampleRecordFormState } from '../sampleRecordFormHelpers'
import { SampleImageUploadFields } from './SampleImageUploadFields'

async function completedRequestOptions(query: string) {
  const result = await listSampleRequests({ status: 'completed', q: query.trim() || undefined, limit: 20 })
  return result.items.map(request => ({
    value: request.id,
    label: request.code,
    description: [request.customer_name, request.product_name, request.supplier_name].filter(Boolean).join(' / '),
  }))
}

type Props = {
  open: boolean
  form: SampleRecordFormState
  submitting: boolean
  onFormChange: (form: SampleRecordFormState) => void
  onClose: () => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  onImport: () => void
}

export function SampleRecordFormModal({
  open,
  form,
  submitting,
  onFormChange,
  onClose,
  onSubmit,
  onImport,
}: Props) {
  const { fetchCustomers, fetchProducts, fetchSuppliers, getCustomer, getProduct, getSupplier } =
    useSampleFormOptions()
  const unitBeforeProduct = useRef<string | null>(null)
  const unitManuallyEdited = useRef(false)

  const [validationShown, setValidationShown] = useState(false)
  const fromRequest = form.source_type === 'sample_request'
  const missingSource = Boolean(form.source_type && !form.source_id)
  const invalidSource = validationShown && missingSource
  const sourceFields: Record<string, string> = {
    customer: 'sample-record-customer',
    supplier: 'sample-record-supplier',
    purchase_contract: 'sample-record-contract',
    sample_request: 'sample-record-request',
  }
  const sourceField = sourceFields[form.source_type]

  function validateSource() {
    setValidationShown(true)
    if (!missingSource) return true
    document.getElementById(sourceField)?.focus()
    return false
  }

  function sourceFeedback(id: string) {
    if (id !== sourceField || !invalidSource) return null
    return <FieldFeedback id={id} error={t('sample.record.field.selectSource')} />
  }

  function sourceProps(id: string) {
    const invalid = invalidSource && id === sourceField
    return {
      id,
      required: id === sourceField,
      ariaInvalid: invalid,
      ariaDescribedBy: invalid ? id + '-error' : undefined,
      status: invalid ? 'error' as const : undefined,
    }
  }

  // Derive the source from the same selection used for the business fields.
  function updateAssociation(next: SampleRecordFormState) {
    let id = ''
    let code = ''
    if (next.source_type === 'customer') {
      id = next.customer_id
      code = getCustomer(id)?.code ?? ''
    } else if (next.source_type === 'supplier') {
      id = next.supplier_id
      code = getSupplier(id)?.code ?? ''
    } else if (next.source_type === 'purchase_contract') {
      id = next.purchase_contract_id
      code = next.purchase_contract_no
    } else if (next.source_type === 'sample_request' && fromRequest) {
      id = next.source_id
      code = next.source_code
    }
    onFormChange({ ...next, source_id: id, source_code: code })
  }

  useEffect(() => {
    if (!open) {
      setValidationShown(false)
      unitBeforeProduct.current = null
      unitManuallyEdited.current = false
    }
  }, [open])

  function applyCustomer(customerId: string) {
    if (!customerId) {
      updateAssociation({ ...form, customer_id: '', customer_name: '' })
      return
    }
    const customer = getCustomer(customerId)
    updateAssociation({
      ...form,
      customer_id: customerId,
      customer_name:
        customer?.cn_name || customer?.en_name || customer?.code || '',
    })
  }

  function applyProduct(productId: string) {
    const product = productId ? getProduct(productId) : undefined
    const productUnit = product?.unit?.trim()
    let unit = form.unit
    if (productUnit && !unitManuallyEdited.current) {
      unitBeforeProduct.current ??= form.unit
      unit = productUnit
    } else if (unitBeforeProduct.current !== null) {
      unit = unitBeforeProduct.current
      unitBeforeProduct.current = null
    }
    onFormChange({
      ...form,
      product_id: productId,
      product_code: product?.code ?? '',
      product_name: product?.cn_name || product?.en_name || '',
      unit,
    })
  }

  function applySupplier(supplierId: string) {
    if (!supplierId) {
      updateAssociation({ ...form, supplier_id: '', supplier_name: '' })
      return
    }
    const supplier = getSupplier(supplierId)
    updateAssociation({
      ...form,
      supplier_id: supplierId,
      supplier_name:
        supplier?.cn_name || supplier?.en_name || supplier?.code || '',
    })
  }

  return (
    <Modal
      destroyOnHidden
      centered
      footer={null}
      open={open}
      title={t('sample.record.modal.createTitle')}
      width={1040}
      onCancel={onClose}
    >
      <form
        className="record-form entity-modal-form sample-modal-form"
        onSubmit={(event) => {
          event.preventDefault()
          if (validateSource()) onSubmit(event)
        }}
      >
        <label>
          {t('sample.record.field.code')}
          <Input
            readOnly
            value={form.code}
            placeholder={t('sample.record.form.codeAutoGenerated')}
          />
        </label>
        <label htmlFor="sample-record-type">
          {t('sample.record.field.sampleType')}
          <FormSelect
            id="sample-record-type"
            value={form.sample_type}
            onChange={(event) => onFormChange({ ...form, sample_type: event.target.value })}
          >
            {sampleRecordTypeOptions.map((item) => (
              <option key={item.value} value={item.value}>
                {t(item.labelKey)}
              </option>
            ))}
          </FormSelect>
        </label>
        <label htmlFor="sample-record-status">
          {t('sample.record.field.status')}
          <FormSelect
            id="sample-record-status"
            value={form.status}
            onChange={(event) => onFormChange({ ...form, status: event.target.value })}
          >
            {sampleRecordStatusOptions.map((item) => (
              <option key={item.value} value={item.value}>
                {t(item.labelKey)}
              </option>
            ))}
          </FormSelect>
        </label>
        <label>
          <span>{t('sample.record.field.receivedQuantity')}<RequiredMark /></span>
          <RequiredInput
            type="number"
            min="0.01"
            step="0.01"
            value={form.quantity}
            onChange={(event) => onFormChange({ ...form, quantity: event.target.value })}
          />
        </label>
        <label>
          {t('sample.record.field.receivedAt')}
          <Input
            type="date"
            value={form.received_at}
            onChange={(event) => onFormChange({ ...form, received_at: event.target.value })}
          />
        </label>
        <label>
          {t('sample.record.field.submittedAt')}
          <Input
            type="date"
            value={form.submitted_at}
            onChange={(event) => onFormChange({ ...form, submitted_at: event.target.value })}
          />
        </label>
        <label htmlFor="sample-record-source-type">
          {t('sample.record.field.sourceType')}
          <FormSelect
            id="sample-record-source-type"
            aria-label={t('sample.record.field.sourceType')}
            value={form.source_type}
            onChange={(event) => {
              setValidationShown(false)
              updateAssociation({ ...form, source_type: event.target.value })
            }}
          >
            <option value="">{t('sample.record.sourceType.none')}</option>
            {sampleSourceTypeOptions.map((item) => (
              <option key={item.value} value={item.value}>{t(item.labelKey)}</option>
            ))}
          </FormSelect>
        </label>
        {fromRequest && (
          <label>
            <span>{t('sample.record.field.sourceCode')}<RequiredMark /></span>
            <RemoteSelect
              {...sourceProps('sample-record-request')}
              ariaLabel={t('sample.record.field.sourceCode')}
              fetchOptions={completedRequestOptions}
              placeholder={t('sample.record.field.completedRequest')}
              value={form.source_id}
              onChange={(id, option) => onFormChange({
                ...form, source_id: id, source_code: option?.label ?? '',
              })}
            />
            {sourceFeedback('sample-record-request')}
          </label>
        )}
        {!fromRequest && (
          <label>
            {t('sample.record.field.product')}
            <RemoteSelect
              allowClear
              ariaLabel={t('sample.record.field.product')}
              fetchOptions={fetchProducts}
              placeholder={t('common.remoteSelect.placeholder')}
              value={form.product_id}
              initialOption={
                form.product_id
                  ? {
                      value: form.product_id,
                      label: [form.product_code, form.product_name].filter(Boolean).join(' / '),
                    }
                  : undefined
              }
              onChange={applyProduct}
            />
          </label>
        )}
        <label>
          {t('sample.record.field.customerSku')}
          <Input
            value={form.customer_sku}
            onChange={(event) => onFormChange({ ...form, customer_sku: event.target.value })}
          />
        </label>
        <label>
          {t('sample.record.field.supplierSku')}
          <Input
            value={form.supplier_sku}
            onChange={(event) => onFormChange({ ...form, supplier_sku: event.target.value })}
          />
        </label>
        {!fromRequest && (
          <label>
            <span>{t('sample.record.field.customer')}{form.source_type === 'customer' && <RequiredMark />}</span>
            <RemoteSelect
              {...sourceProps('sample-record-customer')}
              ariaLabel={t('sample.record.field.customer')}
              fetchOptions={fetchCustomers}
              placeholder={t('common.remoteSelect.placeholder')}
              value={form.customer_id}
              initialOption={
                form.customer_id && form.customer_name
                  ? { value: form.customer_id, label: form.customer_name }
                  : undefined
              }
              onChange={applyCustomer}
            />
            {sourceFeedback('sample-record-customer')}
          </label>
        )}
        {!fromRequest && (
          <label>
            <span>{t('sample.record.field.supplier')}{form.source_type === 'supplier' && <RequiredMark />}</span>
            <RemoteSelect
              {...sourceProps('sample-record-supplier')}
              ariaLabel={t('sample.record.field.supplier')}
              fetchOptions={fetchSuppliers}
              placeholder={t('common.remoteSelect.placeholder')}
              value={form.supplier_id}
              initialOption={
                form.supplier_id && form.supplier_name
                  ? { value: form.supplier_id, label: form.supplier_name }
                  : undefined
              }
              onChange={applySupplier}
            />
            {sourceFeedback('sample-record-supplier')}
          </label>
        )}
        <label>
          <span>{t('sample.record.field.purchaseContractNo')}{form.source_type === 'purchase_contract' && <RequiredMark />}</span>
          <RemoteSelect
            {...sourceProps('sample-record-contract')}
            ariaLabel={t('sample.record.field.purchaseContractNo')}
            fetchOptions={fetchPurchaseContractOptions}
            value={form.purchase_contract_id}
            onChange={(id, option) => updateAssociation({
              ...form,
              purchase_contract_id: id,
              purchase_contract_no: option?.label ?? '',
            })}
          />
          {sourceFeedback('sample-record-contract')}
        </label>
        <label>
          {t('sample.record.field.unit')}
          <Input
            value={form.unit}
            onChange={(event) => {
              unitManuallyEdited.current = true
              unitBeforeProduct.current = null
              onFormChange({ ...form, unit: event.target.value })
            }}
          />
        </label>
        {form.source_type && !fromRequest && (
          <label>
            {t('sample.record.field.sourceCode')}
            <Input readOnly value={form.source_code} placeholder={t('sample.record.field.autoSource')} />
          </label>
        )}
        <label>
          {t('sample.record.field.description')}
          <Input.TextArea
            rows={3}
            value={form.description}
            onChange={(event) => onFormChange({ ...form, description: event.target.value })}
          />
        </label>
        <div className="form-divider">{t('sample.record.modal.imageSection')}</div>
        <SampleImageUploadFields
          value={{
            file_id: form.image_file_id,
            filename: form.image_filename,
            url: form.image_url,
            caption: form.image_caption,
          }}
          onChange={(patch) =>
            onFormChange({
              ...form,
              image_file_id: patch.file_id ?? form.image_file_id,
              image_filename: patch.filename ?? form.image_filename,
              image_url: patch.url ?? form.image_url,
              image_caption: patch.caption ?? form.image_caption,
            })
          }
        />
        <div className="modal-actions">
          <button className="secondary-inline" type="button" onClick={onClose}>
            {t('sample.record.action.cancel')}
          </button>
          <button
            className="secondary-inline"
            disabled={submitting || fromRequest}
            type="button"
            onClick={(event) => {
              if (!fromRequest && event.currentTarget.form?.reportValidity() && validateSource()) onImport()
            }}
          >
            {t('sample.record.action.importFromForm')}
          </button>
          <button className="inline-submit" disabled={submitting} type="submit">
            {t('sample.record.action.create')}
          </button>
        </div>
      </form>
    </Modal>
  )
}
