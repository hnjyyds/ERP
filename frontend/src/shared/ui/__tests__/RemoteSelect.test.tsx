import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { RemoteSelect } from '@/shared/ui/RemoteSelect'
import type { RemoteSelectOption } from '@/shared/ui/RemoteSelect'

function deferredOptions() {
  let resolve!: (options: RemoteSelectOption[]) => void
  const promise = new Promise<RemoteSelectOption[]>((done) => { resolve = done })
  return { promise, resolve }
}

describe('RemoteSelect', () => {
  it('搜索失败移除旧候选并给出常驻错误，重试沿用当前关键词', async () => {
    const fetchOptions = vi.fn().mockResolvedValue([{ value: 'old', label: '旧候选' }])
    render(<RemoteSelect fetchOptions={fetchOptions} ariaLabel="客户" />)
    const input = screen.getByRole('combobox', { name: '客户' })
    fireEvent.mouseDown(input)
    expect(await screen.findByRole('option', { name: '旧候选' })).toBeTruthy()
    fetchOptions.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    fireEvent.change(input, { target: { value: '新关键词' } })
    expect(await screen.findByRole('alert')).toHaveTextContent('网络连接异常')
    expect(screen.queryByRole('option', { name: '旧候选' })).toBeNull()
    fetchOptions.mockResolvedValue([{ value: 'new', label: '新候选' }])
    fireEvent.click(screen.getByRole('button', { name: /重\s*试/ }))
    expect(await screen.findByRole('option', { name: '新候选' })).toBeTruthy()
    expect(fetchOptions).toHaveBeenLastCalledWith('新关键词')
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('候选读取失败时仍可显示按 ID 解析的已选业务名称', async () => {
    const fetchOptions = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))
    const resolveOption = vi.fn().mockResolvedValue({ value: 'saved', label: '已选客户名称' })
    render(<RemoteSelect fetchOptions={fetchOptions} resolveOption={resolveOption} value="saved" ariaLabel="客户" />)
    expect(await screen.findByText('已选客户名称')).toBeTruthy()
    fireEvent.mouseDown(screen.getByRole('combobox', { name: '客户' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('网络连接异常')
    expect(screen.getByText('已选客户名称')).toBeTruthy()
  })

  it('较早搜索的迟到结果不能覆盖当前关键词候选', async () => {
    const older = deferredOptions()
    const newer = deferredOptions()
    const fetchOptions = vi.fn((query: string) => {
      if (query === '旧') return older.promise
      if (query === '新') return newer.promise
      return Promise.resolve([])
    })
    render(<RemoteSelect fetchOptions={fetchOptions} ariaLabel="客户" />)
    const input = screen.getByRole('combobox', { name: '客户' })
    fireEvent.mouseDown(input)
    fireEvent.change(input, { target: { value: '旧' } })
    fireEvent.change(input, { target: { value: '新' } })
    await waitFor(() => expect(fetchOptions).toHaveBeenCalledWith('新'))
    await act(async () => newer.resolve([{ value: 'new', label: '最新客户' }]))
    expect(await screen.findByRole('option', { name: '最新客户' })).toBeTruthy()
    await act(async () => older.resolve([{ value: 'old', label: '旧客户' }]))
    expect(screen.getByRole('option', { name: '最新客户' })).toBeTruthy()
    expect(screen.queryByRole('option', { name: '旧客户' })).toBeNull()
  })

  it('旧请求完成时仍保持最新请求的加载状态', async () => {
    const initial = deferredOptions()
    const search = deferredOptions()
    const fetchOptions = vi.fn((query: string) => query ? search.promise : initial.promise)
    render(<RemoteSelect fetchOptions={fetchOptions} ariaLabel="客户" />)
    const input = screen.getByRole('combobox', { name: '客户' })
    fireEvent.change(input, { target: { value: '新' } })
    await waitFor(() => expect(fetchOptions).toHaveBeenCalledWith('新'))
    await act(async () => initial.resolve([]))
    expect(screen.getByRole('img', { name: 'loading' })).toBeTruthy()
    await act(async () => search.resolve([{ value: 'new', label: '最新客户' }]))
    expect(screen.queryByRole('img', { name: 'loading' })).toBeNull()
  })

  it('切换候选数据源后不再显示上一数据源的迟到结果', async () => {
    const previous = deferredOptions()
    const oldSource = vi.fn(() => previous.promise)
    const newSource = vi.fn().mockResolvedValue([{ value: 'current', label: '当前供应商的合同' }])
    const { rerender } = render(<RemoteSelect fetchOptions={oldSource} ariaLabel="合同" />)
    rerender(<RemoteSelect fetchOptions={newSource} ariaLabel="合同" />)
    fireEvent.mouseDown(screen.getByRole('combobox', { name: '合同' }))
    expect(await screen.findByRole('option', { name: '当前供应商的合同' })).toBeTruthy()
    await act(async () => previous.resolve([{ value: 'previous', label: '上一供应商的合同' }]))
    expect(screen.getByRole('option', { name: '当前供应商的合同' })).toBeTruthy()
    expect(screen.queryByRole('option', { name: '上一供应商的合同' })).toBeNull()
  })

  it('URL 已选值不在候选第一页时仍解析为业务名称', async () => {
    const fetchOptions = vi.fn().mockResolvedValue([])
    const resolveOption = vi.fn().mockResolvedValue({ value: 'product-51', label: '历史商品51', description: 'P-051' })
    render(<RemoteSelect ariaLabel="商品" value="product-51" fetchOptions={fetchOptions} resolveOption={resolveOption} />)
    expect(await screen.findByText('历史商品51')).toBeTruthy()
    expect(resolveOption).toHaveBeenCalledWith('product-51')
  })

  it('切换已选值后忽略旧名称解析结果', async () => {
    const previous = deferredOptions()
    const fetchOptions = vi.fn().mockResolvedValue([])
    const resolveOption = vi.fn((id: string) => id === 'old'
      ? previous.promise.then((items) => items[0] ?? null)
      : Promise.resolve({ value: 'new', label: '当前商品' }))
    const { rerender } = render(<RemoteSelect value="old" fetchOptions={fetchOptions} resolveOption={resolveOption} />)
    rerender(<RemoteSelect value="new" fetchOptions={fetchOptions} resolveOption={resolveOption} />)
    expect(await screen.findByText('当前商品')).toBeTruthy()
    await act(async () => previous.resolve([{ value: 'old', label: '旧商品' }]))
    expect(screen.getByText('当前商品')).toBeTruthy()
    expect(screen.queryByText('旧商品')).toBeNull()
  })

  it('搜索无结果时仍显示 initialOption 回填的旧值', async () => {
    const fetchOptions = vi.fn().mockResolvedValue([])

    render(
      <RemoteSelect
        fetchOptions={fetchOptions}
        value="legacy-customer"
        initialOption={{ label: '历史客户（已停用）', value: 'legacy-customer' }}
        onChange={() => undefined}
      />,
    )

    expect(await screen.findByText('历史客户（已停用）')).toBeTruthy()
    expect(fetchOptions).toHaveBeenCalledWith('')
    const trigger = screen.getByRole('combobox')
    fireEvent.mouseDown(trigger)
    fireEvent.change(trigger, { target: { value: '不存在的客户' } })
    expect(await screen.findByText('无匹配结果')).toHaveAttribute('role', 'listbox')
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(fetchOptions).toHaveBeenLastCalledWith('不存在的客户')
    expect(screen.queryByRole('option', { name: '历史客户（已停用）' })).toBeNull()
    fireEvent.keyDown(trigger, { key: 'Escape', keyCode: 27 })
    expect(screen.getByText('历史客户（已停用）')).toBeTruthy()
  })

  it('连续选择 A、B 时回传各自业务编号', async () => {
    const onChange = vi.fn()

    render(
      <RemoteSelect
        fetchOptions={async () => [
          { value: 'notice-1', label: 'PIN-UIQA-01', description: '测试供应商A' },
          { value: 'notice-2', label: 'PIN-UIQA-02', description: '测试供应商B' },
        ]}
        value={null}
        onChange={onChange}
      />,
    )

    fireEvent.mouseDown(screen.getByRole('combobox'))
    fireEvent.click(await screen.findByText('PIN-UIQA-01'))
    fireEvent.mouseDown(screen.getByRole('combobox'))
    fireEvent.click(await screen.findByText('PIN-UIQA-02'))

    await waitFor(() => {
      expect(onChange).toHaveBeenNthCalledWith(
        1,
        'notice-1',
        expect.objectContaining({ label: 'PIN-UIQA-01' }),
      )
      expect(onChange).toHaveBeenNthCalledWith(
        2,
        'notice-2',
        expect.objectContaining({ label: 'PIN-UIQA-02' }),
      )
    })
  })
})
