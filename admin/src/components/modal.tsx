import type { ReactNode } from "react"

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet"
import { cn } from "@/lib/utils"

/** Centered dialog with a consistent header/body/footer layout. */
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  className,
}: {
  open: boolean
  onClose: () => void
  title: ReactNode
  description?: ReactNode
  children?: ReactNode
  footer?: ReactNode
  className?: string
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className={cn("max-h-[90svh] gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-lg", className)}>
        <div className="border-b px-6 py-5 pr-14">
          <DialogTitle className="font-heading text-lg font-bold">{title}</DialogTitle>
          {description && <DialogDescription className="mt-1 text-sm text-muted-foreground">{description}</DialogDescription>}
        </div>
        {children && <div className="max-h-[65svh] overflow-y-auto px-6 py-5">{children}</div>}
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t bg-muted/40 px-6 py-4">{footer}</div>}
      </DialogContent>
    </Dialog>
  )
}

/** Right-hand drawer for record details (leads, units). */
export function Drawer({
  open,
  onClose,
  title,
  description,
  children,
  footer,
}: {
  open: boolean
  onClose: () => void
  title: ReactNode
  description?: ReactNode
  children: ReactNode
  footer?: ReactNode
}) {
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full gap-0 p-0 sm:max-w-xl data-[side=right]:sm:max-w-xl">
        <div className="border-b px-6 py-5 pr-14">
          <SheetTitle className="font-heading text-lg font-bold">{title}</SheetTitle>
          {description && <SheetDescription className="mt-0.5">{description}</SheetDescription>}
        </div>
        <div className="flex-1 overflow-y-auto">{children}</div>
        {footer && <div className="flex flex-wrap gap-2 border-t bg-muted/40 px-6 py-4">{footer}</div>}
      </SheetContent>
    </Sheet>
  )
}
