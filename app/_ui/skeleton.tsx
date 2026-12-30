/**
 * Hueco de un dato que todavía no llega. Adaptado de coss ui (MIT),
 * https://coss.com/ui/docs/components/skeleton. El brillo no se mueve: solo late la opacidad, que
 * no obliga a repintar en teléfonos lentos.
 */
export function Skeleton({ className }: { className: string }) {
    return (
        <span
            aria-hidden
            className={`beat block max-w-full rounded-lg bg-line bg-linear-120 from-transparent from-40% via-white/64 to-transparent to-60% ${className}`}
        />
    )
}
