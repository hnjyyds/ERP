import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { ConfigProvider } from 'antd'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from '@/api'
import type { CurrentUser, StocktakeOrder } from '@/api'
import { StocktakesPage } from '@/app/pages/warehouse/StocktakesPage'

const currentUser: CurrentUser = {
  id: 'u-admin', username: 'admin', display_name: '管理员', department_name: '管理部',
  avatar_type: 'preset', avatar_value: 'blue', roles: ['admin'], permissions: [],
}

afterEach(() => vi.restoreAllMocks())
beforeEach(() => window.history.replaceState({}, '', '/warehouse/stocktakes'))

const order: StocktakeOrder = {
  id: 'st-1', code: 'ST-001', warehouse_id: 'wh-1', warehouse_name: '测试仓库',
  location_id: 'loc-1', location_name: 'A01', count_date: '2026-12-07', status: 'approved',
  operator_name: '测试员', owner_user_id: 'u-admin', reviewer_id: null, reviewer_name: null,
  remark: null, submitted_at: null, approved_at: null, created_at: '2026-12-07', lines: [],
}

describe('StocktakesPage empty state', () => {
  it('盘点选择已有仓库库位保留真实标识，清空仓库同步清空并禁用库位', async () => {
    vi.spyOn(api, 'listStocktakes').mockResolvedValue({ items: [order], total: 1 })
    const balances = vi.spyOn(api, 'listInventoryBalances').mockResolvedValue({
      items: [{ warehouse_id: 'wh-real', warehouse_name: '业务仓库', location_id: 'loc-real', location_name: '业务库位' }], total: 1,
    } as never)
    const create = vi.spyOn(api, 'createStocktake').mockResolvedValue(order)
    render(<StocktakesPage currentUser={currentUser} />)
    await screen.findByText('ST-001')
    await userEvent.click(screen.getByRole('button', { name: '新建盘点单' }))
    const modal = await screen.findByRole('dialog')
    const warehouse = within(modal).getByRole('combobox', { name: '仓库' })
    const location = within(modal).getByRole('combobox', { name: '库位' })
    expect(location).toBeDisabled()
    async function choose() {
      await userEvent.click(warehouse)
      await userEvent.click(await screen.findByText('业务仓库', { selector: '.remote-select-option-title' }))
      await userEvent.click(location)
      await userEvent.click(await screen.findByText('业务库位', { selector: '.remote-select-option-title' }))
    }
    await choose()
    expect(balances).toHaveBeenCalledWith(expect.objectContaining({ warehouse_id: 'wh-real' }))
    await userEvent.click(warehouse.closest('.ant-select')!.querySelector('.ant-select-clear')!)
    expect(location).toBeDisabled()
    expect(location.closest('.ant-select')).not.toHaveTextContent('业务库位')
    await choose()
    fireEvent.change(within(modal).getByLabelText('盘点人'), { target: { value: '测试员' } })
    fireEvent.change(within(modal).getByRole('textbox', { name: '商品' }), { target: { value: '测试商品' } })
    fireEvent.change(within(modal).getByRole('spinbutton', { name: '实盘数' }), { target: { value: '3' } })
    await userEvent.click(within(modal).getByRole('button', { name: /创\s*建/ }))
    await waitFor(() => expect(create).toHaveBeenCalledWith(expect.objectContaining({
      warehouse_id: 'wh-real', warehouse_name: '业务仓库', location_id: 'loc-real', location_name: '业务库位',
    })))
  })

  it('离线创建在页脚显示中文错误，保持草稿与重试参数', async () => {
    vi.spyOn(api, 'listStocktakes').mockResolvedValue({ items: [], total: 0 })
    vi.spyOn(api, 'listInventoryBalances').mockResolvedValue({ items: [], total: 0 } as never)
    const create = vi.spyOn(api, 'createStocktake')
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(order)
    const user = userEvent.setup()
    render(
      <ConfigProvider theme={{ token: { motion: false } }}>
        <StocktakesPage currentUser={currentUser} />
      </ConfigProvider>,
    )
    await user.click(screen.getByRole('button', { name: '新建盘点单' }))
    const dialog = await screen.findByRole('dialog')
    const form = within(dialog)
    await user.click(form.getByRole('combobox', { name: '仓库' }))
    await user.click(await screen.findByText('公司仓库', { selector: '.remote-select-option-title' }))
    await user.click(form.getByRole('checkbox', { name: '手动填写新库位' }))
    fireEvent.change(form.getByLabelText('库位'), { target: { value: 'A01' } })
    fireEvent.change(form.getByLabelText('盘点人'), { target: { value: 'UIQA-TEST' } })
    fireEvent.change(form.getByRole('textbox', { name: '商品' }), { target: { value: '测试商品' } })
    fireEvent.change(form.getByRole('spinbutton', { name: '实盘数' }), { target: { value: '0' } })
    await user.click(form.getByRole('button', { name: /创\s*建/ }))
    const feedback = await form.findByText('网络连接异常，请检查网络后重试')
    expect(feedback.closest('.ant-modal-footer')).toBeTruthy()
    expect(form.getByText('盘点单创建失败')).toBeVisible()
    expect(form.queryByText('Failed to fetch')).toBeNull()
    expect(form.getByLabelText('盘点人')).toHaveValue('UIQA-TEST')
    expect(form.getByRole('textbox', { name: '商品' })).toHaveValue('测试商品')
    await user.click(form.getByRole('button', { name: /创\s*建/ }))
    await waitFor(() => expect(create).toHaveBeenCalledTimes(2))
    expect(create.mock.calls[1]).toEqual(create.mock.calls[0])
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('手动新库位保留原有流程，切换回已有库位时不残留手动值', async () => {
    vi.spyOn(api, 'listStocktakes').mockResolvedValue({ items: [order], total: 1 })
    vi.spyOn(api, 'listInventoryBalances').mockResolvedValue({ items: [], total: 0 } as never)
    render(<StocktakesPage currentUser={currentUser} />)
    await screen.findByText('ST-001')
    await userEvent.click(screen.getByRole('button', { name: '新建盘点单' }))
    const modal = await screen.findByRole('dialog')
    await userEvent.click(within(modal).getByRole('combobox', { name: '仓库' }))
    await userEvent.click(await screen.findByText('公司仓库', { selector: '.remote-select-option-title' }))
    await userEvent.click(within(modal).getByRole('checkbox', { name: '手动填写新库位' }))
    fireEvent.change(within(modal).getByLabelText('库位'), { target: { value: 'NEW-01' } })
    await userEvent.click(within(modal).getByRole('checkbox', { name: '手动填写新库位' }))
    expect(within(modal).getByRole('combobox', { name: '库位' }).closest('.ant-select')).not.toHaveTextContent('NEW-01')
  })

  it('详情写入 URL，刷新重新挂载后仍打开同一对象，关闭保留原筛选', async () => {
    window.history.replaceState({}, '', '/warehouse/stocktakes?q=ST&page_size=20')
    vi.spyOn(api, 'listStocktakes').mockResolvedValue({ items: [order], total: 1 })
    const get = vi.spyOn(api, 'getStocktake').mockResolvedValue(order)
    const view = render(<StocktakesPage currentUser={currentUser} />)
    await screen.findByText('ST-001')
    await userEvent.click(screen.getByRole('button', { name: '查看' }))
    expect(await within(await screen.findByRole('dialog')).findByText('ST-001')).toBeTruthy()
    expect(new URLSearchParams(location.search).get('detail')).toBe('st-1')
    view.unmount()
    render(<StocktakesPage currentUser={currentUser} />)
    const modal = await screen.findByRole('dialog')
    expect(await within(modal).findByText('ST-001')).toBeTruthy()
    expect(get).toHaveBeenCalledTimes(2)
    await userEvent.click(within(modal).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(new URLSearchParams(location.search).get('detail')).toBeNull())
    expect(new URLSearchParams(location.search).get('q')).toBe('ST')
    expect(new URLSearchParams(location.search).get('page_size')).toBe('20')
  })

  it('详情加载失败有常驻错误和重试，恢复后仍定位请求对象', async () => {
    window.history.replaceState({}, '', '/warehouse/stocktakes?detail=st-1')
    vi.spyOn(api, 'listStocktakes').mockResolvedValue({ items: [order], total: 1 })
    const get = vi.spyOn(api, 'getStocktake')
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValue(order)
    render(<StocktakesPage currentUser={currentUser} />)
    const modal = await screen.findByRole('dialog')
    expect(await within(modal).findByText(/网络连接异常/)).toBeTruthy()
    expect(within(modal).queryByText('Failed to fetch')).toBeNull()
    await userEvent.click(within(modal).getByRole('button', { name: /重\s*试/ }))
    expect(await within(modal).findByText('ST-001')).toBeTruthy()
    expect(get).toHaveBeenCalledTimes(2)
    expect(new URLSearchParams(location.search).get('detail')).toBe('st-1')
  })

  it('恢复 URL 筛选与页容量，并随浏览器历史更新查询范围', async () => {
    window.history.replaceState({}, '', '/warehouse/stocktakes?q=ST&status=approved&page=2&page_size=20')
    const list = vi.spyOn(api, 'listStocktakes').mockResolvedValue({ items: [order], total: 1000 })
    render(<StocktakesPage currentUser={currentUser} />)
    await waitFor(() => expect(list).toHaveBeenLastCalledWith({ q: 'ST', status: 'approved', limit: 20, offset: 20 }))
    act(() => {
      window.history.pushState({}, '', '/warehouse/stocktakes?q=NEXT&page=3&page_size=100')
      window.dispatchEvent(new PopStateEvent('popstate'))
    })
    await waitFor(() => expect(list).toHaveBeenLastCalledWith({ q: 'NEXT', status: undefined, limit: 100, offset: 200 }))
    expect(screen.getByRole('textbox')).toHaveValue('NEXT')
  })

  it('已有结果查询失败时说明旧数据并本地化网络错误，重试保持当前关键词', async () => {
    const list = vi.spyOn(api, 'listStocktakes')
      .mockResolvedValueOnce({ items: [order], total: 1 })
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValue({ items: [], total: 0 })
    await act(async () => { render(<StocktakesPage currentUser={currentUser} />) })
    await screen.findByText('ST-001')
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'NO-MATCH' } })
    await userEvent.click(screen.getByRole('button', { name: /查\s*询/ }))
    expect(await screen.findByText(/上次成功结果/)).toBeTruthy()
    expect(screen.getByText('ST-001')).toBeTruthy()
    expect(screen.queryByText('Failed to fetch')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: /重\s*试/ }))
    expect(await screen.findByText('没有匹配的结果')).toBeTruthy()
    expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ q: 'NO-MATCH' }))
    expect(screen.queryByText(/上次成功结果/)).toBeNull()
  })

  it('查询条件未改变时仍能用查询按钮重新加载失败的列表', async () => {
    const list = vi.spyOn(api, 'listStocktakes')
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValue({ items: [], total: 0 })
    await act(async () => { render(<StocktakesPage currentUser={currentUser} />) })
    await screen.findByText('加载失败')
    await userEvent.click(screen.getByRole('button', { name: /查\s*询/ }))
    expect(await screen.findByText('暂无盘点单')).toBeTruthy()
    expect(list).toHaveBeenCalledTimes(2)
  })

  it('关键词和状态筛选无结果时可清空全部条件，并重新请求第一页', async () => {
    const list = vi.spyOn(api, 'listStocktakes').mockResolvedValue({ items: [], total: 0 })
    await act(async () => { render(<StocktakesPage currentUser={currentUser} />) })
    expect(await screen.findByText('暂无盘点单')).toBeTruthy()
    const input = screen.getByRole('textbox')
    fireEvent.change(input, { target: { value: 'UIQA-NOMATCH' } })
    await userEvent.click(screen.getByRole('button', { name: /查\s*询/ }))
    fireEvent.mouseDown(screen.getByRole('combobox'))
    await userEvent.click(await screen.findByText('已审批', { selector: '.ant-select-item-option-content' }))
    await waitFor(() => expect(list).toHaveBeenLastCalledWith(expect.objectContaining({
      q: 'UIQA-NOMATCH', status: 'approved', offset: 0,
    })))
    expect(await screen.findByText('没有匹配的结果')).toBeTruthy()
    await waitFor(() => expect(window.getComputedStyle(screen.getByRole('button', { name: '清空筛选' })).pointerEvents).not.toBe('none'))
    await userEvent.click(screen.getByRole('button', { name: '清空筛选' }))
    await waitFor(() => expect(list).toHaveBeenLastCalledWith(expect.objectContaining({
      q: undefined, status: undefined, offset: 0,
    })))
    expect(input).toHaveValue('')
    expect(await screen.findByText('暂无盘点单')).toBeTruthy()
    expect(screen.queryByText('没有匹配的结果')).toBeNull()
  })

  it('请求失败时显示错误，不显示未建档或筛选无结果文案', async () => {
    vi.spyOn(api, 'listStocktakes').mockRejectedValue(new Error('无法读取盘点列表'))
    await act(async () => { render(<StocktakesPage currentUser={currentUser} />) })
    expect(await screen.findByText('无法读取盘点列表')).toBeTruthy()
    expect(screen.queryByText('暂无盘点单')).toBeNull()
    expect(screen.queryByText('没有匹配的结果')).toBeNull()
  })
})
