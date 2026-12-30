'use client'

import dynamic from 'next/dynamic'
import { useEffect } from 'react'

const load = () => import('./review').then((file) => file.Review)

/** La revisión es lo más pesado del escáner: solo hace falta con un ticket abierto. */
export const Review = dynamic(load)

/** La baja con calma después de la pantalla, para que esté aunque luego se vaya la señal. */
export function usePreloadedReview() {
    useEffect(() => {
        const timer = setTimeout(() => void load().catch(() => {}), 2500)
        return () => clearTimeout(timer)
    }, [])
}
