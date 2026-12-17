import { Modal, Skeleton } from 'antd'
import { AtSign, Bell, CalendarClock, CheckCircle2, ClipboardCheck, FileText } from 'lucide-react'
import type { FormEvent } from 'react'
import { useEffect, useRef, useState } from 'react'
import {
  createAnnouncement,
  createDashboardShortcut,
  createScheduleEvent,
  createTodos,
  deleteDashboardShortcut,
  deleteScheduleEvent,
  listAssignableUsers,
  markNotificationRead,
  updateScheduleEvent,
  type AssignableUser,
  type AnnouncementCreatePayload,
  type CurrentUser,
  type Dashboard,
  type MenuItem,
  type NotificationItem,
  type ScheduleCreatePayload,
  type ScheduleEvent,
  type ShortcutCreatePayload,
  type TodoCreatePayload,
} from '@/api'
import {
  dashboardAnnouncementsPath,
  dashboardNotificationsPath,
  dashboardSchedulesPath,
  dashboardTodosPath,
} from '@/app/routes'
import { Metric, UserAvatar, defaultAvatarPreset } from '@/shared/ui'
import { showError } from '@/shared/errors'
import { t } from '@/app/appI18n'
import { FieldFeedback, RequiredMark } from '@/shared/ui/FieldFeedback'
import { focusFormField, invalidFieldProps } from '@/shared/ui/fieldValidation'
import { restoreModalFocus } from '@/shared/ui/restoreModalFocus'
import { canCreateAnnouncement } from '@/app/pages/appHelpers'
import {
  dashboardScheduleFormFromEvent,
  dateTimeLocalToIso,
  initialDashboardAnnouncementForm,
  initialDashboardScheduleForm,
  initialDashboardTodoForm,
  scheduleFieldErrors,
  schedulePreview,
  sortTodosByUrgency,
  todoDueState,
  type DashboardAnnouncementFormState,
  type DashboardScheduleFormState,
  type DashboardTodoFormState,
} from './dashboardHelpers'
import {
  DashboardAnnouncementsPreviewPanel,
  DashboardNotificationsPreviewPanel,
  DashboardSchedulePreviewPanel,
  DashboardTodoPreviewPanel,
} from './views/DashboardOverviewPanels'
import { DashboardShortcutsPanel } from './views/DashboardShortcutsPanel'
import { DashboardScheduleDetailModal } from './views/DashboardScheduleDetailModal'

