import type { Metadata } from 'next'
import { BackHeader, headerTitle } from '../../_home/back-header'
import { Scanner } from './scanner'

export const metadata: Metadata = { title: 'Escanear ticket · Comprecio' }

export default function ScanPage() {
    return (
        <>
            <BackHeader>
                <h1 className={headerTitle}>Escanear ticket</h1>
            </BackHeader>
            <main className="flex flex-1 flex-col bg-[#f8faf9]">
                <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pt-4 pb-3">
                    <Scanner />
                </div>
            </main>
        </>
    )
}
