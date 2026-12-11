import { StatusPill, type Tone } from "@/components/shared"
import {
  ACCOUNT_STATUS_LABELS,
  CAMPAIGN_STATUS_LABELS,
  CONTENT_STATUS_LABELS,
  LEAD_STATUS_LABELS,
  LISTING_STATUS_LABELS,
  MESSAGE_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  PRIORITY_LABELS,
  PROMOTION_LABELS,
  SUBSCRIPTION_STATUS_LABELS,
  VERIFICATION_LABELS,
  VISIT_STATUS_LABELS,
} from "@/lib/format"
import type {
  AccountStatus,
  CampaignStatus,
  ContactMessageStatus,
  ContentStatus,
  LeadPriority,
  LeadStatus,
  ListingStatus,
  PaymentStatus,
  PromotionType,
  SubscriptionStatus,
  VerificationStatus,
  VisitStatus,
} from "@/lib/types"
import { cn } from "@/lib/utils"
import { TbRosetteDiscountCheck, TbClock, TbSparkles, TbCircleX } from "react-icons/tb"

const ACCOUNT: Record<AccountStatus, Tone> = { active: "success", pending_verification: "warning", suspended: "brand", blocked: "danger", deactivated: "muted" }
export const AccountBadge = ({ status }: { status: AccountStatus }) => <StatusPill tone={ACCOUNT[status]}>{ACCOUNT_STATUS_LABELS[status]}</StatusPill>

const LISTING: Record<ListingStatus, Tone> = { published: "success", pending_approval: "warning", draft: "muted", rejected: "danger", deactivated: "muted", expired: "brand" }
export const ListingBadge = ({ status }: { status: ListingStatus }) => <StatusPill tone={LISTING[status]}>{LISTING_STATUS_LABELS[status]}</StatusPill>

const LEAD: Record<LeadStatus, Tone> = {
  new: "info",
  contacted: "primary",
  qualified: "primary",
  site_visit_scheduled: "warning",
  site_visit_done: "warning",
  negotiation: "brand",
  converted: "success",
  lost: "muted",
}
export const LeadBadge = ({ status }: { status: LeadStatus }) => <StatusPill tone={LEAD[status]} dot={false}>{LEAD_STATUS_LABELS[status]}</StatusPill>

const VISIT: Record<VisitStatus, Tone> = { requested: "warning", confirmed: "success", rescheduled: "info", completed: "primary", cancelled: "danger", no_show: "muted" }
export const VisitBadge = ({ status }: { status: VisitStatus }) => <StatusPill tone={VISIT[status]}>{VISIT_STATUS_LABELS[status]}</StatusPill>

const SUB: Record<SubscriptionStatus, Tone> = { active: "success", pending: "warning", expired: "brand", cancelled: "muted" }
export const SubscriptionBadge = ({ status }: { status: SubscriptionStatus }) => <StatusPill tone={SUB[status]}>{SUBSCRIPTION_STATUS_LABELS[status]}</StatusPill>

const PAY: Record<PaymentStatus, Tone> = { captured: "success", authorized: "info", created: "muted", failed: "danger", refunded: "brand", partially_refunded: "warning" }
export const PaymentBadge = ({ status }: { status: PaymentStatus }) => <StatusPill tone={PAY[status]}>{PAYMENT_STATUS_LABELS[status]}</StatusPill>

const CAMPAIGN: Record<CampaignStatus, Tone> = { active: "success", scheduled: "info", draft: "muted", paused: "warning", completed: "primary", cancelled: "danger" }
export const CampaignBadge = ({ status }: { status: CampaignStatus }) => <StatusPill tone={CAMPAIGN[status]}>{CAMPAIGN_STATUS_LABELS[status]}</StatusPill>

const CONTENT: Record<ContentStatus, Tone> = { published: "success", draft: "muted", archived: "brand" }
export const ContentBadge = ({ status }: { status: ContentStatus }) => <StatusPill tone={CONTENT[status]}>{CONTENT_STATUS_LABELS[status]}</StatusPill>

const MSG: Record<ContactMessageStatus, Tone> = { new: "info", in_progress: "warning", resolved: "success", spam: "muted" }
export const MessageBadge = ({ status }: { status: ContactMessageStatus }) => <StatusPill tone={MSG[status]}>{MESSAGE_STATUS_LABELS[status]}</StatusPill>

export function VerificationBadge({ status, className }: { status: VerificationStatus; className?: string }) {
  const Icon = status === "verified" ? TbRosetteDiscountCheck : status === "pending" ? TbClock : TbCircleX
  const tone = status === "verified" ? "text-success" : status === "pending" ? "text-warning" : "text-destructive"
  return (
    <span className={cn("inline-flex items-center gap-1 text-xs font-semibold", tone, className)}>
      <Icon className="size-3.5" />
      {VERIFICATION_LABELS[status]}
    </span>
  )
}

export function PromotionBadge({ type }: { type: PromotionType }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-brand px-1.5 py-0.5 text-[0.65rem] font-bold tracking-wide text-white uppercase">
      <TbSparkles className="size-3" />
      {PROMOTION_LABELS[type]}
    </span>
  )
}

const PRIORITY_TONE: Record<LeadPriority, string> = { hot: "text-destructive", high: "text-brand", medium: "text-warning", low: "text-muted-foreground" }

export function PriorityBadge({ priority }: { priority: LeadPriority }) {
  const bars = { low: 1, medium: 2, high: 3, hot: 3 }[priority]
  return (
    <span className={cn("inline-flex items-center gap-1 text-xs font-semibold", PRIORITY_TONE[priority])}>
      <span className="flex gap-0.5" aria-hidden>
        {[0, 1, 2].map((i) => (
          <span key={i} className={cn("h-2.5 w-1 rounded-full bg-current", i >= bars && "opacity-20")} />
        ))}
      </span>
      {PRIORITY_LABELS[priority]}
    </span>
  )
}
