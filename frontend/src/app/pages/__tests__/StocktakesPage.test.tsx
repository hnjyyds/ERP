import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as api from '@/api'
import type { CurrentUser } from '@/api'
import { StocktakesPage } from '@/app/pages/warehouse/StocktakesPage'

const currentUser: CurrentUser = {
  id: 'u-admin', username: 'admin', display_name: '管理员', department_name: '管理部',
  avatar_type: 'preset', avatar_value: 'blue', roles: ['admin'], permissions: [],
}

afterEach(() => vi.restoreAllMocks())

describe('StocktakesPage empty state', () => {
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
