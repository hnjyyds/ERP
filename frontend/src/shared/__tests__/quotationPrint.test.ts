import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ExportQuotation } from '@/api'
import { buildQuotationPrintHtml, openQuotationPrint } from '@/shared/quotationPrint'

function quotation(): ExportQuotation {
  return {
    id: 'internal-quote-id', code: 'QT-TEST-001', quote_date: '2026-12-07',
    customer_id: 'internal-customer-id', customer_name: '客户 <A&B>',
    sales_user_id: null, sales_user_name: null, currency: 'USD', trade_term: 'FOB Ningbo',
    valid_until: '2026-12-31', description: null, total_amount: '50.00',
    approval_status: 'approved', submitted_at: null, approved_at: null,
    rejected_at: null, rejection_reason: null, reviewer_id: null, reviewer_name: null,
    confirmed_at: null, generated_contract_id: null, generated_contract_no: null, owner_user_id: 'internal-owner',
    lines: [{ id: 'internal-line', quotation_id: 'internal-quote-id', product_id: 'internal-product',
      product_code: 'P-001', product_name: '围巾 "A"', specification: '180×70cm', model: 'M-1',
      quantity: '5', unit: 'pcs', unit_price: '10', amount: '50', freight_method: 'sea', freight_amount: '0',
      purchase_reference_supplier_name: 'PRIVATE-SUPPLIER', purchase_reference_price: 'PRIVATE-COST', remark: null }],
  }
}

afterEach(() => vi.restoreAllMocks())

describe('quotation print', () => {
  it('打印业务数据并转义特殊字符，不输出内部标识或采购参考信息', () => {
    const html = buildQuotationPrintHtml(quotation())
    expect(html).toContain('QT-TEST-001')
    expect(html).toContain('客户 &lt;A&amp;B&gt;')
    expect(html).toContain('围巾 &quot;A&quot;')
    expect(html).toContain('50.00')
    expect(html).not.toContain('internal-')
    expect(html).not.toContain('PRIVATE-')
  })

  it('保留全部明细，不截断为原来的十行文本预览', () => {
    const data = quotation()
    data.lines = Array.from({ length: 25 }, (_, i) => ({ ...data.lines[0], product_code: `PRODUCT-${i + 1}` }))
    const html = buildQuotationPrintHtml(data)
    expect(html).toContain('PRODUCT-1')
    expect(html).toContain('PRODUCT-25')
    expect(html.match(/<tr>/g)).toHaveLength(26)
  })

  it('只在用户点击预览页的打印按钮时进入浏览器打印', () => {
    const preview = document.implementation.createHTMLDocument('preview')
    const print = vi.fn()
    const focus = vi.fn()
    const popup = { document: preview, print, focus, opener: window } as unknown as Window
    vi.spyOn(window, 'open').mockReturnValue(popup)
    openQuotationPrint(quotation())
    expect(preview.title).toBe('QT-TEST-001')
    expect(popup.opener).toBeNull()
    expect(print).not.toHaveBeenCalled()
    preview.getElementById('quotation-print-action')?.click()
    expect(print).toHaveBeenCalledOnce()
    expect(focus).toHaveBeenCalledOnce()
  })
})
