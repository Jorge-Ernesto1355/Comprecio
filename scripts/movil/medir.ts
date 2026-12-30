/** Corre dentro de la página: qué se toca y qué tan bien queda para el pulgar. */
export type Problem = {
    kind: 'chico' | 'pegado' | 'tapado' | 'ancho'
    what: string
    detail: string
}

export function measure(): Problem[] {
    const problems: Problem[] = []
    const add = (kind: Problem['kind'], what: string, detail: string) =>
        problems.push({ kind, what, detail })
    const root = document.documentElement
    if (root.scrollWidth > root.clientWidth + 1)
        add('ancho', 'página', `${root.scrollWidth} px en ${root.clientWidth}`)

    // Con un panel abierto solo cuenta el panel: lo de atrás está tapado a propósito.
    const list = document.querySelector('[role=listbox]')
    const modal =
        document.querySelector('dialog[open], [role=dialog]') ??
        (list?.checkVisibility() ? list.closest('section') : null)
    const nameOf = (el: Element) =>
        (el.getAttribute('aria-label') || el.textContent || el.id || el.tagName)
            .trim()
            .replace(/\s+/g, ' ')
            .slice(0, 50)
    const floats = (el: Element | null) => {
        for (; el; el = el.parentElement)
            if (/fixed|sticky/.test(getComputedStyle(el).position)) return el
        return null
    }
    // Lo que su propia lista con scroll esconde no se puede tocar: no cuenta para la separación.
    const visible = (el: Element, { left, top, right, bottom }: DOMRect) => {
        for (let up = el.parentElement; up && up !== document.body; up = up.parentElement) {
            if (!/auto|scroll/.test(getComputedStyle(up).overflowY)) continue
            const edge = up.getBoundingClientRect()
            top = Math.max(top, edge.top)
            bottom = Math.min(bottom, edge.bottom)
        }
        return bottom > top ? new DOMRect(left, top, right - left, bottom - top) : null
    }
    const seen = new Set<Element>()
    const targets: { el: HTMLElement; box: DOMRect | null; float: Element | null }[] = []
    const all = (modal ?? document).querySelectorAll<HTMLElement>(
        'a[href], button, input, select, textarea, summary, [role=option], [role=button]',
    )
    for (let el of all) {
        // Un campo dentro de su etiqueta se toca en toda la etiqueta.
        const label = el.closest('label')
        const whole = /checkbox|radio|file/.test(el.getAttribute('type') ?? '')
        if (label && (whole || el.tagName === 'SELECT')) el = label
        if (seen.has(el)) continue
        seen.add(el)
        const style = getComputedStyle(el)
        const box = el.getBoundingClientRect()
        if (
            el.closest('[inert], [hidden], [aria-hidden=true]') ||
            !el.checkVisibility() ||
            style.visibility === 'hidden' ||
            box.width < 2 ||
            box.height < 2
        )
            continue
        // Enlace dentro de un párrafo.
        if (el.tagName === 'A' && style.display === 'inline' && el.closest('p')) continue
        targets.push({ el, box: visible(el, box), float: floats(el) })
        if (box.width < 43.5 || box.height < 43.5)
            add('chico', nameOf(el), `${Math.round(box.width)}×${Math.round(box.height)}`)
        if (box.left < -1 || box.right > root.clientWidth + 1)
            add('ancho', nameOf(el), `de ${Math.round(box.left)} a ${Math.round(box.right)}`)
    }
    targets.forEach((a, i) => {
        for (const b of targets.slice(i + 1)) {
            if (!a.box || !b.box) continue
            // Lo que flota pasa por encima de lo demás al bajar: eso se ve en «tapado».
            if (a.float !== b.float || a.el.contains(b.el) || b.el.contains(a.el)) continue
            const x = Math.max(a.box.left, b.box.left) - Math.min(a.box.right, b.box.right)
            const y = Math.max(a.box.top, b.box.top) - Math.min(a.box.bottom, b.box.bottom)
            const gap = Math.max(x, y)
            if (gap < 7.5) add('pegado', `${nameOf(a.el)} | ${nameOf(b.el)}`, `${Math.round(gap)}`)
        }
    })
    // Cada uno, puesto a la vista como lo haría el dedo, tiene que recibir su propio toque.
    const from = window.scrollY
    for (const { el, float } of targets) {
        if (!float || modal) el.scrollIntoView({ block: 'center', behavior: 'instant' })
        const box = el.getBoundingClientRect()
        const y = box.top + box.height / 2
        const hit = document.elementFromPoint(
            box.left + box.width / 2,
            Math.min(Math.max(y, 1), window.innerHeight - 1),
        )
        const free = hit && (el.contains(hit) || hit.contains(el) || hit.closest('label') === el)
        if (!free) add('tapado', nameOf(el), hit ? `por ${nameOf(hit)}` : 'fuera de la pantalla')
    }
    // Al final de la página nada queda debajo de lo que flota abajo.
    if (!modal) {
        window.scrollTo({ top: root.scrollHeight, behavior: 'instant' })
        const bars = [...document.querySelectorAll('.floating-nav, .action-bar')].filter((bar) =>
            bar.checkVisibility(),
        )
        const top = Math.min(...bars.map((bar) => bar.getBoundingClientRect().top))
        const last = [...document.querySelectorAll('main p, main a, main button, main li')]
            .filter((el) => !floats(el) && !el.closest('[inert], [hidden], .sr-only'))
            .map((el) => ({ el, bottom: el.getBoundingClientRect().bottom }))
            .sort((a, b) => b.bottom - a.bottom)[0]
        if (last && last.bottom > top + 1)
            add('tapado', nameOf(last.el), `${Math.round(last.bottom - top)} px bajo la barra`)
    }
    window.scrollTo({ top: from, behavior: 'instant' })
    return problems
}

/** ¿La acción se ve sin bajar y su centro queda en la mitad inferior? */
export function reach(texts: string[]) {
    return texts.map((text) => {
        const spots = [
            ...(
                document.querySelector('dialog[open], [role=dialog]') ?? document
            ).querySelectorAll<HTMLElement>('a[href], button, label'),
        ]
            .filter((el) => {
                const name = el.getAttribute('aria-label') || el.textContent || ''
                return name.trim().startsWith(text) && !el.closest('[inert]')
            })
            .map((el) => el.getBoundingClientRect())
            .filter((box) => box.width > 2 && box.height > 2)
            .map((box) => ({
                at: Math.round(((box.top + box.height / 2) / window.innerHeight) * 100),
                seen: box.top >= 0 && box.bottom <= window.innerHeight,
            }))
            .sort((a, b) => Number(b.seen) - Number(a.seen) || b.at - a.at)
        const best = spots[0]
        return { text, at: best?.at ?? null, ok: !!best && best.seen && best.at >= 50 }
    })
}
