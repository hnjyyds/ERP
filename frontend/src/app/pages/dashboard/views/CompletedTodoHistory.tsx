import { Alert, Button, Input, Modal, Skeleton, Tag } from 'antd'
import { History } from 'lucide-react'
import { useEffect, useState } from 'react'
import { listCompletedTodos, type TodoTask } from '@/api'
import { t } from '@/app/appI18n'
import { formatDateTime } from '@/app/pages/appHelpers'

function HistoryList() {
  const [rows, setRows] = useState<TodoTask[] | null>(null)
  const [search, setSearch] = useState('')
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    void listCompletedTodos().then(
      (items) => {
        if (active) setRows(items)
      },
      () => {
        if (active) setFailed(true)
      },
    )
    return () => {
      active = false
    }
  }, [attempt])

  if (failed) {
    return (
      <Alert
        type="error"
        title={t('dashboard.historyFailed')}
        action={
          <Button
            onClick={() => {
              setFailed(false)
              setAttempt((i) => i + 1)
            }}
          >
            {t('common.empty.retry')}
          </Button>
        }
      />
    )
  }
  if (!rows) return <Skeleton active />
  const keyword = search.trim().toLocaleLowerCase()
  const results = rows.filter((item) =>
    [item.title, item.content, item.creator_user_name].some((value) =>
      value?.toLocaleLowerCase().includes(keyword),
    ),
  )
  return (
    <div className="todo-history">
      <Input
        allowClear
        aria-label={t('dashboard.historySearch')}
        placeholder={t('dashboard.historySearch')}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      {results.map((item) => (
        <article key={item.id}>
          <strong>{item.title}</strong>
          <Tag color="green">{t('dashboard.completedStatus')}</Tag>
          {item.content ? <p>{item.content}</p> : null}
          <div>
            {t('dashboard.ownerColumn')} · {item.owner_user_name || t('dashboard.unassigned')}
          </div>
          <div>
            {t('dashboard.dueColumn')} ·{' '}
            {item.due_at ? formatDateTime(item.due_at) : t('common.notSet')}
          </div>
        </article>
      ))}
      {!results.length && (
        <p>{t(keyword ? 'dashboard.noMatchingTodos' : 'dashboard.completedEmpty')}</p>
      )}
    </div>
  )
}

export function CompletedTodoHistory() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button icon={<History size={16} />} onClick={() => setOpen(true)}>
        {t('dashboard.completedHistory')}
      </Button>
      <Modal
        open={open}
        centered
        title={t('dashboard.completedHistory')}
        footer={null}
        onCancel={() => setOpen(false)}
        destroyOnHidden
      >
        {open && <HistoryList />}
      </Modal>
    </>
  )
}
