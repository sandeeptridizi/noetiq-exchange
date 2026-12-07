import Link from 'next/link'
import { SellerAuthShell } from '@/components/seller-auth-shell'

export default function SellerOtpPage() {
  return (
    <SellerAuthShell
      eyebrow="Secure access"
      title="Enter your code."
      copy="We’ll send a six-digit code to the email associated with your seller account."
    >
      <form noValidate className="space-y-5">
        <label className="block">
          <span className="mb-2 block text-sm font-medium">Email address</span>
          <input type="email" className="auth-input" placeholder="seller@company.com" />
        </label>
        <div>
          <span className="mb-2 block text-sm font-medium">Verification code</span>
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
        <p className="text-center text-xs text-[#84909B]">
          Code delivery becomes available after an email provider is connected.
        </p>
        <Link
          href="/seller/login"
          className="block text-center text-sm font-semibold text-[#167D83]"
        >
          Back to password login
        </Link>
      </form>
    </SellerAuthShell>
  )
}
