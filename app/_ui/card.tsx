'use client'

import { mergeProps } from '@base-ui/react/merge-props'
import { useRender } from '@base-ui/react/use-render'

const tones = {
    plain: 'border-line bg-surface',
    /** Lo que acompaña o todavía no tiene datos. */
    soft: 'border-line bg-[#f8f9fb]',
    /** Lo más importante de la pantalla. */
    accent: 'border-[#a7e3c8] bg-primary-soft',
    success: 'border-success bg-surface',
    error: 'border-danger bg-surface',
}

/** Adaptado de coss ui (MIT), https://coss.com/ui/docs/components/card */
export function Card({
    className = '',
    tone = 'plain',
    press,
    render,
    ...props
}: useRender.ComponentProps<'div'> & {
    tone?: keyof typeof tones
    /** La tarjeta completa se toca. */
    press?: boolean
}) {
    return useRender({
        defaultTagName: 'div',
        render,
        props: mergeProps<'div'>(
            {
                className: `relative rounded-2xl border shadow-soft before:pointer-events-none before:absolute before:inset-0 before:rounded-[calc(var(--radius-2xl)-1px)] before:shadow-[0_1px_--theme(--color-black/4%)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${tones[tone]} ${press ? 'press lift hover:border-primary/40' : ''} ${className}`,
            },
            props,
        ),
    })
}
