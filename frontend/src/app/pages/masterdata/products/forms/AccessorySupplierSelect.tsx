import { useState } from 'react'

import { t } from '@/app/appI18n'
import { fetchSupplierSelectOptions } from '@/shared/entityOptions'
import { RemoteSelect, type RemoteSelectOption } from '@/shared/ui'

// The accessory contract stores only the name. Keep option IDs local to the picker.
export function AccessorySupplierSelect({ value, onChange }: {
  value: string
  onChange: (name: string) => void
}) {
  const [choice, setChoice] = useState<RemoteSelectOption | null>(null)
  const selected = choice?.label === value ? choice : undefined
  return (
    <>
      <RemoteSelect
        allowClear
        ariaLabel={t('masterdata.product.field.defaultSupplier')}
        fetchOptions={fetchSupplierSelectOptions}
        value={selected?.value || value}
        onChange={(_, option) => {
          setChoice(option)
          onChange(option?.label ?? '')
        }}
      />
      {selected?.description && <span className="field-hint">{selected.description}</span>}
    </>
  )
}
