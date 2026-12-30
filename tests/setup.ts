import '@testing-library/jest-dom/vitest'

// Lo que jsdom no trae y los navegadores sí.
if (typeof window !== 'undefined') {
    globalThis.ResizeObserver ??= class {
        observe() {}
        unobserve() {}
        disconnect() {}
    }
    const back = new WeakMap<HTMLDialogElement, Element | null>()
    HTMLDialogElement.prototype.showModal ??= function () {
        back.set(this, document.activeElement)
        this.open = true
        this.querySelector<HTMLElement>('a[href], button, input')?.focus()
    }
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape')
            document
                .querySelector('dialog[open]')
                ?.dispatchEvent(new Event('cancel', { cancelable: true }))
    })
    HTMLDialogElement.prototype.close ??= function () {
        this.open = false
        ;(back.get(this) as HTMLElement | null)?.focus?.()
    }
}
