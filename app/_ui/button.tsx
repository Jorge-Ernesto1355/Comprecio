'use client'

import { mergeProps } from '@base-ui/react/merge-props'
import { useRender } from '@base-ui/react/use-render'
import { cva, type VariantProps } from 'class-variance-authority'

// Adaptado de coss ui (MIT), https://coss.com/ui/docs/components/button
const buttonVariants = cva(
    'press relative flex cursor-pointer items-center justify-center gap-2 rounded-lg border font-semibold before:pointer-events-none before:absolute before:inset-0 before:rounded-[calc(var(--radius-lg)-1px)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-primary disabled:pointer-events-none disabled:opacity-50 aria-disabled:cursor-wait aria-disabled:opacity-80 [&_svg]:pointer-events-none [&_svg]:shrink-0',
    {
        defaultVariants: { size: 'default', variant: 'default' },
        variants: {
            size: {
                default: 'min-h-12 px-[calc(--spacing(4)-1px)] py-2 text-base',
                lg: 'min-h-14 px-[calc(--spacing(4)-1px)] py-2 text-lg',
                /** Lo secundario: poco relleno, sin caja que compita. */
                text: 'min-h-12 min-w-11 px-2 py-2 text-base',
                sm: 'min-h-12 min-w-11 px-2 py-2 text-sm',
                icon: 'size-[48px] shrink-0',
            },
            variant: {
                default:
                    'border-primary bg-primary text-white shadow-sm shadow-primary/24 inset-shadow-[0_1px_--theme(--color-white/24%)] hover:bg-primary-deep active:shadow-none active:inset-shadow-[0_2px_--theme(--color-black/16%)]',
                outline:
                    'border-edge bg-surface text-primary-deep shadow-xs/5 not-active:before:shadow-[0_1px_--theme(--color-black/6%)] hover:bg-primary-soft active:shadow-none aria-pressed:border-primary aria-pressed:bg-primary-soft has-checked:border-primary has-checked:bg-primary-soft',
                'destructive-outline':
                    'border-edge bg-surface text-danger shadow-xs/5 not-active:before:shadow-[0_1px_--theme(--color-black/6%)] hover:border-danger hover:bg-danger/4 active:shadow-none',
                link: 'border-transparent text-primary-deep underline underline-offset-4 hover:bg-primary-soft',
                'destructive-ghost': 'border-transparent text-danger hover:bg-danger/4',
            },
        },
    },
)

export type ButtonProps = useRender.ComponentProps<'button'> & VariantProps<typeof buttonVariants>

/** El único botón de la app. Para enlaces: `render={<Link href="…" />}`. */
export function Button({ className, variant, size, render, ...props }: ButtonProps) {
    return useRender({
        defaultTagName: 'button',
        render,
        props: mergeProps<'button'>(
            {
                className: buttonVariants({ className, size, variant }),
                type: render ? undefined : 'button',
            },
            props,
        ),
    })
}
