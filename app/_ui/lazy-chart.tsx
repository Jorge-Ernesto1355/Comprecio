'use client'

import dynamic from 'next/dynamic'
import { useCallback, useState } from 'react'
import { Skeleton } from './skeleton'

const wait = () => <Skeleton className="aspect-16/10 w-full" />
// Pesan más de 100 KB: se bajan hasta que están por verse. Sin señal, queda la lista de al lado.
const load = <T,>(pick: (all: typeof import('./charts')) => T) =>
    import('./charts').then(pick, () => () => null)
const Price = dynamic(() => load((all) => all.PriceChart), { ssr: false, loading: wait })
const Spending = dynamic(() => load((all) => all.SpendingChart), { ssr: false, loading: wait })

/** Aparta el lugar de la gráfica y la pide cuando ya casi se ve. */
function WhenSeen({ children }: { children: React.ReactNode }) {
    const [seen, setSeen] = useState(false)
    const watch = useCallback((node: HTMLDivElement | null) => {
        if (!node) return
        if (typeof IntersectionObserver === 'undefined') return setSeen(true)
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (!entry.isIntersecting) return
                setSeen(true)
                observer.disconnect()
            },
            { rootMargin: '200px' },
        )
        observer.observe(node)
        return () => observer.disconnect()
    }, [])
    return (
        <div ref={watch} className="mt-3">
            {seen ? children : wait()}
        </div>
    )
}

export const PriceChart = (props: React.ComponentProps<typeof Price>) => (
    <WhenSeen>
        <Price {...props} />
    </WhenSeen>
)
export const SpendingChart = (props: React.ComponentProps<typeof Spending>) => (
    <WhenSeen>
        <Spending {...props} />
    </WhenSeen>
)
