import type { ComponentProps, FocusEvent } from 'react'

import type { AuthSession, Dashboard, MenuItem } from '@/api'
import { dashboardPath } from '@/app/routes'
import { AppRouter } from '@/app/components/router/AppRouter'
import { SettingsModal } from '@/app/components/settings/SettingsModal'
import { AppSidebar } from '@/app/components/sidebar/AppSidebar'
import { AppTopbar } from '@/app/components/topbar/AppTopbar'
import { ListEmptyState, ListRefreshError } from '@/shared/ui/ListEmptyState'
import { t } from '@/app/appI18n'
import type { SidebarGroup } from '@/app/components/sidebar/sidebarNavigation'

type Props = {
  activePath: string
  session: AuthSession
  dashboard: Dashboard | null
  loadingDashboard: boolean
  dashboardLoadError: boolean
  activeMenu: MenuItem | null
  error: string
  sidebarMenuGroups: SidebarGroup[]
  canNavigatePath: (path: string) => boolean
  onNavigate: (path: string) => void
  onRefreshDashboard: () => Promise<void>
  onOpenSettings: () => void
  settings: ComponentProps<typeof SettingsModal>
}

// The dialog focus trap wraps Tab with preventScroll, including in nested scroll areas.
function revealDialogFocus({ target }: FocusEvent<HTMLElement>) {
  if (!target.closest('[role="dialog"]') || target.tabIndex < 0 || !target.matches(':focus-visible')) return
  requestAnimationFrame(() => {
    if (document.activeElement === target) {
      target.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
    }
  })
}

export function AppShell({
  activePath,
  session,
  dashboard,
  loadingDashboard,
  dashboardLoadError,
  activeMenu,
  error,
  sidebarMenuGroups,
  canNavigatePath,
  onNavigate,
  onRefreshDashboard,
  onOpenSettings,
  settings,
}: Props) {
  const isWorkspace = activePath === dashboardPath || activePath.startsWith('/workspace/')
  return (
    <>
      <main
        onFocusCapture={revealDialogFocus}
        className={activePath === dashboardPath ? 'react-shell react-shell-home' : 'react-shell'}
      >
        <AppSidebar
          activePath={activePath}
          dashboardMenu={session.menus.find((m) => m.path === dashboardPath) ?? null}
          sidebarMenuGroups={sidebarMenuGroups}
          onNavigate={onNavigate}
        />
        <section className="react-workspace">
          <AppTopbar
            activePath={activePath}
            activeMenu={activeMenu}
            error={error}
            canNavigatePath={canNavigatePath}
            notifications={dashboard?.notifications ?? []}
            unreadCount={dashboard?.summary.unread_notification_count ?? 0}
            onNavigate={onNavigate}
            onRefreshDashboard={onRefreshDashboard}
            onOpenSettings={onOpenSettings}
          />
          {isWorkspace && dashboardLoadError && !dashboard ? (
            <ListEmptyState
              error
              filtered={false}
              emptyTitle={t('common.empty.loadFailedTitle')}
              onRetry={() => void onRefreshDashboard()}
            />
          ) : (
            <>
              {isWorkspace ? (
                <ListRefreshError
                  error={dashboardLoadError}
                  hasData={Boolean(dashboard)}
                  onRetry={() => void onRefreshDashboard()}
                />
              ) : null}
              <AppRouter
                activePath={activePath}
                session={session}
                dashboard={dashboard}
                loadingDashboard={loadingDashboard}
                activeMenu={activeMenu}
                onNavigate={onNavigate}
                onRefreshDashboard={onRefreshDashboard}
                canNavigatePath={canNavigatePath}
              />
            </>
          )}
        </section>
      </main>

      <SettingsModal {...settings} />
    </>
  )
}
