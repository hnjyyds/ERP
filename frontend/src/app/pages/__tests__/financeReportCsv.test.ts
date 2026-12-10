import { beforeEach, describe, expect, it } from 'vitest'
import { localizeFinanceReportCsv } from '../finance/financeReportCsv'
import { setRuntimeSettings } from '../appHelpers'

beforeEach(() => setRuntimeSettings({ language: 'zh-CN', timeZone: 'Asia/Shanghai' }))
describe('finance report CSV enum presentation', () => {
  it('仅翻译指定列，保留带逗号/引号/换行的业务名称、金额和安全前缀', () => {
    const header = '付款单号,日期,供应商发票号,供应商,合同,类型,币种,申请,审批,已付,未付,状态\r\n'
    const row = 'PR-1,2026-11-12,INV-1,"公司,""甲""\n二行",PC-1,goods_payment,USD,60.00,60.00,60.00,\'-20.00,"approved"\r\n'
    expect(localizeFinanceReportCsv('goods-payment', header + row)).toBe(header + row.replace(',goods_payment,', ',货款,').replace('"approved"', '"已审批"'))
  })
  it('保留未知枚举和业务列中恰好相同的文本', () => {
    const csv = 'a,b,c,d,e,f,g,h,i,j,k,l\nPR,2026,INV,approved,PC,unknown,USD,1,1,1,0,future_state\n'
    expect(localizeFinanceReportCsv('goods-payment', csv)).toBe(csv)
    expect(localizeFinanceReportCsv('bank-receipt-summary', csv)).toBe(csv)
  })
  it('按报告契约翻译分摊、费用与退税状态，保持汇总空状态单元格', () => {
    expect(localizeFinanceReportCsv('receipt-usage', 'a,b,c,d,e\nBR,date,payer,customer,contract\n')).toContain(',合同分摊\n')
    expect(localizeFinanceReportCsv('fee-payment', 'a,b,c,d,e,f,g,h,i,j,k,l,m,n\nFPR,date,INV,partner,freight_forwarder,freight,SP,user,USD,20,20,20,0,approved')).toContain('货代公司,货代费,SP,user,USD,20,20,20,0,已审批')
    expect(localizeFinanceReportCsv('tax-refund-statistics', '类型,状态,币种\n状态汇总,refunded,USD\n币种汇总,,USD\n')).toBe('类型,状态,币种\n状态汇总,已退税,USD\n币种汇总,,USD\n')
    expect(localizeFinanceReportCsv('customs-receipt-collection', 'a,b,c,d,e,f,g,h,i\nVD,date,user,SP,customer,CD,CR,date,done\n')).toContain(',已完成\n')
  })
})
