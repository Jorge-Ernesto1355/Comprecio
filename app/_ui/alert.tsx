import { CircleAlert, CircleCheck, Info } from 'lucide-react'

const looks = {
    info: { Icon: Info, box: 'border-line bg-[#f8f9fb]', icon: 'text-muted' },
    error: { Icon: CircleAlert, box: 'border-danger/60 bg-[#fef5f4]', icon: 'text-danger' },
    success: { Icon: CircleCheck, box: 'border-success/40 bg-primary-soft', icon: 'text-success' },
}

/**
 * Adaptado de coss ui (MIT), https://coss.com/ui/docs/components/alert
 * Un error interrumpe al lector de pantalla; lo demás espera su turno.
 */
export function Alert({
    variant = 'info',
    className = '',
    children,
    ...props
}: React.ComponentProps<'div'> & { variant?: keyof typeof looks }) {
    const { Icon, box, icon } = looks[variant]
    return (
        <div
            role={variant === 'error' ? 'alert' : 'status'}
            className={`grid w-full grid-cols-[auto_1fr] items-start gap-x-2.5 rounded-xl border px-3.5 py-3 text-left ${box} ${className}`}
            {...props}
        >
            <Icon aria-hidden className={`h-lh w-5 shrink-0 ${icon}`} />
            <div className="flex min-w-0 flex-col gap-2">{children}</div>
        </div>
    )
}
