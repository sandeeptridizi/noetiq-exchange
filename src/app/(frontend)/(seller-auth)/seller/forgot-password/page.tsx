import Link from 'next/link'
import { SellerAuthShell } from '@/components/seller-auth-shell'

export default function SellerForgotPasswordPage() {
  return (
    <SellerAuthShell
      eyebrow="Account recovery"
      title="Reset your password."
      copy="Enter your account email and we’ll send secure reset instructions."
    >
      <form noValidate className="space-y-5">
        <label className="block">
          <span className="mb-2 block text-sm font-medium">Email address</span>
          <input type="email" className="auth-input" placeholder="seller@company.com" />
        </label>
        <button
          type="button"
          disabled
          className="w-full rounded-xl bg-[#167D83] px-5 py-3.5 font-semibold text-white opacity-60"
        >
          Send reset link
        </button>
        <p className="rounded-xl bg-[#D2B477]/15 px-4 py-3 text-xs leading-5 text-[#735A2A]">
          Password reset email delivery requires a transactional email provider.
        </p>
        <Link
          href="/seller/login"
          className="block text-center text-sm font-semibold text-[#167D83]"
        >
          Return to login
        </Link>
      </form>
    </SellerAuthShell>
  )
}
