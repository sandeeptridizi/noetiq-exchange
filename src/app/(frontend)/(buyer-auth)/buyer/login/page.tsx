import Link from 'next/link'
import { redirect } from 'next/navigation'
import { AuthForm } from '@/components/auth-form'
import { BuyerAuthShell } from '@/components/buyer-auth-shell'
import { getCurrentUser } from '@/lib/app-auth'

export default async function BuyerLoginPage() {
  const user = await getCurrentUser()
  if (user)
    redirect(user.role === 'buyer' ? '/buyer' : user.role === 'seller' ? '/seller' : '/super-admin')

  return (
    <BuyerAuthShell
      eyebrow="Buyer login"
      title="Welcome back."
      copy="Sign in to continue your property search and private conversations."
    >
      <AuthForm mode="login" portalRole="buyer" />
      <div className="mt-4 flex items-center justify-between text-sm">
        <Link href="/buyer/otp" className="font-semibold text-[#167D83]">
          Use a one-time code
        </Link>
        <Link href="/buyer/forgot-password" className="text-[#687684]">
          Forgot password?
        </Link>
      </div>
    </BuyerAuthShell>
  )
}
