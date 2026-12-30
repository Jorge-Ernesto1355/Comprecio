/** De voz a texto con lo que ya trae el navegador: sin llave, sin costo y sin guardar audio. */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

/** Lo que usamos de SpeechRecognition; TypeScript no trae su constructor. */
interface Recognition {
    lang: string
    interimResults: boolean
    onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
    onerror: ((event: { error: string }) => void) | null
    onend: (() => void) | null
    start(): void
    stop(): void
    abort(): void
}
type Maker = new () => Recognition

const maker = () => {
    const all = window as unknown as { SpeechRecognition?: Maker; webkitSpeechRecognition?: Maker }
    return all.SpeechRecognition ?? all.webkitSpeechRecognition
}

const LISTENING = 'Te escucho. Google o Apple convierten tu voz en texto, según tu navegador.'
const ERRORS: Record<string, string> = {
    'not-allowed': 'No hay permiso para usar el micrófono. Puedes escribirlo.',
    'service-not-allowed': 'Este navegador no deja dictar aquí. Puedes escribirlo.',
    'audio-capture': 'No encontramos el micrófono. Puedes escribirlo.',
    network: 'Para dictar hace falta internet. Puedes escribirlo.',
    'no-speech': 'No te escuchamos. Acércate al teléfono o escríbelo.',
}
const OTHER = 'No pudimos escucharte. Intenta otra vez o escríbelo.'

/** Los signos que agrega el dictado estorban al buscar; el punto de «1.5 litros» se queda. */
export const tidySpeech = (said: string) =>
    said
        .replace(/[¿?¡!]|[.,;:]+(?=\s|$)/g, '')
        .replace(/\s+/g, ' ')
        .trim()

const never = () => () => {}

/** El micrófono solo se prende al tocar. `onText` recibe lo dicho mientras se va entendiendo. */
export function useDictation(onText: (text: string) => void) {
    // En el servidor no se sabe: el botón aparece ya en el teléfono.
    const supported = useSyncExternalStore(
        never,
        () => !!maker(),
        () => false,
    )
    const [listening, setListening] = useState(false)
    const [message, setMessage] = useState('')
    const current = useRef<Recognition | null>(null)
    const latest = useRef(onText)
    useEffect(() => {
        latest.current = onText
    })

    /** Suelta el micrófono y descarta lo que falte por llegar. */
    function cancel() {
        const recognition = current.current
        current.current = null
        recognition?.abort()
        setListening(false)
        setMessage('')
    }
    useEffect(
        () => () => {
            const recognition = current.current
            current.current = null
            recognition?.abort()
        },
        [],
    )

    function toggle() {
        if (listening) {
            // Lo último que se dijo todavía puede llegar.
            current.current?.stop()
            setListening(false)
            return setMessage('')
        }
        const Maker = maker()
        if (!Maker) return
        current.current?.abort()
        const recognition = new Maker()
        current.current = recognition
        const mine = () => current.current === recognition
        recognition.lang = 'es-MX'
        recognition.interimResults = true
        recognition.onresult = ({ results }) => {
            if (!mine()) return
            const said = tidySpeech(Array.from(results, (one) => one[0].transcript).join(' '))
            if (said) latest.current(said)
        }
        recognition.onerror = ({ error }) => {
            if (!mine()) return
            setListening(false)
            setMessage(error === 'aborted' ? '' : (ERRORS[error] ?? OTHER))
        }
        recognition.onend = () => {
            if (!mine()) return
            current.current = null
            setListening(false)
            setMessage((now) => (now === LISTENING ? '' : now))
        }
        try {
            recognition.start()
            setListening(true)
            setMessage(LISTENING)
        } catch {
            current.current = null
            setMessage(OTHER)
        }
    }

    return { supported, listening, message, toggle, cancel }
}
