import { Mic } from 'lucide-react'
import { Button } from './button'

/**
 * Adaptado de ElevenLabs UI (MIT), https://ui.elevenlabs.io (VoiceButton y las ondas de
 * LiveWaveform). Las ondas son CSS: las originales abren el micrófono otra vez solo para dibujar.
 */
export function VoiceButton({ listening, onPress }: { listening: boolean; onPress: () => void }) {
    return (
        <Button
            variant="link"
            size="icon"
            aria-label={listening ? 'Dejar de escuchar' : 'Buscar con la voz'}
            // El teclado se queda como estaba.
            onMouseDown={(event) => event.preventDefault()}
            onClick={onPress}
            className={listening ? 'bg-primary-soft' : ''}
        >
            {listening ? (
                <span aria-hidden className="flex h-6 items-center gap-[3px]">
                    {[0.5, 0.8, 1, 0.8, 0.5].map((height, i) => (
                        <span
                            key={i}
                            className="voice-bar w-[3px] rounded-full bg-primary"
                            style={{ height: `${height * 100}%`, animationDelay: `${i * 110}ms` }}
                        />
                    ))}
                </span>
            ) : (
                <Mic aria-hidden className="size-6" />
            )}
        </Button>
    )
}
