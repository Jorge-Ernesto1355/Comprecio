const looks = {
    success: 'border-transparent bg-success/8 text-success',
    error: 'border-transparent bg-danger/8 text-danger',
    warning: 'border-transparent bg-amber-100 text-amber-900',
}

/** Adaptado de coss ui (MIT), https://coss.com/ui/docs/components/badge */
export function Badge({
    className = '',
    variant = 'success',
    ...props
}: React.ComponentProps<'span'> & { variant?: keyof typeof looks }) {
    return (
        <span
            className={`flex w-fit max-w-full items-center gap-1 rounded-md border px-2 py-0.5 text-[0.9375rem] leading-snug font-semibold ${looks[variant]} ${className}`}
            {...props}
        />
    )
}
