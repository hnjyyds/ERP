import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { usePendingSelection } from '@/shared/hooks/usePendingSelection'

const first = { id: 'a', name: '商品A', unit: 'pcs' }
const second = { id: 'b', name: '商品B', unit: 'box' }

describe('usePendingSelection', () => {
  it('切换搜索结果后仍保留此前勾选的商品与派生资料', () => {
    const { result, rerender } = renderHook(({ items }) => usePendingSelection(items), {
      initialProps: { items: [first] },
    })
    act(() => result.current.toggle('a', true))
    rerender({ items: [second] })
    act(() => result.current.toggle('b', true))
    expect(result.current.ids).toEqual(['a', 'b'])
    expect(result.current.getItems()).toEqual([first, second])
  })

  it('取消勾选和关闭会话清除对应数据，不残留给下一次选择', () => {
    const { result } = renderHook(() => usePendingSelection([first, second]))
    act(() => { result.current.toggle('a', true); result.current.toggle('b', true) })
    act(() => result.current.toggle('a', false))
    expect(result.current.getItems()).toEqual([second])
    act(() => result.current.clear())
    expect(result.current.ids).toEqual([])
    expect(result.current.getItems()).toEqual([])
  })

  it('重复勾选不重复添加，未知选项不会出现在待选计数中', () => {
    const { result } = renderHook(() => usePendingSelection([first]))
    act(() => { result.current.toggle('a', true); result.current.toggle('a', true); result.current.toggle('missing', true) })
    expect(result.current.ids).toEqual(['a'])
    expect(result.current.getItems()).toEqual([first])
  })
})
