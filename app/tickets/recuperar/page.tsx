import type { Metadata } from 'next'
import { Screen } from '../../_home/screen'
import { Recover } from './recover'

export const metadata: Metadata = { title: 'Recuperar mis tickets · Comprecio' }

export default function RecoverPage() {
    return (
        <Screen title="Recuperar">
            <Recover />
        </Screen>
    )
}
