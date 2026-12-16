import { Modal, Select } from 'antd'
import { ShieldCheck } from 'lucide-react'

import { t } from '@/app/appI18n'
import { UserAvatarPicker } from '@/shared/ui'
import { FieldFeedback, RequiredMark } from '@/shared/ui/FieldFeedback'
import { invalidFieldProps } from '@/shared/ui/fieldValidation'
import { restoreModalFocus } from '@/shared/ui/restoreModalFocus'

import type { useOrganizationManagement } from '../hooks/useOrganizationManagement'

type Props = { model: ReturnType<typeof useOrganizationManagement> }

export function OrganizationUserModal({ model }: Props) {
  const { form, userModalMode, userValidationShown } = model
  const creating = userModalMode === 'create'
  const usernameError = userValidationShown && creating && !form.username.trim()
    ? t('common.fieldRequired', { field: t('organization.user.field.username') }) : undefined
  const nameError = userValidationShown && !form.display_name.trim()
    ? t('common.fieldRequired', { field: t('organization.user.field.displayName') }) : undefined
  const departmentError = userValidationShown && !form.department_id
    ? t('organization.user.validation.departmentRequired') : undefined
  return (
    <Modal
      centered
      footer={null}
      open={Boolean(model.userModalMode)}
      afterClose={() => restoreModalFocus()}
      title={
        model.userModalMode === 'create'
          ? t('organization.user.modal.createTitle')
          : t('organization.user.modal.editTitle')
      }
      width={760}
      onCancel={() => model.setUserModalMode(null)}
    >
      <form className="dashboard-form modal-dashboard-form organization-form" onSubmit={model.submitUserForm}>
        <UserAvatarPicker
          label={model.form.display_name || model.form.username || t('organization.user.avatarFallback')}
          value={{
            avatar_type: model.form.avatar_type,
            avatar_value: model.form.avatar_value,
          }}
          onChange={(avatar) => model.setForm({ ...model.form, ...avatar })}
        />
        <div className="dashboard-form-row">
          <label>
            <span>{t('organization.user.field.username')}{creating ? <RequiredMark /> : null}</span>
            <input
              {...invalidFieldProps('organization-user-username', usernameError)}
              aria-required={creating}
              aria-label={t('organization.user.field.username')}
              disabled={model.userModalMode === 'edit'}
              placeholder={t('organization.user.placeholder.username')}
              value={model.form.username}
              onChange={(event) => model.setForm({ ...model.form, username: event.target.value })}
            />
            <FieldFeedback id="organization-user-username" error={usernameError} />
          </label>
          <label>
            <span>{t('organization.user.field.displayName')}<RequiredMark /></span>
            <input
              {...invalidFieldProps('organization-user-display-name', nameError)}
              aria-required="true"
              aria-label={t('organization.user.field.displayName')}
              value={model.form.display_name}
              onChange={(event) => model.setForm({ ...model.form, display_name: event.target.value })}
            />
            <FieldFeedback id="organization-user-display-name" error={nameError} />
          </label>
        </div>
        <label>
          <span>{t('organization.user.field.department')}<RequiredMark /></span>
          <Select
            {...invalidFieldProps('organization-user-department', departmentError)}
            aria-required="true"
            disabled={!model.departments.length}
            options={model.departments.map((department) => ({
              value: department.id,
              label: department.name,
            }))}
            placeholder={t('organization.user.placeholder.department')}
            value={model.form.department_id || undefined}
            onChange={(value) => model.setForm({ ...model.form, department_id: value })}
          />
          <FieldFeedback id="organization-user-department" error={departmentError} />
        </label>
        <div className="organization-role-picker">
          <span>{t('organization.user.field.role')}</span>
          <div>
            {model.roles.map((role) => {
              const checked = model.form.role_ids.includes(role.id)
              return (
                <button
                  aria-pressed={checked}
                  className={checked ? 'selected' : ''}
                  key={role.id}
                  type="button"
                  onClick={() => model.toggleRole(role.id)}
                >
                  <ShieldCheck size={15} />
                  {role.name}
                </button>
              )
            })}
          </div>
        </div>
        <label className="organization-toggle">
          <input
            aria-label={t('organization.user.field.accountActive')}
            checked={model.form.is_active}
            type="checkbox"
            onChange={(event) => model.setForm({ ...model.form, is_active: event.target.checked })}
          />
          <span>{t('organization.user.field.accountActive')}</span>
        </label>
        {model.userModalMode === 'create' ? (
          <div className="organization-password-note">{t('organization.user.hint.initialPassword')}</div>
        ) : null}
        <div className="modal-actions">
          <button className="secondary-inline" type="button" onClick={() => model.setUserModalMode(null)}>
            {t('common.cancel')}
          </button>
          <button className="inline-submit" disabled={model.busyAction === model.userModalMode} type="submit">
            {model.userModalMode === 'create'
              ? t('organization.user.action.createSubmit')
              : t('organization.user.action.saveSubmit')}
          </button>
        </div>
      </form>
    </Modal>
  )
}
