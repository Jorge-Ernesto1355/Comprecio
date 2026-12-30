import { Apple, Milk, ShoppingBasket } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { Screen } from './_home/screen'
import { heading } from './_home/ui'
import { Button } from './_ui/button'
import { CSSBox } from './_ui/css-box'

export const metadata: Metadata = { title: 'No encontramos esta página · Comprecio' }

export default function NotFound() {
    return (
        <Screen title="Página no encontrada">
            <div className="flex justify-center py-12">
                <CSSBox
                    size={120}
                    faces={[
                        <span key="?" className="text-6xl font-bold">
                            ?
                        </span>,
                        <Milk key="leche" className="size-14" />,
                        <ShoppingBasket key="lista" className="size-14" />,
                        <Apple key="fruta" className="size-14" />,
                    ]}
                />
            </div>
            <div className="mt-auto flex flex-col gap-3 pb-5 text-center">
                <h2 className={heading}>Aquí no hay nada</h2>
                <p className="text-muted">La dirección cambió o está mal escrita.</p>
                <Button render={<Link href="/" />}>Ir al inicio</Button>
                <Button variant="outline" render={<Link href="/categorias" />}>
                    Ver categorías
                </Button>
            </div>
        </Screen>
    )
}
