import { screen } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'

/** Lo correcto viene plegado: se abre la lista y se edita el producto. */
export async function openItem(user: UserEvent, number = 1) {
    await user.click(screen.getByRole('button', { name: /^\d+ productos?\b/ }))
    await user.click(
        screen.getByRole('button', { name: new RegExp(`^Editar producto ${number}:`) }),
    )
}

export const openData = (user: UserEvent) =>
    user.click(screen.getByRole('button', { name: 'Cambiar tienda, ciudad, fecha o total' }))
