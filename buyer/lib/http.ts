/**
 * REST client for the NOETIQ backend, and the only module that knows its
 * address. The access token lives only in memory; the refresh token is an
 * httpOnly cookie the browser sends to /api/auth/buyer.
 */
export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000").replace(/\/+$/, "")

/** Uploaded files are stored as "/uploads/…" paths on the API server. */
export function assetUrl(url: string) {
  return url.startsWith("/uploads/") ? API_URL + url : url
}

export class ApiError extends Error {
  status: number
  code: string
  fields?: Record<string, string>

  constructor(status: number, code: string, message: string, fields?: Record<string, string>) {
    super(message)
    this.status = status
    this.code = code
    this.fields = fields
  }
}

/** Text safe to show a buyer for any failure. */
export function errorMessage(error: unknown) {
  return error instanceof ApiError ? error.message : "Something went wrong. Please try again."
}

let accessToken: string | null = null
let onSignedOut = () => {}

export function setAccessToken(token: string | null) {
  accessToken = token
}

export function setSignedOutHandler(handler: () => void) {
  onSignedOut = handler
}

interface RequestOptions {
  /** Server components only: seconds a response may be reused for. Omit for always-fresh. */
  revalidate?: number
}

function request(method: string, path: string, body?: unknown, options: RequestOptions = {}) {
  const headers: Record<string, string> = {}
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`
  if (body !== undefined) headers["Content-Type"] = "application/json"
  return fetch(`${API_URL}/api${path}`, {
    method,
    credentials: "include",
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    ...(typeof window === "undefined"
      ? options.revalidate
        ? { next: { revalidate: options.revalidate } }
        : { cache: "no-store" as const }
      : {}),
  }).catch(() => {
    throw new ApiError(0, "NETWORK", "Can't reach the server. Check your connection and try again.")
  })
}

async function read<T>(res: Response): Promise<T> {
  if (res.status === 204) return undefined as T
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    const error = data?.error
    throw new ApiError(
      res.status,
      error?.code ?? "ERROR",
      error?.message ?? "Something went wrong. Please try again.",
      error?.fields
    )
  }
  return data as T
}

export interface SessionResponse<B> {
  accessToken: string
  buyer: B
}

let refreshing: Promise<SessionResponse<unknown> | null> | null = null

/**
 * Refresh tokens rotate on every use, so only one refresh may be in flight,
 * across tabs too. Resolves to null when there is no usable session.
 */
export function refreshSession<B>(): Promise<SessionResponse<B> | null> {
  const run = async () => {
    const res = await request("POST", "/auth/buyer/refresh")
    if (res.status === 401) return null
    const session = await read<SessionResponse<unknown>>(res)
    accessToken = session.accessToken
    return session
  }
  refreshing ??= Promise.resolve(
    typeof navigator !== "undefined" && navigator.locks ? navigator.locks.request("nx-buyer-refresh", run) : run()
  ).finally(() => {
    refreshing = null
  })
  return refreshing as Promise<SessionResponse<B> | null>
}

export async function api<T = void>(
  method: string,
  path: string,
  body?: unknown,
  options?: RequestOptions
): Promise<T> {
  const signedIn = accessToken !== null
  let res = await request(method, path, body, options)
  // An expired access token on a signed-in request is renewed once, quietly.
  if (res.status === 401 && signedIn && !path.startsWith("/auth/")) {
    if (await refreshSession()) res = await request(method, path, body, options)
    else {
      accessToken = null
      onSignedOut()
    }
  }
  return read<T>(res)
}
