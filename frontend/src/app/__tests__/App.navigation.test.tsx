import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import * as api from '@/api'
import App from '../App'
import { fallbackI18nConfig } from '../appI18n'

vi.mock('@/api', async (importOriginal) => ({
  ...await importOriginal<typeof import('@/api')>(),
  hasAuthToken: vi.fn(() => true),
  getCurrentSession: vi.fn(),
  getDashboard: vi.fn(),
  getI18nConfig: vi.fn(),
}))
vi.mock('../components/shell/AppShell', () => ({
  AppShell: ({ activePath, onNavigate, dashboardLoadError, onRefreshDashboard }: {
    activePath: string
    onNavigate: (path: string) => void
    dashboardLoadError: boolean
    onRefreshDashboard: () => Promise<void>
  }) => (
    <div>
      <span data-testid="path">{activePath}</span>
      <button onClick={() => onNavigate('/sales/shipments?customer_id=c-1')}>客户下钻</button>
      <button onClick={() => onNavigate('/sales/shipments?customer_id=c-2')}>更新客户筛选</button>
      <span data-testid="dashboard-error">{String(dashboardLoadError)}</span>
      <button onClick={() => void onRefreshDashboard()}>重试工作台</button>
    </div>
  ),
}))

beforeEach(() => {
  window.history.replaceState({}, '', '/reporting')
  vi.mocked(api.getCurrentSession).mockResolvedValue({
    user: { id: 'admin', username: 'admin', display_name: '管理员', permissions: ['system:super_admin'], roles: ['admin'] },
    menus: [],
  } as never)
  vi.mocked(api.getI18nConfig).mockResolvedValue(fallbackI18nConfig)
  vi.mocked(api.getDashboard).mockResolvedValue({} as never)
})
afterEach(() => vi.restoreAllMocks())

it('工作台读取失败向外壳提供持久错误状态，重试成功清除', async () => {
  vi.mocked(api.getDashboard).mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValue({} as never)
  render(<App />)
  await waitFor(() => expect(screen.getByTestId('dashboard-error')).toHaveTextContent('true'))
  await userEvent.click(screen.getByRole('button', { name: '重试工作台' }))
  await waitFor(() => expect(screen.getByTestId('dashboard-error')).toHaveTextContent('false'))
  expect(api.getDashboard).toHaveBeenCalledTimes(2)
})

it('跨页下钻回到首屏，同页查询和历史导航不主动重置滚动', async () => {
  const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  render(<App />)
  await screen.findByRole('button', { name: '客户下钻' })
  expect(scroll).not.toHaveBeenCalled()
  await userEvent.click(screen.getByRole('button', { name: '客户下钻' }))
  expect(screen.getByTestId('path')).toHaveTextContent('/sales/shipments')
  expect(location.search).toBe('?customer_id=c-1')
  expect(scroll).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'instant' })
  scroll.mockClear()
  await userEvent.click(screen.getByRole('button', { name: '更新客户筛选' }))
  expect(location.search).toBe('?customer_id=c-2')
  expect(scroll).not.toHaveBeenCalled()
  act(() => {
    window.history.replaceState({}, '', '/reporting')
    window.dispatchEvent(new PopStateEvent('popstate'))
  })
  await waitFor(() => expect(screen.getByTestId('path')).toHaveTextContent('/reporting'))
  expect(scroll).not.toHaveBeenCalled()
})
