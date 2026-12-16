import { describe, expect, it, vi } from 'vitest'
import { listQualityInspections } from '@/api'
import { fetchFollowupSourceSelectOptions } from '@/shared/entityOptions'
import { changeSourceContract, initialFollowupSourceEventForm } from '../purchase/followupHelpers'

vi.mock('@/api', async (importOriginal) => ({
  ...await importOriginal<typeof import('@/api')>(),
  listQualityInspections: vi.fn().mockResolvedValue({
    items: [
      { id: 'q1', code: 'QC-1', supplier_name: '供应商', result: 'passed', status: 'completed' },
      { id: 'q2', code: 'QC-2', supplier_name: '供应商', result: null, status: 'pending' },
    ],
  }),
}))

describe('跟单来源回写', () => {
  it.each(['pc2', ''])('换合同或清空合同时同步清除来源及摘要 [%s]', (contractId) => {
    const form = {
      ...initialFollowupSourceEventForm(),
      purchase_contract_id: 'pc1',
      source_record_id: 'q1',
      source_summary: 'QC-1',
    }
    expect(changeSourceContract(form, 'pc1')).toBe(form)
    expect(changeSourceContract(form, contractId)).toEqual({
      ...form, purchase_contract_id: contractId, source_record_id: '', source_summary: '',
    })
  })

  it('按合同检索 QC，翻译查验结果和未出结果的任务状态', async () => {
    const options = await fetchFollowupSourceSelectOptions('quality_inspection', ' QC ', 'pc1')
    expect(listQualityInspections).toHaveBeenCalledWith({ purchase_contract_id: 'pc1', q: 'QC', limit: 20 })
    expect(options).toEqual([
      { value: 'q1', label: 'QC-1', description: '供应商 · 通过' },
      { value: 'q2', label: 'QC-2', description: '供应商 · 待查验' },
    ])
  })

  it('合同为空时不加载跨合同候选', async () => {
    vi.mocked(listQualityInspections).mockClear()
    expect(await fetchFollowupSourceSelectOptions('quality_inspection', '', '')).toEqual([])
    expect(listQualityInspections).not.toHaveBeenCalled()
  })
})
