import React, { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ConfigProvider, Empty, Skeleton } from 'antd'
import { Inbox } from 'lucide-react'
import dayjs from 'dayjs'
import 'dayjs/locale/zh-cn'
import enUS from 'antd/locale/en_US'
import zhCN from 'antd/locale/zh_CN'

import {
  type AuthSession,
  type Dashboard,
  type I18nConfig,
  authExpiredEventName,
  clearAuthToken,
  getCurrentSession,
  getDashboard,
  getI18nConfig,
  hasAuthToken,
  updateCurrentUserAvatar,
} from '@/api'
import { canAccessPath, dashboardPath, loginPath } from './routes'
import { showError, showSuccess } from '@/shared/errors'
import { notifyUrlQueryChange } from '@/shared/useUrlQuery'
import { EmptyState, type UserAvatarPickerValue } from '@/shared/ui'
import { fallbackI18nConfig, normalizeSettings, t } from './appI18n'
import { setRuntimeSettings, type AppSettings } from './pages/appHelpers'
import { AppShell } from './components/shell/AppShell'
import { getSidebarMenuGroups } from './components/sidebar/sidebarNavigation'

/* 表格/列表的空态统一走 EmptyState；下拉框等小区域保留 AntD 简化空态。 */
function renderEmptyState(componentName?: string) {
  if (componentName === 'Table' || componentName === 'List') {
    return <EmptyState icon={<Inbox size={28} />} size="page" title={t('common.noData')} />
  }
  return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('common.noData')} />
}

// ─── Lazy Login ──────────────────────────────────────────────────────────────

const LoginPage = React.lazy(() =>
  import('./pages/auth/LoginPage').then((m) => ({ default: m.LoginPage })),
)

// ─── Settings persistence ────────────────────────────────────────────────────

const settingsStorageKey = 'xinpei_app_settings'

function loadStoredSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(settingsStorageKey)
    if (!raw) return normalizeSettings(null)
    return normalizeSettings(JSON.parse(raw) as Partial<AppSettings>)
  } catch {
    return normalizeSettings(null)
  }
}

// ─── App ─────────────────────────────────────────────────────────────────────

