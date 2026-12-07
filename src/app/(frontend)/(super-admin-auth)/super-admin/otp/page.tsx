import Link from 'next/link'
import { AdminAuthShell } from '@/components/admin-auth-shell'

export default function SuperAdminOtpPage() {
  return (
    <AdminAuthShell
      eyebrow="Secure access"
      title="Enter your one-time code"
      copy="This secondary access method will use the email associated with your super-admin account."
    >
      <form noValidate className="space-y-5">
        <label className="block">
          <span className="mb-2 block text-sm font-medium text-[#14283F]">Email address</span>
          <input type="email" className="auth-input" placeholder="admin@noetiq.com" />
        </label>
        <div>
          <span className="mb-2 block text-sm font-medium text-[#14283F]">Verification code</span>
          <div className="grid grid-cols-6 gap-2">
            {Array.from({ length: 6 }).map((_, index) => (
              <input
                key={index}
                inputMode="numeric"
                aria-label={`Digit ${index + 1}`}
                className="aspect-square min-w-0 rounded-xl border border-[#D7DEE4] text-center text-lg font-semibold outline-none focus:border-[#167D83]"
              />
            ))}
          </div>
        </div>
        <button
          type="button"
          disabled
          className="w-full rounded-xl bg-[#167D83] px-5 py-3.5 font-semibold text-white opacity-60"
        >
          Verify and continue
        </button>
        <p className="rounded-xl bg-[#D2B477]/15 px-4 py-3 text-xs leading-5 text-[#735A2A]">
          One-time code delivery is unavailable until a transactional email provider is connected.
        </p>
        <Link
          href="/super-admin/login"
          className="block text-center text-sm font-semibold text-[#167D83]"
        >
          Back to password login
        </Link>
      </form>
    </AdminAuthShell>
  )
}
