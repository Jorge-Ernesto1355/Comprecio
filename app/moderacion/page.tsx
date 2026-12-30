import type { Metadata } from 'next'
import { Screen } from '../_home/screen'
import { ModerationScreen } from './moderation'

export const metadata: Metadata = { title: 'Moderación · Comprecio', robots: { index: false } }

export default function ModerationPage() {
    return (
        <Screen title="Moderación">
            <ModerationScreen />
        </Screen>
    )
}