export default function App() {
  const [session, setSession] = useState<AuthSession | null>(null)
  const [dashboard, setDashboard] = useState<Dashboard | null>(null)
  const [activePath, setActivePath] = useState<string>(
    () => window.location.pathname || dashboardPath,
  )
  const scrollResetPathRef = useRef<string | null>(null)
  useLayoutEffect(() => {
    const requestedPath = scrollResetPathRef.current
    scrollResetPathRef.current = null
    if (requestedPath === activePath) window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [activePath])
  const [booting, setBooting] = useState(true)
  const [loadingDashboard, setLoadingDashboard] = useState(false)
  const [dashboardLoadError, setDashboardLoadError] = useState(false)
  const [error, setError] = useState('')
  const [i18nConfig, setI18nConfig] = useState<I18nConfig>(fallbackI18nConfig)
  const [appSettings, setAppSettings] = useState<AppSettings>(() => {
    const initial = loadStoredSettings()
    setRuntimeSettings(initial)
    return initial
  })
  const appSettingsRef = useRef(appSettings)
  appSettingsRef.current = appSettings
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [settingsAvatarDraft, setSettingsAvatarDraft] = useState<UserAvatarPickerValue | null>(null)
  const [savingSettingsAvatar, setSavingSettingsAvatar] = useState(false)

  const antdLocale = appSettings.language === 'en-US' ? enUS : zhCN
  // rc-picker 的月份缩写与星期名来自 dayjs 语言包；
  // 只切 antd locale 会出现“2026年Nov”“Su/Mo”。
  dayjs.locale(appSettings.language === 'en-US' ? 'en' : 'zh-cn')

  useEffect(() => {
    localStorage.setItem(settingsStorageKey, JSON.stringify(appSettings))
  }, [appSettings])

  // ── helpers ──────────────────────────────────────────────────────────────

  function replaceRoute(path: string) {
    if (window.location.pathname !== path) window.history.replaceState({}, '', path)
    setActivePath(path)
  }

  function navigate(path: string) {
    const target = new URL(path, window.location.origin)
    const nextPath = target.pathname
    const nextUrl = `${nextPath}${target.search}`
    const currentUrl = `${window.location.pathname}${window.location.search}`
    if (nextUrl === currentUrl) return
    if (nextPath !== window.location.pathname) scrollResetPathRef.current = nextPath
    window.history.pushState({}, '', nextUrl)
    setActivePath(nextPath)
    notifyUrlQueryChange()
  }

  function redirectToLogin(message?: string) {
    clearAuthToken()
    setSession(null)
    setDashboard(null)
    setSettingsOpen(false)
    setSettingsAvatarDraft(null)
    setError(message ?? '')
    replaceRoute('/login')
  }

  function logout() {
    clearAuthToken()
    setSession(null)
    setDashboard(null)
    setSettingsOpen(false)
    setSettingsAvatarDraft(null)
    setError('')
    replaceRoute('/login')
  }

  // ── bootstrap: check token → fetch session ──────────────────────────────

  useEffect(() => {
    let cancelled = false

    async function bootstrap() {
      // 1. fetch i18n config
      try {
        const cfg = await getI18nConfig()
        if (cancelled) return
        setI18nConfig(cfg)
        const next = normalizeSettings(appSettingsRef.current, cfg)
        setRuntimeSettings(next)
        setAppSettings(next)
      } catch {
        /* use fallback */
      }

      // 2. no token → login
      if (!hasAuthToken()) {
        replaceRoute('/login')
        setBooting(false)
        return
      }

      // 3. has token → fetch session
      try {
        const res = await getCurrentSession()
        if (cancelled) return
        const s: AuthSession = {
          access_token: localStorage.getItem('xinpei_access_token') ?? '',
          token_type: 'bearer',
          user: res.user,
          menus: res.menus,
        }
        setSession(s)
      } catch (e) {
        if (!cancelled) redirectToLogin(e instanceof Error ? e.message : t('app.message.sessionExpired'))
      } finally {
        if (!cancelled) setBooting(false)
      }
    }

    void bootstrap()
    return () => {
      cancelled = true
    }
  }, [])

  // ── auth expired listener ────────────────────────────────────────────────

  useEffect(() => {
    const handler = () => redirectToLogin(t('app.message.sessionExpired'))
    window.addEventListener(authExpiredEventName, handler)
    return () => window.removeEventListener(authExpiredEventName, handler)
  }, [])

  // ── browser back/forward ─────────────────────────────────────────────────

  useEffect(() => {
    const onPop = () => setActivePath(window.location.pathname || dashboardPath)
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  useEffect(() => {
    if (session && activePath === loginPath) replaceRoute(dashboardPath)
  }, [activePath, session])

  // ── load dashboard on navigation ─────────────────────────────────────────

  useEffect(() => {
    if (!session) return
    void loadDashboard()
  }, [session, activePath])

  async function loadDashboard() {
    setLoadingDashboard(true)
    setDashboardLoadError(false)
    try {
      setDashboard(await getDashboard())
    } catch (e) {
      setDashboardLoadError(true)
      showError(e, t('app.message.loadFailed'))
    } finally {
      setLoadingDashboard(false)
    }
  }

  // 菜单名称由后端按 Accept-Language 本地化，切语言后必须重新拉取，
  // 否则侧栏与页面标题会一直停留在旧语言。
  async function reloadSessionMenus() {
    try {
      const res = await getCurrentSession()
      setSession((current) => (current ? { ...current, user: res.user, menus: res.menus } : current))
    } catch {
      /* 保留现有菜单，认证失败由全局 401 处理 */
    }
  }

  async function saveSettingsAvatar() {
    if (!settingsAvatarDraft || savingSettingsAvatar) return
    setSavingSettingsAvatar(true)
    try {
      const res = await updateCurrentUserAvatar({
        avatar_type: settingsAvatarDraft.avatar_type,
        avatar_value: settingsAvatarDraft.avatar_value,
      })
      setSession((prev) => (prev ? { ...prev, user: res.user, menus: res.menus } : prev))
      setSettingsAvatarDraft({
        avatar_type: res.user.avatar_type,
        avatar_value: res.user.avatar_value,
      })
      showSuccess(t('app.message.avatarSaved'))
    } catch (e) {
      showError(e, t('app.message.avatarSaveFailed'))
    } finally {
      setSavingSettingsAvatar(false)
    }
  }

  // ── derived ──────────────────────────────────────────────────────────────

  const sidebarMenuGroups = useMemo(
    () => getSidebarMenuGroups(session?.menus ?? []),
    [session?.menus],
  )

  const activeMenu = useMemo(() => {
    return (
      [...(session?.menus ?? [])]
        .sort((left, right) => right.path.length - left.path.length)
        .find(
          (menu) =>
            menu.path === activePath ||
            activePath.startsWith(`${menu.path === dashboardPath ? '' : menu.path}/`),
        ) ?? null
    )
  }, [session, activePath])

  const canNavigatePath = (path: string) =>
    canAccessPath(path, session?.menus.map((menu) => menu.path) ?? [])

  // ── renders ──────────────────────────────────────────────────────────────

  // 1. booting → skeleton
  if (booting) {
    return (
      <ConfigProvider locale={antdLocale}>
        <main className="login-shell">
          <section className="login-panel" aria-label="loading">
            <Skeleton active paragraph={{ rows: 4 }} />
          </section>
        </main>
      </ConfigProvider>
    )
  }

  // 2. no session → login
  if (!session) {
    return (
      <ConfigProvider locale={antdLocale}>
        <Suspense fallback={<Skeleton active paragraph={{ rows: 4 }} />}>
          <LoginPage
            error={error}
            onLogin={(s) => {
              setSettingsOpen(false)
              setSettingsAvatarDraft(null)
              setError('')
              setSession(s)
              replaceRoute(dashboardPath)
            }}
          />
        </Suspense>
      </ConfigProvider>
    )
  }

  // 3. logged in → shell
  return (
    <ConfigProvider locale={antdLocale} renderEmpty={renderEmptyState}>
      <AppShell
        activePath={activePath}
        session={session}
        dashboard={dashboard}
        loadingDashboard={loadingDashboard}
        dashboardLoadError={dashboardLoadError}
        activeMenu={activeMenu}
        error={error}
        sidebarMenuGroups={sidebarMenuGroups}
        canNavigatePath={canNavigatePath}
        onNavigate={navigate}
        onRefreshDashboard={async () => {
          await loadDashboard()
        }}
        onOpenSettings={() => {
          setSettingsAvatarDraft({
            avatar_type: session.user.avatar_type,
            avatar_value: session.user.avatar_value,
          })
          setSettingsOpen(true)
        }}
        settings={{
          open: settingsOpen,
          session,
          i18nConfig,
          appSettings,
          settingsAvatarDraft,
          savingSettingsAvatar,
          onClose: () => setSettingsOpen(false),
          onLogout: logout,
          onChangeLanguage: (lang) => {
            const next = normalizeSettings({ ...appSettings, language: lang }, i18nConfig)
            setRuntimeSettings(next)
            setAppSettings(next)
            void reloadSessionMenus()
          },
          onChangeAvatarDraft: setSettingsAvatarDraft,
          onSaveAvatar: () => {
            void saveSettingsAvatar()
          },
        }}
      />
    </ConfigProvider>
  )
}
