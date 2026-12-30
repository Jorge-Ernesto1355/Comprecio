'use client'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import { retryDelayMs, shouldRetryQuery } from '@/src/lib/retry'

export default function QueryProvider({ children }: { children: React.ReactNode }) {
    const [queryClient] = useState(
        () =>
            new QueryClient({
                defaultOptions: {
                    queries: {
                        staleTime: 5 * 60 * 1000,
                        gcTime: 30 * 60 * 1000,
                        refetchOnWindowFocus: false,
                        retry: shouldRetryQuery,
                        retryDelay: (failureCount) => retryDelayMs(failureCount + 1),
                        // Sin conexión debe fallar y avisar, no quedarse esperando.
                        networkMode: 'always',
                    },
                },
            }),
    )

    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}
