import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'

vi.mock('@/api', () => ({
  createMcpCredential: vi.fn(),
  getMcpSettings: vi.fn(),
  updateMcpSettings: vi.fn(),
}))

vi.mock('@/shared/errors', () => ({
  showError: vi.fn(),
  showSuccess: vi.fn(),
}))

import { McpSettingsPage } from '@/app/pages/system/McpSettingsPage'

const api = await vi.importMock<Record<string, ReturnType<typeof vi.fn>>>('@/api')

const disabledSettings = {
  enabled: false,
  server_name: 'Xinpei Trade ERP',
  transport: 'streamable_http',
  endpoint_path: '/mcp',
  token_parameter: 'Authorization',
  token_prefix_required: true,
  credential_available: false,
  credential_issued_at: null,
  credential_expires_at: null,
  tool_count: 15,
  resources: [
    { key: 'products', label: '商品', tools: ['list_products', 'get_product'] },
    { key: 'customers', label: '客户', tools: ['list_customers', 'get_customer'] },
    { key: 'export_orders', label: '出口订单', tools: ['list_export_orders'] },
  ],
  updated_by: null,
  updated_at: null,
}

describe('McpSettingsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.getMcpSettings.mockResolvedValue(disabledSettings)
    api.updateMcpSettings.mockResolvedValue({ ...disabledSettings, enabled: true })
    api.createMcpCredential.mockResolvedValue({
      access_token: 'mcp-dedicated-token',
      token_type: 'Bearer',
      expires_at: '2026-08-22T00:00:00Z',
    })
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
    })
  })

  it('hides connection details until MCP is enabled', async () => {
    render(<McpSettingsPage />)

    await waitFor(() => expect(api.getMcpSettings).toHaveBeenCalledTimes(1))
    expect(await screen.findByText('MCP 服务未启用')).toBeTruthy()
    expect(screen.queryByText('连接与鉴权')).toBeNull()
  })

  it('shows a permission-oriented error instead of an endless skeleton when loading fails', async () => {
    api.getMcpSettings.mockRejectedValueOnce(new Error('Forbidden'))

    render(<McpSettingsPage />)

    expect(await screen.findByText('MCP 配置加载失败')).toBeTruthy()
    expect(screen.getByText('请检查网络连接和当前账号的系统管理权限，然后重试。')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /重\s*试/ }))
    expect(await screen.findByText('MCP 服务未启用')).toBeTruthy()
    expect(api.getMcpSettings).toHaveBeenCalledTimes(2)
    expect(api.updateMcpSettings).not.toHaveBeenCalled()
  })

  it('连接区各复制操作仅复制本行内容，无令牌时凭据复制保持禁用', async () => {
    api.getMcpSettings.mockResolvedValueOnce({ ...disabledSettings, enabled: true })
    render(<McpSettingsPage />)
    await screen.findByText('连接与鉴权')

    const values = [
      ['MCP 服务地址', 'http://localhost:3000/mcp'],
      ['传输协议', 'Streamable HTTP'],
      ['服务名称', disabledSettings.server_name],
      ['鉴权请求头', disabledSettings.token_parameter],
    ]
    for (const [label, expected] of values) {
      const button = screen.getByRole('button', { name: '复制' + label })
      expect(button).toBeEnabled()
      fireEvent.click(button)
      await waitFor(() => expect(navigator.clipboard.writeText).toHaveBeenLastCalledWith(expected))
    }
    expect(navigator.clipboard.writeText).toHaveBeenCalledTimes(4)
    expect(screen.getByRole('button', { name: '复制MCP 连接令牌' })).toBeDisabled()
    expect(api.createMcpCredential).not.toHaveBeenCalled()
  })

  it('generates a dedicated MCP credential before copying connection information', async () => {
    render(<McpSettingsPage />)
    await waitFor(() => expect(api.getMcpSettings).toHaveBeenCalledTimes(1))

    fireEvent.click(await screen.findByRole('switch', { name: '是否启用 MCP' }))

    await waitFor(() => expect(api.updateMcpSettings).toHaveBeenCalledWith({ enabled: true }))
    expect(await screen.findByText('连接与鉴权')).toBeTruthy()
    expect(screen.getByText('http://localhost:3000/mcp')).toBeTruthy()

    expect(screen.getByRole('button', { name: '复制全部连接信息' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: '生成连接令牌' }))
    fireEvent.click(await screen.findByRole('button', { name: '确认生成' }))

    await waitFor(() => expect(api.createMcpCredential).toHaveBeenCalledTimes(1))
    const copy = screen.getByRole('button', { name: '复制全部连接信息' })
    await waitFor(() => expect(copy).toBeEnabled())
    fireEvent.click(copy)
    await waitFor(() => expect(navigator.clipboard.writeText).toHaveBeenCalledTimes(1))
    const copied = vi.mocked(navigator.clipboard.writeText).mock.calls[0][0]
    expect(copied).toContain('mcp-dedicated-token')
    expect(copied).not.toContain('secret-token')
    expect(copied).toContain('/mcp')
    expect(copied).toContain('Authorization')
  })
})
