import { useRef } from 'react'
import type { TableRef } from 'antd/es/table'

export function useFinanceTablePage() {
  const ref = useRef<TableRef>(null)

  async function turnPage(load: Promise<void>) {
    await load
    requestAnimationFrame(() => {
      const table = ref.current?.nativeElement
      if (!table?.isConnected) return
      // 翻到短页时恢复当前表的首列与表头，不影响同页另一张表。
      table.querySelector('.ant-table-content')?.scrollTo?.({ left: 0, behavior: 'instant' })
      table.scrollIntoView?.({ block: 'start', behavior: 'instant' })
    })
  }

  return { ref, turnPage }
}
