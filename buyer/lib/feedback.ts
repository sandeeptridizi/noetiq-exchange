import { toast } from "@/components/ui/toast"

import { errorMessage } from "./http"

/** Awaits a store action and shows the API's message if it fails. Resolves to whether it worked. */
export async function attempt(action: Promise<unknown>, failed: string): Promise<boolean> {
  try {
    await action
    return true
  } catch (error) {
    toast.add({ title: failed, description: errorMessage(error), type: "error" })
    return false
  }
}
