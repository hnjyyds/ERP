import { useRef, useState } from 'react'

/** 搜索结果会被替换，待选项必须独立保存；只保留本次选择会话的数据。 */
export function usePendingSelection<T extends { id: string }>(items: T[]) {
  const selected = useRef(new Map<string, T>())
  const [ids, setIds] = useState<string[]>([])

  function toggle(id: string, checked: boolean) {
    if (checked) {
      const item = items.find((candidate) => candidate.id === id)
      if (!item) return
      selected.current.set(id, item)
    } else {
      selected.current.delete(id)
    }
    setIds([...selected.current.keys()])
  }

  function clear() {
    selected.current.clear()
    setIds([])
  }

  return { ids, toggle, clear, getItems: () => [...selected.current.values()] }
}
