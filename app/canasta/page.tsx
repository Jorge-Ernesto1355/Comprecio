import type { Metadata } from 'next'
import { earlyCities } from '@/src/lib/early'
import { InCity } from '../_home/in-city'
import { BasketScreen } from './basket'

export const metadata: Metadata = { title: 'Mi lista · Comprecio' }

export default async function BasketPage() {
    return (
        <InCity cities={await earlyCities()}>
            <BasketScreen />
        </InCity>
    )
}
