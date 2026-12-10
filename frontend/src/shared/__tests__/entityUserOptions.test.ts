import { expect, it, vi } from 'vitest'
import * as api from '@/api'
import { fetchUserSelectOptions, resolveUserSelectOption } from '../entityOptions'

it('resolves a URL-selected person outside the first candidate page using a business name', async () => {
  const users = Array.from({ length: 25 }, (_, i) => ({
    id: `person-${i}`, username: `user-${i}`, display_name: `业务员${i}`,
    department_name: '业务部', avatar_type: 'preset' as const, avatar_value: '',
  }))
  const list = vi.spyOn(api, 'listAssignableUsers').mockResolvedValue({ users })
  expect(await fetchUserSelectOptions('')).toHaveLength(20)
  expect(await resolveUserSelectOption('person-24')).toEqual({ value: 'person-24', label: '业务员24', description: '业务部' })
  expect(await resolveUserSelectOption('missing')).toBeNull()
  list.mockRestore()
})
