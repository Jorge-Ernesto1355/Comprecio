import { Check, ChevronsUpDown } from 'lucide-react'

/**
 * La caja de cualquier campo, también la del buscador y las listas de opciones.
 * Adaptado de coss ui (MIT), https://coss.com/ui/docs/components/input y /select
 */
export function Control({ className = '', ...props }: React.ComponentProps<'span'>) {
    return (
        <span
            className={`relative flex min-h-12 w-full min-w-0 shrink-0 items-center rounded-lg border border-edge bg-surface text-base font-normal text-foreground shadow-xs/5 transition-shadow before:pointer-events-none before:absolute before:inset-0 before:rounded-[calc(var(--radius-lg)-1px)] not-has-focus-visible:before:shadow-[0_1px_--theme(--color-black/6%)] has-aria-invalid:border-danger has-aria-invalid:ring-1 has-aria-invalid:ring-danger has-[:is(input,select):focus-visible]:border-primary has-[:is(input,select):focus-visible]:ring-2 has-[:is(input,select):focus-visible]:ring-primary ${className}`}
            {...props}
        />
    )
}

export function Field({
    id,
    label,
    value,
    onChange,
    error,
    ...props
}: {
    id: string
    label: string
    /** Qué corregir; se lee junto con el campo. */
    error?: string
    value: string
    onChange: (value: string) => void
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'>) {
    return (
        <div className="flex min-w-0 flex-col gap-1.5 text-[0.9375rem]">
            <label
                htmlFor={id}
                className="flex min-w-0 flex-1 flex-col justify-between gap-1.5 font-medium"
            >
                {label}
                <Control>
                    <input
                        {...props}
                        id={id}
                        value={value}
                        onChange={(event) => onChange(event.target.value)}
                        aria-invalid={!!error || undefined}
                        aria-describedby={error ? `${id}-error` : undefined}
                        className="min-h-[46px] w-full min-w-0 rounded-[inherit] bg-transparent px-[calc(--spacing(3)-1px)] text-base outline-hidden placeholder:text-muted"
                    />
                </Control>
            </label>
            {error && (
                <p id={`${id}-error`} role="alert" className="font-semibold text-danger">
                    {error}
                </p>
            )}
        </div>
    )
}

/** El aspecto del Select de coss con la lista del teléfono, que la gente ya conoce. Va en Control. */
export function Select({ className = '', ...props }: React.ComponentProps<'select'>) {
    return (
        <>
            <select
                className={`min-h-[46px] min-w-0 flex-1 cursor-pointer appearance-none rounded-[inherit] bg-transparent pr-10 pl-[calc(--spacing(3)-1px)] text-base font-semibold text-ellipsis outline-hidden ${className}`}
                {...props}
            />
            <ChevronsUpDown
                aria-hidden
                className="pointer-events-none absolute right-3 size-5 shrink-0 text-muted"
            />
        </>
    )
}

/** Adaptado de coss ui (MIT), https://coss.com/ui/docs/components/checkbox */
export function Checkbox({ children, ...props }: Omit<React.ComponentProps<'input'>, 'type'>) {
    return (
        <label className="flex min-h-12 cursor-pointer items-center gap-3">
            <span className="relative flex size-6 shrink-0">
                <input
                    type="checkbox"
                    className="peer size-6 cursor-pointer appearance-none rounded-md border border-edge bg-surface shadow-xs/5 checked:border-primary checked:bg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    {...props}
                />
                <Check
                    aria-hidden
                    strokeWidth={3}
                    className="pointer-events-none absolute inset-0 m-auto hidden size-4 text-white peer-checked:block"
                />
            </span>
            {children}
        </label>
    )
}
