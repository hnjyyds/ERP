import { expect, it } from 'vitest'
import { schedulePreview } from '../dashboard/dashboardHelpers'

it('日程预览优先进行中与最近的未来日程，余位补最近结束的日程，不改变原列表', () => {
  const event = (id: string, hour: number) => ({
    id, title: id, owner_user_id: 'test', description: null, created_at: '2026-12-01T00:00:00Z',
    starts_at: new Date(Date.UTC(2026, 11, 17, hour)).toISOString(),
    ends_at: new Date(Date.UTC(2026, 11, 17, hour + 1)).toISOString(),
  })
  const items = [event('old', 1), event('recent', 7), event('next', 12), event('now', 10)]
  expect(schedulePreview(items, Date.UTC(2026, 11, 17, 10, 5)).map(t => t.id))
    .toEqual(['now', 'next', 'recent'])
  expect(items[0].id).toBe('old')
})
