import { Alert, Button } from 'antd'

import type { CurrentUser } from '@/api'
import { Metric } from '@/shared/ui'
import type { RoutedDetailPageProps } from '@/app/pages/appHelpers'
import { warehouseInboundOrderPath } from '@/app/routes'
import { t } from '@/app/appI18n'

import { useInboundInventory } from './hooks/useInboundInventory'
import { useInboundOrderWorkflow } from './hooks/useInboundOrderWorkflow'
import { useInboundOrdersList } from './hooks/useInboundOrdersList'
import { InboundOrderCancelModal } from './views/InboundOrderCancelModal'
import { InboundOrderDetailPanel } from './views/InboundOrderDetailPanel'
import { InboundOrderListPanel } from './views/InboundOrderListPanel'
import { InboundOrderWorkflowModal } from './views/InboundOrderWorkflowModal'

type InboundOrdersPageProps = RoutedDetailPageProps & {
  currentUser: CurrentUser
}

export function InboundOrdersPage({ currentUser, detailId, onNavigate }: InboundOrdersPageProps) {
  const inventory = useInboundInventory(detailId)
  const list = useInboundOrdersList({
    canViewPlans: currentUser.permissions.includes('system:super_admin') ||
      currentUser.permissions.includes('warehouse:inbound_plan:view'),
    detailId,
    onNavigate,
    refreshAfterOrderChange: inventory.refreshAfterOrderChange,
  })
  const workflow = useInboundOrderWorkflow({
    currentUser,
    selectedOrder: list.selectedOrder,
    inboundPlans: list.inboundPlans,
    onGenerated: list.applyGeneratedOrder,
    onSubmitted: list.applySubmittedOrder,
    onApproved: list.applyApprovedOrder,
    onSaved: list.applySavedOrder,
  })

  const draftCount = list.statusSummary.draft_count
  const submittedCount = list.statusSummary.submitted_count
  const approvedCount = list.statusSummary.approved_count
  const summary = inventory.inventorySummary

  return (
    <section className="inbound-order-page">
      <div className="summary-strip" aria-label={t('warehouse.inboundOrder.metric.overviewAria')}>
        <Metric label={t('warehouse.inboundOrder.metric.orderCount')} value={list.total} />
        <Metric label={t('warehouse.inboundOrder.metric.draftCount')} value={draftCount} />
        <Metric
          label={t('warehouse.inboundOrder.metric.submittedCount')}
          value={submittedCount}
          intent={submittedCount > 0 ? 'warning' : 'normal'}
        />
        <Metric label={t('warehouse.inboundOrder.metric.approvedCount')} value={approvedCount} />
        <Metric
          label={t('warehouse.inboundOrder.metric.availableQuantity')}
          value={summary ? Number(summary.available_quantity).toFixed(2) : '—'}
        />
        <Metric
          label={t('warehouse.inboundOrder.metric.pendingQuantity')}
          value={summary ? Number(summary.pending_inspection_quantity).toFixed(2) : '—'}
        />
      </div>

      <p className="field-hint">
        {inventory.failed && summary
          ? t('warehouse.inboundOrder.message.staleInventory')
          : t('warehouse.common.inventoryScope')}
      </p>

      {!detailId && inventory.failed && (
        <Alert
          type="error"
          showIcon
          title={t('warehouse.inboundOrder.message.inventoryLoadFailed')}
          action={<Button onClick={inventory.retry}>{t('common.empty.retry')}</Button>}
        />
      )}

      {workflow.message ? (
        <Alert className="workspace-alert" title={workflow.message} type="success" showIcon />
      ) : null}

      <section className="business-grid inbound-order-grid">
        {!detailId ? (
          <InboundOrderListPanel model={list} onOpenModal={workflow.openInboundOrderModal} />
        ) : null}

        <InboundOrderWorkflowModal
          workflow={workflow}
          inboundPlans={list.inboundPlans}
          selectedOrder={list.selectedOrder}
          currentUser={currentUser}
        />

        {detailId ? (
          <InboundOrderDetailPanel
            order={list.selectedOrder}
            inventory={inventory}
            onRefreshInventory={inventory.refreshInventorySnapshot}
            onBack={() => onNavigate(`${warehouseInboundOrderPath}${list.urlQuery.search}`)}
            onOpenCancel={workflow.openCancelModal}
          />
        ) : null}
      </section>

      <InboundOrderCancelModal
        open={workflow.cancelModalOpen}
        submitting={workflow.cancelSubmitting}
        reason={workflow.cancelReason}
        reasonError={workflow.cancelReasonError}
        onReasonChange={workflow.changeCancelReason}
        onClose={workflow.closeCancelModal}
        onSubmit={(event) => void workflow.cancelSelectedInboundOrder(event)}
      />
    </section>
  )
}
