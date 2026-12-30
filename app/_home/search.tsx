'use client'

import { useQuery } from '@tanstack/react-query'
import { History, Search } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useId, useImperativeHandle, useRef, useState } from 'react'
import { getPopular, searchProducts } from '@/src/lib/api'
import { useCity } from '@/src/lib/city'
import { forgetSearches, loadSearches, rememberSearch } from '@/src/lib/searches'
import { bestPrice, shortName } from './format'
import { tertiary } from '../tickets/escanear/ui'
import { leaveSheet, Sheet } from './sheet'
import { Bar, heading, outline, SLOW, useSlow } from './ui'

const SEARCH_PARAM = 'buscar'

export type SearchHandle = {
    /** Escribe el término, deja el campo a la vista y abre los resultados. */
    find: (term: string) => void
}

/** La misma búsqueda desde la barra de abajo, con el campo junto al teclado y al pulgar. */
export function SearchSheet({ onClose }: { onClose: () => void }) {
    return (
        <Sheet label="Buscar un producto" tall onClose={onClose}>
            <ProductSearch onLeave={onClose} />
        </Sheet>
    )
}

export function ProductSearch({
    ref,
    onLeave,
}: {
    ref?: React.Ref<SearchHandle>
    /** Presente dentro del panel: los resultados llenan el espacio y no se cierran solos. */
    onLeave?: () => void
}) {
    const inSheet = !!onLeave
    const uid = useId()
    const [text, setText] = useState('')
    const [term, setTerm] = useState('')
    const [opened, setOpen] = useState(false)
    const open = inSheet || opened
    // Se leen al abrir: ya en el teléfono.
    const [recent, setRecent] = useState<string[]>(() => (inSheet ? loadSearches() : []))
    const [active, setActive] = useState(-1)
    const input = useRef<HTMLInputElement>(null)
    const router = useRouter()

    const typed = text.trim()
    useEffect(() => {
        const timer = setTimeout(() => setTerm(typed), 200)
        return () => clearTimeout(timer)
    }, [typed])

    // Al volver de una ficha, la búsqueda sigue donde estaba.
    useEffect(() => {
        if (inSheet) return
        const timer = setTimeout(() => {
            const before = new URLSearchParams(location.search).get(SEARCH_PARAM)
            if (before) setText((now) => now || before)
        })
        return () => clearTimeout(timer)
    }, [inSheet])

    // Se piden al entrar, para que la lista salga de inmediato.
    const city = useCity()
    const popular = useQuery({
        queryKey: ['popular', city],
        queryFn: ({ signal }) => getPopular(city, signal),
    })
    // Cada término tiene su caché; al cambiar se cancela el anterior y nunca se pinta uno viejo.
    const found = useQuery({
        queryKey: ['search', term, city],
        queryFn: ({ signal }) => searchProducts(term, city, signal),
        enabled: term.length >= 2,
        // En la primera búsqueda lo "anterior" son los más escaneados.
        placeholderData: (previous) => previous ?? popular.data,
    })

    const searching = typed.length >= 2 && term.length >= 2
    const query = searching ? found : popular
    const options = query.data ?? []
    // Lo que se ve es de antes: se conserva para no parpadear, pero no se puede elegir.
    const stale = typed.length >= 2 && (term !== typed || found.isPlaceholderData)
    const failed = !stale && query.isError
    const none = searching && !stale && found.data?.length === 0

    const loading = !stale && !failed && !query.data
    const slow = useSlow(open && (loading || stale))
    const status = slow
        ? SLOW
        : stale || loading
          ? 'Buscando…'
          : failed
            ? searching
                ? 'No pudimos buscar. Revisa tu conexión.'
                : 'No pudimos cargar los productos. Revisa tu conexión.'
            : none
              ? `No encontramos «${typed}». Prueba con una sola palabra, como «leche».`
              : !searching && !options.length
                ? 'Todavía no hay productos. Aparecerán cuando se escaneen tickets.'
                : ''

    useImperativeHandle(ref, () => ({
        find(value) {
            setText(value)
            setTerm(value)
            setActive(-1)
            input.current?.focus({ preventScroll: true })
            input.current?.scrollIntoView?.({ block: 'start' })
            setOpen(true)
        },
    }))

    function choose(product: { id: string }) {
        rememberSearch(typed)
        const page = `/productos/${encodeURIComponent(product.id)}`
        if (onLeave) {
            leaveSheet()
            router.replace(page)
            return onLeave()
        }
        setOpen(false)
        setActive(-1)
        // Se anota en esta página del historial, que es a la que se regresa.
        const search = typed && `?${new URLSearchParams({ [SEARCH_PARAM]: typed })}`
        window.history.replaceState(null, '', location.pathname + search)
        router.push(page)
    }

    function clear() {
        setText('')
        setTerm('')
        setActive(-1)
        input.current?.focus()
    }

    function show() {
        if (!open) setRecent(loadSearches())
        setOpen(true)
    }

    function repeat(value: string) {
        setText(value)
        setTerm(value)
        setActive(-1)
        input.current?.focus()
    }

    function onKeyDown(event: React.KeyboardEvent) {
        const move = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
        if (move) {
            event.preventDefault()
            if (!open) return show()
            if (stale) return
            const count = options.length
            if (count)
                setActive((i) => (i < 0 && move < 0 ? count - 1 : (i + move + count) % count))
        } else if (event.key === 'Enter') {
            event.preventDefault()
            if (open && !stale && options[active]) choose(options[active])
            else if (failed) void query.refetch()
            // «Buscar» en el teclado lo guarda para dejar ver los resultados.
            else if (inSheet) input.current?.blur()
        } else if (event.key === 'Escape') {
            // En el panel, Escape lo cierra.
            if (inSheet) return
            event.preventDefault()
            if (open) setOpen(false)
            else setText('')
            setActive(-1)
        }
    }

    const field = (
        <div className="flex shrink-0 items-center gap-2 rounded-xl border border-edge bg-surface shadow-soft has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-primary">
            <Search aria-hidden className="ml-4 size-5 shrink-0 text-muted" />
            <input
                ref={input}
                id={`${uid}buscar`}
                type="search"
                data-first
                role="combobox"
                aria-expanded={open}
                aria-controls={`${uid}productos`}
                aria-autocomplete="list"
                aria-activedescendant={
                    open && options[active] ? `${uid}${options[active].id}` : undefined
                }
                autoComplete="off"
                enterKeyHint="search"
                maxLength={60}
                placeholder="Ejemplo: leche, arroz, café…"
                value={text}
                onChange={(event) => {
                    setText(event.target.value)
                    setActive(-1)
                    show()
                }}
                onFocus={show}
                onClick={show}
                onKeyDown={onKeyDown}
                className="h-13 w-full min-w-0 scroll-mt-12 appearance-none rounded-xl bg-transparent pr-3 pl-1 text-base text-ellipsis placeholder:text-muted focus-visible:outline-none"
            />
            {text && (
                <button
                    type="button"
                    className="min-h-12 shrink-0 rounded-xl px-4 font-semibold text-primary underline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={clear}
                >
                    Borrar
                </button>
            )}
        </div>
    )
    const results = (
        <div
            hidden={!open}
            // El foco se queda en el campo al tocar la lista.
            onMouseDown={(event) => event.preventDefault()}
            className={
                inSheet
                    ? 'min-h-0 flex-1 overflow-y-auto overscroll-contain'
                    : 'enter absolute inset-x-0 top-full z-20 mt-2 max-h-[60dvh] overflow-y-auto rounded-xl border border-line bg-surface p-2 shadow-xl'
            }
        >
            {!typed && recent.length > 0 && (
                <div className="mb-3 border-b border-line pb-3">
                    <p className="px-3 py-2 font-semibold">Lo último que buscaste</p>
                    <div className="flex flex-wrap gap-2">
                        {recent.map((one) => (
                            <button
                                key={one}
                                type="button"
                                className={`${outline} max-w-full font-normal`}
                                onClick={() => repeat(one)}
                            >
                                <History aria-hidden className="size-5 shrink-0 text-muted" />
                                <span className="truncate">{one}</span>
                            </button>
                        ))}
                        <button
                            type="button"
                            className={tertiary}
                            onClick={() => {
                                forgetSearches()
                                setRecent([])
                                input.current?.focus()
                            }}
                        >
                            Borrar recientes
                        </button>
                    </div>
                </div>
            )}
            {!searching && !failed && (loading || options.length > 0) && (
                <p className="px-3 py-2 font-semibold">Los productos más escaneados</p>
            )}
            <ul
                id={`${uid}productos`}
                role="listbox"
                aria-label="Productos"
                aria-busy={stale}
                className={`flex flex-col gap-2 ${stale ? 'opacity-50' : ''}`}
            >
                {options.map((product, i) => (
                    <li
                        key={product.id}
                        id={`${uid}${product.id}`}
                        role="option"
                        aria-selected={i === active}
                        aria-disabled={stale}
                        onClick={() => !stale && choose(product)}
                        ref={(node) => {
                            if (i === active) node?.scrollIntoView?.({ block: 'nearest' })
                        }}
                        className={`min-h-12 rounded-xl border border-line px-3 py-2 ${stale ? '' : 'press cursor-pointer hover:bg-primary-soft active:bg-primary-soft'} ${i === active ? 'bg-primary-soft underline' : ''}`}
                    >
                        <span className="line-clamp-3 font-semibold">
                            {shortName(product.name)}
                        </span>
                        <span className="block text-[0.9375rem] text-muted tabular-nums">
                            {bestPrice(product, city) ?? 'Aún sin precio'}
                        </span>
                    </li>
                ))}
            </ul>
            {loading &&
                [0, 1, 2].map((row) => (
                    <div key={row} className="px-3 py-2.5">
                        <Bar className="h-6 w-1/2" />
                        <Bar className="mt-2 h-6 w-3/4" />
                    </div>
                ))}
            {status && <p className="px-3 py-2 text-muted">{status}</p>}
            {failed && (
                <button
                    type="button"
                    data-sound
                    className={`${outline} w-full`}
                    onClick={() => void query.refetch()}
                >
                    Intentar de nuevo
                </button>
            )}
        </div>
    )
    const count = (
        <p role="status" className="sr-only">
            {!open
                ? ''
                : status || `${options.length} ${options.length === 1 ? 'producto' : 'productos'}`}
        </p>
    )
    const title = (
        <h2 className={`${heading} ${inSheet ? 'shrink-0' : 'mb-3'}`}>
            <label htmlFor={`${uid}buscar`}>Busca un producto</label>
        </h2>
    )

    if (inSheet)
        return (
            <section className="flex min-h-0 flex-1 flex-col gap-3">
                {title}
                {results}
                {field}
                {count}
            </section>
        )
    return (
        <section>
            <div
                className="relative"
                onBlur={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
                }}
            >
                {title}
                {field}
                {results}
                {count}
            </div>
        </section>
    )
}
