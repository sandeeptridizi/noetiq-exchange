import { toast } from "@/components/ui/toast"
import { errorMessage } from "@/lib/store"

/** For actions with no form to show the message in. */
export function toastError(error: unknown) {
  toast.add({ title: errorMessage(error), type: "error", timeout: 4000 })
}
