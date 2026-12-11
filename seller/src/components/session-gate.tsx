import { btn } from "@/components/shared"
import { seller, useSeller } from "@/lib/store"

/** Shown while the session is being restored, or if the server can't be reached. */
export function SessionGate() {
  const { status } = useSeller()
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-4 p-6 text-center">
      {status === "error" ? (
        <>
          <p className="font-semibold">We couldn't load your account.</p>
          <p className="max-w-sm text-sm text-muted-foreground">Check your connection and try again.</p>
          <button type="button" className={btn.primary} onClick={() => void seller.boot()}>
            Try again
          </button>
        </>
      ) : (
        <>
          <span className="size-8 animate-spin rounded-full border-2 border-muted border-t-primary" />
          <p className="text-sm text-muted-foreground" role="status">
            Loading…
          </p>
        </>
      )}
    </div>
  )
}
