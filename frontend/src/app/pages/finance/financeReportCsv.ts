import {
  allocationTypeOptions, feeTypeOptions, partnerTypeOptions, paymentRequestStatusOptions,
  paymentTypeOptions, verificationDocumentStatusOptions, verificationReminderStatusOptions,
  type LocalizedOption,
} from '@/shared/formOptions'
import { optionLabel } from './forms/labels'

// Column positions follow the six finance export contracts. Only enum cells are
// translated; original monetary values, quoting and CSV-injection guards survive.
const enumColumns: Record<string, Record<number, LocalizedOption[]>> = {
  'receipt-usage': { 4: allocationTypeOptions },
  'goods-payment': { 5: paymentTypeOptions, 11: paymentRequestStatusOptions },
  'fee-payment': { 4: partnerTypeOptions, 5: feeTypeOptions, 13: paymentRequestStatusOptions },
  'customs-receipt-collection': { 8: verificationReminderStatusOptions },
  'tax-refund-statistics': { 1: verificationDocumentStatusOptions },
}

export function localizeFinanceReportCsv(report: string, content: string): string {
  const columns = enumColumns[report]
  if (!columns) return content
  const output: string[] = []
  let start = 0, column = 0, row = 0, quoted = false
  function appendCell(end: number) {
    const raw = content.slice(start, end)
    const options = row > 0 ? columns[column] : undefined
    const wasQuoted = raw.startsWith('"') && raw.endsWith('"')
    const value = wasQuoted ? raw.slice(1, -1).replaceAll('""', '"') : raw
    if (!options?.some((option) => option.value === value)) {
      output.push(raw)
      return
    }
    const label = optionLabel(options, value)
    output.push(wasQuoted || /[,"\r\n]/.test(label) ? `"${label.replaceAll('"', '""')}"` : label)
  }
  for (let i = 0; i < content.length; i += 1) {
    if (content[i] === '"') {
      if (quoted && content[i + 1] === '"') { i += 1; continue }
      quoted = !quoted
    } else if (!quoted && (content[i] === ',' || content[i] === '\r' || content[i] === '\n')) {
      appendCell(i)
      if (content[i] === ',') { output.push(','); column += 1 }
      else {
        const crlf = content[i] === '\r' && content[i + 1] === '\n'
        output.push(crlf ? '\r\n' : content[i])
        if (crlf) i += 1
        row += 1
        column = 0
      }
      start = i + 1
    }
  }
  appendCell(content.length)
  return output.join('')
}
