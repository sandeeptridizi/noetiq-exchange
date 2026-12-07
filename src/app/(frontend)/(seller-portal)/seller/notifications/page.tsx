import { SellerCard, SellerPageHeader, StatusBadge } from '@/components/seller-ui'

const notifications = [
  {
    title: 'Complete your company verification',
    copy: 'Upload your tax certificate to unlock publishing.',
    time: 'Today',
    tone: 'gold' as const,
  },
  {
    title: 'Your subscription renews soon',
    copy: 'Professional renews automatically on 28 June.',
    time: '2 days ago',
    tone: 'teal' as const,
  },
  {
    title: 'New seller insight available',
    copy: 'See how buyers discovered your portfolio this month.',
    time: '5 days ago',
    tone: 'navy' as const,
  },
]

export default function SellerNotificationsPage() {
  return (
    <>
      <SellerPageHeader
        eyebrow="Inbox"
        title="Notifications"
        copy="Stay current with enquiries, listing updates, billing alerts, and reminders."
      />
      <SellerCard
        title="Recent updates"
        subtitle="3 unread notifications"
        action={<button className="text-xs font-semibold text-[#167D83]">Mark all as read</button>}
      >
        <div className="divide-y divide-[#EDF0F2]">
          {notifications.map((item) => (
            <div key={item.title} className="flex gap-4 py-5 first:pt-0 last:pb-0">
              <span className="mt-1 size-2 shrink-0 rounded-full bg-[#167D83]" />
              <div className="flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">{item.title}</p>
                  <StatusBadge tone={item.tone}>{item.time}</StatusBadge>
                </div>
                <p className="mt-2 text-sm leading-6 text-[#758290]">{item.copy}</p>
              </div>
            </div>
          ))}
        </div>
      </SellerCard>
    </>
  )
}
