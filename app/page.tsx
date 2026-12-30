import { earlyCities } from '@/src/lib/early'
import { HomeScreen } from './_home/home'
import { InCity } from './_home/in-city'

export default async function HomePage() {
    return (
        <InCity cities={await earlyCities()}>
            <HomeScreen />
        </InCity>
    )
}
