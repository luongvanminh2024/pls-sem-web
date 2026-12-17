// Thin fetch wrapper for the Django API (/api is proxied by Vite in development).
// Network failures are told apart from HTTP errors so the UI can show "connection lost".

/** The request never reached the server (offline, DNS, connection reset). */
export class NetworkError extends Error {}

/** The server answered with an error status. */
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  /** Values for the i18n placeholders of the error message (e.g. max_mb). */
  readonly params: Record<string, unknown>

  constructor(status: number, code: string, params: Record<string, unknown> = {}) {
    super(`HTTP ${String(status)} ${code}`)
    this.status = status
    this.code = code
    this.params = params
  }
}

async function apiError(res: Response): Promise<ApiError> {
  try {
    const body = (await res.json()) as {
      error?: { code?: string; params?: Record<string, unknown> }
    }
    return new ApiError(res.status, body.error?.code ?? 'unknown', body.error?.params ?? {})
  } catch {
    return new ApiError(res.status, 'unknown')
  }
}

/** JSON request to the API; throws NetworkError or ApiError. */
export async function apiFetch<T>(
  path: string,
  init?: { method?: string; body?: string },
): Promise<T> {
  let res: Response
  try {
    res = await fetch(path, { ...init, headers: { 'Content-Type': 'application/json' } })
  } catch (err) {
    throw new NetworkError(err instanceof Error ? err.message : 'network error')
  }
  if (!res.ok) throw await apiError(res)
  return (await res.json()) as T
}

/** Plain GET of a JSON document from a full URL (e.g. a pre-signed storage link). */
export async function fetchJson<T>(url: string): Promise<T> {
  let res: Response
  try {
    res = await fetch(url)
  } catch (err) {
    throw new NetworkError(err instanceof Error ? err.message : 'network error')
  }
  if (!res.ok) throw new ApiError(res.status, 'download_failed')
  return (await res.json()) as T
}
