import Link from 'next/link'
import { AdminAuthShell } from '@/components/admin-auth-shell'

export default function SuperAdminForgotPasswordPage() {
  return (
    <AdminAuthShell
      eyebrow="Account recovery"
      title="Recover your account"
      copy="Enter the email associated with your super-admin account to request secure reset instructions."
    >
      <form noValidate className="space-y-5">
        <label className="block">
          <span className="mb-2 block text-sm font-medium text-[#14283F]">Email address</span>
          <input type="email" className="auth-input" placeholder="admin@noetiq.com" />
        </label>
        <button
          type="button"
          disabled
          className="w-full rounded-xl bg-[#167D83] px-5 py-3.5 font-semibold text-white opacity-60"
        >
          Send reset link
        </button>
        <p className="rounded-xl bg-[#D2B477]/15 px-4 py-3 text-xs leading-5 text-[#735A2A]">
          Password reset delivery requires a transactional email provider and is not active yet.
        </p>
        <Link
          href="/super-admin/login"
          className="block text-center text-sm font-semibold text-[#167D83]"
        >
          Return to login
        </Link>
      </form>
    </AdminAuthShell>
  )
}
