import Link from 'next/link'
import { redirect } from 'next/navigation'
import { AuthForm } from '@/components/auth-form'
import { SellerAuthShell } from '@/components/seller-auth-shell'
import { getCurrentUser } from '@/lib/app-auth'

export default async function SellerLoginPage() {
  const user = await getCurrentUser()
  if (user)
    redirect(user.role === 'seller' ? '/seller' : user.role === 'buyer' ? '/buyer' : '/super-admin')
  return (
    <SellerAuthShell
      eyebrow="Seller login"
      title="Welcome back."
      copy="Sign in to manage your portfolio and buyer conversations."
    >
      <AuthForm mode="login" portalRole="seller" />
      <div className="mt-4 flex items-center justify-between text-sm">
        <Link href="/seller/otp" className="font-semibold text-[#167D83]">
          Use a one-time code
        </Link>
        <Link href="/seller/forgot-password" className="text-[#687684]">
          Forgot password?
        </Link>
      </div>
    </SellerAuthShell>
  )
}
