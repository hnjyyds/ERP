import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { parsePageSizeParam, useTablePagination } from '@/shared/useTablePagination'

describe('useTablePagination', () => {
  it('切换页码时保留每页条数', () => {
    const { result } = renderHook(() => useTablePagination())

    act(() => {
      result.current.setTotal(123)
    })
    let next: { page: number; pageSize: number } = { page: 1, pageSize: 50 }
    act(() => {
      next = result.current.changePage(2, 50)
    })

    expect(next).toEqual({ page: 2, pageSize: 50 })
    expect(result.current.page).toBe(2)
    expect(result.current.total).toBe(123)
  })

  it('切换每页条数时回到第一页', () => {
    const { result } = renderHook(() => useTablePagination())
    act(() => {
      result.current.changePage(3, 50)
    })

    let next: { page: number; pageSize: number } = { page: 1, pageSize: 50 }
    act(() => {
      next = result.current.changePage(3, 100)
    })

    expect(next).toEqual({ page: 1, pageSize: 100 })
    expect(result.current.page).toBe(1)
    expect(result.current.pageSize).toBe(100)
  })

  it('重置页码回到第一页', () => {
    const { result } = renderHook(() => useTablePagination())
    act(() => {
      result.current.changePage(4, 50)
      result.current.resetPage()
    })

    expect(result.current.page).toBe(1)
  })
})


describe('parsePageSizeParam', () => {
  it.each([20, 50, 100])('恢复允许的页容量 %s', (size) => {
    expect(parsePageSizeParam(new URLSearchParams({ page_size: String(size) }))).toBe(size)
  })
  it.each(['', '0', '-1', '21', '100000', '20.5', 'abc', '0x14'])(
    '非法页容量 %s 回退50条', (size) => {
      expect(parsePageSizeParam(new URLSearchParams({ page_size: size }))).toBe(50)
    },
  )
  it('区分同页的列表参数', () => {
    const params = new URLSearchParams({ invoice_page_size: '20', payable_page_size: '100' })
    expect(parsePageSizeParam(params, 'invoice_page_size')).toBe(20)
    expect(parsePageSizeParam(params, 'payable_page_size')).toBe(100)
  })
})
