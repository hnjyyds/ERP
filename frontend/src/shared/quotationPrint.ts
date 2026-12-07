import type { ExportQuotation } from '@/api'
import { getRuntimeSettings, formatMoney } from '@/app/pages/appHelpers'
import { translate, type TranslationKey } from '@/locales'
import { showError } from './errors'

function tr(key: TranslationKey) {
  return translate(getRuntimeSettings().language, key)
}

function escapeHtml(value: string | number | null | undefined): string {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]!)
}

/** 客户报价打印内容：仅输出报价业务字段，不包含采购参考价、内部 ID 或审批记录。 */
export function buildQuotationPrintHtml(quotation: ExportQuotation): string {
  const e = escapeHtml
  const field = (label: TranslationKey, value: string | null) =>
    `<div><dt>${e(tr(label))}</dt><dd>${e(value || '-')}</dd></div>`
  const headers: TranslationKey[] = ['sales.quotation.field.product', 'sales.quotation.field.quantity',
    'sales.quotation.field.unit', 'sales.quotation.field.unitPrice',
    'sales.quotation.field.freightAmount', 'sales.quotation.field.amount']
  const rows = quotation.lines.map((line) => `<tr>
    <td><strong>${e(line.product_name)}</strong><small>${e(line.product_code)}</small>
      <small>${e([line.specification, line.model].filter(Boolean).join(' / '))}</small></td>
    <td class="number">${e(line.quantity)}</td><td>${e(line.unit)}</td>
    <td class="number">${e(formatMoney(line.unit_price, quotation.currency))}</td>
    <td class="number">${e(formatMoney(line.freight_amount, quotation.currency))}</td>
    <td class="number">${e(formatMoney(line.amount, quotation.currency))}</td>
  </tr>`).join('')
  return `<!doctype html><html lang="${e(getRuntimeSettings().language)}"><head><meta charset="utf-8">
  <title>${e(quotation.code)}</title><style>
    @page { size: A4; margin: 16mm; }
    * { box-sizing: border-box; } body { margin: 0; color: #172033; background: #eef1f5;
      font: 14px/1.55 "Noto Sans CJK SC", "PingFang SC", "Microsoft YaHei", sans-serif; }
    .toolbar { max-width: 210mm; margin: 20px auto; display: flex; gap: 16px; align-items: center; }
    button { padding: 10px 18px; border: 0; border-radius: 6px; background: #315bd6; color: white; cursor: pointer; }
    .toolbar p { margin: 0; color: #5f6875; } main { max-width: 210mm; margin: auto; padding: 16mm; background: white; }
    h1 { font-size: 25px; margin: 0 0 6px; } .code { margin: 0 0 24px; color: #5f6875; }
    dl { display: grid; grid-template-columns: 1fr 1fr; gap: 14px 24px; margin: 0 0 28px; }
    dt { font-size: 12px; color: #5f6875; } dd { margin: 2px 0 0; overflow-wrap: anywhere; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; } th, td { padding: 10px 7px; border-bottom: 1px solid #dce2ea; text-align: left; }
    th { background: #f2f5fa; white-space: nowrap; } td:first-child { min-width: 150px; overflow-wrap: anywhere; }
    small { display: block; color: #5f6875; } .number { text-align: right; white-space: nowrap; }
    .total { margin-top: 22px; text-align: right; font-size: 18px; font-weight: 700; }
    thead { display: table-header-group; } tr { break-inside: avoid; }
    @media print { body { background: white; } main { max-width: none; margin: 0; padding: 0; } .toolbar { display: none; } }
    @media screen and (max-width: 700px) { .toolbar { padding: 0 12px; flex-wrap: wrap; } main { padding: 20px 12px; overflow: auto; } }
  </style></head><body><div class="toolbar"><button id="quotation-print-action">${e(tr('sales.quotation.print.action'))}</button>
    <p>${e(tr('sales.quotation.print.hint'))}</p></div><main><h1>${e(tr('sales.quotation.print.title'))}</h1><p class="code">${e(quotation.code)}</p>
    <dl>${field('sales.quotation.field.customer', quotation.customer_name)}${field('sales.quotation.field.quoteDate', quotation.quote_date)}
    ${field('sales.quotation.field.tradeTerm', quotation.trade_term)}${field('sales.quotation.field.validUntil', quotation.valid_until)}
    ${field('sales.quotation.field.currency', quotation.currency)}</dl>
    <table><thead><tr>${headers.map((key) => `<th>${e(tr(key))}</th>`).join('')}</tr></thead><tbody>${rows || `<tr><td colspan="6">${e(tr('sales.quotation.detail.noLines'))}</td></tr>`}</tbody></table>
    <p class="total">${e(tr('sales.quotation.print.total'))} ${e(formatMoney(quotation.total_amount, quotation.currency))}</p></main></body></html>`
}

export function openQuotationPrint(quotation: ExportQuotation): void {
  const printWindow = window.open('', '_blank')
  if (!printWindow) {
    showError(new Error(tr('common.print.popupBlocked')), tr('common.print.allowPopups'))
    return
  }
  printWindow.opener = null
  printWindow.document.open()
  printWindow.document.write(buildQuotationPrintHtml(quotation))
  printWindow.document.close()
  printWindow.document.getElementById('quotation-print-action')?.addEventListener('click', () => printWindow.print())
  printWindow.focus()
}
