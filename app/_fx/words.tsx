import { Fragment } from 'react'

/** La frase entra palabra por palabra (menos de 700 ms) y se lee igual que escrita de corrido. */
export function Words({ text }: { text: string }) {
    return text.split(' ').map((word, i) => (
        <Fragment key={i}>
            {i > 0 && ' '}
            <span className="word" style={{ animationDelay: `${Math.min(i * 60, 420)}ms` }}>
                {word}
            </span>
        </Fragment>
    ))
}
