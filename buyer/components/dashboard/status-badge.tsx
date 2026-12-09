import type { EnquiryStatus, VisitStatus } from "@/lib/types"
import { cn } from "@/lib/utils"

const STYLES: Record<EnquiryStatus | VisitStatus, string> = {
  Sent: "bg-secondary text-secondary-foreground",
  Viewed: "bg-warning-soft text-warning",
  Responded: "bg-success-soft text-success",
  Closed: "bg-muted text-muted-foreground",
  Requested: "bg-warning-soft text-warning",
  Confirmed: "bg-success-soft text-success",
  Completed: "bg-secondary text-secondary-foreground",
  Cancelled: "bg-destructive/10 text-destructive",
}

export function StatusBadge({ status, className }: { status: EnquiryStatus | VisitStatus; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold", STYLES[status], className)}>
      <span className="size-1.5 rounded-full bg-current" />
      {status}
    </span>
  )
}
