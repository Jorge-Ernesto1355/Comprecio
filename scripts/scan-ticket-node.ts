import type { ParsedTicket } from '../src/lib/tickets/types'

/** Pendiente: corre en Node la misma limpieza y el mismo lector que usa el navegador. */
export async function scanTicketFile(filePath: string): Promise<ParsedTicket> {
    throw new Error(`Escáner sin implementar: ${filePath}`)
}
