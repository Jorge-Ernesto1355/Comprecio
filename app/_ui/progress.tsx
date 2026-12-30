/** Adaptado de coss ui (MIT), https://coss.com/ui/docs/components/progress. `value` va de 0 a 1. */
export function Progress({ value }: { value: number }) {
    return (
        <div aria-hidden className="h-2 overflow-hidden rounded-full bg-line">
            <div
                className="h-full origin-left rounded-full bg-primary transition-transform duration-300 motion-reduce:transition-none"
                style={{ transform: `scaleX(${value})` }}
            />
        </div>
    )
}
