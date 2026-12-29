export default function HomePage() {
    return (
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-5 py-10">
            <h1 className="font-display text-3xl font-semibold tracking-tight">Comprecio</h1>
            {/* Carga completa: el escáner necesita sus propios encabezados para usar varios hilos. */}
            <a
                href="/tickets/escanear"
                className="flex h-13 items-center justify-center rounded-2xl bg-primary px-6 font-bold text-white hover:bg-primary-deep"
            >
                Escanear ticket
            </a>
        </main>
    )
}
