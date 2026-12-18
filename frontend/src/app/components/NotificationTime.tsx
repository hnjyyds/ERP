import { t } from '@/app/appI18n'
import { formatDateTime } from '@/app/pages/helpers/dates'

export function NotificationTime({ createdAt }: { createdAt: string }) {
  const timestamp = formatDateTime(createdAt)
  if (timestamp === '-') return null

  return (
    <time className="notification-time" dateTime={createdAt}>
      {t('dashboard.notificationCreatedAt')} {timestamp}
    </time>
  )
}
