/**
 * REST client for the NOETIQ backend, and the only module that knows its
 * address. The access token lives only in memory; the refresh token is an
 * httpOnly cookie the browser sends to /api/auth/seller.
 */
const API_URL = (import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, "")
if (!API_URL) throw new Error("VITE_API_URL is not set. Copy .env.example to .env.")

/** The public website, where the terms and policy pages live. */
export const SITE_URL = (import.meta.env.VITE_SITE_URL ?? "http://localhost:3000").replace(/\/+$/, "")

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

let accessToken: string | null = null
let onSignedOut = () => {}

export function setAccessToken(token: string | null) {
  accessToken = token
}

export function setSignedOutHandler(handler: () => void) {
  onSignedOut = handler
}

function request(method: string, path: string, body?: unknown) {
  const headers: Record<string, string> = {}
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`
  const isForm = body instanceof FormData
  if (body !== undefined && !isForm) headers["Content-Type"] = "application/json"
  return fetch(`${API_URL}/api${path}`, {
    method,
    credentials: "include",
    headers,
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
  }).catch(() => {
    throw new ApiError(0, "NETWORK", "Can't reach the server. Check your connection and try again.")
  })
}

async function read<T>(res: Response): Promise<T> {
  if (res.status === 204) return undefined as T
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    const error = data?.error
    throw new ApiError(res.status, error?.code ?? "ERROR", error?.message ?? "Something went wrong. Please try again.", error?.fields)
  }
  return data as T
}

export interface SessionResponse<S> {
  accessToken: string
  seller: S
}

let refreshing: Promise<SessionResponse<unknown> | null> | null = null

/**
 * Refresh tokens rotate on every use, so only one refresh may be in flight,
 * across tabs too. Resolves to null when there is no usable session.
 */
export function refreshSession<S>(): Promise<SessionResponse<S> | null> {
  const run = async () => {
    const res = await request("POST", "/auth/seller/refresh")
    if (res.status === 401) return null
    const session = await read<SessionResponse<unknown>>(res)
    accessToken = session.accessToken
    return session
  }
  refreshing ??= Promise.resolve(navigator.locks ? navigator.locks.request("nx-seller-refresh", run) : run()).finally(() => {
    refreshing = null
  })
  return refreshing as Promise<SessionResponse<S> | null>
}

export async function api<T = void>(method: string, path: string, body?: unknown): Promise<T> {
  const signedIn = accessToken !== null
  let res = await request(method, path, body)
  // An expired access token on a signed-in request is renewed once, quietly.
  if (res.status === 401 && signedIn && !path.startsWith("/auth/")) {
    if (await refreshSession()) res = await request(method, path, body)
    else {
      accessToken = null
      onSignedOut()
    }
  }
  return read<T>(res)
}
