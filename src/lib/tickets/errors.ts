import { REJECTED } from './kind'

/** Cada falla dice qué pasó y qué hacer. */
export const SCAN_ERRORS = {
    ...REJECTED,
    blurry: 'La foto salió movida o fuera de foco. Limpia la cámara, apoya el teléfono y tómala otra vez.',
    dark: 'La foto salió muy oscura. Busca más luz o enciende el flash y tómala otra vez.',
    offline:
        'Sin internet no se pudo descargar el lector. Tu foto quedó guardada en este teléfono: léela cuando tengas señal.',
    notImage: 'Ese archivo no es una foto. Elige una imagen JPG, PNG o WEBP de tu ticket.',
    tooBig: 'La foto es demasiado grande. Toma una nueva con la cámara o envía una copia más chica.',
    heic: 'Este navegador no puede abrir fotos HEIC. En tu iPhone ve a Ajustes, Cámara, Formatos y elige "Más compatible", o toma una captura de pantalla de la foto y sube esa.',
    unreadable: 'No pudimos abrir la foto. Puede estar dañada: toma otra o elige una distinta.',
    model: 'No se pudo descargar el lector. Revisa tu conexión a internet y vuelve a intentar. Solo se descarga la primera vez.',
    start: 'No se pudo abrir el lector. Cierra otras pestañas o aplicaciones y vuelve a intentar.',
    notTicket:
        'No encontramos un ticket en la foto. Toma la foto de frente, con buena luz y con todo el ticket dentro, sobre un fondo liso.',
    currency:
        'Este ticket no está en pesos mexicanos. Comprecio solo compara precios de tiendas de México, en pesos.',
    unsupported: 'Tu navegador no puede leer tickets. Actualízalo o usa Chrome o Safari reciente.',
    failed: 'Algo falló al leer la foto. Cierra otras pestañas y vuelve a intentar.',
} as const

export type ScanErrorCode = keyof typeof SCAN_ERRORS
