export { cn } from "cn"

/** Only allow same-site relative redirects after login (no open redirects). */
export function safeNext(next: string | undefined, fallback = "/dashboard") {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/login") || next.startsWith("/register")) {
    return fallback
  }
  return next
}
