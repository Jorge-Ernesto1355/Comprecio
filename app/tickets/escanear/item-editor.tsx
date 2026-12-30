'use client'

import type { DraftItem } from '@/src/lib/tickets/draft'
import { LABELS, type FieldName } from '@/src/lib/tickets/problems'
import { Field } from '../../_ui/field'

const NUMBERS = ['quantity', 'unitPrice', 'total', 'regularPrice'] as const

export function ItemEditor({
    item,
    number,
    fields,
    onChange,
}: {
    item: DraftItem
    number: number
    fields: ReadonlySet<FieldName>
    onChange: (next: Partial<DraftItem>) => void
}) {
    return (
        <>
            {fields.has('name') && (
                <Field
                    id={`name-${item.id}`}
                    label={`Producto ${number}`}
                    value={item.name}
                    maxLength={120}
                    onChange={(name) => onChange({ name })}
                />
            )}
            <div className="grid grid-cols-[3fr_4fr_4fr] items-end gap-2">
                {NUMBERS.filter((key) => fields.has(key)).map((key) => (
                    <div key={key} className={key === 'regularPrice' ? 'col-span-2' : ''}>
                        <Field
                            id={`${key}-${item.id}`}
                            label={LABELS[key]}
                            inputMode="decimal"
                            value={item[key]}
                            onChange={(value) => onChange({ [key]: value })}
                        />
                    </div>
                ))}
            </div>
        </>
    )
}
