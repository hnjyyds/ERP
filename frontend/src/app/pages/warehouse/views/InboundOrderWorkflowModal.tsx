import { Alert, Button, Input, Modal, Select } from 'antd'
import { CheckCircle2, PackagePlus, Send, Warehouse } from 'lucide-react'

import { FieldFeedback, RequiredMark } from '@/shared/ui/FieldFeedback'
import { invalidFieldProps } from '@/shared/ui/fieldValidation'
import { inboundOrderModeOptions } from '@/shared/formOptions'
import { FormSelect, PanelTitle, RemoteSelect } from '@/shared/ui'
import type { RemoteSelectOption } from '@/shared/ui/RemoteSelect'
import { fetchWarehouseSelectOptions } from '@/shared/entityOptions'
import { t } from '@/app/appI18n'
import type { CurrentUser, InboundOrder, InboundPlan } from '@/api'

import {
  applyLocationName,
  assignableUserOptionLabel,
  inboundPlanOptionSearchText,
  inboundPlanStatusLabel,
  inboundWarehouseOptions,
} from '../inboundOrderHelpers'
import type { useInboundOrderWorkflow } from '../hooks/useInboundOrderWorkflow'

async function fetchInboundWarehouseOptions(query: string): Promise<RemoteSelectOption[]> {
  const existing = await fetchWarehouseSelectOptions(query)
  const keyword = query.trim().toLocaleLowerCase()
  const defaults = inboundWarehouseOptions
    .map((option) => ({ value: option.value, label: t(option.labelKey) }))
    .filter((option) => !keyword || option.label.toLocaleLowerCase().includes(keyword))
  return [...new Map([...defaults, ...existing].map((option) => [option.value, option])).values()]
}

type Props = {
  workflow: ReturnType<typeof useInboundOrderWorkflow>
  inboundPlans: InboundPlan[]
  selectedOrder: InboundOrder | null
  currentUser: CurrentUser
}

