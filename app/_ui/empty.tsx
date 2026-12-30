import { Card } from './card'

const tile = 'flex size-12 items-center justify-center rounded-lg border border-line bg-surface'

/**
 * Sin datos: qué pasa y qué se puede hacer. Adaptado de coss ui (MIT),
 * https://coss.com/ui/docs/components/empty
 */
export function Empty({
    icon,
    title,
    className = '',
    children,
    ...props
}: Omit<React.ComponentProps<'div'>, 'title'> & {
    icon: React.ReactNode
    title?: React.ReactNode
}) {
    return (
        <Card
            tone="soft"
            className={`flex flex-col items-center gap-3 px-5 py-6 text-center text-balance ${className}`}
            {...props}
        >
            <div aria-hidden className="relative mb-1 text-success">
                <span
                    className={`${tile} absolute bottom-px origin-bottom-left -translate-x-0.5 -rotate-10 scale-84`}
                />
                <span
                    className={`${tile} absolute bottom-px origin-bottom-right translate-x-0.5 rotate-10 scale-84`}
                />
                <span className={`${tile} relative shadow-sm/5 [&_svg]:size-6`}>{icon}</span>
            </div>
            {title}
            {children}
        </Card>
    )
}
