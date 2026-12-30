import {
    Apple,
    Beef,
    Cookie,
    CupSoda,
    Milk,
    PawPrint,
    Pill,
    Sandwich,
    ShoppingBasket,
    SoapDispenserDroplet,
    SprayCan,
    Wheat,
} from 'lucide-react'

const icons = {
    'frutas-verduras': Apple,
    'carnes-pescados': Beef,
    'lacteos-huevo': Milk,
    'pan-tortillas': Sandwich,
    bebidas: CupSoda,
    despensa: Wheat,
    'botanas-dulces': Cookie,
    'limpieza-hogar': SprayCan,
    'higiene-bebe': SoapDispenserDroplet,
    farmacia: Pill,
    mascotas: PawPrint,
} as const

/** El dibujo de una categoría; una canasta si no se conoce. */
export function CategoryIcon({ slug, className }: { slug?: string; className?: string }) {
    const Icon = icons[slug as keyof typeof icons] ?? ShoppingBasket
    return <Icon aria-hidden className={className} />
}
