import type { Metadata } from 'next'
import { Screen } from '../_home/screen'
import { AccountScreen } from './account'

export const metadata: Metadata = { title: 'Mi cuenta · Comprecio' }

export default function AccountPage() {
    return (
        <Screen title="Mi cuenta">
            <AccountScreen />
        </Screen>
    )
}