export function InboundOrderWorkflowModal({
  workflow,
  inboundPlans,
  selectedOrder,
  currentUser,
}: Props) {
  const { form, setForm, approvalForm, setApprovalForm } = workflow

  return (
    <Modal
      destroyOnHidden
      centered
      footer={null}
      open={workflow.inboundOrderModalOpen}
      title={t('warehouse.inboundOrder.form.modalTitle')}
      width={980}
      onCancel={workflow.closeInboundOrderModal}
    >
      <div className="workflow-modal-content entity-modal-form">
        <PanelTitle icon={<Warehouse size={18} />} title={t('warehouse.inboundOrder.form.sectionTitle')} />
        <form className="record-form" onSubmit={workflow.generateInboundOrder}>
          <div className="form-divider">{t('warehouse.inboundOrder.form.fromPlan')}</div>
          <label htmlFor="inbound-order-plan-id">
            {t('warehouse.inboundOrder.field.purchaseOrderNo')}
            <Select
              allowClear
              aria-label={t('warehouse.inboundOrder.field.purchaseOrderNo')}
              id="inbound-order-plan-id"
              showSearch
              value={form.plan_id || undefined}
              placeholder={t('warehouse.inboundOrder.form.planSearchPlaceholder')}
              optionLabelProp="label"
              filterOption={(input, option) => {
                const plan = inboundPlans.find((item) => item.id === option?.value)
                if (plan) return inboundPlanOptionSearchText(plan).includes(input.toLocaleLowerCase())
                return selectedOrder?.purchase_contract_no
                  .toLocaleLowerCase()
                  .includes(input.toLocaleLowerCase()) ?? false
              }}
              notFoundContent={t('warehouse.inboundOrder.form.noAvailablePurchaseOrders')}
              onChange={(value) => workflow.handleInboundOrderPlanChange(value ?? '')}
            >
              {form.plan_id &&
              !inboundPlans.some((plan) => plan.id === form.plan_id) &&
              selectedOrder?.plan_id === form.plan_id ? (
                <Select.Option
                  key={form.plan_id}
                  value={form.plan_id}
                  label={selectedOrder.purchase_contract_no}
                  disabled
                >
                  <div className="remote-select-option">
                    <span className="remote-select-option-title">
                      {selectedOrder.purchase_contract_no}
                    </span>
                    <span className="remote-select-option-desc">{t('warehouse.inboundOrder.form.currentOrderLink')}</span>
                  </div>
                </Select.Option>
              ) : null}
              {inboundPlans.map((plan) => (
                <Select.Option
                  key={plan.id}
                  value={plan.id}
                  label={plan.purchase_contract_no}
                  disabled={['closed', 'cancelled'].includes(plan.status)}
                >
                  <div className="remote-select-option">
                    <span className="remote-select-option-title">{plan.purchase_contract_no}</span>
                    <span className="remote-select-option-desc">
                      {t('warehouse.inboundOrder.form.planOptionDescription', {
                        supplier: plan.supplier_name,
                        code: plan.code,
                        status: inboundPlanStatusLabel(plan.status),
                      })}
                    </span>
                  </div>
                </Select.Option>
              ))}
            </Select>
          </label>
          <label htmlFor="inbound-order-code">
            {t('warehouse.inboundOrder.field.code')}
            <Input
              id="inbound-order-code"
              readOnly
              value=""
              placeholder={t('warehouse.inboundOrder.form.codeAutoGenerated')}
            />
          </label>
          <div className="form-pair two">
            <label htmlFor="inbound-order-mode">
              {t('warehouse.inboundOrder.field.inboundMode')}
              <FormSelect
                id="inbound-order-mode"
                value={form.inbound_mode}
                onChange={(event) => setForm({ ...form, inbound_mode: event.target.value })}
              >
                {inboundOrderModeOptions.map((item) => (
                  <option key={item.value} value={item.value}>
                    {t(item.labelKey)}
                  </option>
                ))}
              </FormSelect>
            </label>
            <label htmlFor="inbound-order-date">
              {t('warehouse.inboundOrder.field.inboundAt')}
              <Input
                id="inbound-order-date"
                required
                type="date"
                value={form.inbound_at}
                onChange={(event) => setForm({ ...form, inbound_at: event.target.value })}
              />
            </label>
          </div>
          <div className="form-pair two">
            <label htmlFor="inbound-order-warehouse-name">
              {t('warehouse.inboundOrder.field.warehouse')}
              <RemoteSelect
                id="inbound-order-warehouse-name"
                ariaLabel={t('warehouse.inboundOrder.field.warehouse')}
                fetchOptions={fetchInboundWarehouseOptions}
                initialOption={form.warehouse_id ? { value: form.warehouse_id, label: form.warehouse_name } : undefined}
                required
                value={form.warehouse_id}
                onChange={(id, option) => workflow.handleInboundWarehouseChange(id, option?.label)}
              />
            </label>
            <label htmlFor="inbound-order-location-name">
              {t('warehouse.inboundOrder.field.location')}
              <Input
                id="inbound-order-location-name"
                required
                placeholder={t('warehouse.inboundOrder.form.locationPlaceholder')}
                value={form.location_name}
                onChange={(event) => setForm(applyLocationName(form, event.target.value))}
              />
            </label>
          </div>
          <label htmlFor="inbound-order-operator">
            <span>{t('warehouse.inboundOrder.field.operator')}<RequiredMark /></span>
            <Input
              {...invalidFieldProps('inbound-order-operator', workflow.operatorError)}
              onInvalid={() => workflow.setOperatorValidationShown(true)}
              required
              value={form.operator_name}
              onChange={(event) => setForm({ ...form, operator_name: event.target.value })}
            />
            <FieldFeedback id="inbound-order-operator" error={workflow.operatorError} />
          </label>
          <Button
            disabled={!workflow.canGenerateFromSelectedPlan}
            htmlType="submit"
            icon={<PackagePlus size={16} />}
            loading={workflow.generateSubmitting}
          >
            {t('warehouse.inboundOrder.action.generate')}
          </Button>
        </form>

        <form className="record-form accessory-form generation-form" onSubmit={workflow.approveSelectedInboundOrder}>
          <div className="form-divider">{t('warehouse.inboundOrder.form.submitSection')}</div>
          <Button
            disabled={!selectedOrder || selectedOrder.status !== 'draft'}
            htmlType="button"
            icon={<Send size={16} />}
            loading={workflow.submitSubmitting}
            onClick={() => void workflow.submitSelectedInboundOrder()}
          >
            {t('warehouse.inboundOrder.action.submit')}
          </Button>
          <div className="form-pair two">
            <label htmlFor="inbound-order-reviewer">
              {t('warehouse.inboundOrder.field.reviewer')}
              <Select
                id="inbound-order-reviewer"
                aria-label={t('warehouse.inboundOrder.field.reviewer')}
                showSearch
                loading={workflow.loadingAssignableUsers}
                disabled={selectedOrder?.status !== 'draft'}
                value={approvalForm.reviewer_id || undefined}
                placeholder={
                  workflow.loadingAssignableUsers
                    ? t('warehouse.inboundOrder.form.reviewerLoading')
                    : approvalForm.reviewer_name
                      ? t('warehouse.inboundOrder.form.reviewerHistorical', {
                          name: approvalForm.reviewer_name,
                        })
                      : t('warehouse.inboundOrder.form.reviewerPlaceholder')
                }
                optionFilterProp="label"
                notFoundContent={
                  workflow.loadingAssignableUsers
                    ? t('warehouse.inboundOrder.form.reviewerLoadingOptions')
                    : t('warehouse.inboundOrder.form.reviewerEmpty')
                }
                onChange={workflow.applyReviewer}
              >
                {approvalForm.reviewer_id &&
                !workflow.assignableUsers.some((user) => user.id === approvalForm.reviewer_id) ? (
                  <Select.Option
                    key={approvalForm.reviewer_id}
                    value={approvalForm.reviewer_id}
                    label={t('warehouse.inboundOrder.form.reviewerHistoricalLabel', {
                      name: approvalForm.reviewer_name,
                    })}
                    disabled
                  >
                    {t('warehouse.inboundOrder.form.reviewerHistoricalLabel', {
                      name: approvalForm.reviewer_name,
                    })}
                  </Select.Option>
                ) : null}
                {workflow.assignableUsers.map((user) => {
                  const label = assignableUserOptionLabel(user)
                  return (
                    <Select.Option key={user.id} value={user.id} label={label}>
                      {label}
                    </Select.Option>
                  )
                })}
              </Select>
            </label>
            <label htmlFor="inbound-order-approved-at">
              {t('warehouse.inboundOrder.field.approvedAt')}
              <Input
                id="inbound-order-approved-at"
                required
                type="date"
                value={approvalForm.approved_at}
                onChange={(event) =>
                  setApprovalForm({ ...approvalForm, approved_at: event.target.value })
                }
              />
            </label>
          </div>
          <Button
            disabled={
              !selectedOrder ||
              selectedOrder.status !== 'submitted' ||
              selectedOrder.reviewer_id !== currentUser.id
            }
            htmlType="submit"
            icon={<CheckCircle2 size={16} />}
            loading={workflow.approveSubmitting}
            type="primary"
          >
            {t('warehouse.inboundOrder.action.approve')}
          </Button>
          {selectedOrder?.status === 'submitted' && selectedOrder.reviewer_id !== currentUser.id ? (
            <Alert
              showIcon
              type="info"
              message={t('warehouse.inboundOrder.message.waitingApproval', {
                name:
                  selectedOrder.reviewer_name ??
                  t('warehouse.inboundOrder.detail.reviewerFallback'),
              })}
            />
          ) : null}
        </form>
      </div>
    </Modal>
  )
}
