import { Lightbulb, ReceiptText, Ruler } from 'lucide-react'

const tips = [
    { Icon: Lightbulb, label: 'Buena luz', color: 'fill-amber-300 text-amber-500' },
    { Icon: Ruler, label: 'De frente', color: 'fill-slate-200 text-slate-500' },
    { Icon: ReceiptText, label: 'Ticket completo', color: 'text-slate-500' },
]

/** Cómo tomar la foto. Es un dibujo: el texto de abajo dice lo mismo. */
export function PhotoGuide() {
    return (
        <div
            aria-hidden
            className="flex flex-wrap items-center justify-center gap-3 rounded-2xl border border-line bg-linear-to-br from-[#ecfdf3] to-[#f6f8fa] px-3 py-5 shadow-sm"
        >
            <PhoneArt className="h-[min(13rem,85vw-124px)] shrink-0 drop-shadow-lg" />
            <ul className="flex flex-col items-start gap-2.5">
                {tips.map(({ Icon, label, color }) => (
                    <li
                        key={label}
                        className="flex items-center gap-2 rounded-lg border border-line bg-surface px-2.5 py-2 text-[0.9375rem] leading-tight font-medium shadow-sm"
                    >
                        <Icon className={`size-5 shrink-0 ${color}`} />
                        {label}
                    </li>
                ))}
            </ul>
        </div>
    )
}

function PhoneArt({ className }: { className: string }) {
    return (
        <svg viewBox="0 0 168 324" fill="none" className={className}>
            <path
                d="M1.5 50v18M1.5 82v26M1.5 114v26M166.5 86v36"
                stroke="#1e293b"
                strokeWidth="3"
            />
            <rect x="2" y="1" width="164" height="322" rx="27" fill="#101729" />
            <path
                d="M29 9h15c0 8 3 13 10 13h60c7 0 10-5 10-13h15a19 19 0 0 1 19 19v268a19 19 0 0 1-19 19H29a19 19 0 0 1-19-19V28A19 19 0 0 1 29 9Z"
                fill="#e2e5ea"
            />
            <path d="M74 13h20" stroke="#334155" strokeWidth="3" strokeLinecap="round" />
            <circle cx="102" cy="13" r="2.5" fill="#334155" />
            <path
                d="M32 88l5.2-5 5.2 5 5.2-5 5.2 5 5.2-5 5.2 5 5.2-5 5.2 5 5.2-5 5.2 5 5.2-5 5.2 5 5.2-5 5.2 5 5.2-5 5.2 5 5.2-5 5.2 5 5.2-5 5.2 5V258l-5.2 5-5.2-5-5.2 5-5.2-5-5.2 5-5.2-5-5.2 5-5.2-5-5.2 5-5.2-5-5.2 5-5.2-5-5.2 5-5.2-5-5.2 5-5.2-5-5.2 5-5.2-5-5.2 5-5.2-5Z"
                fill="#fff"
            />
            <text x="84" y="111" textAnchor="middle" fontSize="14" fontWeight="600" fill="#1e293b">
                TICKET
            </text>
            <path
                d="M57 120h54M66 128h36M44 150h42M44 159h32M44 168h46M44 177h38M44 186h30M113 150h11M113 159h11M113 168h11M113 177h11M113 186h11M107 206h17M62 247h44"
                stroke="#d3d7de"
                strokeWidth="4"
                strokeLinecap="round"
            />
            <path
                d="M42 139h84M42 196h84M42 216h84"
                stroke="#c3c9d2"
                strokeWidth="1.2"
                strokeDasharray="3 2"
            />
            <path
                d="M50 233h68"
                stroke="#334155"
                strokeWidth="15"
                strokeDasharray="2 1.5 1 1.5 3 1 1 2"
            />
            <path
                d="M20 98V82a9 9 0 0 1 9-9h16M123 73h16a9 9 0 0 1 9 9v16M148 249v16a9 9 0 0 1-9 9h-16M45 274H29a9 9 0 0 1-9-9v-16"
                stroke="#10a37f"
                strokeWidth="3.5"
                strokeLinecap="round"
            />
        </svg>
    )
}
