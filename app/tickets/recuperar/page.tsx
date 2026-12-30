import type { Metadata } from 'next'
import { BackHeader, headerTitle } from '../../_home/back-header'
import { Recover } from './recover'

export const metadata: Metadata = { title: 'Recuperar mis tickets · Comprecio' }

export default function RecoverPage() {
    return (
        <>
            <BackHeader>
                <h1 className={headerTitle}>Recuperar</h1>
            </BackHeader>
            <main className="flex flex-1 flex-col bg-[#f8faf9] text-base leading-normal break-words">
                <div className="mx-auto flex w-full max-w-md flex-col px-5 pt-5 pb-10">
                    <Recover />
                </div>
            </main>
        </>
    )
}