export function DashboardPage({
  currentUser,
  dashboard,
  menus,
  loading,
  canNavigatePath,
  onNavigate,
  onRefresh,
}: {
  currentUser: CurrentUser
  dashboard: Dashboard | null
  menus: MenuItem[]
  loading: boolean
  canNavigatePath: (path: string) => boolean
  onNavigate: (path: string) => void
  onRefresh: () => Promise<void>
}) {
  const isSuperAdmin = currentUser.permissions.includes('system:super_admin')
  const [scheduleValidationShown, setScheduleValidationShown] = useState(false)
  const [scheduleForm, setScheduleForm] = useState<DashboardScheduleFormState>(() =>
    initialDashboardScheduleForm(),
  )
  const [announcementForm, setAnnouncementForm] = useState<DashboardAnnouncementFormState>(() =>
    initialDashboardAnnouncementForm(),
  )
  const [todoForm, setTodoForm] = useState<DashboardTodoFormState>(() =>
    initialDashboardTodoForm(currentUser),
  )
  const [todoValidationShown, setTodoValidationShown] = useState(false)
  const todoTitleError = todoValidationShown && !todoForm.title.trim() ? t('dashboard.todoTitleRequired') : undefined
  const todoContentError = todoValidationShown && !todoForm.content.trim() ? t('dashboard.todoContentRequired') : undefined
  const [assignableUsers, setAssignableUsers] = useState<AssignableUser[]>([])
  const [loadingAssignees, setLoadingAssignees] = useState(false)
  const [assigneesLoadError, setAssigneesLoadError] = useState(false)
  const [assigneesLoadAttempt, setAssigneesLoadAttempt] = useState(0)
  const [assigneePickerOpen, setAssigneePickerOpen] = useState(false)
  const [createModal, setCreateModal] = useState<'todo' | 'schedule' | 'announcement' | null>(null)
  const scheduleReturnFocus = useRef<HTMLButtonElement | null>(null)
  const [editingScheduleId, setEditingScheduleId] = useState<string | null>(null)
  const [selectedSchedule, setSelectedSchedule] = useState<ScheduleEvent | null>(null)
  const [busyAction, setBusyAction] = useState<string | null>(null)
  const [actionMessage, setActionMessage] = useState('')
  const [actionError, setActionError] = useState('')
  const [currentTimeMs, setCurrentTimeMs] = useState(() => Date.now())

  useEffect(() => {
    const timer = window.setInterval(() => setCurrentTimeMs(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (createModal !== 'todo' || assignableUsers.length) return
    let isRequestCancelled = false
    setLoadingAssignees(true)
    setAssigneesLoadError(false)

    listAssignableUsers()
      .then((result) => {
        if (!isRequestCancelled) setAssignableUsers(result.users)
      })
      .catch((caught) => {
        if (!isRequestCancelled) {
          setAssigneesLoadError(true)
          showError(caught, t('dashboard.operationFailed'))
        }
      })
      .finally(() => {
        if (!isRequestCancelled) setLoadingAssignees(false)
      })

    return () => {
      isRequestCancelled = true
    }
  }, [assignableUsers.length, createModal, assigneesLoadAttempt])

  if (loading && !dashboard) {
    return <Skeleton active paragraph={{ rows: 10 }} />
  }

  const summary = dashboard?.summary
  const allTodos = dashboard?.todos ?? []
  const previewTodos = sortTodosByUrgency(allTodos).slice(0, 3)
  const overdueTodoCount = allTodos.filter((todo) => todo.is_overdue).length
  const dueTodayTodoCount = allTodos.filter(
    (todo) => todoDueState(todo.due_at, todo.is_overdue) === 'today',
  ).length
  const previewNotifications = dashboard?.notifications.slice(0, 1) ?? []
  const previewSchedules = schedulePreview(dashboard?.schedule_events ?? [], currentTimeMs)
  const previewAnnouncements = dashboard?.announcements.slice(0, 1) ?? []
  const canPublishAnnouncement = canCreateAnnouncement(currentUser)
  const selectedTodoAssignees = todoForm.assignee_user_ids
    .map(
      (userId) =>
        assignableUsers.find((user) => user.id === userId) ??
        (userId === currentUser.id
          ? {
              id: currentUser.id,
              username: currentUser.username,
              display_name: currentUser.display_name,
              department_name: currentUser.department_name,
              avatar_type: currentUser.avatar_type,
              avatar_value: currentUser.avatar_value || defaultAvatarPreset,
            }
          : null),
    )
    .filter((user): user is AssignableUser => Boolean(user))

  function showAnnouncementDenied() {
    Modal.warning({
      centered: true,
      content: t('dashboard.announcementDenied'),
      okText: t('common.close'),
      title: t('dashboard.announcementDeniedTitle'),
    })
  }

  function restoreScheduleFocus() {
    const button = scheduleReturnFocus.current
    scheduleReturnFocus.current = null
    restoreModalFocus(button)
  }

  function openScheduleModal() {
    scheduleReturnFocus.current = null
    setScheduleValidationShown(false)
    setEditingScheduleId(null)
    setScheduleForm(initialDashboardScheduleForm())
    setCreateModal('schedule')
  }

  const scheduleErrors = scheduleValidationShown ? scheduleFieldErrors(scheduleForm) : undefined

  function openScheduleEdit(schedule: ScheduleEvent) {
    setScheduleValidationShown(false)
    setEditingScheduleId(schedule.id)
    setScheduleForm(dashboardScheduleFormFromEvent(schedule))
    setSelectedSchedule(null)
    setCreateModal('schedule')
  }

  function openAnnouncementModal() {
    if (!canPublishAnnouncement) {
      showAnnouncementDenied()
      return
    }
    setAnnouncementForm(initialDashboardAnnouncementForm())
    setActionError('')
    setCreateModal('announcement')
  }

  function openTodoModal() {
    setTodoForm(initialDashboardTodoForm(currentUser))
    setTodoValidationShown(false)
    setActionError('')
    setAssigneePickerOpen(false)
    setCreateModal('todo')
  }

  function toggleTodoAssignee(userId: string) {
    setTodoForm((current) => {
      const exists = current.assignee_user_ids.includes(userId)
      return {
        ...current,
        assignee_user_ids: exists
          ? current.assignee_user_ids.filter((id) => id !== userId)
          : [...current.assignee_user_ids, userId],
      }
    })
  }

  async function runDashboardAction(action: string, handler: () => Promise<void>, success: string) {
    setBusyAction(action)
    setActionError('')
    setActionMessage('')
    try {
      await handler()
      setActionMessage(success)
      await onRefresh()
    } catch (caught) {
      showError(caught, t('dashboard.operationFailed'))
    } finally {
      setBusyAction(null)
    }
  }

  async function submitSchedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const errors = scheduleFieldErrors(scheduleForm)
    const invalid = (['title', 'starts_at', 'ends_at'] as const).find((field) => errors[field])
    if (invalid) {
      setScheduleValidationShown(true)
      focusFormField(`dashboard-schedule-${invalid}`)
      return
    }
    const payload: ScheduleCreatePayload = {
      title: scheduleForm.title.trim(),
      description: scheduleForm.description.trim(),
      starts_at: dateTimeLocalToIso(scheduleForm.starts_at),
      ends_at: dateTimeLocalToIso(scheduleForm.ends_at),
    }
    await runDashboardAction(
      editingScheduleId ? 'schedule-edit' : 'schedule',
      async () => {
        if (editingScheduleId) {
          await updateScheduleEvent(editingScheduleId, payload)
        } else {
          await createScheduleEvent(payload)
        }
        setScheduleForm(initialDashboardScheduleForm())
        setEditingScheduleId(null)
        setCreateModal(null)
      },
      t(editingScheduleId ? 'dashboard.scheduleUpdated' : 'dashboard.scheduleCreated'),
    )
  }

  async function submitAnnouncement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canPublishAnnouncement) {
      setCreateModal(null)
      showAnnouncementDenied()
      return
    }
    const payload: AnnouncementCreatePayload = {
      title: announcementForm.title.trim(),
      content: announcementForm.content.trim(),
    }
    if (!payload.title || !payload.content) {
      setActionError(t('dashboard.announcementRequired'))
      return
    }
    await runDashboardAction(
      'announcement',
      async () => {
        await createAnnouncement(payload)
        setAnnouncementForm(initialDashboardAnnouncementForm())
        setCreateModal(null)
      },
      t('dashboard.announcementCreated'),
    )
  }

  async function submitTodo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const payload: TodoCreatePayload = {
      title: todoForm.title.trim(),
      content: todoForm.content.trim(),
      assignee_user_ids: todoForm.assignee_user_ids,
      due_at: todoForm.due_at ? dateTimeLocalToIso(todoForm.due_at) : null,
    }
    if (!payload.title || !payload.content) {
      setTodoValidationShown(true)
      focusFormField(payload.title ? 'dashboard-todo-content' : 'dashboard-todo-title')
      return
    }
    if (!payload.assignee_user_ids.length) {
      setActionError(t('dashboard.assigneeRequired'))
      return
    }
    await runDashboardAction(
      'todo',
      async () => {
        await createTodos(payload)
        setTodoForm(initialDashboardTodoForm(currentUser))
        setAssigneePickerOpen(false)
        setCreateModal(null)
      },
      t('dashboard.todoCreated'),
    )
  }

  async function readNotification(notification: NotificationItem) {
    await runDashboardAction(
      `notification-${notification.id}`,
      async () => {
        await markNotificationRead(notification.id)
      },
      t('dashboard.notificationHandled'),
    )
  }

  async function createShortcut(payload: ShortcutCreatePayload) {
    await createDashboardShortcut(payload)
    await onRefresh()
  }

  async function deleteShortcut(shortcutId: string) {
    await deleteDashboardShortcut(shortcutId)
    await onRefresh()
  }

  function confirmRemoveSchedule(schedule: ScheduleEvent) {
    Modal.confirm({
      centered: true,
      content: t('dashboard.deleteScheduleConfirm'),
      okButtonProps: { danger: true },
      okText: t('dashboard.deleteSchedule'),
      cancelText: t('common.cancel'),
      title: t('dashboard.deleteScheduleTitle'),
      onOk: () =>
        runDashboardAction(
          `schedule-delete-${schedule.id}`,
          async () => {
            await deleteScheduleEvent(schedule.id)
            setSelectedSchedule(null)
          },
          t('dashboard.scheduleDeleted'),
        ),
    })
  }

  return (
    <section className="dashboard-grid dashboard-workbench">
      <div className="metric-strip" aria-label={t('dashboard.aria')}>
        <Metric
          icon={<ClipboardCheck size={17} />}
          label={t('dashboard.todo')}
          value={summary?.todo_count ?? 0}
          intent="warning"
          onClick={() => onNavigate(dashboardTodosPath)}
        />
        <Metric
          icon={<CalendarClock size={17} />}
          label={t('dashboard.todaySchedule')}
          value={summary?.today_schedule_count ?? 0}
          onClick={() => onNavigate(dashboardSchedulesPath)}
        />
        <Metric
          icon={<Bell size={17} />}
          label={t('dashboard.unreadNotifications')}
          value={summary?.unread_notification_count ?? 0}
          intent="danger"
          onClick={() => onNavigate(dashboardNotificationsPath)}
        />
        <Metric
          icon={<FileText size={17} />}
          label={t('dashboard.announcement')}
          value={summary?.announcement_count ?? 0}
          onClick={() => onNavigate(dashboardAnnouncementsPath)}
        />
      </div>

      {actionError ? <div className="dashboard-feedback error">{actionError}</div> : null}
      {actionMessage ? <div className="dashboard-feedback success">{actionMessage}</div> : null}

      <DashboardShortcutsPanel
        canNavigatePath={canNavigatePath}
        menus={menus}
        shortcuts={dashboard?.shortcuts ?? []}
        onCreate={createShortcut}
        onDelete={deleteShortcut}
        onNavigate={onNavigate}
      />

      <div className="dashboard-board">
        <DashboardTodoPreviewPanel
          canNavigatePath={canNavigatePath}
          dueTodayTodoCount={dueTodayTodoCount}
          isSuperAdmin={isSuperAdmin}
          overdueTodoCount={overdueTodoCount}
          previewTodos={previewTodos}
          onNavigate={onNavigate}
          onOpenTodoModal={openTodoModal}
        />

        <DashboardSchedulePreviewPanel
          currentTimeMs={currentTimeMs}
          previewSchedules={previewSchedules}
          onNavigate={onNavigate}
          onOpenScheduleModal={openScheduleModal}
          onSelect={(event, button) => {
            scheduleReturnFocus.current = button
            setSelectedSchedule(event)
          }}
        />

        <DashboardNotificationsPreviewPanel
          busyAction={busyAction}
          previewNotifications={previewNotifications}
          onNavigate={onNavigate}
          onRead={readNotification}
        />

        <DashboardAnnouncementsPreviewPanel
          canPublishAnnouncement={canPublishAnnouncement}
          previewAnnouncements={previewAnnouncements}
          onNavigate={onNavigate}
          onPublish={openAnnouncementModal}
        />
      </div>

      <DashboardScheduleDetailModal
        deleting={
          Boolean(selectedSchedule) &&
          busyAction === `schedule-delete-${selectedSchedule?.id}`
        }
        schedule={selectedSchedule}
        onClose={() => setSelectedSchedule(null)}
        afterClose={() => {
          if (!createModal && !selectedSchedule && scheduleReturnFocus.current) restoreScheduleFocus()
        }}
        onDelete={confirmRemoveSchedule}
        onEdit={openScheduleEdit}
      />

      <Modal
        centered
        footer={null}
        open={createModal === 'todo'}
        title={t('dashboard.addTodo')}
        width={780}
        onCancel={() => {
          setAssigneePickerOpen(false)
          setCreateModal(null)
        }}
      >
        <form className="dashboard-form modal-dashboard-form todo-compose-form" onSubmit={submitTodo}>
          <section className="todo-composer" aria-label={t('dashboard.addTodo')}>
            <label className="todo-composer-field">
              <span>{t('dashboard.title')}<RequiredMark /></span>
              <input
                {...invalidFieldProps('dashboard-todo-title', todoTitleError)}
                aria-required="true"
                aria-label={t('dashboard.title')}
                className="todo-composer-title"
                value={todoForm.title}
                onChange={(event) => setTodoForm({ ...todoForm, title: event.target.value })}
              />
              <FieldFeedback id="dashboard-todo-title" error={todoTitleError} />
            </label>
            <label className="todo-composer-field">
              <span>{t('dashboard.content')}<RequiredMark /></span>
              <textarea
                {...invalidFieldProps('dashboard-todo-content', todoContentError)}
                aria-required="true"
                aria-label={t('dashboard.content')}
                className="todo-composer-body"
                rows={8}
                value={todoForm.content}
                onChange={(event) => setTodoForm({ ...todoForm, content: event.target.value })}
              />
              <FieldFeedback id="dashboard-todo-content" error={todoContentError} />
            </label>
            <label>
              <span>{t('dashboard.dueAtOptional')}</span>
              <input
                aria-label={t('dashboard.dueAt')}
                type="datetime-local"
                value={todoForm.due_at}
                onChange={(event) => setTodoForm({ ...todoForm, due_at: event.target.value })}
              />
            </label>
            <div className="todo-composer-footer">
              <div className="todo-composer-assignees" aria-label={t('dashboard.assignees')}>
                {selectedTodoAssignees.length ? (
                  <span className="dashboard-assignee-tags">
                    {selectedTodoAssignees.map((user) => (
                      <span className="dashboard-assignee-tag" key={user.id}>
                        {user.display_name}
                      </span>
                    ))}
                  </span>
                ) : (
                  <span>{t('dashboard.selectAssignees')}</span>
                )}
              </div>
              <button
                aria-expanded={assigneePickerOpen}
                aria-label={t('dashboard.assignees')}
                className="todo-assignee-button"
                type="button"
                onClick={() => setAssigneePickerOpen((open) => !open)}
              >
                <AtSign size={18} />
              </button>
            </div>
            {assigneePickerOpen ? (
              <div className="todo-assignee-menu">
                {assigneesLoadError ? (
                  <div className="dashboard-empty" role="alert">
                    <span>{t('dashboard.assigneesLoadFailed')}</span>
                    <button className="secondary-inline" type="button" onClick={() => setAssigneesLoadAttempt((attempt) => attempt + 1)}>
                      {t('common.empty.retry')}
                    </button>
                  </div>
                ) : loadingAssignees ? (
                  <div className="dashboard-empty" role="status">{t('dashboard.assigneesLoading')}</div>
                ) : assignableUsers.length ? (
                  assignableUsers.map((user) => {
                    const selected = todoForm.assignee_user_ids.includes(user.id)

                    return (
                      <button
                        aria-pressed={selected}
                        className={`dashboard-assignee-option${selected ? ' selected' : ''}`}
                        key={user.id}
                        type="button"
                        onClick={() => toggleTodoAssignee(user.id)}
                      >
                        <UserAvatar
                          avatarType={user.avatar_type}
                          avatarValue={user.avatar_value}
                          className="dashboard-assignee-avatar"
                          label={user.display_name}
                          size="sm"
                        />
                        <span>
                          <strong>{user.display_name}</strong>
                          <small>
                            {user.username} · {user.department_name}
                          </small>
                        </span>
                        {selected ? <CheckCircle2 size={16} /> : null}
                      </button>
                    )
                  })
                ) : (
                  <div className="dashboard-empty">{t('dashboard.selectAssignees')}</div>
                )}
              </div>
            ) : null}
          </section>
          <div className="modal-actions">
            <button
              className="secondary-inline"
              type="button"
              onClick={() => {
                setAssigneePickerOpen(false)
                setCreateModal(null)
              }}
            >
              {t('common.cancel')}
            </button>
            <button className="inline-submit" disabled={busyAction === 'todo'} type="submit">
              {t('dashboard.addTodo')}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        centered
        footer={null}
        open={createModal === 'schedule'}
        afterClose={restoreScheduleFocus}
        title={editingScheduleId ? t('dashboard.editSchedule') : t('dashboard.addSchedule')}
        width={620}
        onCancel={() => {
          setCreateModal(null)
          setEditingScheduleId(null)
        }}
      >
        <form className="dashboard-form modal-dashboard-form" onSubmit={submitSchedule}>
          <label>
            <span>{t('dashboard.title')}<RequiredMark /></span>
            <input
              {...invalidFieldProps('dashboard-schedule-title', scheduleErrors?.title)}
              aria-required="true"
              aria-label={t('dashboard.title')}
              value={scheduleForm.title}
              onChange={(event) => setScheduleForm({ ...scheduleForm, title: event.target.value })}
            />
            <FieldFeedback id="dashboard-schedule-title" error={scheduleErrors?.title} />
          </label>
          <div className="dashboard-form-row">
            <label>
              <span>{t('dashboard.start')}<RequiredMark /></span>
              <input
                {...invalidFieldProps('dashboard-schedule-starts_at', scheduleErrors?.starts_at)}
                aria-required="true"
                aria-label={t('dashboard.start')}
                type="datetime-local"
                value={scheduleForm.starts_at}
                onChange={(event) =>
                  setScheduleForm({ ...scheduleForm, starts_at: event.target.value })
                }
              />
              <FieldFeedback id="dashboard-schedule-starts_at" error={scheduleErrors?.starts_at} />
            </label>
            <label>
              <span>{t('dashboard.end')}<RequiredMark /></span>
              <input
                {...invalidFieldProps('dashboard-schedule-ends_at', scheduleErrors?.ends_at)}
                aria-required="true"
                aria-label={t('dashboard.end')}
                type="datetime-local"
                value={scheduleForm.ends_at}
                onChange={(event) =>
                  setScheduleForm({ ...scheduleForm, ends_at: event.target.value })
                }
              />
              <FieldFeedback id="dashboard-schedule-ends_at" error={scheduleErrors?.ends_at} />
            </label>
          </div>
          <label>
            <span>{t('dashboard.note')}</span>
            <textarea
              aria-label={t('dashboard.note')}
              rows={3}
              value={scheduleForm.description}
              onChange={(event) =>
                setScheduleForm({ ...scheduleForm, description: event.target.value })
              }
            />
          </label>
          <div className="modal-actions">
            <button
              className="secondary-inline"
              type="button"
              onClick={() => {
                setCreateModal(null)
                setEditingScheduleId(null)
              }}
            >
              {t('common.cancel')}
            </button>
            <button
              className="inline-submit"
              disabled={busyAction === 'schedule' || busyAction === 'schedule-edit'}
              type="submit"
            >
              {editingScheduleId ? t('dashboard.saveSchedule') : t('dashboard.addSchedule')}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        centered
        footer={null}
        open={createModal === 'announcement'}
        title={t('dashboard.publishAnnouncement')}
        width={620}
        onCancel={() => setCreateModal(null)}
      >
        <form className="dashboard-form modal-dashboard-form" onSubmit={submitAnnouncement}>
          <label>
            <span>{t('dashboard.title')}</span>
            <input
              aria-label={t('dashboard.title')}
              value={announcementForm.title}
              onChange={(event) =>
                setAnnouncementForm({ ...announcementForm, title: event.target.value })
              }
            />
          </label>
          <label>
            <span>{t('dashboard.content')}</span>
            <textarea
              aria-label={t('dashboard.content')}
              rows={4}
              value={announcementForm.content}
              onChange={(event) =>
                setAnnouncementForm({ ...announcementForm, content: event.target.value })
              }
            />
          </label>
          <div className="modal-actions">
            <button className="secondary-inline" type="button" onClick={() => setCreateModal(null)}>
              {t('common.cancel')}
            </button>
            <button
              className="inline-submit"
              disabled={busyAction === 'announcement'}
              type="submit"
            >
              {t('dashboard.publishAnnouncement')}
            </button>
          </div>
        </form>
      </Modal>
    </section>
  )
}
